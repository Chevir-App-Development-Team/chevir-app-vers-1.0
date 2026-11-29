"""Self-supervised pretraining of the landmark encoder (roadmap R2, E39): no labels, every landmark sequence.

Corpus   recordings and clips of landmark stores (AzSLD sentences from both cameras and its Words_200 clips, Slovo's
         clips, JestDili.az's words and sentences), filled onto 30 fps as the browser does (continuous.refill), hands
         and pose only: the word and sentence models read no face (groups NO_FACE, face_drop 1.0). Evaluation data is
         left out by id when the corpus is built (build_corpus's `keep`).
Sample   a random window of 24-128 frames, augmented as the supervised models' windows are (features.augment: crop
         jitter, speed, frame drop, mirror, rotation / scale / shear, hand dropout), face dropped.
Tasks    masked frames (cfg mask > 0): spans of 4-16 frames, `mask_ratio` of a window, enter the encoder as one learned
         vector after its input layer; a small head predicts their features (standardized), each hand's columns only
         where that hand is detected, the flags and pose always. The velocity of the first frame after a span would
         give the span's last position away and is zeroed in the input.
         Contrastive (cfg contrast > 0): two views of a sequence (overlapping windows, augmented apart), the masked
         mean of the encoder's frames through a projector, NT-Xent among the batch.
Encoder  train.Net without its head (stem, blocks, norm). The checkpoint (best.pt: 'model', 'vocab' = []) loads into
         train.fit / continuous.fit through cfg['init']: every layer of the same shape, no head rows.
"""
import csv
import json
import math
import os
import time

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F

from . import continuous as CT
from . import features as FT
from . import train as TR
from .store import LandmarkStore

KEYS = ('hand', 'hand_world', 'pose')          # what the NO_FACE features read
NO_FACE = ['hands', 'hand_shape', 'hand_vel', 'flags', 'pose']
DEFAULTS = dict(epochs=30, samples=48000, batch=128, lr=1e-3, weight_decay=0.05, warmup=2, dim=192, stages=2,
                convs=3, kernel=17, heads=4, drop=0.1, groups=NO_FACE, crop=(24, 128), speed=(0.7, 1.8),
                mask=1.0,             # weight of the masked-frame loss
                mask_ratio=0.6,       # share of a window's frames masked
                span=(4, 16),         # masked span lengths (frames)
                contrast=0.0,         # weight of the contrastive loss (two views per sample)
                temp=0.1,             # NT-Xent temperature
                val_frac=0.02,        # sequences kept out of training for the loss curve (by id hash)
                workers=4, seed=1)


# ---------------------------------------------------------------- corpus

class Corpus:
    """Every sequence concatenated (float16, KEYS only) + rows (offset, length, aspect, id, source)."""

    def __init__(self):
        self.chunks, self.rows, self.n = {k: [] for k in KEYS}, [], 0

    def add(self, raw, aspect, item_id, source):
        T = raw['hand'].shape[0]
        for k in KEYS:
            self.chunks[k].append(raw[k].astype(np.float16))
        self.rows.append((self.n, T, float(aspect), item_id, source))
        self.n += T

    def done(self):
        self.data = {}
        for k in list(self.chunks):
            v = self.chunks.pop(k)
            self.data[k] = np.concatenate(v) if v else np.zeros((0,), np.float16)
            del v
        self.chunks = None
        return self

    def __len__(self):
        return len(self.rows)

    def get(self, i):
        off, T, aspect, _, _ = self.rows[i]
        return {k: self.data[k][off:off + T] for k in KEYS}, aspect

    def save(self, path):
        os.makedirs(path, exist_ok=True)
        for k, v in self.data.items():
            np.save(os.path.join(path, f'{k}.npy'), np.ascontiguousarray(v))
        with open(os.path.join(path, 'rows.csv'), 'w', newline='', encoding='utf-8') as f:
            w = csv.writer(f)
            w.writerow(['offset', 'length', 'aspect', 'id', 'source'])
            w.writerows(self.rows)
        return Corpus.load(path)

    @staticmethod
    def load(path):
        c = Corpus()
        c.chunks, c._disk = None, path
        with open(os.path.join(path, 'rows.csv'), newline='', encoding='utf-8') as f:
            c.rows = [(int(r['offset']), int(r['length']), float(r['aspect']), r['id'], r['source'])
                      for r in csv.DictReader(f)]
        c.n = sum(r[1] for r in c.rows)
        c._open()
        return c

    def _open(self):
        self.data = {k: np.load(os.path.join(self._disk, f'{k}.npy'), mmap_mode='r') for k in KEYS}

    def __getstate__(self):                   # DataLoader workers (Windows: spawn) reopen the files memory-mapped
        st = self.__dict__.copy()
        st['data'] = None
        return st

    def __setstate__(self, st):
        self.__dict__.update(st)
        self._open()


