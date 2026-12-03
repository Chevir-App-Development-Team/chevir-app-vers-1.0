"""Məqalə 1 (tanıma) cədvəlləri: hər funksiya bir Table qaytarır.

Mənbələr: results: (ml/results, Kaggle run-ları), data: (yerli run-lar və eval hesabatları), log: (EXPERIMENTS.md).
"""
import statistics
from collections import defaultdict

from paperlib import (Table, Missing, rows, row, num, jload, jget, log_rows, log_cell, log_num, cross,
                      f3, pct, pm, median)

R = 'results:'
D = 'data:'


def t_data():
    with Table('p1_data', 'AzSLD landmarks extracted with MediaPipe (E1)',
               ['Subset', 'Items', 'Frames', 'Median length', 'Hand found', 'Both hands', 'Face']) as t:
        for r in log_rows('E1', 'Subset | Items', ['Subset', 'Items', 'Frames', 'Median length', 'Hand found',
                                                   'Both hands', 'Face']):
            t.add(*r)
    return t


def t_split():
    with Table('p1_split', 'Signer-independent split: how the pseudo-signer grouping was made leak-free (E2)',
               ['Split', 'Method', 'Pseudo-signers', 'Signers train / val / test', 'Closest pair across splits',
                'Verdict']) as t:
        for r in log_rows('E2', 'Split | Method', ['Split', 'Method', 'Pseudo-signers', 'Signers train / val / test',
                                                    'Closest pair across splits', 'Verdict']):
            t.add(*r)
    return t


# --- sözlər: run 3-5 (Words_200, split v6) ---

_ABL = [  # (ad, fayl, run, xüsusiyyətlər)
    ('3, seed 0', None, None, '656'),
    ('4a, seed 1', 'run4', 'seed1', '656'),
    ('4b, seed 2', 'run4', 'seed2', '656'),
    ('4c, hands only', 'run4', 'hands_only', '382'),
    ('4d, no face, seed 0', 'run4', 'no_face', '400'),
    ('4e, 100 epochs', 'run4', 'epochs100', '656'),
    ('5a, no face, seed 1', 'run5', 'no_face_seed1', '400'),
    ('5b, no face, seed 2', 'run5', 'no_face_seed2', '400'),
    ('5c, no face + face flag dropped 0.5', 'run5', 'no_face_fd50', '400'),
    ('5d, all + face dropout 0.5', 'run5', 'full_fd50', '656'),
]


def _abl_vals(f, run):
    if f is None:
        m = R + 'run3_split_v6/metrics.json'
        w, s = jget(m, 'test_words'), jget(m, 'test_signs')
        return (jget(m, 'best_epoch'), w['top1'], w['top5'], w['macro_f1'], w['balanced_acc'], s['top1'],
                s['macro_f1'])
    ref = R + f + '/summary.csv'
    g = lambda c: num(ref, run, c)
    return (int(g('best_epoch')), g('test_words_top1'), g('test_words_top5'), g('test_words_macro_f1'),
            g('test_words_balanced_acc'), g('test_signs_top1'), g('test_signs_macro_f1'))


def t_words_ablation():
    with Table('p1_words_ablation', 'Isolated-sign recognition on the 200-word benchmark, split v6: features, seeds '
               'and the face (E3 runs 3-5; test = 5 unseen signers; W = Words_200 clips, S = sentence-cut signs)',
               ['Run', 'Features', 'Best epoch', 'W top-1', 'W top-5', 'W macro-F1', 'W balanced', 'S top-1',
                'S macro-F1']) as t:
        vals = {}
        for name, f, run, feats in _ABL:
            v = _abl_vals(f, run)
            vals[name] = v
            t.add(name, feats, v[0], *[f3(x) for x in v[1:]])
        cross('run 4d W macro-F1', vals['4d, no face, seed 0'][3], lambda: log_num('E3', 'Test W merged (183)', r'^4d', 'Test W top-1 / top-5 / macro-F1 / balanced', part=2))
        for label, keys in [('all features, 3 seeds', ['3, seed 0', '4a, seed 1', '4b, seed 2']),
                            ('no face, 3 seeds', ['4d, no face, seed 0', '5a, no face, seed 1', '5b, no face, seed 2'])]:
            cols = list(zip(*[vals[k] for k in keys]))
            t.add(f'mean ± sd, {label}', '', '', pm(cols[1]), pm(cols[2]), pm(cols[3]), pm(cols[4]), pm(cols[5]),
                  pm(cols[6]))
    return t


