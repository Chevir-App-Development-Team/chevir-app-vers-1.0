"""
Qəbulun keyfiyyət qapısı (sessiya 22a; docs/UPLOAD.md §4.3 "Check", COMMUNITY.md §4): hər yazı üçün keçdi / keçmədi
və səbəbi. Keçməyən yazı yalnız işarələnir (gate.json), heç nə silinmir.

Yoxlamalar, səbəb kodları ilə (birincisi əsas səbəbdir):
  sha256     ZIP-in heşi qeyddəki ilə eyni deyil
  zip        ZIP təhlükəli və ya oxunmur (safezip.py)
  format     "chevir-qeyd-1" deyil, sahələrin uzunluğu, tipi, vaxtlar, qeydlə uyğunsuzluq
  prompt     tapşırıq siyahıda yoxdur və ya köhnəlib (public/qeyd/prompts.json)
  consent    consent.json yoxdur, versiyası qəbul olunanlardan deyil (standart qeyd-2), kodu yazının kodu deyil
  quality    bədən < 0.8, əllər < 0.3 (səhifənin "Yaxşıdır"-ı), < 15 kadr/s və video yoxdur, növün həddindən uzun
             və ya çox qısa yazı
  duplicate  eyni nöqtələr (bayt-bayt və ya metadatasız) və ya demək olar eyni nöqtələr (eyni tapşırıq, yenidən
             yuvarlaqlaşdırılmış surət): ilk gələn qalır
  review     komandanın baxışı rədd edib (contrib/looks.csv)
< 15 kadr/s, amma video var: keçir, "needs_video" (nöqtələr sonra videodan yenidən çıxarılır, indi çevrilmir).
"""
import base64
import csv
import hashlib
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))      # -I ilə skriptin qovluğu yolda deyil
from common import (CONSENT_VERSIONS, FIELDS, FORMAT, KINDS, RECORD_SUFFIX, VIDEO_SUFFIXES, BadJson,  # noqa: E402
                    parse_time, read_json_file, sha256_file, signer_id, strict_json, valid_code)
from safezip import ClipZip, UnsafeZip  # noqa: E402

MAX_MS = {'sign': 15000, 'sentence': 40000, 'letter': 8000, 'spell': 20000}    # src/qeyd/main.js MAX_MS
MAX_MS_SLACK = 1000      # səhifə həddi keçən kadrda dayanır, yazıcı bir az gec bağlanır
SERVER_MAX_MS = 45000    # UPLOAD.md §5
MIN_FRAMES, MIN_MS = 10, 300
MIN_BODY, MIN_HANDS, MIN_FPS = 0.8, 0.3, 15.0
MAX_FRAMES = 6000        # 45 s × 120 kadr/s ilə də az
MAX_ABS = 100.0          # koordinatlar, metrlər, blendshape-lər bundan çox ola bilməz
MAX_T_MS = 3_600_000
NEAR_MAD = 0.002         # eyni tapşırığın iki yazısı: orta fərq bundan azdırsa eyni yazıdır (MediaPipe titrəyişi ~0.001–0.005)
NEAR_SLIDE = 0.1         # uzunluq fərqi ≤ 10 %: qısası uzununun içində sürüşdürülür
RECORD_LIMIT = 64 << 10
REASONS = ('sha256', 'zip', 'format', 'prompt', 'consent', 'quality', 'duplicate', 'review')
B32 = 'abcdefghijklmnopqrstuvwxyz234567'
UPLOAD_ID_CHARS = set('abcdefghijklmnopqrstuvwxyz0123456789_-')


class ClipError(ValueError):
    def __init__(self, reason, detail):
        super().__init__(detail)
        self.reason, self.detail = reason, detail


def upload_id_of(contributor, prompt, take, recorded):
    """server/src/ids.js clipId: <tapşırıq>-<13 base32 simvol> (açar, tapşırıq, yazı, vaxt heşi)."""
    digest = hashlib.sha256(f'{contributor}\n{prompt}\n{take}\n{recorded}'.encode()).digest()
    return f'{prompt}-{base64.b32encode(digest).decode().lower()[:13]}'