def build_corpus(sources, log=print):
    """sources: [(name, store dirs, keep)]: keep = a set of item ids, or None for every item of the store.
    → Corpus (in memory; .save(path) writes it and reopens it memory-mapped)."""
    c = Corpus()
    t0 = time.time()
    for name, dirs, keep in sources:
        store = LandmarkStore(dirs)
        idx = store.index
        ids = [i for i in idx.index if keep is None or i in keep]
        ids.sort(key=lambda r: (idx.at[r, 'dir'], idx.at[r, 'part']))      # part by part (the store caches 16)
        n0, f0, refilled, part = len(c), c.n, 0, None
        for i in ids:
            if (idx.at[i, 'dir'], idx.at[i, 'part']) != part:     # one part in memory at a time (a part holds the face too)
                store._part.cache_clear()
                part = (idx.at[i, 'dir'], idx.at[i, 'part'])
            raw = FT.reduce(store.get(i, dtype=np.float16))
            fps = float(idx.at[i, 'fps'] or 0)
            if fps and abs(fps - FT.TRAIN_FPS) > 0.5:
                raw, refilled = CT.refill(raw, fps, FT.TRAIN_FPS), refilled + 1
            if raw['hand'].shape[0] < 8:
                continue
            c.add(raw, float(idx.at[i, 'width']) / float(idx.at[i, 'height']), str(i), name)
        log(f'{name}: {len(c) - n0} sequences, {c.n - f0:,} frames' + (f', {refilled} filled onto 30 fps' if refilled else '')
            + f' ({time.time() - t0:.0f} s)')
    return c.done()


# ---------------------------------------------------------------- samples

def _no_face(d, T):
    d = dict(d)
    d['face'] = np.full((T, len(FT.FACE_FLIP), 2), np.nan, np.float32)
    d['blend'] = np.full((T, 52), np.nan, np.float32)
    return d


