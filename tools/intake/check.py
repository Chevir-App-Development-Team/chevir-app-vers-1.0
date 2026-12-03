"""
Qəbulun yoxlaması sintetik töhfələrlə (synth.py): qapının hər yazıya verdiyi nəticə və səbəb, təhlükəli ZIP-lər,
təkrarlar, landmark anbarı (LandmarkStore və features.preprocess onu oxuyur), sayğaclar, report.json-un məxfiliyi və
tools/build_site_stats.mjs --intake. Hər şey müvəqqəti qovluqda olur və sonda silinir.

  D:/chevir/venv/Scripts/python -I tools/intake/check.py [--keep]
"""
import argparse
import csv
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))                                   # -I ilə skriptin qovluğu yolda deyil
from common import ROOT, STORES  # noqa: E402
import synth  # noqa: E402

FAILS = []


def ok(cond, what):
    print(f"  {'ok ' if cond else 'XƏTA'} {what}")
    if not cond:
        FAILS.append(what)


def intake(*args):
    return subprocess.run([sys.executable, '-I', str(HERE / 'intake.py'), *map(str, args)],
                          capture_output=True, text=True, encoding='utf-8', errors='replace')


def check_gate(out, exp):
    gate = json.loads((out / 'gate.json').read_text(encoding='utf-8'))['clips']
    got = {r['uid']: r for r in gate}
    print('qapı:')
    ok(set(got) == set(exp['clips']), f'{len(exp["clips"])} gözlənən yazı və ZIP, {len(got)} nəticə'
       + ('' if set(got) == set(exp['clips']) else f' (artıq {sorted(set(got) - set(exp["clips"]))}, '
                                                   f'əskik {sorted(set(exp["clips"]) - set(got))})'))
    for uid, (status, reason) in exp['clips'].items():
        r = got.get(uid)
        if r is None:
            continue
        good = r['status'] == status and r['reason'] == reason
        if not good or status != 'passed':
            ok(good, f"{uid}: {r['status']} {r['reason'] or ''} {'; '.join(r['details'])[:90]}".rstrip())
    passed = [r for r in gate if r['status'] == 'passed']
    ok(sum(r['status'] == 'passed' for r in gate) == sum(s == 'passed' for s, _ in exp['clips'].values()),
       f'{len(passed)} yazı keçdi')
    slow = [r for r in passed if r['needs_video']]
    ok(len(slow) == 1 and slow[0]['prompt'] == 'n07', 'yavaş, videolu yazı keçir, nöqtələri çevrilmir (needs_video)')
    near = [r for r in gate if r['reason'] == 'duplicate' and 'demək olar' in ' '.join(r['details'])]
    ok(len(near) == 1, '4 onluqla yenidən yazılan surət "demək olar eyni" tapılır')
    text = (out / 'gate.json').read_text(encoding='utf-8')
    ok(not any(k in text for k in exp['secrets'][:-1]), 'gate.json-da iştirakçı açarı yoxdur (yalnız hash)')


