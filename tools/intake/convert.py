"""
Keçən yazılar → təlimin oxuduğu landmark anbarı (ml/azsl/store.PartWriter: part-NNNNN.npz + manifest.csv), JestDili.az
çıxarışı (tools/extract_jestdili.py) kimi, ona görə LandmarkStore və notebook-lar onları AzSLD kimi oxuyur.

  contrib_words       işarə, hərf, hərf-hərf ad (manifest: name, category, kind, letter, ...), split = train
  contrib_sentences   set C-nin dev yarısı (manifest: text, ...), split = dev
  contrib_test        set C-nin test yarısı: YALNIZ test materialı, heç vaxt təlimə düşmür; in_train = bu adamın
                      təlim anbarlarında da yazısı var (adam-müstəqil ölçmədə ayrıca baxılsın)

Yeni mənbə, yeni iştirakçılar: manifest-in `user` sütunu iştirakçı açarının hash-idir (common.signer_id); bu adamlar
heç bir test bölgüsündə deyil (ml/splits AzSLD-nindir). Kod və açar anbara yazılmır.

Brauzerin formatı anbarınkından kiçikdir: poza 9 × 3 (POSE_IDX), üz 102 × 2, hand_score yox. Anbarın sahələri NaN ilə
doldurulur (pose 33 × 4-ün POSE_IDX sətirləri, üzün z-i, hand_score NaN), features.reduce() eyni girişi alır. Kadrlar
cihazın vaxtları (t) ilə 30 kadr/s şəbəkəsinə köçürülür (continuous.refill və brauzerin Resampler-i kimi, xətti,
NaN-ın yanı NaN qalır): anbarın fps sütunu 30, src_fps cihazınkı.

Hər işə salınma anbarları sıfırdan qurur (silinən və ya sonradan rədd olunan yazı qalmır): əvvəl <ad>.tmp-yə yazılır,
sonra köhnəsinin yerinə keçir. Yalnız bu skriptin yaratdığı qovluq (içində .intake nişanı) silinə bilər.
"""
import shutil
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))      # -I ilə skriptin qovluğu yolda deyil
from common import ROOT, STORES, store_of  # noqa: E402

sys.path.insert(0, str(ROOT / 'ml'))
from azsl import features as FT, landmarks as LM, store as ST  # noqa: E402

MARK = '.intake'
TRAIN_FPS = FT.TRAIN_FPS


def to_store(arrays):
    """Brauzerin sahələri (T × n) → landmarks.FIELDS formaları, float32."""
    T = arrays['hand'].shape[0]
    out = LM.empty(T)
    out['hand'][:] = arrays['hand'].reshape(T, 2, 21, 3)
    out['hand_world'][:] = arrays['hand_world'].reshape(T, 2, 21, 3)
    out['pose'][:, FT.POSE_IDX, :3] = arrays['pose'].reshape(T, 9, 3)
    out['pose_world'][:, FT.POSE_IDX, :] = arrays['pose_world'].reshape(T, 9, 3)
    out['face'][:, :, :2] = arrays['face'].reshape(T, len(LM.FACE_IDX), 2)
    out['blend'][:] = arrays['blend']
    return out


def refill(arrays, t, fps=TRAIN_FPS):
    """Cihazın vaxtlarındakı kadrlar → fps şəbəkəsi: ilk kadr olduğu kimi, sonra hər 1000/fps ms xətti (NaN qalır)."""
    ts = np.asarray(t, np.float64) - float(t[0])
    T = len(ts)
    if T < 2:
        return arrays
    grid = np.arange(0.0, ts[-1] + 1e-6, 1000.0 / fps)
    j = np.clip(np.searchsorted(ts, grid, side='right') - 1, 0, T - 2)
    w = (grid - ts[j]) / (ts[j + 1] - ts[j])
    out = {}
    for k, v in arrays.items():
        a, b = v[j].astype(np.float32), v[j + 1].astype(np.float32)
        out[k] = (a + (b - a) * w.reshape((-1,) + (1,) * (v.ndim - 1))).astype(np.float32)
    return out


def item_id(r):
    """Anbarın id-si: yüklənənin upload_id-si, əldən verilənin nöqtələrinin heşi (kod id-yə düşmür)."""
    return f"q-{r['upload_id']}" if r['upload_id'] else f"q-h{r['content_sha'][:16]}"


def meta_of(r, m, store_name, src_fps, in_train):
    W, H = m['size']
    # əsas əl yazılmır: chevir-qeyd-1-də "hand" nöqtələrin sahəsidir, iştirakçının seçimi faylda itir (E48)
    common = dict(prompt=r['prompt'], user=r['signer'], split=r['split'] or 'train', camera=m['camera'],
                  take=r['take'], src_fps=src_fps, source=r['source'], video=int(bool(m['video'])))
    if store_name == 'words':
        head = dict(name=m['text'], category=m['group'], kind=r['kind'], letter=m.get('letter') or '')
    else:
        head = dict(text=m['text'], category=m['group'])
    tail = dict(in_train=int(in_train)) if store_name == 'test' else {}
    return W, H, {**head, **common, **tail}


def _swap(tmp: Path, final: Path):
    if final.exists():
        if not (final / MARK).exists():
            raise SystemExit(f'{final} bu skriptin qovluğu deyil ({MARK} yoxdur): silinmir')
        shutil.rmtree(final)
    tmp.rename(final)


def convert(results, data, out: Path, log=print):
    """Keçən yazılar (needs_video olmayanlar) → <out>/contrib_*; {anbar: yazı sayı}."""
    rows = [r for r in results if r['status'] == 'passed' and not r['needs_video'] and r['uid'] in data]
    train_signers = {r['signer'] for r in rows if store_of(r['kind'], r['split']) != 'test'}
    counts = {}
    out.mkdir(parents=True, exist_ok=True)
    for key, name in STORES.items():
        tmp = out / f'{name}.tmp'
        if tmp.exists():
            if not (tmp / MARK).exists():
                raise SystemExit(f'{tmp} bu skriptin qovluğu deyil: silinmir')
            shutil.rmtree(tmp)
        tmp.mkdir()
        (tmp / MARK).write_text('tools/intake/convert.py: hər işə salınmada yenidən qurulur\n', encoding='utf-8')
        writer = ST.PartWriter(str(tmp), items_per_part=200)
        mine = sorted((r for r in rows if store_of(r['kind'], r['split']) == key), key=item_id)
        for r in mine:
            t, arrays, m = data[r['uid']]
            src_fps = r['metrics']['fps']
            filled = refill(to_store(arrays), t)
            W, H, meta = meta_of(r, m, key, src_fps, r['signer'] in train_signers)
            info = LM.summarize(filled, W, H)
            info.update(fps=float(TRAIN_FPS), width=W, height=H, n_frames=int(filled['hand'].shape[0]))
            writer.add(item_id(r), filled, {**info, **meta})
        writer.close()
        _swap(tmp, out / name)
        counts[name] = len(mine)
    log('anbar: ' + ', '.join(f'{k} {v}' for k, v in counts.items()) + f' ({out})')
    return counts