_VOCAB = [  # (ad, fayl, run, söz sayı mənbəyi, yan kamera, üz)
    ('7b: 200 words + unknown, checkpoint on open-set acc.', 'run7', 'unk_w4_open', 'no', 'with'),
    ('8a: every learnable word, seed 1', 'run8', 'all_words_s1', 'no', 'with'),
    ('8b: every learnable word, seed 2', 'run8', 'all_words_s2', 'no', 'with'),
    ('9a: spelling variants merged', 'run9', 'spell_s1', 'no', 'with'),
    ('9b: + side camera, seed 1', 'run9', 'side_s1', 'yes', 'with'),
    ('9c: + side camera, seed 2', 'run9', 'side_s2', 'yes', 'with'),
    ('10a: side camera, no face, seed 1', 'run10', 'side_noface_s1', 'yes', 'none'),
    ('10b: side camera, no face, seed 2', 'run10', 'side_noface_s2', 'yes', 'none'),
    ('11: 10a on train + val signers (browser)', 'run11', 'final_side_noface', 'yes', 'none'),
    ('12: 10a without the 49 held-out sentences', 'run12', 'side_noface_s1_noheld', 'yes', 'none'),
]


def t_words_vocab():
    with Table('p1_words_vocab', 'From 200 words to every learnable gloss, the side camera and the browser model '
               '(E3 runs 7-12; test signers; "face off" = scored without face points, as in the browser)',
               ['Run', 'Labels', 'Side camera', 'Face', 'W macro-F1 (face off)', 'S top-1', 'S macro-F1',
                'Side view top-1 / macro-F1', 'Open-set acc.']) as t:
        for name, f, run, side, face in _VOCAB:
            ref = R + f + '/summary.csv'
            r = row(ref, run)
            g = lambda c: float(r[c]) if r.get(c) not in (None, '') else None
            wf = g('test_words_noface_macro_f1') if face == 'with' else g('test_words_macro_f1')
            n = len(jload(R + f'{f}/{run}/vocab.json')) if run != 'unk_w4_open' else 201
            sv = (f3(g('test_side_top1')) + ' / ' + f3(g('test_side_macro_f1'))) if g('test_side_top1') else '–'
            t.add(name, n, side, face, f3(wf), f3(g('test_signs_top1')), f3(g('test_signs_macro_f1')), sv,
                  f3(g('test_open_acc')))
        cross('run 11 S macro-F1', num(R + 'run11/summary.csv', 'final_side_noface', 'test_signs_macro_f1'),
              lambda: log_num('E3', 'Training signers | Test W top-1', r'^11', 'Test S (756 words) top-1 / top-5 / macro-F1', part=2))
    return t


_WM = [  # (ad, fayl, model)
    ('7b (200 words + unknown)', 'wordmode5', 'unk_w4_open'),
    ('8a (768 words)', 'wordmode5', 'all_words_s1'),
    ('8b (768 words)', 'wordmode5', 'all_words_s2'),
    ('10a (+ side camera, no face)', 'wordmode7', 'side_noface_s1'),
    ('10b (+ side camera, no face)', 'wordmode7', 'side_noface_s2'),
    ('11 (train + val signers, browser)', 'wordmode9', 'final_side_noface'),
    ('12 (without the held-out sentences)', 'wordmode10', 'side_noface_s1_noheld'),
]