def check_stores(lm, exp):
    print('landmark anbarı:')
    sys.path.insert(0, str(ROOT / 'ml'))
    from azsl import features as FT, landmarks as LM
    test_prompts = {p for p, q in synth.PROMPTS.items() if q.get('split') == 'test'}
    for name, n in exp['stores'].items():
        d = lm / name
        rows = list(csv.DictReader(open(d / 'manifest.csv', encoding='utf-8'))) if (d / 'manifest.csv').exists() else []
        ok(len(rows) == n, f'{name}: {len(rows)} yazı (gözlənən {n})')
        text = (d / 'manifest.csv').read_text(encoding='utf-8') if rows else ''
        ok(not any(s in text for s in exp['secrets']), f'{name}: manifest-də kod və açar yoxdur')
        for part in sorted(d.glob('part-*.npz')):
            with np.load(part, allow_pickle=False) as z:
                ids, offs = list(z['ids']), z['offsets']
                shapes = all(z[k].shape[1:] == s and z[k].dtype == np.float16 for k, s in LM.FIELDS.items())
                ok(shapes and offs[-1] == z['hand'].shape[0], f'{name}/{part.name}: sahələr landmarks.FIELDS, float16')
            mine = [r for r in rows if r['part'] == part.name]
            ok([r['id'] for r in mine] == ids, f'{name}/{part.name}: id-lər manifest-dəki kimi')
        splits = {r['split'] for r in rows}
        want = {'contrib_words': {'train'}, 'contrib_sentences': {'dev'}, 'contrib_test': {'test'}}[name]
        ok(not rows or splits == want, f'{name}: split {sorted(splits)}')
        if name != 'contrib_test':
            ok(not any(r['prompt'] in test_prompts for r in rows), f'{name}: set C-nin test cümləsi yoxdur')
        else:
            ok({r['user']: int(r['in_train']) for r in rows} == exp['test_in_train'],
               'contrib_test: in_train adamın təlim yazısı olub-olmamasını göstərir')
        ok(all(float(r['fps']) == 30.0 and r['user'][:2] in ('c-', 'h-') for r in rows), f'{name}: 30 kadr/s, yeni id-lər')
    try:
        import pandas  # noqa: F401
    except ImportError:
        print('  (pandas yoxdur: LandmarkStore yoxlaması keçildi; D:/chevir/venv ilə işlədin)')
        return
    from azsl.store import LandmarkStore
    dirs = [str(lm / n) for n in STORES.values() if (lm / n / 'manifest.csv').exists()]
    if not dirs:
        ok(False, 'LandmarkStore: anbar boşdur')
        return
    st = LandmarkStore(dirs)
    good = True
    for item in st.manifest['id']:
        r = st.index.loc[item]
        x = FT.preprocess(FT.reduce(st.get(item)), float(r['width']) / float(r['height']))
        good &= x.shape[1] == FT.N_FEAT and bool(np.isfinite(x).all())
    ok(good, f'LandmarkStore + features.preprocess {len(st)} yazını oxuyur ({FT.N_FEAT} əlamət, sonlu)')


def check_refill():
    print('30 kadr/s-ə köçürmə:')
    from convert import refill
    a = {'x': np.array([[0.0], [1.0], [np.nan], [3.0]], np.float32)}
    out = refill(a, [0, 100, 150, 200])['x'][:, 0]
    # continuous.refill kimi: aralığın bir ucu NaN-dırsa nəticə NaN (100 ms-dəki nöqtə də, növbəti kadr yoxdur)
    ok(len(out) == 7 and np.allclose(out[:3], [0.0, 1 / 3, 2 / 3], atol=1e-6) and np.isnan(out[3:]).all(),
       'vaxtlarla xətti, NaN-ın yanı NaN (continuous.refill kimi)')


