"""
Qəbulun yoxlaması üçün sintetik töhfələr: /qeyd/-in formatında (chevir-qeyd-1, src/qeyd/main.js clipJson) uydurma
nöqtələr, yaxşı və pis yazılar, təhlükəli ZIP-lər, /rey/ və rəy paketinin CSV-ləri, düzəlişlərin JSON-u. Heç bir real
adamın datası yoxdur: hərəkətlər sinusoiddir, kodlar SYN-*, açarlar sabit toxumdan.

  D:/chevir/venv/Scripts/python -I tools/intake/synth.py --out <boş qovluq>
  → <out>/contrib/ (common.py-dakı quruluş) və <out>/expected.json (hər yazının gözlənən nəticəsi, sayğaclar)

Yalnız müvəqqəti qovluğa yazılır; nəticə git-ə düşmür (tools/intake/check.py onu yaradıb silir).
"""
import argparse
import base64
import hashlib
import json
import sys
import zipfile
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))      # -I ilə skriptin qovluğu yolda deyil
from common import FIELDS, FORMAT, load_prompts, prompt_weight, signer_id  # noqa: E402
from gate import upload_id_of  # noqa: E402

PROMPTS, _ = load_prompts()
# POSE_IDX sırası: burun, sol / sağ çiyin, sol / sağ dirsək, sol / sağ bilək, sol / sağ bud (kadrda sağ əl soldadır)
POSE_BASE = np.array([[0.50, 0.30], [0.58, 0.45], [0.42, 0.45], [0.62, 0.60], [0.38, 0.60],
                      [0.63, 0.75], [0.37, 0.75], [0.55, 0.88], [0.45, 0.88]])
HAND_SHAPE = np.random.default_rng(7).uniform(-1, 1, (21, 3)) * [0.04, 0.06, 0.02]
FACE_SHAPE = np.random.default_rng(8).uniform(-1, 1, (102, 2)) * [0.05, 0.07]


def key_of(n):
    """Sabit "iştirakçı açarı" (brauzerdəki kimi 16 bayt base64url)."""
    return base64.urlsafe_b64encode(hashlib.sha256(f'synthetic-key-{n}'.encode()).digest()[:16]).decode().rstrip('=')


def points(seed, T, body=1.0, hands=0.7, left=0.3, face=0.9):
    """Uydurma kadrlar: sağ əl sinusoid boyunca hərəkət edir; body / hands / face kadrların payıdır."""
    rng = np.random.default_rng(seed)
    off = rng.uniform(-0.03, 0.03, 2)
    amp, ph, fr = rng.uniform(0.05, 0.15), rng.uniform(0, 2 * np.pi), rng.uniform(0.5, 1.5)
    k = np.arange(T)
    pose = np.zeros((T, 9, 3))
    pose[:, :, :2] = POSE_BASE + off
    pose[:, :, 2] = -0.1
    pose[:, 6, 0] = 0.40 + off[0] + amp * np.sin(fr * k / 10 + ph)
    pose[:, 6, 1] = 0.55 + off[1] - amp * np.cos(fr * k / 12 + ph)
    pose += rng.normal(0, 0.002, pose.shape)
    hand = np.full((T, 2, 21, 3), np.nan)
    hand[:, 0] = pose[:, 6:7] + HAND_SHAPE + rng.normal(0, 0.002, (T, 21, 3))
    hand[:, 1] = pose[:, 5:6] + HAND_SHAPE * [-1, 1, 1] + rng.normal(0, 0.002, (T, 21, 3))
    hand_world = np.repeat((HAND_SHAPE * 2)[None, None], 2, 1) + rng.normal(0, 0.001, (T, 2, 21, 3))
    nr = round(hands * T)
    a = (T - nr) // 2
    right = np.zeros(T, bool)
    right[a:a + nr] = True
    lft = np.zeros(T, bool)
    lft[a:a + min(nr, round(left * T))] = True
    hand[~right, 0] = np.nan
    hand[~lft, 1] = np.nan
    hand_world[np.isnan(hand)] = np.nan
    pose_world = (pose - pose[:, 7:9].mean(1, keepdims=True)) * [0.8, -0.8, 0.5]
    no_body = np.arange(T) >= round(body * T)
    pose[no_body] = np.nan
    pose_world[no_body] = np.nan
    fc = np.zeros((T, 102, 2))
    fc[:] = pose[:, :1, :2] + FACE_SHAPE
    fc += rng.normal(0, 0.001, fc.shape)
    fc[np.arange(T) >= round(face * T)] = np.nan
    blend = rng.uniform(0, 0.3, (T, 52))
    blend[np.arange(T) >= round(face * T)] = np.nan
    return {'hand': hand.reshape(T, -1), 'hand_world': hand_world.reshape(T, -1), 'pose': pose.reshape(T, -1),
            'face': fc.reshape(T, -1), 'blend': blend, 'pose_world': pose_world.reshape(T, -1)}


