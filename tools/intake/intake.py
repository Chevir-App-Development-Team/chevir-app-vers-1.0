"""
Qəbul, oflayn hissə (sessiya 22a): contrib/-dəki yazılar → keyfiyyət qapısı → təlimin landmark anbarı → sayğaclar.

  D:/chevir/venv/Scripts/python -I tools/intake/intake.py [--contrib D:/chevir/contrib] [--out D:/chevir/intake/<tarix>]
      [--landmarks D:/chevir/landmarks] [--consent qeyd-2] [--qeyd community|signs] [--no-convert] [--date YYYY-MM-DD]
  → <out>/gate.json, gate.csv   hər yazının nəticəsi (keçdi / keçmədi, səbəb, ölçülər); kodlar var, git-ə düşmür
    <out>/report.json           {"qeyd", "rey", "test", "people"} və izahı, yalnız saylar:
                                node tools/build_site_stats.mjs --intake <out>/report.json
    <landmarks>/contrib_words, contrib_sentences, contrib_test   (convert.py; hər dəfə yenidən qurulur)

Qovluqlar common.py-da; ZIP-lər etibarsızdır (safezip.py), heç nə silinmir: keçməyən yazı yalnız gate.json-da
işarələnir, 22b-nin pull-u bu nəticəni Firestore-a (passed / failed + reason) yazacaq. Qaydalar: gate.py, counts.py.
Sintetik yoxlama: tools/intake/check.py.
"""
import argparse
import csv
import json
import sys
from datetime import date as Date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))      # -I ilə skriptin qovluğu yolda deyil
from common import CONSENT_VERSIONS, DATA, PROMPTS, ROOT, load_prompts  # noqa: E402
from counts import build_report  # noqa: E402
from gate import run_gate  # noqa: E402

CSV_COLS = ['uid', 'status', 'reason', 'details', 'prompt', 'kind', 'split', 'code', 'signer', 'take', 'created',
            'body', 'hands', 'face', 'fps', 'duration_ms', 'T', 'video', 'needs_video', 'duplicate_of', 'looked',
            'consent_version', 'source', 'zip', 'entry', 'notes']


def inside_repo(p: Path) -> bool:
    try:
        p.resolve().relative_to(ROOT)
        return True
    except ValueError:
        return False


def write_gate(results, out: Path, consent):
    clean = [{k: v for k, v in r.items() if k not in ('bytes_sha',)} for r in results]
    (out / 'gate.json').write_text(json.dumps({'format': 'chevir-intake-gate-1', 'consent_versions': list(consent),
                                               'clips': clean}, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    with open(out / 'gate.csv', 'w', newline='', encoding='utf-8-sig') as f:
        w = csv.DictWriter(f, CSV_COLS, lineterminator='\n')
        w.writeheader()
        for r in results:
            m = r['metrics'] or {}
            w.writerow({**{k: r.get(k) for k in CSV_COLS if k in r}, **{k: m.get(k) for k in
                        ('body', 'hands', 'face', 'fps', 'duration_ms', 'T')},
                        'details': '; '.join(r['details']), 'notes': '; '.join(r['notes'])})


def main(argv=None):
    sys.stdout.reconfigure(encoding='utf-8', line_buffering=True)
    sys.stderr.reconfigure(encoding='utf-8')
    ap = argparse.ArgumentParser(description='Qəbulun oflayn hissəsi (sessiya 22a)')
    ap.add_argument('--contrib', type=Path, default=DATA / 'contrib')
    ap.add_argument('--out', type=Path)
    ap.add_argument('--landmarks', type=Path, default=DATA / 'landmarks')
    ap.add_argument('--prompts', type=Path, default=PROMPTS)
    ap.add_argument('--consent', default=','.join(CONSENT_VERSIONS), help='qəbul olunan razılıq versiyaları, vergüllə')
    ap.add_argument('--qeyd', choices=['community', 'signs'], default='community',
                    help='community: COMMUNITY.md §4 (cümlə sözləri ilə); signs: yalnız tək işarələr (SITE_NUMBERS.md)')
    ap.add_argument('--no-convert', action='store_true', help='landmark anbarını qurma')
    ap.add_argument('--date', default=Date.today().isoformat())
    args = ap.parse_args(argv)
    out = args.out or DATA / 'intake' / args.date
    for name, p in (('--out', out), ('--landmarks', args.landmarks)):
        if inside_repo(p):
            sys.exit(f'{name} {p}: repo-nun içindədir; kodlar və nöqtələr git-ə düşməməlidir')
    if not args.contrib.is_dir():
        sys.exit(f'{args.contrib}: qovluq yoxdur')
    consent = tuple(v.strip() for v in args.consent.split(',') if v.strip())
    prompts, retired = load_prompts(args.prompts)

    results, data = run_gate(args.contrib, prompts, retired, consent)
    stores = None
    if not args.no_convert:
        from convert import convert      # numpy + ml/azsl (cv2): yalnız çevirmədə lazımdır
        stores = convert(results, data, args.landmarks)
    reviews = sorted(p for p in (args.contrib / 'reviews').rglob('*.csv')) if (args.contrib / 'reviews').is_dir() else []
    corrs = sorted(p for p in (args.contrib / 'corrections').rglob('*.json')) if (args.contrib / 'corrections').is_dir() else []
    report = build_report(results, prompts, reviews, corrs, args.qeyd, stores, args.date)

    out.mkdir(parents=True, exist_ok=True)
    write_gate(results, out, consent)
    (out / 'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    c = report['clips']
    print(f"keçməyənlər: {c['by_reason'] or 'yoxdur'}; video ilə yenidən çıxarılacaq: {c['needs_video']}")
    print(f"sayğaclar: qeyd {report['qeyd']} ({args.qeyd}: tək işarə {report['qeyd_parts']['signs']}, cümlə sözləri "
          f"{report['qeyd_parts']['sentence_words']}), rey {report['rey']}, test {report['test']}, "
          f"iştirakçı {report['people']}")
    print(f'{out}: gate.json, gate.csv, report.json')
    print(f'sayt: node tools/build_site_stats.mjs --intake {(out / "report.json").as_posix()}')
    return report


if __name__ == '__main__':
    main()