def t_wordmode():
    with Table('p1_wordmode', 'Word mode on whole sentence recordings of unseen signers: the isolated-sign model '
               'cuts the stream (E6, notebook 05; settings chosen on val, test scored once; all annotated signs)',
               ['Word model', 'Val F1', 'Test precision', 'Test recall', 'Test F1', 'Test WER', 'Test F1, word forms merged',
                'Oracle top-1 (boundaries given)']) as t:
        for name, f, m in _WM:
            ref = R + f + '/summary.json'
            pm_ = jget(ref, ['per_model', m])
            te = pm_['test']
            o = jget(ref, 'oracle_top1').get(f'test_all {m}')
            val = f3(pm_['val']['f1_all']) if pm_.get('val') else 'fixed'
            t.add(name, val, f3(te['precision']), f3(te['recall_all']), f3(te['f1_all']),
                  f3(te['wer_all']), f3(te['f1_merged']), f3(o) if isinstance(o, (int, float)) else '–')
    return t


# --- davamlı model ---

def t_cont_unseen():
    """Əsas nəticə: görülmüş və görülməmiş cümlələr."""
    with Table('p1_cont_unseen', 'Continuous recognition under the fair protocol (E7 v5): nothing has seen the 49 '
               'held-out sentences; checkpoint and decoding chosen on val unseen sentences; test = 5 unseen signers',
               ['System', 'Best epoch', 'Val unseen, learnable F1', 'Test F1, all recordings',
                'Test F1, seen sentences (1,319)', 'Test F1, unseen sentences (165)', 'Unseen, learnable words',
                'Side view F1']) as t:
        sec, hh = 'E7', 'Unseen, learnable words'
        t.add('word mode, run 12 (isolated-sign model)', '–', '–', '–',
              log_cell(sec, hh, r'^word mode, run 12', 'Seen sentences F1 / WER', part=0),
              log_cell(sec, hh, r'^word mode, run 12', 'Unseen, all signs F1 / WER', part=0),
              log_cell(sec, hh, r'^word mode, run 12', 'Unseen, learnable words F1 / WER', part=0), '–')
        ref = R + 'cont3/summary.csv'
        for run, name in [('seq_plain', 'continuous, whole recordings'), ('seq_splice', 'continuous, half spliced'),
                          ('seq_short', 'continuous, 24-64-frame windows')]:
            g = lambda c: num(ref, run, c)
            seen = log_cell(sec, hh, '^' + run, 'Seen sentences F1 / WER', part=0)
            t.add(f'{name} (`{run}`)', int(g('best_epoch')), f3(g('val_unseen_learnable_f1_all')), f3(g('test_f1_all')),
                  seen, f3(g('test_unseen_sentences_f1_all')), f3(g('test_unseen_learnable_f1_all')),
                  f3(g('test_side_f1_all')))
            cross(f'{run} unseen', g('test_unseen_sentences_f1_all'),
                  lambda: log_num(sec, hh, '^' + run, 'Unseen, all signs F1 / WER', part=0))
    return t