def _numbers(lst, n, field, nulls_ok=True):
    """JSON massivi → float64; yalnız ədəd və null (bool, sətir yox), sonlu, |x| ≤ MAX_ABS."""
    if not isinstance(lst, list) or len(lst) != n:
        raise ClipError('format', f'{field}: {n} ədəd gözlənirdi')
    nulls = 0
    for x in lst:
        tx = type(x)
        if tx is float or tx is int:
            continue
        if x is None and nulls_ok:
            nulls += 1
            continue
        raise ClipError('format', f'{field}: ədəd olmayan dəyər')
    try:
        a = np.array(lst, dtype=np.float64)
    except (OverflowError, ValueError):
        raise ClipError('format', f'{field}: ədəd çox böyükdür') from None
    if int(np.isnan(a).sum()) != nulls or np.isinf(a).any():
        raise ClipError('format', f'{field}: sonsuz və ya NaN')
    if nulls_ok and a.size and np.abs(np.nan_to_num(a)).max() > MAX_ABS:
        raise ClipError('format', f'{field}: |dəyər| > {MAX_ABS}')
    return a


def parse_clip(raw: bytes):
    """Klipin JSON-u (format chevir-qeyd-1, src/qeyd/main.js clipJson) → (meta, t ms, {sahə: T×n float32})."""
    try:
        j = strict_json(raw)
    except BadJson as e:
        raise ClipError('format', str(e)) from None
    if not isinstance(j, dict) or j.get('format') != FORMAT:
        raise ClipError('format', f'format "{FORMAT}" deyil')
    if j.get('fields') != FIELDS:
        raise ClipError('format', 'fields gözlənilən sahələr deyil')
    T = j.get('T')
    if type(T) is not int or not 1 <= T <= MAX_FRAMES:
        raise ClipError('format', f'T 1..{MAX_FRAMES} tam ədəd olmalıdır')
    t = _numbers(j.get('t'), T, 't', nulls_ok=False)
    if t[0] < 0 or t[-1] > MAX_T_MS or (T > 1 and (np.diff(t) <= 0).any()):
        raise ClipError('format', 't artan olmalıdır (0..1 saat)')
    arrays = {k: _numbers(j.get(k), T * n, k).reshape(T, n).astype(np.float32) for k, n in FIELDS.items()}

    # "hand" (iştirakçının seçdiyi əl) faylda yoxdur: clipJson onu eyni adlı nöqtə sahəsi ilə əvəz edir (E48)
    meta = {k: j.get(k) for k in ('code', 'prompt', 'text', 'group', 'kind', 'split', 'take', 'camera',
                                  'created', 'size', 'fps', 'durationMs', 'quality', 'key')}
    if not valid_code(meta['code']):
        raise ClipError('format', 'kod 1–12 hərf, rəqəm, _ və ya - deyil')
    if not isinstance(meta['prompt'], str) or not meta['prompt'] or set(meta['prompt']) - UPLOAD_ID_CHARS:
        raise ClipError('format', 'prompt id düzgün deyil')
    if meta['kind'] not in KINDS or meta['split'] not in (None, 'dev', 'test'):
        raise ClipError('format', 'kind / split tanınmır')
    if type(meta['take']) is not int or not 1 <= meta['take'] <= 9999:
        raise ClipError('format', 'take 1..9999 olmalıdır')
    if meta['camera'] not in ('user', 'environment'):
        raise ClipError('format', 'camera tanınmır')
    if parse_time(meta['created']) is None:
        raise ClipError('format', 'created ISO vaxtı deyil')
    size = meta['size']
    if (not isinstance(size, list) or len(size) != 2 or any(type(x) is not int or not 1 <= x <= 10000 for x in size)):
        raise ClipError('format', 'size [en, hündürlük] olmalıdır')
    if type(meta['durationMs']) not in (int, float) or not 0 <= meta['durationMs'] <= MAX_T_MS:
        raise ClipError('format', 'durationMs düzgün deyil')
    if meta['key'] != f"{meta['code']}/{meta['prompt']}/{meta['take']}":
        raise ClipError('format', 'key kod / tapşırıq / yazı ilə uyğun deyil')
    q = meta['quality'] if isinstance(meta['quality'], dict) else {}
    meta['quality'] = {k: q[k] for k in ('pose', 'hands', 'face') if type(q.get(k)) in (int, float)}
    return meta, t, arrays