def times(seed, T, fps):
    """Kadrların vaxtı (ms), brauzerdəki kimi tam ədəd və ±3 ms titrəyişlə (addım ≥ 27 ms: həmişə artan)."""
    rng = np.random.default_rng(seed + 1000)
    return [int(x) for x in np.round(12 + np.arange(T) * 1000 / fps + rng.uniform(-3, 3, T))]


def page_quality(pts):
    has = lambda a, n=None: float((np.isfinite(a[:, 0]) | (np.isfinite(a[:, n]) if n else False)).mean())  # noqa: E731
    return {'pose': round(has(pts['pose']), 3), 'hands': round(has(pts['hand'], 63), 3), 'face': round(has(pts['face']), 3)}


def clip_json(code, prompt, take, created, pts, t, *, kind=None, split='auto', decimals=5, nan_literal=False,
              short=None, dur=None, size=(1280, 720)):
    """src/qeyd/main.js clipJson-un eyni açarları və sırası; NaN → null, 5 onluq."""
    p = PROMPTS.get(prompt, {'text': '?', 'group': '?', 'kind': kind or 'sign'})
    T = len(t)
    span = t[-1] - t[0]
    j = {'format': FORMAT, 'key': f'{code}/{prompt}/{take}', 'code': code, 'prompt': prompt, 'text': p['text'],
         'group': p['group'], 'kind': kind or p['kind'], 'split': p.get('split') if split == 'auto' else split,
         'take': take, 'hand': 'right', 'camera': 'user', 'created': created, 'size': list(size),
         'fps': round((T - 1) * 1000 / span, 2) if span else 0, 'durationMs': dur or t[-1] + 40,
         'quality': page_quality(pts), 'T': T, 'fields': FIELDS, 't': t}
    for k in FIELDS:
        a = np.round(pts[k].ravel().astype(np.float64), decimals)
        j[k] = [None if np.isnan(x) else float(x) for x in a]
    if short:
        j[short] = j[short][:-1]
    text = json.dumps(j, separators=(',', ':'))
    if nan_literal:
        text = text.replace('null', 'NaN', 1)
    return text.encode()


def consent_json(code, version='qeyd-2', send_video=False):
    return json.dumps({'code': code, 'version': version, 'text': 'Sintetik razılıq mətni (yoxlama üçün).',
                       'video': True, 'sendVideo': send_video, 'at': '2026-12-01T09:00:00.000Z'}).encode()


def write_zip(path, files, store=False):
    """Adlar olduğu kimi yazılır (ZipInfo Windows-da "\\"-i "/" edir: təhlükəli adları yoxlamaq üçün sonradan qoyulur)."""
    path.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(path, 'w') as z:
        for name, data in files:
            zi = zipfile.ZipInfo('x', date_time=(2026, 12, 1, 0, 0, 0))
            zi.filename = name
            zi.compress_type = zipfile.ZIP_STORED if store else zipfile.ZIP_DEFLATED
            zi.external_attr = 0o600 << 16
            z.writestr(zi, data)


