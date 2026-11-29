"""Məqalə 3 (avatar) cədvəlləri.

V3 (geri tərcümə) hesabatları xamdır: data:eval/v3, eval/v3hands, eval/e41, eval/e43 (tools/backtranslate.mjs çıxışı).
Əl yoxlamalarının (measure_hands) tarixi cədvəlləri jurnaldan gəlir.
"""
from paperlib import Table, Missing, jget, jload, log_rows, log_cell, log_num, cross, f3, pct

D = 'data:'


def t_pose_model():
    with Table('p3_pose_model', 'Which MediaPipe pose model for the avatar lexicon (E10; 40 signs, 37 signers; wrist '
               'error = pose wrist against the hand landmarker\'s wrist; jitter = mean |second difference|)',
               ['Pose model', 'Mode', 'Wrist error px, median / p90', 'Jitter mm/frame²', 'ms/frame']) as t:
        for r in log_rows('E10', 'Pose model | Mode', ['Pose model', 'Mode', 'Wrist error', 'Jitter', 'ms/frame']):
            t.add(*r)
    return t


def t_depth():
    with Table('p3_depth', 'Which single-camera depth is right: the same moment seen from AzSLD\'s front and side '
               'cameras, the hands\' distance in front of the body in a body frame (E11; median [IQR])',
               ['Forward depth, shoulder widths', 'Front view', 'Side view', '|front − side|',
                'Correlation front ↔ side']) as t:
        for r in log_rows('E11', 'Forward depth, shoulder widths', ['Forward depth', 'Front view', 'Side view',
                                                                    'front − side', 'Correlation']):
            t.add(*r)
    return t


def t_lexicon_e10():
    with Table('p3_lexicon_e10', 'The avatar lexicon from every AzSLD sign (E10; `tools/measure_hands.mjs` over each '
               'word\'s frames)', ['Check', 'Old (292, lite IMAGE)', 'Lite VIDEO, same 292', 'Heavy VIDEO, same 292',
                                  'New, all 786']) as t:
        for r in log_rows('E10', 'Old (292, lite IMAGE', ['', 'Old (292', 'Lite VIDEO', 'Heavy VIDEO', 'New, all 786']):
            t.add(*r)
    return t


def t_chest():
    with Table('p3_chest', 'Real depth makes the arm solver worse (E12; all 786 signs): lite\'s near-constant depth '
               'against heavy\'s depth with the chest mapping and elbows moved out of the torso',
               ['Check', 'lite', 'lite + chest', 'heavy', 'heavy + chest + elbows']) as t:
        for r in log_rows('E12', 'lite | lite + chest | heavy', ['', 'lite', 'lite + chest', 'heavy',
                                                                  'heavy + chest + elbows']):
            t.add(*r)
    return t


def t_contact():
    with Table('p3_contact', 'Contact signs (E13): two-handed words whose signers\' fingers touch may overlap as much '
               'as the signer\'s own hands (38 words; the other 748 unchanged by construction)',
               ['Check (all 786 words)', 'Before', 'After']) as t:
        for r in log_rows('E13', '| Before | After', ['', 'Before', 'After']):
            t.add(*r)
    return t


def t_elbow():
    with Table('p3_elbow', 'The raised elbow (E28; 500 sampled words): a cost on every cm of elbow above or out beyond '
               'the signer\'s own, in the word IK and the body fix',
               ['Setting', 'Right elbow raised (frames)', 'Words with ≥ 3 raised frames (right / left)',
                'Palm in body (words)', 'Arm in body', 'Wrist > 5° over the limit']) as t:
        for r in log_rows('E28', 'right elbow raised (frames)', ['', 'right elbow raised', 'words with ≥ 3 raised',
                                                                  'palm in body', 'arm in body', 'wrist > 5°']):
            t.add(*r)
    return t


# --- V3: geri tərcümə ---

def _v3(ref, mode='avatar'):
    m = jget(D + ref, ['modes', mode])
    a = m['all']
    return dict(f1=a['f1'], wer=a['wer'], az=m.get('azsld', {}).get('f1'), c=m.get('setc', {}).get('f1'),
                sec=a.get('seconds'), p=a.get('precision'), r=a.get('recall'))