def measure(t, arrays, duration_ms):
    """Səhifənin öz ölçüləri (src/qeyd/main.js stopRecording): kadrların payı, kadr/s, müddət."""
    T = len(t)
    hand = arrays['hand']
    span = float(t[-1] - t[0])
    return {
        'T': T,
        'body': round(float(np.isfinite(arrays['pose'][:, 0]).mean()), 3),
        'hands': round(float((np.isfinite(hand[:, 0]) | np.isfinite(hand[:, 63])).mean()), 3),
        'face': round(float(np.isfinite(arrays['face'][:, 0]).mean()), 3),
        'fps': round((T - 1) * 1000.0 / span, 2) if span > 0 else 0.0,
        'duration_ms': round(max(float(duration_ms), span)),
        'max_gap_ms': round(float(np.diff(t).max()), 1) if T > 1 else 0.0,
    }


def quality_problems(m, kind, has_video):
    out = []
    if m['body'] < MIN_BODY:
        out.append(f"bədən {m['body']:.2f} < {MIN_BODY}")
    if m['hands'] < MIN_HANDS:
        out.append(f"əllər {m['hands']:.2f} < {MIN_HANDS}")
    if m['fps'] < MIN_FPS and not has_video:
        out.append(f"{m['fps']} kadr/s < {MIN_FPS:g}, video yoxdur")
    limit = min(MAX_MS[kind] + MAX_MS_SLACK, SERVER_MAX_MS)
    if m['duration_ms'] > limit:
        out.append(f"müddət {m['duration_ms']} ms > {limit} ({kind})")
    if m['T'] < MIN_FRAMES or m['duration_ms'] < MIN_MS:
        out.append(f"çox qısadır ({m['T']} kadr, {m['duration_ms']} ms)")
    return out


def consent_problems(consent, code, record, accepted):
    out = []
    if not isinstance(consent, dict):
        return ['consent.json yoxdur və ya oxunmur']
    v = consent.get('version')
    # bugünkü /qeyd/ versiyanı ədəd yazır (1): --consent qeyd-2,1 onu da qəbul edə bilər
    if type(v) not in (str, int) or str(v) not in accepted:
        out.append(f"razılığın versiyası {v!r} qəbul olunmur ({', '.join(accepted)})")
    if consent.get('code') != code:
        out.append('razılığın kodu yazının kodu deyil')
    if parse_time(consent.get('at')) is None:
        out.append('razılığın vaxtı yoxdur')
    if not isinstance(consent.get('text'), str) or not consent['text'].strip():
        out.append('razılığın mətni yoxdur')
    if record is not None and record.get('consent_version') != v:
        out.append('qeyddəki razılıq versiyası ZIP-dəkindən fərqlidir')
    return out


def read_record(path: Path, zip_path: Path):
    """22b-nin yazdığı qeyd (Firestore uploads/{id}): yoxlanmış dict; səhv → ClipError."""
    if not path.exists():
        raise ClipError('format', 'yanında .record.json yoxdur')
    try:
        rec = read_json_file(path, RECORD_LIMIT)
    except (BadJson, OSError) as e:
        raise ClipError('format', f'qeyd oxunmadı: {e}') from None
    if not isinstance(rec, dict):
        raise ClipError('format', 'qeyd obyekt deyil')
    if rec.get('upload_id') != zip_path.stem:
        raise ClipError('format', 'qeydin upload_id-si faylın adı deyil')
    if rec.get('kind', 'clip') != 'clip':
        raise ClipError('format', f"qeydin növü {rec.get('kind')!r} (yalnız clip yoxlanır)")
    if not isinstance(rec.get('contributor'), str) or not 8 <= len(rec['contributor']) <= 64:
        raise ClipError('format', 'qeyddə iştirakçı açarı yoxdur')
    if not isinstance(rec.get('zip'), dict) or not isinstance(rec['zip'].get('sha256'), str):
        raise ClipError('format', 'qeyddə zip.sha256 yoxdur')
    if upload_id_of(rec['contributor'], rec.get('prompt_id'), rec.get('take'), rec.get('recorded')) != rec['upload_id']:
        raise ClipError('format', 'upload_id qeydin sahələrindən alınmır')
    return rec


