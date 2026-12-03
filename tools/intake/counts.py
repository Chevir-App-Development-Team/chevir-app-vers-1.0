"""
/icma/ sayğacları (docs/SITE_NUMBERS.md-nin tərifləri, istifadəçinin qərarı 2026-12-03) qəbulun nəticələrindən;
report.json-a yalnız saylar düşür (kod, açar, mətn yox).

  qeyd    keyfiyyətdən keçən TƏK işarə yazıları (işarə, hərf, hərf-hərf ad), bir iştirakçı açarı + tapşırıq bir dəfə
          (eyni adamın təkrar yazıları artırmır, başqa adamın eyni tapşırığı yenə sayılır). Hədəf 246 = 82 × 3.
  setc    set C cümlələrinin yazıları heç bir sayğaca düşmür: report.json-da ayrıca (açar + tapşırıq bir dəfə; dev və
          test yarısı, cümlələr, sözlər).
  rey     rəy cavabları, bir adamın bir suala cavabı 1: /rey/ sətri tam cavab olanda (istiqamətinin iki qiyməti 1–5),
          bir açar (CSV-də kod) + buraxılış + bənd bir dəfə; rəy paketinin (E36) sətirləri qəti cavab verilibsə
          (yes, no, other, both), eyni qayda ilə.
  test    düzəldilmiş cümlələr (/tercume/, /danis/; sessiya 20): son mətn ilk göstərilən mətndən fərqlidirsə bir cümlə
          bir dəfə; boş mətnlər və təkrarlar düşür.
  people  ən azı bir qəbul olunmuş töhfəsi olan fərqli iştirakçı AÇARLARI (kod yox: iki adam eyni kodu seçə bilər;
          açarsız fayllarda kod). SITE_NUMBERS.md "kodlar" deyir; fərq E48-dədir.
Sayğac 0-dırsa /icma/ onu göstərmir, 1-dən görünür (SITE_NUMBERS.md C3-ün snippet-i); hədəflər build_site_stats.mjs-dədir.

Rəy CSV-ləri və düzəliş JSON-ları da etibarsız girişdir: yalnız csv / JSON oxunur, ölçü həddi var.
"""
import csv
import io
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))      # -I ilə skriptin qovluğu yolda deyil
from common import SINGLE_KINDS, BadJson, prompt_weight, read_json_file, signer_id  # noqa: E402

MAX_CSV_BYTES = 20 << 20
MAX_CORR_BYTES = 20 << 20
SCALES = {'t2s': ('comprehension', 'naturalness'), 's2t': ('adequacy', 'fluency')}
ANSWERS = {'yes', 'no', 'other', 'both'}          # apply_native_review.py-nin "qəti" cavabları; unsure sayılmır


def count_qeyd(results, prompts):
    """→ qeyd (tək işarələr: {qeyd, prompts}), set C ({recordings, dev, test, sentences, words}), people (açarlar)."""
    seen = {}
    for r in results:
        if r['status'] == 'passed' and r['prompt'] in prompts:
            seen.setdefault((r['signer'], r['prompt']), prompts[r['prompt']])
    single = {k: p for k, p in seen.items() if p['kind'] in SINGLE_KINDS}
    setc = {k: p for k, p in seen.items() if p['kind'] not in SINGLE_KINDS}
    return {'qeyd': len(single), 'prompts': len({p for _, p in single}),
            'setc': {'recordings': len(setc), 'dev': sum(p.get('split') != 'test' for p in setc.values()),
                     'test': sum(p.get('split') == 'test' for p in setc.values()),
                     'sentences': len({p for _, p in setc}), 'words': sum(prompt_weight(p) for p in setc.values()),
                     'people': len({s for s, _ in setc})},
            'people': {s for s, _ in seen}}


def _rating(v):
    try:
        x = int(str(v).strip())
    except ValueError:
        return None
    return x if 1 <= x <= 5 else None


def read_csv_rows(path: Path):
    if path.stat().st_size > MAX_CSV_BYTES:
        raise ValueError(f'{path.name}: çox böyükdür')
    with open(path, 'rb') as f:
        text = f.read(MAX_CSV_BYTES + 1).decode('utf-8-sig')
    return list(csv.DictReader(io.StringIO(text, newline='')))


