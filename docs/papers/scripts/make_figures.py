"""Məqalə şəkilləri (SVG) cədvəllərlə eyni mənbələrdən: hər şəkil cədvəl funksiyasının sətirlərini oxuyur.

  python docs/papers/scripts/make_figures.py --data <yerli data qovluğu>

matplotlib lazımdır. Rənglər: dataviz-in yoxlanmış kateqorial palitrasının ilk üç yeri (mavi, narıncı, aqua);
aqua açıq fonda 3:1-dən azdır, ona görə dəyərlər çubuqların yanında yazılır və hər şəklin cədvəli məqalədədir.
"""
import argparse
import statistics
import sys
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import paperlib as L  # noqa: E402
import tables_recognition as T1  # noqa: E402
import tables_language as T2  # noqa: E402
import tables_avatar as T3  # noqa: E402

import matplotlib  # noqa: E402
matplotlib.use('Agg')
import matplotlib.pyplot as plt  # noqa: E402

OUT = Path(__file__).resolve().parents[1] / 'figures'
BLUE, ORANGE, AQUA = '#2a78d6', '#eb6834', '#1baf7a'
INK, INK2, MUTED, BASE, GRID = '#0b0b0b', '#52514e', '#898781', '#c3c2b7', '#ecebe7'

plt.rcParams.update({
    'svg.hashsalt': 'chevir-papers', 'svg.fonttype': 'none', 'font.size': 9, 'axes.edgecolor': BASE,
    'axes.labelcolor': INK2, 'xtick.color': INK2, 'ytick.color': INK2, 'axes.spines.top': False,
    'axes.spines.right': False, 'axes.grid': True, 'grid.color': GRID, 'grid.linewidth': 0.8, 'axes.axisbelow': True,
    'legend.frameon': False, 'figure.facecolor': 'white', 'axes.facecolor': 'white',
})


def num(s):
    return float(str(s).split()[0].replace('%', ''))


def save(fig, name):
    OUT.mkdir(exist_ok=True)
    fig.savefig(OUT / f'{name}.svg', metadata={'Date': None}, bbox_inches='tight')
    plt.close(fig)
    print('yazıldı', name)


def bar_labels(ax, bars, fmt='{:.2f}'):
    for b in bars:
        ax.annotate(fmt.format(b.get_height()), (b.get_x() + b.get_width() / 2, b.get_height()),
                    xytext=(0, 2), textcoords='offset points', ha='center', va='bottom', fontsize=7, color=INK2)


def fig_seen_unseen():
    t = T1.t_cont_unseen()
    names = ['word mode\n(run 12)', 'continuous,\nwhole recordings', 'continuous,\nhalf spliced',
             'continuous,\nshort windows']
    series = [('seen sentences', 4, BLUE), ('unseen sentences, all signs', 5, ORANGE),
              ('unseen sentences, learnable words', 6, AQUA)]
    fig, ax = plt.subplots(figsize=(6.4, 3.0))
    w = 0.26
    for k, (label, col, c) in enumerate(series):
        xs = [i + (k - 1) * (w + 0.02) for i in range(len(t.rows))]
        bars = ax.bar(xs, [num(r[col]) for r in t.rows], w, color=c, label=label)
        bar_labels(ax, bars)
    ax.set_xticks(range(len(names)), names)
    ax.set_ylim(0, 1.05)
    ax.set_ylabel('sign F1, AzSLD test (5 unseen signers)')
    ax.grid(axis='x', visible=False)
    ax.legend(loc='upper center', bbox_to_anchor=(0.5, -0.22), ncol=3, fontsize=8)
    save(fig, 'p1_seen_unseen')