def video_of(zip_path: Path, rec, notes):
    """Göndərilən video yanındadırsa və heşi qeyddəki ilədirsə True."""
    if not rec.get('has_video') or not isinstance(rec.get('video'), dict):
        return False
    for suf in VIDEO_SUFFIXES:
        p = zip_path.with_suffix(suf)
        if p.exists():
            if rec['video'].get('sha256') not in (None, sha256_file(p)):
                notes.append('videonun heşi qeyddəki ilə eyni deyil: video sayılmır')
                return False
            return True
    notes.append('qeyddə video var, faylı yoxdur')
    return False


def _result(base, **kw):
    r = {'uid': None, 'zip': base['zip'], 'entry': None, 'source': base['source'], 'upload_id': base.get('upload_id'),
         'code': None, 'signer': None, 'prompt': None, 'kind': None, 'split': None, 'take': None, 'created': None,
         'received': None,
         'status': 'failed', 'reason': None, 'details': [], 'notes': [], 'metrics': None, 'declared': None,
         'video': False, 'needs_video': False, 'duplicate_of': None, 'content_sha': None, 'bytes_sha': None,
         'consent_version': None, 'looked': None}
    r.update(kw)
    return r


def check_zip(path: Path, rel: str, source: str, prompts, retired, accepted):
    """Bir ZIP → yazıların nəticələri (hələ təkrarsız) və hər keçən yazının nöqtələri {uid: (t, arrays, meta)}."""
    base = {'zip': rel, 'source': source}
    zip_sha = sha256_file(path)
    rec = None
    if source == 'upload':
        base['upload_id'] = path.stem
        try:
            rec = read_record(path.with_name(path.stem + RECORD_SUFFIX), path)
        except ClipError as e:
            return [_result(base, uid=path.stem, reason=e.reason, details=[e.detail])], {}
        if rec.get('status') == 'deleted':
            return [_result(base, uid=path.stem, status='deleted', code=rec.get('code'))], {}
        if rec['zip']['sha256'] != zip_sha:
            return [_result(base, uid=path.stem, reason='sha256', details=['ZIP-in heşi qeyddəki ilə eyni deyil'])], {}
    zuid = path.stem if rec else f'zip-{zip_sha[:12]}'
    try:
        z = ClipZip(path)
    except UnsafeZip as e:
        return [_result(base, uid=zuid, reason='zip', details=[str(e)])], {}
    results, data = [], {}
    with z:
        try:
            cb = z.consent_bytes()
        except UnsafeZip as e:
            return [_result(base, uid=zuid, reason='zip', details=[str(e)])], {}
        try:
            consent = strict_json(cb) if cb is not None else None
        except BadJson:
            consent = None
        stems = sorted(z.clips)
        if not stems or (rec and len(stems) != 1):
            return [_result(base, uid=zuid, reason='format', details=[f'{len(stems)} yazı (yüklənən ZIP-də 1 olmalıdır)'
                                                                       if rec else 'ZIP-də yazı yoxdur'])], {}
        for stem in stems:
            uid = path.stem if rec else f'{zuid}/{stem}'
            r = _result(base, uid=uid, entry=f'clips/{stem}.json')
            results.append(r)
            try:
                raw = z.clip_bytes(stem)
            except UnsafeZip as e:
                r.update(reason='zip', details=[str(e)])
                continue
            r['bytes_sha'] = hashlib.sha256(raw).hexdigest()
            try:
                meta, t, arrays = parse_clip(raw)
                if stem != f"{meta['prompt']}_t{meta['take']}":
                    raise ClipError('format', 'faylın adı tapşırıq / yazı ilə uyğun deyil')
                if rec and (rec.get('code') != meta['code'] or rec.get('prompt_id') != meta['prompt']
                            or rec.get('take') != meta['take'] or rec.get('recorded') != meta['created']):
                    raise ClipError('format', 'qeyd (kod, tapşırıq, yazı, vaxt) ZIP-dəki yazı ilə uyğun deyil')
            except ClipError as e:
                r.update(reason=e.reason, details=[e.detail])
                continue
            r.update(code=meta['code'], prompt=meta['prompt'], take=meta['take'], created=meta['created'],
                     received=rec.get('created') if rec and isinstance(rec.get('created'), str) else None,
                     signer=signer_id(rec['contributor'] if rec else None, meta['code']),
                     declared=meta['quality'], consent_version=consent.get('version') if isinstance(consent, dict) else None)
            h = hashlib.sha256(t.tobytes())
            for k in FIELDS:
                h.update(np.nan_to_num(arrays[k], nan=-999.0).tobytes())
            r['content_sha'] = h.hexdigest()
            problems = {}
            p = prompts.get(meta['prompt'])
            if p is None:
                problems['prompt'] = ['köhnəlmiş tapşırıq' if meta['prompt'] in retired else 'tapşırıq siyahıda yoxdur']
                kind, split = meta['kind'], meta['split']
            else:
                kind = p['kind']
                # test: tapşırıq və ya yazının özü test deyirsə (set C-nin test yarısı heç vaxt təlimə düşmür)
                split = 'test' if 'test' in (p.get('split'), meta['split']) else p.get('split')
                if meta['kind'] != kind:
                    problems['format'] = [f"növ {meta['kind']}, tapşırığın növü {kind}"]
                if meta['split'] != p.get('split'):
                    r['notes'].append(f"split {meta['split']}, tapşırıqda {p.get('split')}: {split} sayılır")
            r.update(kind=kind, split=split)
            cp = consent_problems(consent, meta['code'], rec, accepted)
            if cp:
                problems['consent'] = cp
            r['video'] = video_of(path, rec, r['notes']) if rec else stem in z.videos
            m = measure(t, arrays, meta['durationMs'])
            r['metrics'] = m
            qp = quality_problems(m, kind, r['video'])
            if qp:
                problems['quality'] = qp
            for k, v in meta['quality'].items():
                if abs(v - m['body' if k == 'pose' else k]) > 0.02:
                    r['notes'].append(f'səhifənin {k} payı {v}, nöqtələrdən {m["body" if k == "pose" else k]}')
            if m['max_gap_ms'] > 500:
                r['notes'].append(f"kadrlar arası ən uzun fasilə {m['max_gap_ms']} ms")
            if problems:
                first = next(k for k in REASONS if k in problems)
                r.update(reason=first, details=[d for k in REASONS for d in problems.get(k, [])])
                continue
            r['status'] = 'passed'
            r['needs_video'] = m['fps'] < MIN_FPS
            data[uid] = (t, arrays, {**meta, 'kind': kind, 'split': split, 'text': p['text'], 'group': p['group'],
                                     'letter': p.get('letter', ''), 'video': r['video']})
    return results, data