def count_rey(files, log=print):
    """/rey/ CSV-ləri (src/rey/main.js COLUMNS, 22b-də contributor və status sütunları ilə) və rəy paketinin CSV-ləri
    (section sütunu var) → {rey, page, package, people}."""
    keys, page, package, people = set(), set(), set(), set()
    for path in files:
        try:
            rows = read_csv_rows(path)
        except (ValueError, UnicodeDecodeError, csv.Error, OSError) as e:
            log(f'  rəy faylı keçildi: {path.name} ({type(e).__name__})')
            continue
        for row in rows:
            if (row.get('status') or '').strip() == 'deleted':
                continue
            code = (row.get('reviewer') or '').strip()
            contributor = (row.get('contributor') or '').strip()
            if not code and not contributor:
                continue
            who = signer_id(contributor or None, code)
            direction = (row.get('direction') or '').strip()
            if direction in SCALES:
                ok = all(_rating(row.get(k)) for k in SCALES[direction])
            else:
                ok = (row.get('answer') or '').strip().lower() in ANSWERS
            if not ok:
                continue
            key = (who, (row.get('release') or '').strip(), (row.get('item') or '').strip())
            if key in keys:
                continue
            keys.add(key)
            (package if row.get('section') is not None else page).add(key)
            people.add(who)
    return {'rey': len(keys), 'page': len(page), 'package': len(package), 'people': people}


def _text(x):
    return ' '.join(str(x.get('text') or '').split()) if isinstance(x, dict) else ''


def count_test(files, log=print):
    """Düzəlişlər: indiki "Yüklə (JSON)" faylı ({corrections: [...]}, src/tercume/correct.js) və ya sessiya 20-nin
    qeydləri (sentence / sentence_id, code, contributor sahələri ilə). Cümlə id-si yoxdursa, eyni səhifədə növbəti
    düzəlişin göstərilən mətni əvvəlkinin seçdiyidirsə, eyni cümlədir. → {test, people}."""
    sentences, people = {}, set()
    for path in files:
        try:
            doc = read_json_file(path, MAX_CORR_BYTES)
        except (BadJson, OSError) as e:
            log(f'  düzəliş faylı keçildi: {path.name} ({e})')
            continue
        recs = doc.get('corrections') if isinstance(doc, dict) else doc
        if not isinstance(recs, list):
            continue
        recs = [x for x in recs if isinstance(x, dict)]
        recs.sort(key=lambda x: str(x.get('t') or ''))
        last = {}
        for i, x in enumerate(recs):
            if x.get('status') == 'deleted':
                continue
            code, contributor = str(x.get('code') or ''), str(x.get('contributor') or '')
            who = signer_id(contributor or None, code) if (code or contributor) else f'file:{path.name}'
            sid = x.get('sentence_id') or x.get('sentence')
            shown, chosen, page = _text(x.get('shown')), _text(x.get('chosen')), str(x.get('page') or '')
            if sid is not None:
                key = (who, str(sid))
            elif last.get((who, page)) and last[(who, page)][1] == shown:
                key = last[(who, page)][0]
            else:
                key = (who, f'{path.name}#{i}')
            first = sentences.get(key, (shown, None))[0]
            sentences[key] = (first, chosen)
            last[(who, page)] = (key, chosen)
    done = {}
    for (who, _), (first, final) in sentences.items():
        if final and final != first:
            done[(who, first, final)] = who          # təkrar: eyni adam, eyni cümlə, eyni düzəliş
    people = {w for w in done.values() if not w.startswith('file:')}
    return {'test': len(done), 'people': people}


def build_report(results, prompts, review_files, corr_files, stores=None, date=None, log=print):
    """report.json: build_site_stats.mjs --intake-in oxuduğu {qeyd, rey, test, people}, set C ayrıca, sayların izahı."""
    q = count_qeyd(results, prompts)
    rv = count_rey(review_files, log)
    ts = count_test(corr_files, log)
    passed = [r for r in results if r['status'] == 'passed']
    by_reason = {}
    for r in results:
        if r['status'] == 'failed':
            by_reason[r['reason']] = by_reason.get(r['reason'], 0) + 1
    by_kind = {}
    for r in passed:
        by_kind[r['kind']] = by_kind.get(r['kind'], 0) + 1
    return {
        'qeyd': q['qeyd'],
        'rey': rv['rey'],
        'test': ts['test'],
        'people': len(q['people'] | rv['people'] | ts['people']),
        'updated': date,
        'rules': 'docs/SITE_NUMBERS.md (user, 2026-12-03); people = contributor keys, not codes',
        'qeyd_parts': {'prompts': q['prompts'], 'people': len(q['people'])},
        'setc': q['setc'],
        'rey_parts': {'page': rv['page'], 'package': rv['package'], 'people': len(rv['people'])},
        'test_parts': {'people_with_code': len(ts['people'])},
        'clips': {'total': len(results), 'passed': len(passed),
                  'failed': sum(r['status'] == 'failed' for r in results),
                  'deleted': sum(r['status'] == 'deleted' for r in results),
                  'needs_video': sum(r['needs_video'] for r in passed),
                  'looked_ok': sum(r['looked'] == 'ok' for r in passed),
                  'test_split': sum(r['split'] == 'test' for r in passed),
                  'by_reason': dict(sorted(by_reason.items())), 'by_kind': dict(sorted(by_kind.items()))},
        'landmarks': stores or {},
    }