_V3 = [  # (addım, log, fayl, rejim)
    ('old player: fixed waits, no transitions', 'E34', 'eval/v3/p3_fixed.json', 'avatar'),
    ('natural timing (gaps fitted on AzSLD), spring only', 'E34', 'eval/v3/p3_natural.json', 'avatar'),
    ('natural timing + fitted path between signs (A1 default)', 'E34', 'eval/v3/p3_a1.json', 'avatar'),
    ('the signers\' own lexicon clips, old timing', 'E34', 'eval/v3/baseline.json', 'source'),
    ('before E37 (new avatar file)', 'E37', 'eval/v3hands/base_new.json', 'avatar'),
    ('hand orientation: image depth × 2.17', 'E37', 'eval/v3hands/d217.json', 'avatar'),
    ('… × 2.6', 'E37', 'eval/v3hands/d26.json', 'avatar'),
    ('… × 1.8 + the avatar\'s knuckle line', 'E37', 'eval/v3hands/d18k.json', 'avatar'),
    ('… × 2.17 + knuckle line', 'E37', 'eval/v3hands/d217k.json', 'avatar'),
    ('… × 2.17 + knuckle line + guards (new default)', 'E37', 'eval/v3hands/final3.json', 'avatar'),
    ('the signers\' own lexicon clips, natural timing', 'E37', 'eval/v3hands/base_new.json', 'source'),
]


def t_v3():
    with Table('p3_v3', 'V3, back-translation: the avatar\'s sentences read back by the installed sentence model '
               '(199 sentences: 49 AzSLD test + 150 set C draft; 3 clock phases; sign F1 over intended signs the model '
               'knows). Rows run back to back on the same lexicon and recognizer within each log entry',
               ['Avatar', 'Log', 'Sign F1', 'Precision / recall', 'WER', 'AzSLD test F1', 'Set C F1',
                's / sentence']) as t:
        for name, e, ref, mode in _V3:
            v = _v3(ref, mode)
            t.add(name, e, f3(v['f1']), f'{f3(v["p"])} / {f3(v["r"])}', pct(v['wer']), f3(v['az']), f3(v['c']),
                  f'{v["sec"]:.1f}' if v['sec'] else '–')
        cross('E37 final F1', _v3('eval/v3hands/final3.json')['f1'],
              lambda: log_num('E37', 'V3 | sign F1 | WER | AzSLD test F1', r'^E37 \(2.17', 'sign F1'))
    return t


_V3B = [  # E41 və E43: hər biri öz bazası ilə
    ('E37 code (baseline, 3 phases)', 'E41', 'eval/e41/base.json'),
    ('springs × 2', 'E41', 'eval/e41/spring2.json'),
    ('springs × 0.7', 'E41', 'eval/e41/spring07.json'),
    ('path ends 120 ms before the gap does', 'E41', 'eval/e41/arrive120.json'),
    ('springs × 2 in transitions only', 'E41', 'eval/e41/tstiff2.json'),
    ('finger flexion in the knuckle line\'s frame', 'E41', 'eval/e41/fk.json'),
    ('hand orientation from world landmarks', 'E41', 'eval/e41/worient.json'),
    ('halfway between image and world orientation', 'E41', 'eval/e41/wmid.json'),
    ('A1: learned transition model (MLP)', 'E41', 'eval/e41/a1.json'),
    ('A1 medians only', 'E41', 'eval/e41/a1med.json'),
    ('E41 end state (nothing kept, 3 phases)', 'E41', 'eval/e41/final.json'),
    ('E42 lexicon (3,552 signs), E38 sentence model', 'E43', 'eval/e43/v3_head.json'),
    ('directional verbs, switch off', 'E43', 'eval/e43/v3_off.json'),
    ('directional verbs, switch on', 'E43', 'eval/e43/v3_on.json'),
]


def t_v3_null():
    with Table('p3_v3_null', 'What did not raise V3 (E41, one clock phase unless marked) and the directional-verb '
               'switch (E43, after the E38 sentence model and the E42 lexicon: a new baseline)',
               ['Avatar', 'Log', 'Sign F1', 'WER', 'AzSLD test F1', 'Set C F1']) as t:
        for name, e, ref in _V3B:
            v = _v3(ref)
            t.add(name, e, f3(v['f1']), pct(v['wer']), f3(v['az']), f3(v['c']))
    return t


_MIX = [('avatar', 'avatar'), ('source', 'signer\'s clips'),
        ('shape', 'avatar, clip\'s hand shape and orientation at the avatar\'s wrist'),
        ('place', 'avatar\'s hand shape and orientation at the clip\'s wrist'), ('pose', 'avatar, clip\'s pose points'),
        ('right', 'avatar, clip\'s right hand (everything)'), ('left', 'avatar, clip\'s left hand (everything)'),
        ('detect', 'avatar, clip\'s hand detection pattern'), ('depth', 'avatar, clip\'s image z only')]