def _xy(arrays):
    """Yaxın təkrar üçün: pozanın 9 və əllərin 42 nöqtəsinin x, y-i (T × 102)."""
    pose = arrays['pose'].reshape(-1, 9, 3)[:, :, :2].reshape(-1, 18)
    hand = arrays['hand'].reshape(-1, 42, 3)[:, :, :2].reshape(-1, 84)
    return np.concatenate([pose, hand], 1)


def near_same(a, b):
    """İki yazının nöqtələri: qısası uzununun içində sürüşdürülür, ən kiçik orta mütləq fərq ≤ NEAR_MAD-dırsa eynidir."""
    if len(a) > len(b):
        a, b = b, a
    if len(b) - len(a) > max(3, NEAR_SLIDE * len(b)):
        return False
    with np.errstate(all='ignore'):
        if not abs(np.nanmean(a) - np.nanmean(b)) <= 5 * NEAR_MAD:      # ucuz ilkin süzgəc (NaN da "yox" deməkdir)
            return False
    best = np.inf
    for off in range(len(b) - len(a) + 1):
        d = np.abs(a - b[off:off + len(a)])
        ok = np.isfinite(d)
        if ok.sum() < 0.5 * min(np.isfinite(a).sum(), np.isfinite(b).sum()) or not ok.any():
            continue
        best = min(best, float(d[ok].mean()))
    return best <= NEAR_MAD