class Builder:
    def __init__(self, out: Path):
        self.contrib = out / 'contrib'
        self.expected = {}           # uid → [status, reason, extra]
        self.n = 0

    def upload(self, who, code, prompt, take, *, expect, reason=None, seed=None, fps=30, sec=2.5, pts=None, t=None,
               consent=None, clip=None, created=None, video=False, record_sha=None, status='new', extra_clips=(),
               day='2026-12-01', **kw):
        """Yüklənən yazı: contrib/clips/<gün>/<kod>/<upload_id>.zip + .record.json (+ video)."""
        self.n += 1
        seed = self.n if seed is None else seed
        T = round(sec * fps)
        shape = {k: kw.pop(k) for k in ('body', 'hands', 'face') if k in kw}
        pts = points(seed, T, **shape) if pts is None else pts
        t = times(seed, T, fps) if t is None else t
        created = created or f'2026-12-01T10:{self.n // 60:02d}:{self.n % 60:02d}.000Z'
        key = key_of(who)
        uid = upload_id_of(key, prompt, take, created)
        data = clip or clip_json(code, prompt, take, created, pts, t, **kw)
        files = [('consent.json', consent or consent_json(code, send_video=video)), (f'clips/{prompt}_t{take}.json', data)]
        files += list(extra_clips)
        d = self.contrib / 'clips' / day / code
        zp = d / f'{uid}.zip'
        write_zip(zp, files)
        vid = None
        if video:
            vb = b'\x1aE\xdf\xa3' + hashlib.sha256(uid.encode()).digest() * 64      # WebM başlığı kimi, oxunmur
            (d / f'{uid}.webm').write_bytes(vb)
            vid = {'path': f'contrib/{day}/{code}/{uid}.webm', 'bytes': len(vb), 'sha256': hashlib.sha256(vb).hexdigest(),
                   'type': 'video/webm'}
        zb = zp.read_bytes()
        rec = {'upload_id': uid, 'contributor': key, 'code': code, 'kind': 'clip', 'prompt_id': prompt, 'take': take,
               'recorded': created, 'duration_ms': t[-1] + 40, 'consent_version': 'qeyd-2', 'has_video': bool(video),
               'zip': {'path': f'contrib/{day}/{code}/{uid}.zip', 'bytes': len(zb),
                       'sha256': record_sha or hashlib.sha256(zb).hexdigest()},
               'video': vid, 'status': status, 'created': f'2026-12-01T12:00:{self.n:02d}.000Z'}
        if consent and b'"version": 1' in consent:
            rec['consent_version'] = 1
        (d / f'{uid}.record.json').write_text(json.dumps(rec), encoding='utf-8')
        self.expected[uid] = [expect, reason]
        return uid, pts, t, data

    def handed(self, name, files, expect, store=True):
        """Əldən verilən ZIP: contrib/handed/<ad>.zip; expect = {giriş adı (və ya None = bütün ZIP): (status, səbəb)}."""
        zp = self.contrib / 'handed' / f'{name}.zip'
        if isinstance(files, bytes):
            zp.parent.mkdir(parents=True, exist_ok=True)
            zp.write_bytes(files)
        else:
            write_zip(zp, files, store=store)
        sha = hashlib.sha256(zp.read_bytes()).hexdigest()[:12]
        for stem, exp in expect.items():
            self.expected[f'zip-{sha}' + (f'/{stem}' if stem else '')] = list(exp)


