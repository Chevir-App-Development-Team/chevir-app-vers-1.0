"""Məqalə cədvəlləri üçün ortaq kod: nəticə fayllarının kökləri, oxuyucular, eksperiment jurnalının cədvəlləri.

Heç bir yerli yol repoya yazılmır. Köklər arqumentdən və ya mühit dəyişənindən gəlir:
  results  ml/results (Kaggle və yerli run-ların çıxışları; susmaya görə repodakı ml/results, git-ə düşmür)
  data     yerli data qovluğu (run-lar, eval hesabatları; CHEVIR_DATA, susmaya görə yoxdur)
  log      ml/EXPERIMENTS.md (susmaya görə repodakı)
Cədvəldə hər hüceyrə öz mənbəyini qeyd edir: "raw" (run-un öz çıxışı) və ya "log" (yalnız jurnalda qalan rəqəm).
Yalnız standart kitabxana.
"""
import csv
import json
import math
import os
import re
import statistics
from pathlib import Path

REPO = Path(__file__).resolve().parents[3]
ROOTS = {}


class Missing(Exception):
    """Lazım olan kök və ya fayl yoxdur: cədvəl qurulmur, layihədəki köhnə mətni qalır."""


def configure(results=None, data=None, log=None):
    """Kökləri qur: arqument > mühit dəyişəni > susmaya görə."""
    r = results or os.environ.get('CHEVIR_RESULTS') or REPO / 'ml' / 'results'
    d = data or os.environ.get('CHEVIR_DATA')
    lg = log or os.environ.get('CHEVIR_LOG') or REPO / 'ml' / 'EXPERIMENTS.md'
    ROOTS.clear()
    ROOTS['results'] = Path(r) if r and Path(r).exists() else None
    ROOTS['data'] = Path(d) if d and Path(d).exists() else None
    ROOTS['repo'] = REPO
    ROOTS['gen'] = REPO / 'docs' / 'papers' / 'generated'
    ROOTS['log'] = Path(lg)
    _CACHE.clear()


TOOLS = {  # ad -> (əmr, data kökü lazımdırsa onun alt yolu); çıxış gen:tools/<ad>.txt
    'eval_text_gloss': (['node', 'tools/eval_text_gloss.mjs'], None),
    'ci_gates': (['node', 'tools/ci_gates.mjs', '--tagger'], 'e33/r2'),
}


def run_tools():
    """Repodakı qiymətləndirmə alətlərini indiki kodla işə sal, çıxışlarını gen:tools/ altına yaz (yerli yol yox)."""
    import subprocess
    out = ROOTS['gen'] / 'tools'
    out.mkdir(parents=True, exist_ok=True)
    for name, (cmd, sub) in TOOLS.items():
        shown = list(cmd)
        if sub:
            if ROOTS.get('data') is None:
                print(f'{name}: data kökü yoxdur, buraxıldı')
                continue
            cmd = cmd + [str(ROOTS['data'] / sub)]
            shown = shown + [f'<data>/{sub}']
        r = subprocess.run(cmd, cwd=REPO, capture_output=True, text=True, encoding='utf-8')
        if r.returncode != 0:
            print(f'{name}: xəta ({r.returncode})\n{r.stderr[-2000:]}')
            continue
        text = r.stdout.replace(str(ROOTS['data']), '<data>') if ROOTS.get('data') else r.stdout
        (out / f'{name}.txt').write_text(f'$ {" ".join(shown)}\n{text}', encoding='utf-8')
        print(f'{name}: yazıldı')


def tool_text(name):
    """Saxlanmış alət çıxışı (gen:tools/<ad>.txt)."""
    ref = f'gen:tools/{name}.txt'
    _note(ref, 'raw')
    return _text(ref)


def resolve(ref):
    """'data:runs/x/summary.csv' -> Path. Kök yoxdursa Missing."""
    root, _, rel = ref.partition(':')
    base = ROOTS.get(root)
    if base is None:
        raise Missing(f'{root} kökü verilməyib ({ref})')
    p = base / rel
    if not p.exists():
        raise Missing(f'fayl yoxdur: {ref}')
    return p


# --- cari cədvəl: oxuyucular mənbələri ona yazır ---

_CURRENT = []

# Jurnaldan köçən sətir adları məqalənin adı ilə: JestDili.az-ın iştirakçısı E27-dən bəri cümlə modellərinin
# 254 cümləsində öyrənildiyi üçün tam yeni insan deyil; məqalələr onu "outside signer" adlandırır (E47).
LABELS = [('new person and camera', 'outside signer and camera'), ('(new person)', '(outside signer)')]