_RECIPES = [  # (dəyişiklik, E, fayl, run)
    ('half of the samples spliced (`seq_splice`), Kaggle', 'E7', R + 'cont_v14/summary.csv', 'seq_splice'),
    ('three quarters spliced', 'E7', R + 'cont_v8/summary.csv', 'splice_75'),
    ('spliced signs drawn n^-0.5', 'E7', R + 'cont_v8/summary.csv', 'splice_bal'),
    ('half the windows at 8-30 fps', 'E7', R + 'cont_v12/summary.csv', 'splice_fps'),
    ('15 % spelled letter runs', 'E7', R + 'cont_v14/summary.csv', 'splice_spell15'),
    ('30 % spelled letter runs', 'E7', R + 'cont_v14/summary.csv', 'splice_spell30'),
    ('`seq_splice` again, this PC (baseline)', 'E27', D + 'runs/v5_base/cont/summary.csv', 'seq_splice_local'),
    ('+ the outside signer\'s isolated clips', 'E27', D + 'runs/v5_jd/cont/summary.csv', 'seq_splice_jd'),
    ('+ weight averaging (EMA)', 'E27', D + 'runs/v5_ema/cont/summary.csv', 'seq_splice_ema'),
    ('+ spliced in corpus word order', 'E27', D + 'runs/v5_corpus/cont/summary.csv', 'seq_splice_corpus'),
    ('+ CTC on 254 JestDili.az sentences', 'E27', D + 'runs/v5_ctc/cont/summary.csv', 'seq_splice_ctc'),
    ('CTC + Slovo signs (101 new classes)', 'E29', D + 'runs/e29_v5_slovo/cont/summary.csv', 'seq_splice_ctc_slovo'),
    ('… CTC sentences at 30 fps (S1)', 'E38', D + 'runs/e38_s1_fps/cont/summary.csv', 's1_fps'),
    ('… S1 + speed 0.8-1.8 (S2)', 'E38', D + 'runs/e38_s2_speed/cont/summary.csv', 's2_speed'),
    ('… speed 0.8-1.8 alone (S3)', 'E38', D + 'runs/e38_s3_speed50/cont/summary.csv', 's3_speed50'),
    ('S2 from the masked-frame encoder (P1)', 'E39', D + 'runs/e39_s1_p1/cont/summary.csv', 's1_p1'),
    ('S2 from the masked + contrastive encoder (P2)', 'E39', D + 'runs/e39_s2_p2/cont/summary.csv', 's2_p2'),
    ('S2 + speed 0.8-1.8 for AzSLD windows', 'E46', D + 'runs/e46_s1_seqspeed/cont/summary.csv', 's1_seqspeed'),
    ('S2 with the decoding chosen on sped-up val (M1a)', 'E46', D + 'runs/e46m1a_m1a/cont/summary.csv', 's2_speed_m1a'),
]


def t_cont_recipes():
    with Table('p1_cont_recipes', 'Every sentence-model recipe change under the v5 protocol (train signers only, '
               'held-out sentences out of training, epoch and decoding chosen on val unseen sentences; one seed each)',
               ['Change', 'Log', 'Best epoch', 'Val unseen, learnable', 'Test F1', 'Test unseen', 'Unseen, learnable',
                'Letters', 'Side view']) as t:
        for name, e, ref, run in _RECIPES:
            try:
                r = row(ref, run)
            except Missing:
                t.add(name, e, *(['n/a'] * 7))
                continue
            g = lambda c: f3(float(r[c])) if r.get(c) not in (None, '') else '–'
            t.add(name, e, r['best_epoch'], g('val_unseen_learnable_f1_all'), g('test_f1_all'),
                  g('test_unseen_sentences_f1_all'), g('test_unseen_learnable_f1_all'), g('test_letters_f1_all'),
                  g('test_side_f1_all'))
        cross('E38 S2 unseen', num(D + 'runs/e38_s2_speed/cont/summary.csv', 's2_speed', 'test_unseen_sentences_f1_all'),
              lambda: log_num('E38', 'val unseen learnable | test F1', r'^S2', 'test unseen'))
    return t


def t_cont_final():
    with Table('p1_cont_final', 'The browser\'s sentence model on AzSLD (all 34 train + val signers, every sentence; '
               'test = 5 unseen signers, sentences known) and slower cameras (E7 v6, v7, v12; E15 v15)',
               ['Model', 'Labels', 'Test precision', 'Test recall', 'Test F1', 'Test WER', 'Side view F1',
                'Camera 15 fps F1', 'Camera 10 fps F1']) as t:
        a = R + 'cont_final/summary.csv'
        b = R + 'cont_v12/summary.csv'
        c = R + 'cont_v15/summary.csv'
        t.add('final_splice, decoding of v5', 734, *[f3(num(a, 'final_splice', k)) for k in
              ('test_precision', 'test_recall_all', 'test_f1_all', 'test_wer_all', 'test_side_f1_all')], '–', '–')
        t.add('final_splice, short minimum for letters (v7)', 734, *[f3(num(b, 'final_splice', k)) for k in
              ('test_precision', 'test_recall_all', 'test_f1_all', 'test_wer_all', 'test_side_f1_all',
               'test_fps15_f1_all', 'test_fps10_f1_all')])
        t.add('final_merged, reviewed word-form merges (v15)', 703, *[f3(num(c, 'final_merged', k)) for k in
              ('test_precision', 'test_recall_all', 'test_f1_all', 'test_wer_all', 'test_side_f1_all')], '–', '–')
    return t