def fig_decoding():
    pairs = T1.decoding_pairs()
    label = {'s2_speed': 'E38 S2', 's1_seqspeed': 'E46 S1', 's1_fps': 'E38 S1', 's3_speed50': 'E38 S3',
             'v5slovo': 'E29 v5 + Slovo', 's1_p1': 'E39 from P1', 's2_p2': 'E39 from P2'}
    items = sorted(pairs.items(), key=lambda kv: kv[1]['M0_protocol'])
    fig, ax = plt.subplots(figsize=(6.0, 2.9))
    for i, (m, v) in enumerate(items):
        a, b = v['M0_protocol'], v['M1a_fastval_all']
        ax.plot([a, b], [i, i], color=BASE, lw=2, zorder=1)
        ax.scatter([a], [i], s=36, color=BLUE, zorder=2, label='chosen as the protocol does' if i == 0 else None,
                   edgecolor='white', linewidth=1)
        ax.scatter([b], [i], s=36, color=ORANGE, zorder=3, label='chosen on all val at five speeds (M1a)' if i == 0 else None,
                   edgecolor='white', linewidth=1)
        ax.annotate(f'{b:.3f}', (b, i), xytext=(6, -3), textcoords='offset points', fontsize=7, color=INK2)
    ax.set_yticks(range(len(items)), [label.get(m, m) for m, _ in items])
    ax.set_xlabel('sign F1 on the outside signer (JestDili.az, 246 held-out sentences)')
    ax.set_xlim(0.4, 0.78)
    ax.grid(axis='y', visible=False)
    ax.legend(loc='upper center', bbox_to_anchor=(0.45, -0.2), ncol=2, fontsize=8)
    save(fig, 'p1_decoding')


def fig_speed():
    with L.Table('fig', '', ['x']):
        data = L.rows('data:eval/e38/stats.csv')
    per = defaultdict(list)
    split = {}
    for r in data:
        if r['src'] == 'azsld' and r['kind'] == 'sentence':
            per[r['signer']].append(float(r['speed_p90']))
            split[r['signer']] = r['split']
    jd = statistics.median(float(r['speed_p90']) for r in data if r['src'] == 'jestdili' and r['kind'] == 'sentence')
    vals = sorted((statistics.median(v), s) for s, v in per.items())
    fig, ax = plt.subplots(figsize=(6.0, 1.6))
    xs = [v for v, _ in vals]
    test = [v for v, s in vals if split[s] == 'test']
    ax.scatter(xs, [0] * len(xs), s=30, color=BLUE, alpha=0.85, edgecolor='white', linewidth=1,
               label=f'AzSLD signers ({len(xs)})')
    ax.scatter(test, [0] * len(test), s=30, facecolor='none', edgecolor=INK, linewidth=1, label='… of them test people')
    ax.scatter([jd], [0], s=60, color=ORANGE, marker='D', edgecolor='white', linewidth=1, label='JestDili.az person')
    ax.annotate(f'{jd:.2f}', (jd, 0), xytext=(0, 8), textcoords='offset points', ha='center', fontsize=7, color=INK2)
    ax.set_yticks([])
    ax.spines['left'].set_visible(False)
    ax.set_xlabel('wrist speed, 90th percentile (shoulder widths per second), median per signer')
    ax.grid(axis='y', visible=False)
    ax.legend(loc='upper center', bbox_to_anchor=(0.5, -0.55), ncol=3, fontsize=8)
    save(fig, 'p1_speed')


def fig_s2t():
    t = T2.t_s2t_progress()
    rows = [r for r in t.rows if r[1] != 'tool']
    names = ['label\nstring', 'gloss2text', '+ hygiene', '+ native\ngrammar', "+ person's\nerrors",
             '+ checked\nrules', '+ spelled\nnames', '+ form\nmodel']
    labels = [f'{n}\n({r[1]})' for n, r in zip(names, rows)]
    fig, ax = plt.subplots(figsize=(7.2, 3.1))
    xs = list(range(len(rows)))
    for col, name, c in [(2, 'annotated glosses, dev', BLUE), (3, 'annotated glosses, test', ORANGE),
                         (4, 'recognized, new sentence', AQUA)]:
        ys = [num(r[col]) for r in rows]
        ax.plot(xs, ys, color=c, lw=2, marker='o', ms=4, label=name)
        ax.annotate(f'{ys[-1]:.1f}', (xs[-1], ys[-1]), xytext=(6, -3), textcoords='offset points', fontsize=7,
                    color=INK2)
    ax.set_xticks(xs, labels, fontsize=7)
    ax.set_ylabel('word error rate, %')
    ax.set_ylim(30, 72)
    ax.legend(loc='upper right', fontsize=8)
    save(fig, 'p2_s2t')