_MIX_FIXED = [('avatar', 'avatar'), ('source', 'signer\'s clips'),
              ('shape', 'avatar, clip\'s hand shape and orientation at the avatar\'s wrist'),
              ('right', 'avatar, clip\'s right hand (everything)'), ('left', 'avatar, clip\'s left hand (everything)'),
              ('detect', 'avatar, clip\'s hand detection pattern'), ('image', 'avatar, clip\'s image hand shape only'),
              ('world', 'avatar, clip\'s world hand shape only')]
_GROUPS = [('all', 'all'), ('hands LR', 'two-handed'), ('hands R', 'one-handed'), ('first', 'first sign'),
           ('later', 'later signs')]


def t_swap():
    ref = D + 'eval/v3hands/swap_base.json'
    with Table('p3_swap', 'The swap test (E37, before the fix; 199 sentences, one clock phase): each sentence played by '
               'the avatar and the signers\' clips at once, frames mixed, read by the sentence model; recall of the '
               'intended signs', ['Frames', *[g for _, g in _GROUPS]]) as t:
        tally = jget(ref, 'tally')
        for key, name in _MIX:
            if key not in tally:
                continue
            g = tally[key]
            t.add(name, *[f3(g[k][1] / g[k][0]) if k in g and g[k][0] else '–' for k, _ in _GROUPS])
    return t


def t_swap_fixed():
    ref = D + 'eval/v3hands/swap_d217k.json'
    with Table('p3_swap_fixed', 'The swap test after the orientation fix (E37: depth × 2.17 + knuckle line)',
               ['Frames', *[g for _, g in _GROUPS]]) as t:
        tally = jget(ref, 'tally')
        for key, name in _MIX_FIXED:
            if key not in tally:
                continue
            g = tally[key]
            t.add(name, *[f3(g[k][1] / g[k][0]) if k in g and g[k][0] else '–' for k, _ in _GROUPS])
    return t


def t_zscale():
    with Table('p3_zscale', 'MediaPipe\'s image depth is compressed (E37): median angle between the hand orientation '
               'from image landmarks (z scaled by k) and from world landmarks, 21,964 hand frames',
               ['k', '1 (before)', '1.5', '2', '2.17 (1/0.46)', '2.5', '3', '4']) as t:
        for r in log_rows('E37', 'k | 1 (before)', ['k', '1 (before)', '1.5', '2', '2.17', '2.5', '3', '4']):
            t.add(*r)
    return t


def t_a1():
    ref = D + 'eval/e41/a1_rel.json'
    with Table('p3_a1', 'A learned transition model (E41, A1): mean absolute error on the test signers\' 6,054 '
               'transitions (AzSLD sentence landmarks; palm offsets in shoulder widths)',
               ['Quantity', 'E34\'s fitted path', 'AzSLD medians', 'A1 (MLP)']) as t:
        test = jget(ref, 'test')
        for k, v in test.items():
            t.add(k, f'{v["E34"]:.4f}', f'{v["median"]:.4f}', f'{v["model"]:.4f}')
    return t


def t_lexicon_sources():
    with Table('p3_lexicon_sources', 'The lexicon by source (E42; `measure_hands.mjs` over all 3,552 signs, default '
               'avatar; shares of signs)', ['Source', 'Signs', 'Hand in hand > 5 mm', 'Placement median / p90',
                                           'Palm in body', 'Arm in body', 'Out of frame', 'Wrist > 5°',
                                           'Over the ceiling']) as t:
        for r in log_rows('E42', 'signs | hand in hand > 5 mm', ['', 'signs', 'hand in hand', 'placement',
                                                                  'palm in body', 'arm in body', 'out of frame',
                                                                  'wrist > 5°', 'over the ceiling']):
            t.add(*r)
    return t


def t_later():
    with Table('p3_later', 'Later signs are mostly other signs (E41): recall of the intended signs by position; for '
               'the 35 classes that occur both first and later, the avatar drops as much as the clips do',
               ['Position', 'Avatar', 'Clips', 'Same 35 classes: avatar', 'Same 35 classes: clips']) as t:
        for r in log_rows('E41', 'position | avatar | clips', [0, 1, 2, 3, 4]):
            t.add(*r)
    return t


TABLES = [t_pose_model, t_depth, t_lexicon_e10, t_chest, t_contact, t_elbow, t_v3, t_swap, t_swap_fixed, t_zscale,
          t_v3_null, t_later, t_a1, t_lexicon_sources]