# --- yeni şəxs (JestDili.az) ---

_DIAG = [  # (göstərici, sütun, vurma)
    ('frame rate (fps)', 'fps', 1),
    ('wrist speed, median (shoulder widths/s)', 'speed_med', 1),
    ('wrist speed, 90th percentile', 'speed_p90', 1),
    ('signing time per sentence (s, hands up)', 'active_dur', 1),
    ('a hand detected (share of frames)', 'hand_any', 1),
    ('both hands detected', 'hand_both', 1),
    ('shoulder width (of frame height)', 'sw', 1),
    ('hips inside the frame', 'hips_in', 1),
    ('hand size (wrist to middle knuckle, image)', 'hand_img', 1),
    ('right hand\'s share of hand movement', 'right_share', 1),
]


def t_person_diag():
    ref = D + 'eval/e38/stats.csv'
    with Table('p1_person_diag', 'The outside signer (JestDili.az, 500 sentences) against AzSLD\'s 39 signers: per signer '
               'the median over their sentence recordings (E38)',
               ['Measure', 'AzSLD signers min / median / max', 'AzSLD test people', 'JestDili.az',
                'AzSLD signers below']) as t:
        data = rows(ref)
        az = [r for r in data if r['src'] == 'azsld' and r['kind'] == 'sentence']
        jd = [r for r in data if r['src'] == 'jestdili' and r['kind'] == 'sentence']
        for label, col, _ in _DIAG:
            per = defaultdict(list)
            for r in az:
                if r[col] not in ('', 'nan'):
                    per[r['signer']].append(float(r[col]))
            sig = {s: statistics.median(v) for s, v in per.items()}
            test = median([float(r[col]) for r in az if r['split'] == 'test' and r[col] not in ('', 'nan')])
            j = median([float(r[col]) for r in jd if r[col] not in ('', 'nan')])
            vals = sorted(sig.values())
            below = sum(1 for v in vals if v < j)
            fmt = (lambda x: f'{x:.0f}') if col == 'fps' else (lambda x: f'{x:.2f}')
            rk = 'all' if below == len(vals) else f'{below} of {len(vals)}'
            t.add(label, f'{fmt(vals[0])} / {fmt(statistics.median(vals))} / {fmt(vals[-1])}', fmt(test), fmt(j), rk)
        cross('JD wrist speed p90', median([float(r['speed_p90']) for r in jd]),
              lambda: log_num('E38', 'AzSLD signers min / median / max', r'^wrist speed, 90th', 'JestDili.az'), tol=0.006)
    return t


def t_person_scoring():
    with Table('p1_person_scoring', 'Scored the same way, the outside signer is level with AzSLD\'s own test people on new '
               'sentences (E38: sign F1 against the Azerbaijani text by word stem, order ignored; JestDili.az at 30 fps)',
               ['Sentence model', 'AzSLD test people, seen sentences', 'AzSLD test people, unseen sentences',
                'JestDili.az held out (246)']) as t:
        for r in log_rows('E38', 'AzSLD test people, seen sentences (1,319)',
                          ['sign F1', 'seen sentences', 'unseen sentences', 'JestDili.az held out']):
            t.add(*r)
    return t


def t_person_progress():
    with Table('p1_person_progress', 'The outside signer (JestDili.az: a person and camera outside AzSLD; sentence '
               'models from E27 on train on 254 of their sentences) before and after E38, and the unseen-sentence '
               'target R1',
               ['Measure', 'Before E38 (as measured)', 'Before E38, at 30 fps', 'After E38']) as t:
        for r in log_rows('E38', 'JestDili.az (new person and camera) | before E38',
                          ['JestDili.az (new person and camera)', 'before E38 (as measured)', 'at the browser',
                           'after E38']):
            t.add(*r)
    return t


def _jd_words(ref):
    d = jload(ref)
    old = [x for x in d if not x['new']]
    new = [x for x in d if x['new']]
    m = lambda xs, k: sum(1 for x in xs if x.get(k)) / len(xs)
    return old, new, m