def relabel(s):
    for a, b in LABELS:
        s = s.replace(a, b)
    return s


class Table:
    def __init__(self, tid, caption, header, note=''):
        self.id = tid
        self.caption = caption
        self.header = list(header)
        self.rows = []
        self.note = note
        self.sources = {}          # ref -> 'raw' | 'log'
        self.checks = []           # (təsvir, xam qiymət, jurnal qiyməti)

    def __enter__(self):
        _CURRENT.append(self)
        return self

    def __exit__(self, *exc):
        _CURRENT.pop()
        return False

    def add(self, *cells):
        if len(cells) != len(self.header):
            raise ValueError(f'{self.id}: {len(cells)} hüceyrə, başlıqda {len(self.header)}')
        self.rows.append([relabel(str(c)) for c in cells])

    def tier(self):
        kinds = set(self.sources.values())
        return 'raw' if kinds == {'raw'} else 'log' if kinds == {'log'} else 'raw + log'

    def markdown(self):
        out = [f'**Table: {self.caption}**', '']
        out.append('| ' + ' | '.join(self.header) + ' |')
        out.append('|' + '---|' * len(self.header))
        for r in self.rows:
            out.append('| ' + ' | '.join(r) + ' |')
        src = ', '.join(sorted(self.sources))
        foot = f'*Source ({self.tier()}): {src}.*'
        if self.note:
            foot = f'*{self.note}* ' + foot
        out += ['', foot]
        return '\n'.join(out)


_QUIET = []


def _note(ref, kind):
    if _CURRENT and not _QUIET:
        _CURRENT[-1].sources[ref] = kind


def cross(desc, raw, logged, tol=0.0015):
    """Xam qiyməti jurnaldakı ilə tutuşdur (--check yoxlayır). `logged` lambda olarsa mənbə kimi yazılmır."""
    if not _CURRENT:
        return
    if callable(logged):
        _QUIET.append(1)
        try:
            logged = logged()
        except Missing:
            return
        finally:
            _QUIET.pop()
    _CURRENT[-1].checks.append((desc, raw, logged, tol))


# --- xam fayllar ---

_CACHE = {}


def _text(ref):
    if ref not in _CACHE:
        _CACHE[ref] = resolve(ref).read_text(encoding='utf-8-sig')
    return _CACHE[ref]


def rows(ref):
    """CSV faylının sətirləri (dict)."""
    key = ('csv', ref)
    if key not in _CACHE:
        _CACHE[key] = list(csv.DictReader(_text(ref).splitlines()))
    _note(ref, 'raw')
    return _CACHE[key]


def row(ref, value, col='run'):
    for r in rows(ref):
        if r.get(col) == value:
            return r
    raise Missing(f'{ref}: {col}={value} sətri yoxdur')


def num(ref, run, col, runcol='run'):
    v = row(ref, run, runcol).get(col)
    if v in (None, ''):
        raise Missing(f'{ref}: {run} / {col} boşdur')
    return float(v)


def jload(ref):
    key = ('json', ref)
    if key not in _CACHE:
        _CACHE[key] = json.loads(_text(ref))
    _note(ref, 'raw')
    return _CACHE[key]


def jget(ref, path):
    """'a.b.0.c' yolu ilə JSON qiyməti; nöqtəli açarlar üçün yol siyahı da ola bilər."""
    d = jload(ref)
    parts = path if isinstance(path, (list, tuple)) else path.split('.')
    for p in parts:
        if isinstance(d, list):
            d = d[int(p)]
        elif p in d:
            d = d[p]
        else:
            raise Missing(f'{ref}: {path} yoxdur ({p})')
    return d


# --- eksperiment jurnalı (ml/EXPERIMENTS.md) ---

def _sections():
    key = ('log',)
    if key not in _CACHE:
        p = ROOTS['log']
        if not p.exists():
            raise Missing(f'jurnal yoxdur: {p}')
        secs, cur = [], None
        for line in p.read_text(encoding='utf-8').splitlines():
            if line.startswith('## '):
                cur = [line[3:].strip(), []]
                secs.append(cur)
            elif cur is not None:
                cur[1].append(line)
        _CACHE[key] = secs
    return _CACHE[key]