def build(out: Path):
    b = Builder(out)
    A, A2, B, C = 1, 2, 3, 4             # A2: A-nın kodu, başqa brauzer (başqa açar); C: A-nın kodunu seçən başqa adam
    _, a1_pts, a1_t, a1_data = b.upload(A, 'SYN-A', 'n01', 1, expect='passed')
    a1_created = json.loads(a1_data)['created']
    b.upload(A, 'SYN-A', 'n01', 2, expect='passed')                                   # ikinci yazı: sayğac artmır
    l_uid, l_pts, l_t, _ = b.upload(A, 'SYN-A', 'l01', 1, expect='passed', sec=1.5)
    s_uid, *_ = b.upload(A, 'SYN-A', 's01', 1, expect='failed', reason='review', sec=4)   # baxışda rədd olunur
    b.contrib.joinpath('looks.csv').write_text(f'uid,verdict,reason\n{l_uid},ok,\n{s_uid},reject,başqa işarə\n',
                                               encoding='utf-8')
    _, c_pts, c_t, c_data = b.upload(A, 'SYN-A', 'c001', 1, expect='passed', sec=6)    # set C dev
    b.upload(A, 'SYN-A', 'c002', 1, expect='passed', sec=5)                           # set C test, adamı təlimdə var
    b.upload(C, 'SYN-A', 'c004', 1, expect='passed', sec=5)                           # set C test, yalnız test
    b1, b1_pts, b1_t, _ = b.upload(B, 'SYN-B', 'n01', 1, expect='passed')
    b.upload(B, 'SYN-B', 'n04', 1, expect='failed', reason='quality', body=0.6)
    b.upload(B, 'SYN-B', 'n05', 1, expect='failed', reason='quality', hands=0.1)
    b.upload(B, 'SYN-B', 'n06', 1, expect='failed', reason='quality', fps=10)
    b.upload(B, 'SYN-B', 'n07', 1, expect='passed', fps=10, video=True)               # yavaş, amma video var
    b.upload(B, 'SYN-B', 'n08', 1, expect='failed', reason='quality', sec=17)
    b.upload(B, 'SYN-B', 'n09', 1, expect='failed', reason='consent',
             consent=json.dumps({'code': 'SYN-B', 'version': 1, 'text': 'v1', 'video': True,
                                 'at': '2026-11-01T09:00:00.000Z'}).encode())
    b.upload(B, 'SYN-B', 'n10', 1, expect='failed', reason='consent', consent=consent_json('SYN-X'))
    b.upload(B, 'SYN-B', 'n17', 1, expect='failed', reason='sha256', record_sha='0' * 64)
    b.upload(B, 'SYN-B', 'n18', 1, expect='deleted', status='deleted')
    # eyni yazı başqa açarla (yeni brauzer): ZIP-in baytları eyni, upload_id başqa → təkrar
    b.upload(A2, 'SYN-A', 'n01', 1, expect='failed', reason='duplicate', pts=a1_pts, t=a1_t, clip=a1_data,
             created=a1_created)
    # B-nin n01 yazısı 4 onluqla yenidən: demək olar eyni → təkrar
    b.upload(B, 'SYN-B', 'n01', 2, expect='failed', reason='duplicate', pts=b1_pts, t=b1_t, decimals=4)
    # A-nın l01 nöqtələri l02 adı ilə (başqa tapşırıq): eyni nöqtələr → təkrar
    b.upload(B, 'SYN-B', 'l02', 1, expect='failed', reason='duplicate', pts=l_pts, t=l_t)
    b.upload(B, 'SYN-B', 'n99', 1, expect='failed', reason='prompt', kind='sign')
    b.upload(B, 'SYN-B', 'n02', 1, expect='failed', reason='prompt', kind='sign')     # köhnəlmiş tapşırıq
    b.upload(B, 'SYN-B', 'n20', 1, expect='failed', reason='format', nan_literal=True)
    b.upload(B, 'SYN-B', 'n21', 1, expect='failed', reason='format', short='hand')
    b.upload(B, 'SYN-B', 'w01', 1, expect='failed', reason='format', kind='sentence')
    b.upload(B, 'SYN-B', 'w02', 1, expect='failed', reason='format',
             extra_clips=[('clips/w02_t2.json', clip_json('SYN-B', 'w02', 2, '2026-12-01T11:00:00.000Z',
                                                          points(99, 60), times(99, 60, 30)))])

    # əldən verilən ZIP (STORE, qeydsiz): iki yazı və videosu ilə
    h_pts, h_t = points(201, 75), times(201, 75, 30)
    s_pts, s_t = points(202, 120), times(202, 120, 30)
    b.handed('chevir_qeyd_SYN-H', [
        ('consent.json', consent_json('SYN-H')),
        ('clips/n01_t1.json', clip_json('SYN-H', 'n01', 1, '2026-11-30T10:00:00.000Z', h_pts, h_t)),
        ('clips/n01_t1.webm', b'\x1aE\xdf\xa3 not a real video'),
        ('clips/s02_t1.json', clip_json('SYN-H', 's02', 1, '2026-11-30T10:01:00.000Z', s_pts, s_t)),
    ], {'n01_t1': ('passed', None), 's02_t1': ('passed', None)})
    # A-nın c001 yazısı köhnə razılıqla əldən də verilib: razılıq və təkrar
    b.handed('chevir_qeyd_SYN-A_old', [
        ('consent.json', json.dumps({'code': 'SYN-A', 'version': 1, 'text': 'v1', 'video': True,
                                     'at': '2026-11-01T09:00:00.000Z'}).encode()),
        ('clips/c001_t1.json', c_data)], {'c001_t1': ('failed', 'consent')})

    # təhlükəli ZIP-lər: hamısı "zip" səbəbi ilə, heç nə diskə yazılmır
    ok = [('consent.json', consent_json('SYN-Z'))]
    b.handed('traversal', ok + [('../evil.json', b'{}')], {None: ('failed', 'zip')})
    b.handed('absolute', ok + [('/abs.json', b'{}')], {None: ('failed', 'zip')})
    # Windows-da zipfile oxuyanda "\\"-i "/" edir: hər iki halda təhlükəlidir ("\\" və ya "..")
    b.handed('backslash', ok + [('clips\\..\\..\\evil.json', b'{}')], {None: ('failed', 'zip')})
    b.handed('script', ok + [('clips/run.py', b'print(1)')], {None: ('failed', 'zip')})
    import warnings
    with warnings.catch_warnings():
        warnings.simplefilter('ignore')                                                # təkrar ad xəbərdarlığı
        b.handed('dupname', ok + [('clips/n01_t1.json', b'{}'), ('clips/n01_t1.json', b'{}')], {None: ('failed', 'zip')})
    b.handed('bomb', ok + [('clips/n01_t1.json', b' ' * (40 << 20))], {None: ('failed', 'zip')}, store=False)
    b.handed('notzip', b'PK\x03\x04 this is not a zip file' * 10, {None: ('failed', 'zip')})

    # rəylər: /rey/ CSV-si (BOM, CRLF), onun təkrarı, rəy paketi, 22b-nin açarlı sətirləri
    rv = b.contrib / 'reviews'
    rv.mkdir(parents=True)
    cols = 'release,reviewer,item,direction,source,text,signs,answer,comprehension,naturalness,adequacy,fluency,' \
           'correction,comment,plays,seconds,saved'
    rows = ['R1,SYN-R,t01,t2s,azsl,mətn,,cavab,4,3,,,,,2,30,2026-12-01T10:00:00.000Z',
            'R1,SYN-R,t02,t2s,azsl,mətn,,,5,,,,,,1,10,2026-12-01T10:01:00.000Z',
            'R1,SYN-R,s01,s2t,azsl,mətn,A B,,,,4,4,,,1,10,2026-12-01T10:02:00.000Z',
            'R1,SYN-R,s02,s2t,azsl,mətn,A B,,,,9,3,,,1,10,2026-12-01T10:03:00.000Z']
    (rv / 'rey_SYN-R.csv').write_bytes(('\ufeff' + '\r\n'.join([cols, *rows]) + '\r\n').encode())
    (rv / 'rey_SYN-R_again.csv').write_bytes(('\ufeff' + '\r\n'.join([cols, rows[0]]) + '\r\n').encode())
    pcols = 'release,reviewer,section,item,direction,source,text,signs,a,b,answer,comprehension,naturalness,adequacy,' \
            'fluency,correction,comment,plays,seconds,saved'
    prow = ['P1,SYN-N,d5,d5/1,,,x,,a,b,yes,,,,,,,0,5,', 'P1,SYN-N,n8,n8/x|y,,,x,,a,b,unsure,,,,,,,0,5,',
            'P1,SYN-N,literal,literal/X,,,x,,a,,,,,,,,,0,5,', 'P1,SYN-N,v2,t01,t2s,azsl,x,,,,,4,4,,,,,1,9,']
    (rv / 'native_SYN-N.csv').write_bytes(('\ufeff' + '\r\n'.join([pcols, *prow]) + '\r\n').encode())
    (rv / 'pulled.csv').write_text('\n'.join([cols + ',contributor,status',
                                              'R1,SYN-Q,t03,t2s,,,,,5,5,,,,,1,5,,' + key_of(9) + ',pulled',
                                              'R1,SYN-Q,t04,t2s,,,,,5,5,,,,,1,5,,' + key_of(9) + ',deleted']) + '\n',
                                   encoding='utf-8')

    # düzəlişlər: indiki "Yüklə (JSON)" faylı və sessiya 20-nin id-li qeydləri
    cr = b.contrib / 'corrections'
    cr.mkdir(parents=True)
    s = lambda text: {'text': text, 'signs': [], 'conf': 0.5}  # noqa: E731
    recs = [{'t': '2026-12-01T10:00:00Z', 'page': 'danis', 'via': 'alternative', 'shown': s('Mən evə gedirəm'),
             'chosen': s('Mən evdəyəm'), 'alternatives': []},
            {'t': '2026-12-01T10:00:05Z', 'page': 'danis', 'via': 'edit', 'shown': s('Mən evdəyəm'),
             'chosen': s('Mən evdə idim'), 'alternatives': []},
            {'t': '2026-12-01T10:01:00Z', 'page': 'tercume', 'via': 'alternative', 'shown': s('Salam'),
             'chosen': s('Salam'), 'alternatives': []},
            {'t': '2026-12-01T10:02:00Z', 'page': 'tercume', 'via': 'edit', 'shown': s('Necəsən'), 'chosen': s(''),
             'alternatives': []},
            {'t': '2026-12-01T10:03:00Z', 'page': 'tercume', 'via': 'edit', 'shown': s('Sağ ol'),
             'chosen': s('Çox sağ ol'), 'alternatives': []},
            {'t': '2026-12-01T10:04:00Z', 'page': 'danis', 'via': 'edit', 'shown': s('Sağ ol'),
             'chosen': s('Çox sağ ol'), 'alternatives': []}]
    (cr / 'chevir-duzelisler-2026-12-01.json').write_text(json.dumps(
        {'app': 'chevir', 'kind': 'sign-to-text corrections', 'version': 1, 'corrections': recs}), encoding='utf-8')
    (cr / 'session20.json').write_text(json.dumps([
        {'t': '2026-12-02T10:00:00Z', 'sentence_id': 's-1', 'code': 'SYN-T', 'page': 'danis', 'via': 'edit',
         'shown': s('Bu gün'), 'chosen': s('Bu gün gəl')},
        {'t': '2026-12-02T10:00:09Z', 'sentence_id': 's-1', 'code': 'SYN-T', 'page': 'danis', 'via': 'edit',
         'shown': s('Bu gün gəl'), 'chosen': s('Bu gün gəlin')}]), encoding='utf-8')

    # gözlənən sayğaclar: keçən (adam, tapşırıq) cütləri; qeyd yalnız tək işarələr, set C ayrıca (SITE_NUMBERS.md)
    passed = {('A', 'n01'), ('A', 'l01'), ('A', 'c001'), ('A', 'c002'), ('C', 'c004'), ('B', 'n01'),
              ('B', 'n07'), ('H', 'n01'), ('H', 's02')}
    sent = [p for _, p in passed if PROMPTS[p]['kind'] == 'sentence']
    expected = {
        'clips': b.expected,
        'counts': {'qeyd': len(passed) - len(sent), 'rey': 5, 'test': 3,
                   'people': 4 + 3 + 1},    # yazanlar A B C H; rəy SYN-R SYN-N və açarlı SYN-Q; düzəliş SYN-T
        'setc': {'recordings': len(sent), 'dev': sum(PROMPTS[p].get('split') != 'test' for p in sent),
                 'test': sum(PROMPTS[p].get('split') == 'test' for p in sent), 'sentences': len(set(sent)),
                 'words': sum(prompt_weight(PROMPTS[p]) for p in sent), 'people': 2},
        'stores': {'contrib_words': 6, 'contrib_sentences': 1, 'contrib_test': 2},
        'looked_ok': 1,
        'test_in_train': {signer_id(key_of(A), 'SYN-A'): 1, signer_id(key_of(C), 'SYN-A'): 0},
        'secrets': [key_of(i) for i in (A, A2, B, C, 9)] + ['SYN-'],
    }
    (out / 'expected.json').write_text(json.dumps(expected, ensure_ascii=False, indent=1), encoding='utf-8')
    return expected


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', type=Path, required=True)
    args = ap.parse_args()
    if args.out.exists() and any(args.out.iterdir()):
        sys.exit(f'{args.out} boş deyil')
    args.out.mkdir(parents=True, exist_ok=True)
    e = build(args.out)
    print(f"{len(e['clips'])} yazı / ZIP, {args.out / 'contrib'}")