_WP = [  # (ad, e, JestDili faylı, AzSLD summary, run)
    ('random start, 858 labels (`w_r4_v10`)', 'E28', D + 'eval/e38/w_r4_v10.json', D + 'runs/w_r4_v10/train/summary.csv', 'r4_v10_s1'),
    ('+ hands rising and dropping (entry 0.5)', 'E38', D + 'eval/e38/w_w1.json', D + 'runs/e38_w1_entry/train/summary.csv', 'w1_entry'),
    ('… from the masked-frame encoder (P1)', 'E39', D + 'eval/e39/w_w1_p1.json', D + 'runs/e39_w1_p1/train/summary.csv', 'w1_p1'),
    ('… from the masked + contrastive encoder (P2)', 'E39', D + 'eval/e39/w_w2_p2.json', D + 'runs/e39_w2_p2/train/summary.csv', 'w2_p2'),
    ('… from P2, pretrained layers at 0.3 × lr', 'E39', D + 'eval/e39/w_w3_p2lr.json', D + 'runs/e39_w3_p2lr/train/summary.csv', 'w3_p2lr'),
    ('installed before E38 (all signers)', 'E28', D + 'eval/e38/w_installed.json', None, None),
    ('installed after E38 (all signers, entry 0.5)', 'E38', D + 'eval/e38/w_final_entry.json', None, None),
]


def t_words_person():
    with Table('p1_words_person', 'The word model on the outside signer: JestDili.az dictionary clips of AzSLD words '
               '(old) and of the 101 classes added from Slovo (new), at the browser\'s 30 fps; AzSLD test = 5 unseen '
               'signers (the installed models trained on them, so no AzSLD score)',
               ['Word model', 'Log', 'AzSLD W macro-F1', 'AzSLD S macro-F1', 'Old words top-1 / top-5',
                'Old, activity span top-1', 'Old, app\'s window top-1', 'New words top-1 / top-5']) as t:
        for name, e, jref, sref, run in _WP:
            try:
                old, new, m = _jd_words(jref)
            except Missing:
                t.add(name, e, *(['n/a'] * 6))
                continue
            if sref:
                az = (f3(num(sref, run, 'test_words_macro_f1')), f3(num(sref, run, 'test_signs_macro_f1')))
            else:
                az = ('–', '–')
            span = f3(m(old, 'span_1')) if 'span_1' in old[0] else '–'
            best = f3(m(old, 'best_1')) if 'best_1' in old[0] else '–'
            t.add(name, e, *az, f'{f3(m(old, "whole_1"))} / {f3(m(old, "whole_5"))}', span, best,
                  f'{f3(m(new, "whole_1"))} / {f3(m(new, "whole_5"))}')
        old, new, m = _jd_words(D + 'eval/e38/w_final_entry.json')
        cross('installed entry old top-1', m(old, 'whole_1'),
              lambda: log_num('E38', 'JestDili.az, top-1 / top-5 | installed', r'^old words \(340\), whole clip',
                      '`final_all_words_entry`', part=0))
    return t


def t_slovo():
    with Table('p1_slovo', 'Russian Sign Language (Slovo, 194 people) for AzSL words: initialization against clips '
               'as training data, on the outside signer by whether the word is in the RSL-AzSL map (E27, map v2)',
               ['Word model', 'Mapped words (112 clips)', 'Other words (228)', 'All (340)']) as t:
        for r in log_rows('E27', 'JestDili.az top-1 / top-5 | mapped (112 clips)',
                          ['JestDili.az top-1 / top-5', 'mapped (112 clips)', 'other (228)', 'all (340)']):
            t.add(*r)
    return t


def t_ssl_probe():
    with Table('p1_ssl_probe', 'Self-supervised pretraining (E39): a linear probe on the frozen encoder, Words_200 '
               'clips of train signers to val signers (200 words)', ['Encoder', 'Val top-1', 'Val macro-F1']) as t:
        for r in log_rows('E39', 'encoder | val top-1', ['encoder', 'val top-1', 'val macro-F1']):
            t.add(*r)
    return t