def _split_row(line):
    s = line.strip()
    s = s[1:] if s.startswith('|') else s
    s = s[:-1] if s.endswith('|') else s
    # cədvəl içindəki \| (mütləq qiymət) bölünmür
    cells = re.split(r'(?<!\\)\|', s)
    return [c.strip().replace('\\|', '|') for c in cells]


def log_table(section, header_has, nth=0):
    """Jurnalda `section` ilə başlayan bölmədə başlığında `header_has` olan n-ci cədvəl: (başlıq, sətirlər)."""
    for title, lines in _sections():
        if not (title == section or title.startswith(section + ' ')):
            continue
        found = 0
        i = 0
        while i < len(lines):
            if lines[i].startswith('|') and i + 1 < len(lines) and re.match(r'^\|[\s\-:|]+\|$', lines[i + 1].strip()):
                head = _split_row(lines[i])
                body = []
                j = i + 2
                while j < len(lines) and lines[j].startswith('|'):
                    body.append(_split_row(lines[j]))
                    j += 1
                if header_has in ' | '.join(head):
                    if found == nth:
                        _note(f'log:ml/EXPERIMENTS.md {section}', 'log')
                        return head, body
                    found += 1
                i = j
            else:
                i += 1
    raise Missing(f'jurnalda cədvəl yoxdur: {section} / {header_has}')


def _clean(s):
    return re.sub(r'\*\*', '', s).replace('—', '–').strip()


def _col(head, col, section):
    if isinstance(col, int):
        return col
    cands = [k for k, h in enumerate(head) if _clean(h) == col] or \
            [k for k, h in enumerate(head) if col in _clean(h)]
    if not cands:
        raise Missing(f'{section}: sütun yoxdur: {col}')
    return cands[0]


def log_cell(section, header_has, row_match, col, part=None, nth=0, occ=0):
    """Jurnal cədvəlinin hüceyrəsi. row_match: birinci hüceyrədə regex, və ya {sütun: regex}; occ: uyğun gələn
    neçənci sətir; col: başlıq adı (hissəsi) və ya indeks; part: 'a / b / c' hüceyrəsinin neçənci hissəsi."""
    head, body = log_table(section, header_has, nth)
    ci = _col(head, col, section)
    conds = row_match.items() if isinstance(row_match, dict) else [(0, row_match)]
    conds = [(_col(head, c, section), rx) for c, rx in conds]
    seen = 0
    for r in body:
        if all(k < len(r) and re.search(rx, _clean(r[k])) for k, rx in conds):
            if seen < occ:
                seen += 1
                continue
            v = _clean(r[ci]) if ci < len(r) else ''
            if part is not None:
                v = [x.strip() for x in v.split(' / ')][part]
            return v
    raise Missing(f'{section}: sətir yoxdur: {row_match}')


def log_num(*a, **k):
    """log_cell-in ilk ədədi (0.853, 66.5 %, 1,234 kimi)."""
    s = log_cell(*a, **k)
    m = re.search(r'[-−]?\d[\d,]*\.?\d*', s)
    if not m:
        raise Missing(f'ədəd yoxdur: {s}')
    return float(m.group(0).replace(',', '').replace('−', '-'))


def log_rows(section, header_has, cols, row_filter=None, nth=0):
    """Jurnal cədvəlindən seçilmiş sütunlar (adla), istəyə görə sətir filtri (regex birinci hüceyrədə)."""
    head, body = log_table(section, header_has, nth)
    idx = [_col(head, c, section) for c in cols]
    out = []
    for r in body:
        if row_filter and not re.search(row_filter, _clean(r[0])):
            continue
        out.append([_clean(r[k]) if k < len(r) else '' for k in idx])
    return out


# --- format ---

def f3(x):
    return '–' if x is None else f'{x:.3f}'


def f2(x):
    return '–' if x is None else f'{x:.2f}'


def f1(x):
    return '–' if x is None else f'{x:.1f}'


def pct(x, d=1):
    """0.643 -> '64.3 %'."""
    return '–' if x is None else f'{100 * x:.{d}f} %'


def mean_sd(xs):
    return statistics.mean(xs), (statistics.stdev(xs) if len(xs) > 1 else 0.0)


def pm(xs):
    m, s = mean_sd(xs)
    return f'{m:.3f} ± {s:.3f}'


def median(xs):
    xs = [x for x in xs if x is not None and not (isinstance(x, float) and math.isnan(x))]
    return statistics.median(xs) if xs else None