def mark_duplicates(results, data):
    """Təkrarlar: keçən ilk surət qalır (yazılma vaxtı, sonra yüklənən, sonra serverə ilk gələn, sonra yol). Eyni
    baytlar, eyni nöqtələr (başqa kod və ya tapşırıqla da) və eyni tapşırığın demək olar eyni nöqtələri. Başqa
    səbəbdən keçməyən surət (məs. köhnə razılıqla əldən verilən) sonrakı düzgün surətin yolunu bağlamır."""
    order = sorted((r for r in results if r['content_sha']),
                   key=lambda r: (r['created'] or '', r['source'] != 'upload', r['received'] or '', r['zip'],
                                  r['entry'] or ''))
    by_bytes, by_content, kept = {}, {}, {}
    for r in order:
        twin = by_bytes.get(r['bytes_sha']) or by_content.get(r['content_sha'])
        near = False
        xy = _xy(data[r['uid']][1]) if r['uid'] in data else None
        if twin is None and xy is not None:
            twin = next((u for u, other in kept.get(r['prompt'], []) if near_same(xy, other)), None)
            near = twin is not None
        if twin is not None:
            detail = f"{'demək olar eyni' if near else 'eyni'} nöqtələr: {twin}"
            if r['status'] == 'passed':
                r.update(status='failed', reason='duplicate', details=[detail], needs_video=False)
                data.pop(r['uid'], None)
            else:
                r['details'].append(detail)
            r['duplicate_of'] = twin
        elif r['status'] == 'passed':
            by_bytes[r['bytes_sha']] = by_content[r['content_sha']] = r['uid']
            kept.setdefault(r['prompt'], []).append((r['uid'], xy))


def read_looks(path: Path):
    """contrib/looks.csv: uid, verdict (ok | reject), reason — komandanın baxışı (COMMUNITY.md §4)."""
    if not path.exists():
        return {}
    with open(path, newline='', encoding='utf-8-sig') as f:
        return {r['uid'].strip(): (r.get('verdict', '').strip().lower(), (r.get('reason') or '').strip())
                for r in csv.DictReader(f) if r.get('uid')}


def apply_looks(results, data, looks):
    for r in results:
        if r['uid'] not in looks or r['status'] == 'deleted':
            continue
        verdict, why = looks[r['uid']]
        if verdict == 'reject':
            r['looked'] = 'reject'
            if r['status'] == 'passed':
                r.update(status='failed', reason='review', details=[why or 'baxışda rədd olundu'], needs_video=False)
                data.pop(r['uid'], None)
        elif verdict == 'ok':
            r['looked'] = 'ok'


def zips_of(contrib: Path):
    """(yol, nisbi yol, mənbə): contrib/clips/** yüklənənlər, contrib/handed/** əldən verilənlər."""
    out = []
    for sub, source in (('clips', 'upload'), ('handed', 'handed')):
        d = contrib / sub
        if d.is_dir():
            out += [(p, p.relative_to(contrib).as_posix(), source) for p in sorted(d.rglob('*.zip')) if p.is_file()]
    return out


def run_gate(contrib: Path, prompts, retired, accepted=CONSENT_VERSIONS, log=print):
    """Bütün ZIP-lər → (nəticələr, keçənlərin nöqtələri)."""
    results, data = [], {}
    for path, rel, source in zips_of(contrib):
        res, d = check_zip(path, rel, source, prompts, retired, tuple(accepted))
        results += res
        data.update(d)
    mark_duplicates(results, data)
    apply_looks(results, data, read_looks(contrib / 'looks.csv'))
    n = {s: sum(r['status'] == s for r in results) for s in ('passed', 'failed', 'deleted')}
    log(f"qapı: {len(results)} yazı, {n['passed']} keçdi, {n['failed']} keçmədi, {n['deleted']} silinib")
    return results, data