def t_ssl_fixed():
    ref = D + 'runs/e39_fixdec/cont/summary.csv'
    with Table('p1_ssl_fixed', 'Sentence models from the pretrained encoders with one decoding held fixed (E39; '
               'v5 protocol; JestDili.az = 246 held-out sentences of the outside signer, F1 / sign-to-text WER)',
               ['Start', 'Test F1', 'Test unseen', 'Unseen, learnable', 'Letters', 'Side view',
                'JestDili.az held out']) as t:
        for run, name, lr in [('s2_speed_fix', 'random (E38 S2)', r'^E38 S2'), ('s1_p1_fix', 'masked frames (P1)', r'^from P1'),
                              ('s2_p2_fix', 'masked + contrastive (P2)', r'^from P2')]:
            g = lambda c: f3(num(ref, run, c))
            jd = log_cell('E39', 'one decoding (S2\'s)', lr, 'JestDili.az held out (246)')
            t.add(name, g('test_f1_all'), g('test_unseen_sentences_f1_all'), g('test_unseen_learnable_f1_all'),
                  g('test_letters_f1_all'), g('test_side_f1_all'), jd.split(' [')[0])
    return t


_METHODS = [('M0_protocol', 'M0: the protocol (val unseen learnable, min_len 4-10)'),
            ('M0x_grid2-3', 'M0x: + min_len 2, 3'),
            ('M1_fastval', 'M1: unseen learnable, F1 averaged over 5 speeds'),
            ('M1a_fastval_all', 'M1a: all val, F1 averaged over 5 speeds'),
            ('M2_rec', 'M2: speed-scaled min_len (recording)'),
            ('M3_rec_fastval', 'M3: M2 chosen on sped-up val'),
            ('M4_seg', 'M4: speed-scaled min_len (segment)'),
            ('M5_seg_fastval', 'M5: M4 chosen on sped-up val')]


def t_decoding():
    ref = D + 'eval/e46/summary.json'
    with Table('p1_decoding', 'Choosing the decoding for fast signing (E46): mean over seven v5 sentence models; '
               'every rule chooses on AzSLD val only; JestDili.az = the outside signer\'s 246 held-out sentences',
               ['Rule', 'JestDili.az F1, mean (worst model)', 'AzSLD test F1', 'Test unseen', 'Unseen, learnable',
                'Letters', 'Test signed 1.5 × faster']) as t:
        by = defaultdict(list)
        for r in jload(ref):
            by[r['method']].append(r)
        for key, name in _METHODS:
            rs = by.get(key)
            if not rs:
                continue
            mean = lambda k: statistics.mean(r[k] for r in rs)
            t.add(name, f'{f3(mean("jd"))} ({f3(min(r["jd"] for r in rs))})', f3(mean('test')), f3(mean('unseen')),
                  f3(mean('ul')), f3(mean('letters')), f3(mean('fast')))
        cross('M1a mean jd', statistics.mean(r['jd'] for r in by['M1a_fastval_all']),
              lambda: log_num('E46', 'JestDili.az held out: mean F1 (worst model)', r'^M1a', 'JestDili.az held out: mean F1 (worst model)'))
    return t


def decoding_pairs():
    """Şəkil üçün: hər model üçün protokol və M1a (JestDili.az F1)."""
    data = jload(D + 'eval/e46/summary.json')
    out = {}
    for r in data:
        if r['method'] in ('M0_protocol', 'M1a_fastval_all'):
            out.setdefault(r['model'], {})[r['method']] = r['jd']
    return out


# --- hərflər ---

def t_letters():
    a = R + 'letters1/summary.csv'
    b = R + 'letters2/summary.csv'
    with Table('p1_letters', 'Fingerspelled letters from the hand alone (E8; top-1 / macro-F1 over 32 letters; test = '
               'unseen signers, photo contributors and clip runs)',
               ['Model', 'Test all', 'Sentences', 'Side view', 'Phone photos', 'Moving-letter clips']) as t:
        pair = lambda f, run, k: f'{f3(num(f, run, f"test_{k}_top1"))} / {f3(num(f, run, f"test_{k}_macro_f1"))}'
        for f, run, name in [(a, 'old_model', 'previous app model (20 frames × image points)'),
                             (a, 'hand', 'hand shape + movement (train signers)'),
                             (a, 'hand_pos', '+ the hand\'s place in the image'),
                             (b, 'final_hand', 'hand shape + movement, train + val (installed)')]:
            t.add(name, *[pair(f, run, k) for k in ('all', 'sentence', 'side', 'photo', 'clip')])
    return t


