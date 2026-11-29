"""Hərf düzəlişi (E44): cümlə modelinin tanıdığı hər hərfi hərf modeli ([a - margin, b + margin) kadrları) yenidən oxuyur.

Brauzerdə src/tercume/letterfix.js eyni qaydanı işlədir: hərf modelinin ən ehtimallı HƏRFİ (<none> yox) cümlə modelinin
hərfindən fərqlidirsə və payı >= min_p-dirsə hərf onunla əvəz olunur. Cümlə modelinin lüğətində olmayan hərflər (Ç, G, Ğ,
X, I, Ö, P) yalnız belə çıxa bilər. Burada ölçülür: AzSLD test yazıları (iştirakçılar heç bir modelə görünməyib), cümlə
modelinin tanımaları (detections_test.csv, v5 protokolu) və test iştirakçılarını görməmiş hərf modeli.

  python -I ml/eval_letter_refine.py --detections D:/chevir/runs/e38_s2_speed/cont/<run>/detections_test.csv \
      --letters ml/results/letters2/final_hand --stores "D:/chevir/kaggle/02-sentences-shard*/landmarks/sentences_cam2/shard*" \
      --out D:/chevir/eval/e44/refine.json
"""
import argparse, glob, json, os, sys

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from azsl import features as FT, letters as L          # noqa: E402
from azsl.store import LandmarkStore                    # noqa: E402

SPLITS = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'splits')


def sentence_letter(l):
    """Hərf modelinin etiketi (kiçik) → cümlə modelinin yazılışı (İ, I, Ə…)."""
    return {'i': 'İ', 'ı': 'I'}.get(l, l.upper())


def truth_letters(rec_ids):
    t = pd.read_csv(os.path.join(SPLITS, 'glosses_split.csv'), dtype={'key': str, 'rec_id': str})
    t = t[t.rec_id.isin(rec_ids) & t.start.notna() & t.end.notna() & ~t.dup.astype(bool)]
    lt = L.letter_tags(t)
    return t, lt.assign(s0=lt.start.astype(int) - 1, e0=lt.end.astype(int))


def overlap(a0, a1, b0, b1):
    return max(0, min(a1, b1) - max(a0, b0))


def score(det, gt_letters, gt_all):
    """Hərf tanımaları: doğru = eyni hərfli annotasiya ilə üst-üstə düşür. Recall: annotasiyalı hərflərdən tapılanlar."""
    tp = fp = 0
    hit = set()
    by_rec = {r: g for r, g in gt_letters.groupby('rec_id')}
    for r in det.itertuples():
        g = by_rec.get(r.rec_id)
        best, key = 0, None
        if g is not None:
            for x in g.itertuples():
                o = overlap(r.start0, r.end0, x.s0, x.e0)
                if o > best and sentence_letter(x.letter) == r.word and x.key not in hit:
                    best, key = o, x.key
        if key is not None:
            tp += 1
            hit.add(key)
        else:
            fp += 1
    n = len(gt_letters)
    p, rc = tp / max(1, tp + fp), tp / max(1, n)
    return dict(tp=tp, fp=fp, n_truth=n, precision=p, recall=rc, f1=2 * p * rc / max(1e-9, p + rc))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--detections', required=True)
    ap.add_argument('--letters', required=True, help='hərf modelinin qovluğu (model.onnx, manifest.json)')
    ap.add_argument('--stores', required=True, help='ön kameranın landmark qovluqları (glob)')
    ap.add_argument('--margin', type=int, default=6)
    ap.add_argument('--min-p', type=float, nargs='+', default=[0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9])
    ap.add_argument('--out')
    a = ap.parse_args()
    sys.stdout.reconfigure(encoding='utf-8')

    import onnxruntime as ort
    man = json.load(open(os.path.join(a.letters, 'manifest.json'), encoding='utf-8'))
    sess = ort.InferenceSession(os.path.join(a.letters, 'model.onnx'), providers=['CPUExecutionProvider'])
    labels, groups, none = man['labels'], man['input']['groups'], man['none_label']
    store = LandmarkStore(sorted(glob.glob(a.stores)))

    det = pd.read_csv(a.detections, dtype={'rec_id': str})
    # cümlə modelinin hərfləri: onun öz etiketlərindən (tanımaların yanındakı manifest.json)
    cm = json.load(open(os.path.join(os.path.dirname(a.detections), 'manifest.json'), encoding='utf-8'))
    letters_in_model = {w for w in cm['labels'] if len(w) == 1 and w.isalpha()}
    gt_all, gt = truth_letters(set(det.rec_id))
    is_letter = det.word.isin(letters_in_model)
    print(f'{len(det)} detections in {det.rec_id.nunique()} test recordings, {int(is_letter.sum())} letters; '
          f'{len(gt)} annotated letters in them')

    rows = []
    for rid, g in det[is_letter].groupby('rec_id'):
        raw = FT.reduce(store.get(rid, dtype=np.float16))
        T = raw['hand'].shape[0]
        aspect = float(store.index.at[rid, 'width']) / float(store.index.at[rid, 'height'])
        for r in g.itertuples():
            lo, hi = max(0, r.start0 - a.margin), min(T, r.end0 + a.margin)
            x = np.asarray(L.preprocess({k: v[lo:hi].astype(np.float32) for k, v in raw.items()}, aspect, groups), np.float32)
            logits = sess.run(None, {man['input']['name']: x[None]})[0].reshape(-1)
            pr = np.exp(logits - logits.max())
            pr /= pr.sum()
            order = [i for i in np.argsort(-pr) if labels[i] != none]
            rows.append(dict(idx=r.Index, top=sentence_letter(labels[order[0]]), p=float(pr[order[0]]),
                             none_p=float(pr[labels.index(none)])))
    lm = pd.DataFrame(rows).set_index('idx')

    base = score(det[is_letter], gt, gt_all)
    out = {'detections': a.detections, 'letters': a.letters, 'letter_detections': int(is_letter.sum()),
           'annotated_letters': len(gt), 'baseline': base, 'refined': {}}
    print(f"baseline: P {base['precision']:.3f} R {base['recall']:.3f} F1 {base['f1']:.3f} ({base['tp']} right, {base['fp']} wrong)")
    new = {sentence_letter(l) for l in labels if l != none} - letters_in_model   # cümlə modelinin bilmədiyi hərflər
    out['new_letters'] = sorted(new)
    print('letters the sentence model lacks:', ' '.join(sorted(new)),
          '| annotated among them:', int(gt.letter.map(sentence_letter).isin(new).sum()))
    for only_new in (False, True):
        for mp in a.min_p:
            d = det[is_letter].copy()
            sw = lm[(lm.top != d.loc[lm.index, 'word']) & (lm.p >= mp) & (lm.top.isin(new) if only_new else True)]
            d.loc[sw.index, 'word'] = sw.top
            s = score(d, gt, gt_all)
            s.update(changed=len(sw), to_new=int(sw.top.isin(new).sum()))
            out['refined'][('new only ' if only_new else '') + str(mp)] = s
            print(f"{'new only ' if only_new else ''}min_p {mp}: P {s['precision']:.3f} R {s['recall']:.3f} F1 {s['f1']:.3f} "
                  f"({s['tp']} right, {s['fp']} wrong; {len(sw)} changed, {s['to_new']} to a new letter)")
    if a.out:
        os.makedirs(os.path.dirname(a.out), exist_ok=True)
        json.dump(out, open(a.out, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)


if __name__ == '__main__':
    main()