def hbars(ax, labels, series, w):
    """Üfüqi qruplu çubuqlar: series = [(ad, dəyərlər, rəng)]; dəyərlər çubuğun ucunda."""
    n = len(series)
    ys = list(range(len(labels)))[::-1]
    for k, (name, vals, c) in enumerate(series):
        off = (k - (n - 1) / 2) * (w + 0.02)
        bars = ax.barh([y - off for y in ys], vals, w, color=c, label=name)
        for b in bars:
            ax.annotate(f'{b.get_width():.3f}', (b.get_width(), b.get_y() + b.get_height() / 2), xytext=(3, 0),
                        textcoords='offset points', va='center', fontsize=7, color=INK2)
    ax.set_yticks(ys, labels, fontsize=8)
    ax.grid(axis='y', visible=False)


def fig_v3():
    t = T3.t_v3()
    avatar = [r for r in t.rows if 'clips' not in r[0]]
    clips = {r[1]: num(r[2]) for r in t.rows if 'clips' in r[0]}
    short = ['E34 old player (fixed waits)', 'E34 natural timing, spring only', 'E34 + fitted path (default)',
             'E37 before (new avatar file)', 'E37 image depth × 2.17', 'E37 depth × 2.6', 'E37 depth × 1.8 + knuckles',
             'E37 depth × 2.17 + knuckles', 'E37 default (+ guards)']
    fig, ax = plt.subplots(figsize=(6.4, 3.4))
    hbars(ax, short[:len(avatar)], [('avatar', [num(r[2]) for r in avatar], BLUE)], 0.6)
    ys = list(range(len(avatar)))[::-1]
    for e, (lo, hi) in [('E34', (0, 2)), ('E37', (3, len(avatar) - 1))]:
        if e in clips:
            y0, y1 = ys[hi] - 0.4, ys[lo] + 0.4
            ax.plot([clips[e]] * 2, [y0, y1], color=ORANGE, lw=1.5, ls='--')
            ax.annotate(f"signers' clips {clips[e]:.3f}", (clips[e], y1), xytext=(3, -8), textcoords='offset points',
                        fontsize=7, color=INK2)
    ax.set_xlim(0.4, 0.78)
    ax.set_xlabel('V3 sign F1 (199 sentences read back by the sentence model)')
    save(fig, 'p3_v3')


def fig_swap():
    t0, t1 = T3.t_swap(), T3.t_swap_fixed()
    keep = ['avatar', "signer's clips", "avatar, clip's hand shape and orientation at the avatar's wrist",
            "avatar, clip's right hand (everything)", "avatar, clip's left hand (everything)",
            "avatar, clip's hand detection pattern"]
    short = ['avatar', "signers' clips", "avatar + clip's hand shape and orientation", "avatar + clip's right hand",
             "avatar + clip's left hand", "avatar + clip's detection pattern"]
    get = lambda t: {r[0]: num(r[2]) for r in t.rows}  # iki əlli işarələr
    a, b = get(t0), get(t1)
    fig, ax = plt.subplots(figsize=(6.4, 3.4))
    hbars(ax, short, [('before E37', [a.get(k, 0) for k in keep], BLUE),
                      ('after E37 (depth × 2.17 + knuckle line)', [b.get(k, 0) for k in keep], ORANGE)], 0.36)
    ax.set_xlim(0.4, 0.92)
    ax.set_xlabel('recall of two-handed signs (199 sentences, one clock phase)')
    ax.legend(loc='upper center', bbox_to_anchor=(0.4, -0.18), ncol=2, fontsize=8)
    save(fig, 'p3_swap')


FIGS = [fig_seen_unseen, fig_decoding, fig_speed, fig_s2t, fig_v3, fig_swap]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--results')
    ap.add_argument('--data')
    ap.add_argument('--log')
    a = ap.parse_args()
    L.configure(a.results, a.data, a.log)
    for f in FIGS:
        try:
            f()
        except L.Missing as e:
            print(f'buraxıldı {f.__name__}: {e}')


if __name__ == '__main__':
    main()
