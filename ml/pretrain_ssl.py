"""
Etiketsiz ön öyrətmə (roadmap R2, E39): landmark kodlayıcısı (train.Net-in gövdəsi) bütün landmark ardıcıllıqlarımızda
etiketsiz öyrənir: maskalanmış kadrlar (və ya eyni ardıcıllığın iki görünüşü arasında kontrast, azsl/pretrain.py). Sonra
söz və cümlə modelləri bu çəkilərdən başlayır: notebook 04 RUNS-da init='<out>/best.pt', notebook 06-da
INIT_RUN = '<out>' (tam yol) və işin init=True.

  # 1) korpus (bir dəfə; D: diskində memory-mapped .npy)
  D:/chevir/venv/Scripts/python ml/pretrain_ssl.py corpus --kaggle D:/chevir/kaggle --landmarks D:/chevir/landmarks \
      --set fair --out D:/chevir/e39/corpus_fair
  # 2) ön öyrətmə
  D:/chevir/venv/Scripts/python ml/pretrain_ssl.py train --corpus D:/chevir/e39/corpus_fair --out D:/chevir/runs/e39_p1 \
      [--cfg "dict(epochs=30, contrast=0.0)"] [--workers 6]

Korpuslar:
  fair  qiymətləndirmədə olan heç nə: AzSLD-nin train + val iştirakçılarının cümlələri (iki kamera) və Words_200
        klipləri, held-out cümlələrin yazıları xaric; Slovo-nun 20,400 klipi; JestDili.az yoxdur (yeni adam testi təmiz
        qalır: 246 held-out cümlə də, söz klipləri də).
  all   hamısı: AzSLD-nin bütün yazıları, Slovo, JestDili.az-ın sözləri və cümlələri (yerləşdirilən son modellər üçün).
"""
import argparse
import glob
import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
from azsl import pretrain as PT  # noqa: E402


def dirs(pattern):
    return sorted({os.path.dirname(p) for p in glob.glob(pattern, recursive=True)})


def sources(kaggle, landmarks, which):
    import pandas as pd
    k = str(kaggle)
    cam2 = dirs(f'{k}/02-sentences-shard*/landmarks/sentences_cam2/shard*/manifest.csv')
    cam1 = dirs(f'{k}/02-sentences-cam1-shard*/landmarks/sentences_cam1/shard*/manifest.csv')
    w200 = dirs(f'{k}/01-index-words200-fingerspelling/landmarks/words200/manifest.csv')
    split = dirs(f'{k}/03-split-benchmark/splits/sentences_split.csv')[0]
    assert cam2 and cam1 and w200, 'AzSLD-nin landmark qovluqları tapılmadı'
    out = []
    if which == 'fair':
        s = pd.read_csv(os.path.join(split, 'sentences_split.csv'), dtype={'rec_id': str})
        held = set(s[s.heldout_sentence.astype(bool)].rec_id)
        recs = set(s[s.split.isin(['train', 'val']) & ~s.heldout_sentence.astype(bool)].rec_id)
        w = pd.read_csv(os.path.join(split, 'words200_split.csv'), dtype={'key': str, 'rec_id': str})
        keys = set(w[w.split.isin(['train', 'val']) & ~w.rec_id.isin(held)].key)
        out += [('azsld_cam2', cam2, recs), ('azsld_cam1', cam1, recs), ('azsld_words200', w200, keys)]
        out += [('slovo', [str(landmarks / 'slovo')], None)]
    elif which == 'all':
        out += [('azsld_cam2', cam2, None), ('azsld_cam1', cam1, None), ('azsld_words200', w200, None)]
        out += [('slovo', [str(landmarks / 'slovo')], None), ('jestdili_words', [str(landmarks / 'jestdili_words')], None),
                ('jestdili_sentences', [str(landmarks / 'jestdili_sentences')], None)]
    else:
        raise ValueError(which)
    return out


def main():
    sys.stdout.reconfigure(encoding='utf-8', line_buffering=True)
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest='cmd', required=True)
    c = sub.add_parser('corpus')
    c.add_argument('--kaggle', type=Path, required=True)
    c.add_argument('--landmarks', type=Path, required=True)
    c.add_argument('--set', choices=['fair', 'all'], required=True)
    c.add_argument('--out', type=Path, required=True)
    t = sub.add_parser('train')
    t.add_argument('--corpus', type=Path, required=True)
    t.add_argument('--out', type=Path, required=True)
    t.add_argument('--cfg', default='dict()', help='PT.DEFAULTS üzərinə dəyişikliklər (Python dict ifadəsi)')
    t.add_argument('--workers', type=int, default=4)
    a = ap.parse_args()
    if a.cmd == 'corpus':
        corpus = PT.build_corpus(sources(a.kaggle, a.landmarks, a.set))
        corpus.save(str(a.out))
        print(f'corpus {a.set}: {len(corpus)} sequences, {corpus.n:,} frames → {a.out}')
        return
    cfg = {**eval(a.cfg), 'workers': a.workers}                 # noqa: S307 (öz əmr sətrimiz)
    corpus = PT.Corpus.load(str(a.corpus))
    a.out.mkdir(parents=True, exist_ok=True)
    PT.fit(cfg, corpus, str(a.out))
    man = {'run': a.out.name, 'kind': 'pretrain', 'corpus': str(a.corpus), 'cfg': {**PT.DEFAULTS, **cfg}}
    (a.out / 'manifest.json').write_text(json.dumps(man, ensure_ascii=False, indent=1, default=str), encoding='utf-8')
    print('done:', a.out)


if __name__ == '__main__':
    main()