def main():
    sys.stdout.reconfigure(encoding='utf-8', line_buffering=True)
    ap = argparse.ArgumentParser()
    ap.add_argument('--keep', action='store_true', help='müvəqqəti qovluğu silmə')
    args = ap.parse_args()
    tmp = Path(tempfile.mkdtemp(prefix='chevir-intake-check-'))
    try:
        exp = synth.build(tmp)
        out, lm = tmp / 'out', tmp / 'landmarks'
        p = intake('--contrib', tmp / 'contrib', '--out', out, '--landmarks', lm, '--date', '2026-12-03')
        if p.returncode:
            print(p.stdout, p.stderr)
            sys.exit('intake.py işləmədi')
        check_gate(out, exp)
        check_stores(lm, exp)
        check_refill()

        print('sayğaclar:')
        rep = json.loads((out / 'report.json').read_text(encoding='utf-8'))
        for k in ('qeyd', 'rey', 'test', 'people'):
            ok(rep[k] == exp['counts'][k], f'{k} {rep[k]} (gözlənən {exp["counts"][k]})')
        ok(rep['qeyd_parts']['signs'] == exp['counts']['qeyd_signs'], f"tək işarələr {rep['qeyd_parts']['signs']}")
        ok(rep['clips']['looked_ok'] == exp['looked_ok'], 'looks.csv: baxışda təsdiq sayılır, rədd keçməyə çevrilir')
        text = (out / 'report.json').read_text(encoding='utf-8')
        ok(not any(s in text for s in exp['secrets']), 'report.json-da kod və açar yoxdur')
        p2 = intake('--contrib', tmp / 'contrib', '--out', tmp / 'out2', '--no-convert', '--qeyd', 'signs')
        rep2 = json.loads((tmp / 'out2' / 'report.json').read_text(encoding='utf-8')) if not p2.returncode else {}
        ok(rep2.get('qeyd') == exp['counts']['qeyd_signs'], '--qeyd signs: yalnız tək işarələr')
        p6 = intake('--contrib', tmp / 'contrib', '--out', tmp / 'out6', '--no-convert', '--consent', 'qeyd-2,1')
        g6 = json.loads((tmp / 'out6' / 'gate.json').read_text(encoding='utf-8'))['clips'] if not p6.returncode else []
        old = {r['prompt']: (r['status'], r['reason']) for r in g6 if r['consent_version'] == 1}
        ok(old == {'n09': ('passed', None), 'c001': ('failed', 'duplicate')},
           '--consent qeyd-2,1: köhnə razılıq qəbul olunur, əldən verilən surət yenə təkrardır')

        print('təkrar işə salınma və qorunma:')
        p3 = intake('--contrib', tmp / 'contrib', '--out', tmp / 'out3', '--landmarks', lm, '--date', '2026-12-03')
        ok(p3.returncode == 0 and (out / 'report.json').read_text(encoding='utf-8')
           == (tmp / 'out3' / 'report.json').read_text(encoding='utf-8'), 'eyni giriş → eyni hesabat, anbar yenidən qurulur')
        foreign = tmp / 'lm_foreign' / 'contrib_words'
        foreign.mkdir(parents=True)
        (foreign / 'keep.txt').write_text('başqasının faylı', encoding='utf-8')
        p4 = intake('--contrib', tmp / 'contrib', '--out', tmp / 'out4', '--landmarks', tmp / 'lm_foreign')
        ok(p4.returncode != 0 and (foreign / 'keep.txt').exists(), 'nişansız anbar qovluğu silinmir')
        p5 = intake('--contrib', tmp / 'contrib', '--out', ROOT / 'tmp_intake_out', '--no-convert')
        ok(p5.returncode != 0 and not (ROOT / 'tmp_intake_out').exists(), 'repo-nun içinə yazmır')
        ok(not any(tmp.rglob('evil.json')) and not (tmp.parent / 'evil.json').exists() and not (ROOT / 'evil.json').exists(),
           'təhlükəli adlar heç yerə yazılmayıb')

        print('sayt (build_site_stats.mjs --intake):')
        node = shutil.which('node')
        if node:
            r = subprocess.run([node, str(ROOT / 'tools' / 'build_site_stats.mjs'), '--intake', str(out / 'report.json'),
                                '--out', str(tmp / 'stats.json'), '--date', '2026-12-03'], capture_output=True, text=True,
                               encoding='utf-8', cwd=ROOT)
            stats = json.loads((tmp / 'stats.json').read_text(encoding='utf-8')) if not r.returncode else {}
            cur = json.loads((ROOT / 'public' / 'stats.json').read_text(encoding='utf-8'))
            ok(stats and all(stats['community'][k]['value'] == rep[k] for k in ('qeyd', 'rey', 'test'))
               and stats['people'] == rep['people'], 'hesabat stats.json-un dəyərlərinə düşür')
            ok(stats and all(stats['community'][k]['target'] == cur['community'][k]['target'] for k in cur['community']),
               'hədəflər dəyişmir')
        else:
            print('  (node yoxdur: keçildi)')
    finally:
        if args.keep:
            print(f'qovluq saxlanıldı: {tmp}')
        else:
            shutil.rmtree(tmp, ignore_errors=True)
    print(f"\n{'HAMISI KEÇDİ' if not FAILS else f'{len(FAILS)} XƏTA'}")
    sys.exit(1 if FAILS else 0)


if __name__ == '__main__':
    main()