def t_letters_person():
    ref = D + 'eval/letters_jestdili/scores.json'
    with Table('p1_letters_person', 'Letters on another person: JestDili.az\'s 32 alphabet photos (E30; static letters '
               'only carry a hand shape; jittered = 30 augmented copies of each photo)',
               ['Letter model', 'Top-1 (32)', 'Top-3', 'Static right (of 24)', 'Moving right (of 8)', 'Mirrored top-1',
                'Jittered top-1', 'p(right letter)']) as t:
        sc = jget(ref, 'scores')
        for key, name in [('v2_hand', 'train signers only (E8)'), ('final_hand', 'train + val (E8, installed until E30)'),
                          ('final_hand_all', 'all AzSLD signers (installed)')]:
            s = sc[key]
            g = lambda *ks: _dig(s, ks)
            a = s['as is']
            t.add(name, f3(a['top1']), f3(a['top3']), _int(round(a['static_top1'] * a['static_n'])),
                  _int(round(a['moving_top1'] * a['moving_n'])), f3(g('mirrored', 'top1')), f3(g('jittered', 'top1')),
                  f3(a['p_true']))
    return t


def _dig(d, ks):
    for k in ks:
        if not isinstance(d, dict) or k not in d:
            return None
        d = d[k]
    return d


def _int(x):
    return '–' if x is None else str(int(x))


def t_letters_refine():
    ref = D + 'eval/e44/refine_final_hand.json'
    with Table('p1_letters_refine', 'All 32 letters in live signing: the letter model rereads each letter the sentence '
               'model finalizes (E44; AzSLD test, both models blind to the test people)',
               ['Rule', 'Precision', 'Recall', 'F1', 'Letters changed']) as t:
        b = jget(ref, 'baseline')
        t.add('sentence model alone', f3(b['precision']), f3(b['recall']), f3(b['f1']), '–')
        for th in ('0.5', '0.6', '0.7', '0.8'):
            r = jget(ref, ['refined', th])
            t.add(f'+ letter model, p ≥ {th}', f3(r['precision']), f3(r['recall']), f3(r['f1']),
                  r.get('changed', '–'))
    return t


# --- üz ---

def t_face():
    with Table('p1_face', 'Questions from the face (E31, E40): "a question sign among the recognized signs, or the '
               'face"; AzSLD test people (1,476 recordings, 338 questions) and JestDili.az held out (240, 43 questions)',
               ['', 'AzSLD test people', 'JestDili.az held out']) as t:
        for r in log_rows('E40', 'AzSLD test people (1,476 recordings, 338 questions) | JestDili.az held-out',
                          ['', 'AzSLD test people', 'JestDili.az held-out']):
            t.add(*r)
    return t


def t_face_tried():
    with Table('p1_face_tried', 'What the face channel tried (E40; question F1, AzSLD test with E31\'s recognizer / '
               'the installed twin; choices by 6-fold signer cross-validation plus half of JestDili.az)',
               ['Variant', 'Selection score', 'AzSLD test', 'JestDili.az held out']) as t:
        for r in log_rows('E40', 'selection score | AzSLD test', ['', 'selection score', 'AzSLD test',
                                                                   'JestDili.az held-out']):
            t.add(*r)
    return t


TABLES = [t_data, t_split, t_words_ablation, t_words_vocab, t_wordmode, t_cont_unseen, t_cont_recipes, t_cont_final,
          t_person_diag, t_person_scoring, t_person_progress, t_words_person, t_slovo, t_ssl_probe, t_ssl_fixed,
          t_decoding, t_letters, t_letters_person, t_letters_refine, t_face, t_face_tried]