class WindowDataset(torch.utils.data.Dataset):
    """Item i → a random window of sequence i, augmented, with its masked spans (and a second view with `pairs`).
    The sampler draws the sequence indices. Not train: the same window, augmentation and mask every time."""

    def __init__(self, corpus, groups=NO_FACE, crop=(24, 128), speed=(0.7, 1.8), pairs=False, train=True,
                 mask_ratio=0.6, span=(4, 16)):
        self.corpus, self.groups, self.cols = corpus, groups, FT.columns(groups)
        self.crop, self.speed, self.pairs, self.train = crop, speed, pairs, train
        self.mask_ratio, self.span = mask_ratio, span

    def __len__(self):
        return len(self.corpus)

    def _view(self, raw, aspect, a, b, rng):
        w = {k: v[a:b].astype(np.float32) for k, v in raw.items()}
        sq = FT.to_square(_no_face(w, b - a), aspect)
        d = FT.augment(sq, rng, aspect, speed=self.speed)
        return FT.features(d, max_len=None)[:, self.cols]

    def __getitem__(self, i):
        rng = np.random.default_rng(None if self.train else i)
        raw, aspect = self.corpus.get(i)
        T = raw['hand'].shape[0]
        L = min(T, int(rng.integers(self.crop[0], self.crop[1] + 1)))
        a = int(rng.integers(0, T - L + 1))
        x = self._view(raw, aspect, a, a + L, rng)
        k = span_mask(len(x), self.mask_ratio, self.span, rng)
        if not self.pairs:
            return torch.from_numpy(x), torch.from_numpy(k), None
        sh = int(rng.integers(-(L // 4), L // 4 + 1))                 # the second view: shifted up to a quarter
        a2 = int(np.clip(a + sh, 0, T - L))
        return torch.from_numpy(x), torch.from_numpy(k), torch.from_numpy(self._view(raw, aspect, a2, a2 + L, rng))


def span_mask(n, ratio, span, rng):
    """n frames → bool mask: spans of span[0]..span[1] frames until `ratio` of them are covered."""
    out = np.zeros(n, bool)
    goal = int(round(n * ratio))
    for _ in range(64):
        if out.sum() >= goal:
            break
        s = int(rng.integers(span[0], span[1] + 1))
        a = int(rng.integers(0, max(1, n - s + 1)))
        out[a:a + s] = True
    return out


def collate(batch):
    """→ X (B, or 2B with pairs: first views, then second views) × T × F, valid, masked (first views; B×T)."""
    xs = [x for x, _, _ in batch] + [y for _, _, y in batch if y is not None]
    T = max(x.shape[0] for x in xs)
    X = torch.zeros(len(xs), T, xs[0].shape[1])
    M = torch.zeros(len(xs), T, dtype=torch.bool)
    K = torch.zeros(len(batch), T, dtype=torch.bool)
    for i, x in enumerate(xs):
        X[i, :len(x)], M[i, :len(x)] = x, True
    for i, (_, k, _) in enumerate(batch):
        K[i, :len(k)] = k
    return X, M, K


def seq_weights(corpus):
    """Draw weight of each sequence ∝ its length within 32…256 frames: a sentence holds more windows than a clip,
    a short clip is still drawn."""
    return np.clip(np.array([r[1] for r in corpus.rows], np.float64), 32, 256)


def split_val(corpus, frac):
    """Sequences kept out of training for the loss curve: by a hash of the id, the same every run."""
    import hashlib
    return np.array([int(hashlib.md5(r[3].encode('utf-8')).hexdigest()[:8], 16) / 0xFFFFFFFF < frac
                     for r in corpus.rows])


# ---------------------------------------------------------------- model

class Pretrainer(nn.Module):
    def __init__(self, n_feat, cfg):
        super().__init__()
        dim = cfg['dim']
        self.enc = TR.Net(n_feat, 1, dim, cfg['stages'], cfg['convs'], cfg['kernel'], cfg['heads'], cfg['drop'], 0.0)
        self.mask_token = nn.Parameter(torch.randn(dim) * 0.02)
        self.recon = nn.Sequential(nn.Linear(dim, dim), nn.GELU(), nn.Linear(dim, n_feat))
        self.proj = nn.Sequential(nn.Linear(dim, 256), nn.GELU(), nn.Linear(256, 128))

    def encode(self, x, valid, masked=None):
        e = self.enc
        m = TR._mask(x, valid)
        h = e.stem_norm(e.stem(x))
        if masked is not None:
            h = torch.where(masked[..., None], self.mask_token.to(h.dtype), h)
        h = h * m
        for b in e.blocks:
            h = b(h, valid)
        return e.norm(h)

    def encoder_state(self):
        return {k: v.detach().cpu() for k, v in self.enc.state_dict().items() if not k.startswith('head.')}


def column_info(groups):
    """Per model column: which hand slot it belongs to (-1 = none), the velocity columns, the hand flags."""
    slot, vel, j = [], [], 0
    for g in groups:
        lo, hi = FT.GROUPS[g]
        for c in range(lo, hi):
            if g in ('hands', 'hand_shape', 'hand_vel'):
                slot.append((c - lo) // 63)
            else:
                slot.append(-1)
            if g == 'hand_vel':
                vel.append(j)
            j += 1
    fl = FT.columns(groups).tolist()
    flags = [fl.index(FT.GROUPS['flags'][0]), fl.index(FT.GROUPS['flags'][0] + 1)]   # right, left hand detected
    return torch.tensor(slot), torch.tensor(vel), flags


def masked_loss(model, X, M, K, stats, info):
    """X, M, K: windows, valid frames, masked frames (B×T). → loss, encoder output."""
    mean, std = stats
    slot, vel, flags = info
    Xin = X.clone()
    after = K[:, :-1] & ~K[:, 1:]                               # first visible frame after a span
    Xin[:, 1:, vel] = Xin[:, 1:, vel] * (~after)[..., None].to(X.dtype)
    with torch.autocast(device_type=X.device.type, dtype=torch.float16, enabled=X.device.type == 'cuda'):
        h = model.encode(Xin, M, K)
        pred = model.recon(h)
    tgt = (X - mean) / std
    present = torch.stack([X[..., flags[0]] > 0.5, X[..., flags[1]] > 0.5], -1).to(X.dtype)     # B×T×2
    w = (slot < 0).to(X.dtype) + present[..., :1] * (slot == 0).to(X.dtype) + present[..., 1:] * (slot == 1).to(X.dtype)
    w = w * K[..., None].to(X.dtype)
    err = (pred.float() - tgt) ** 2 * w
    return err.sum() / w.sum().clamp(min=1), h


def nt_xent(z, temp):
    """z: 2B×d, rows i and i+B are two views of one sequence."""
    z = F.normalize(z.float(), dim=1)
    n = z.shape[0] // 2
    sim = z @ z.t() / temp
    sim.fill_diagonal_(float('-inf'))
    target = torch.cat([torch.arange(n, 2 * n), torch.arange(0, n)]).to(z.device)
    return F.cross_entropy(sim, target)


def feature_stats(ds, idx, n=3000, log=print):
    """Per-column mean / std of the model input over n windows (a hand's columns where that hand is seen)."""
    rng = np.random.default_rng(0)
    X = np.concatenate([ds[int(i)][0].numpy() for i in rng.choice(idx, min(n, len(idx)), replace=False)])
    slot, _, flags = column_info(ds.groups)
    slot = slot.numpy()
    mean, std = np.zeros(X.shape[1], np.float32), np.ones(X.shape[1], np.float32)
    for c in range(X.shape[1]):
        v = X[:, c] if slot[c] < 0 else X[X[:, flags[slot[c]]] > 0.5, c]
        if len(v):
            mean[c], std[c] = v.mean(), max(float(v.std()), 1e-2)
    log(f'feature stats over {len(X):,} frames of {min(n, len(idx))} windows')
    return torch.from_numpy(mean), torch.from_numpy(std)


# ---------------------------------------------------------------- training

def fit(cfg, corpus, out_dir, log=print):
    cfg = {**DEFAULTS, **cfg}
    os.makedirs(out_dir, exist_ok=True)
    torch.manual_seed(cfg['seed'])
    np.random.seed(cfg['seed'])
    device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
    groups = cfg['groups']
    n_feat = len(FT.columns(groups))
    pairs = cfg['contrast'] > 0
    is_val = split_val(corpus, cfg['val_frac'])
    tr_idx, va_idx = np.flatnonzero(~is_val), np.flatnonzero(is_val)
    kw = dict(crop=tuple(cfg['crop']), speed=tuple(cfg['speed']), pairs=pairs, mask_ratio=cfg['mask_ratio'],
              span=tuple(cfg['span']))
    ds = WindowDataset(corpus, groups, **kw)
    w = seq_weights(corpus)
    w[is_val] = 0
    sampler = torch.utils.data.WeightedRandomSampler(torch.as_tensor(w), num_samples=cfg['samples'], replacement=True)
    dl = torch.utils.data.DataLoader(ds, batch_size=cfg['batch'], sampler=sampler, num_workers=cfg['workers'],
                                     collate_fn=collate, drop_last=True, persistent_workers=cfg['workers'] > 0,
                                     pin_memory=device.type == 'cuda')
    vds = WindowDataset(corpus, groups, train=False, **kw)
    rng = np.random.default_rng(0)
    vsel = rng.choice(va_idx, min(2048, len(va_idx)), replace=False) if len(va_idx) else va_idx
    vdl = torch.utils.data.DataLoader(torch.utils.data.Subset(vds, vsel.tolist()), batch_size=cfg['batch'],
                                      num_workers=min(2, cfg['workers']), collate_fn=collate)
    stats = feature_stats(ds, tr_idx, log=log)
    stats_d = tuple(s.to(device) for s in stats)
    info = tuple(t.to(device) if isinstance(t, torch.Tensor) else t for t in column_info(groups))
    model = Pretrainer(n_feat, cfg).to(device)
    n_enc = sum(p.numel() for p in model.enc.parameters())
    opt = torch.optim.AdamW(model.parameters(), lr=cfg['lr'], weight_decay=cfg['weight_decay'])
    steps, warm = cfg['epochs'] * len(dl), max(1, cfg['warmup'] * len(dl))
    sched = torch.optim.lr_scheduler.LambdaLR(opt, lambda s: min(1.0, (s + 1) / warm) * 0.5 * (
        1 + math.cos(math.pi * min(1.0, max(0, s - warm) / max(1, steps - warm)))))
    scaler = torch.amp.GradScaler(enabled=device.type == 'cuda')
    src = {}
    for r in corpus.rows:
        src[r[4]] = src.get(r[4], 0) + 1
    log(f'{device} | encoder {n_enc / 1e6:.2f} M params | {n_feat} features | {len(tr_idx)} sequences '
        f'({corpus.n:,} frames; {src}) + {len(va_idx)} for the loss curve | {len(dl)} steps/epoch of {cfg["batch"]} '
        f'windows | mask {cfg["mask"]} (ratio {cfg["mask_ratio"]}, spans {cfg["span"]}) contrast {cfg["contrast"]}')

    def step_loss(X, M, K, train=True):
        X, M, K = X.to(device, non_blocking=True), M.to(device, non_blocking=True), K.to(device, non_blocking=True)
        parts = {}
        loss = torch.zeros((), device=device)
        if cfg['mask'] > 0:
            n = K.shape[0]
            lm, _ = masked_loss(model, X[:n], M[:n], K, stats_d, info)
            loss, parts['mask'] = loss + cfg['mask'] * lm, float(lm.detach())
        if pairs:
            with torch.autocast(device_type=device.type, dtype=torch.float16, enabled=device.type == 'cuda'):
                h = model.encode(X, M)
                m = M[..., None].to(h.dtype)
                z = model.proj((h * m).sum(1) / m.sum(1).clamp(min=1))
            lc = nt_xent(z, cfg['temp'])
            loss, parts['contrast'] = loss + cfg['contrast'] * lc, float(lc.detach())
            if not train:
                with torch.no_grad():
                    zz = F.normalize(z.float(), dim=1)
                    n = zz.shape[0] // 2
                    sim = zz @ zz.t()
                    sim.fill_diagonal_(-2)
                    parts['top1'] = float((sim.argmax(1) == torch.cat([torch.arange(n, 2 * n), torch.arange(n)]).to(device)).float().mean())
        return loss, parts

    history = []
    for ep in range(1, cfg['epochs'] + 1):
        model.train()
        t0, tot, acc = time.time(), 0.0, {}
        for X, M, K in dl:
            loss, parts = step_loss(X, M, K)
            opt.zero_grad(set_to_none=True)
            scaler.scale(loss).backward()
            scaler.unscale_(opt)
            nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            scaler.step(opt)
            scaler.update()
            sched.step()
            tot += float(loss.detach())
            for k, v in parts.items():
                acc[k] = acc.get(k, 0.0) + v
        row = {'epoch': ep, 'lr': opt.param_groups[0]['lr'], 'train_loss': tot / len(dl),
               **{f'train_{k}': v / len(dl) for k, v in acc.items()}}
        model.eval()
        vt, vacc, nb = 0.0, {}, 0
        with torch.no_grad():
            for X, M, K in vdl:                                 # the same windows and masks every epoch
                loss, parts = step_loss(X, M, K, train=False)
                vt, nb = vt + float(loss), nb + 1
                for k, v in parts.items():
                    vacc[k] = vacc.get(k, 0.0) + v
        row.update({'val_loss': vt / max(1, nb), **{f'val_{k}': v / max(1, nb) for k, v in vacc.items()}})
        row['sec'] = time.time() - t0
        history.append(row)
        with open(os.path.join(out_dir, 'history.csv'), 'w', newline='') as f:
            wr = csv.DictWriter(f, fieldnames=list(row))
            wr.writeheader()
            wr.writerows(history)
        log(' '.join(f'{k} {v:.4f}' if isinstance(v, float) else f'{k} {v}' for k, v in row.items() if k != 'lr'))
        save(model, cfg, stats, out_dir, ep)
    return history


def save(model, cfg, stats, out_dir, epoch):
    """best.pt = the encoder (the last epoch: no labels, nothing to choose on) in the layout cfg['init'] reads."""
    ck = {'model': model.encoder_state(), 'vocab': [], 'epoch': epoch, 'kind': 'pretrain',
          'cfg': json.loads(json.dumps(cfg)), 'feature_version': FT.FEATURE_VERSION,
          'stats_mean': stats[0], 'stats_std': stats[1]}
    torch.save(ck, os.path.join(out_dir, 'best.pt'))
    torch.save({'model': model.state_dict(), 'epoch': epoch}, os.path.join(out_dir, 'full.pt'))
