"""Məqalə 2 (dil qatı) cədvəlləri.

Bu qatın rəqəmlərinin çoxu repodakı alətlərin (tools/eval_text_gloss.mjs, eval_gloss_text.mjs) çıxışıdır; alət hər
dəfə öz commit-ində işləyib, nəticəsi yalnız jurnalda qalıb ("log"). Set C repodadır (ml/setc/setc.csv): xam sayılır.
"""
import re
from collections import Counter

from paperlib import Table, Missing, rows, log_rows, log_cell, log_num, cross, tool_text, f3, pct

S = 'repo:'


def _t2s_tool():
    """tools/eval_text_gloss.mjs çıxışı: {(bölmə, dəst): {words, letters, f1}}."""
    out, sec = {}, None
    for line in tool_text('eval_text_gloss').splitlines():
        if line and not line.startswith(' ') and not line.startswith('$') and not line.startswith('lexicon'):
            sec = 'native' if line.startswith('native') else 'azsld' if 'AzSLD style' in line else 'before'
        m = re.match(r'\s+(dev|test)\s+\d+ sentences \| words as signs\s+([\d.]+)% \| letters\s+(\d+) \| same gloss: '
                     r'P [\d.]+ R [\d.]+ F1 ([\d.]+)', line)
        if m and sec:
            out[(sec, m.group(1))] = dict(words=float(m.group(2)), letters=int(m.group(3)), f1=float(m.group(4)))
    return out


def _gates():
    """tools/ci_gates.mjs çıxışı: {ad: qiymət}."""
    out = {}
    for line in tool_text('ci_gates').splitlines():
        m = re.match(r'[✓✗] (.+?): ([\d.]+) \(', line)
        if m:
            out[m.group(1)] = float(m.group(2))
    return out


def _nopct(s):
    return s.replace(' %', '').replace('%', '').strip()


def t_t2s_progress():
    """Mətn → işarə: 49 gizli test cümləsində sözlərin işarə kimi payı, hərflə yığılanlar, eyni-qloss F1."""
    with Table('p2_t2s_progress', 'Text to sign on the 49 held-out AzSLD test sentences, step by step: share of text '
               'words shown as a sign (the rest fingerspelled), letters spelled, and same-gloss F1 against the sign '
               'sequence most signers used ("AzSLD style"; "native" = the rules of a native AzSL user, E22)',
               ['Step', 'Log', 'Words as signs', 'Letters spelled', 'Same-gloss F1, AzSLD style',
                'Same-gloss F1, native']) as t:
        e9 = 'Lexicon | Text → signs'
        for occ, step in [(0, 'exact spelling only, 292 AzSLD signs')]:
            q = {'Text → signs': '^before$', 'Sentences': '^test$'}
            t.add(step, 'E9', log_cell('E9', e9, q, 'Words as signs', occ=occ),
                  log_cell('E9', e9, q, 'Letters spelled', occ=occ),
                  log_cell('E9', e9, q, 'Same gloss P / R / F1', part=2, occ=occ), '–')
        q = {'Text → signs': 'word forms', 'Sentences': '^test$'}
        t.add('+ Azerbaijani word forms to signs (morphology), 292 signs', 'E9',
              log_cell('E9', e9, q, 'Words as signs'), log_cell('E9', e9, q, 'Letters spelled'),
              log_cell('E9', e9, q, 'Same gloss P / R / F1', part=2), '–')
        h10 = 'Sentences | Words as signs'
        t.add('+ every AzSLD sign in the lexicon (786)', 'E10', log_cell('E10', h10, r'^test', 'Words as signs'),
              log_cell('E10', h10, r'^test', 'Letters spelled'), log_cell('E10', h10, r'^test', 'Same gloss P / R / F1', part=2), '–')
        h17 = '| E16 | E17'
        e16 = log_cell('E17', h17, r'^text → sign, test', 'E16')
        e17 = log_cell('E17', h17, r'^text → sign, test', 'E17')
        t.add('+ negation, hyphens, words with no sign dropped', 'E16', *e16.split(' / '), '–')
        t.add('+ morphology fixes, one label spelling table', 'E17', *e17.split(' / '), '–')
        h18 = 'Text → sign: words as signs / letters / same-gloss F1'
        e18 = log_cell('E18', h18, r'^\+ numbers', 'test')
        t.add('+ derived words, numbers, idioms', 'E18', *e18.split(' / '), '–')
        h22 = 'Text → sign, same-gloss P / R / F1'
        t.add('native rules (tense, subject, BİRLİKDƏ) as a second mode', 'E22', '', '',
              log_cell('E22', h22, r'^AzSLD style', 'test', part=2), log_cell('E22', h22, r'^native', 'test', part=2))
        h24 = '| AzSLD only | shipped'
        t.add('+ 2,387 JestDili.az signs with a false-match guard', 'E24',
              log_cell('E24', h24, r'^AzSLD test words as signs', 'shipped'), '',
              log_cell('E24', h24, r'^AzSLD test same-gloss F1', 'shipped', part=0),
              log_cell('E24', h24, r'^AzSLD test same-gloss F1', 'shipped', part=1))
        h36 = 'same-gloss F1 | dev before'
        t.add('E36 follow-up fixes', 'E36', '', '', log_cell('E36 follow-up', h36, r'^AzSLD style', 'test after'),
              log_cell('E36 follow-up', h36, r'^native', 'test after'))
        try:
            tl = _t2s_tool()
            a, n = tl[('azsld', 'test')], tl[('native', 'test')]
            t.add('current code: 3,552 signs (E42), imperatives (E45)', 'tool', f'{a["words"]:.1f} %', a['letters'],
                  f3(a['f1']), f3(n['f1']))
            cross('t2s native F1 now = E36', n['f1'], lambda: log_num('E36 follow-up', h36, r'^native', 'test after'))
        except Missing:
            pass
    t.note = 'Empty cells were not reported at that step.'
    return t


def t_t2s_lexicon():
    with Table('p2_t2s_lexicon', 'Words shown as signs with a second sign source (JestDili.az), AzSLD style (E24): '
               'AzSLD\'s 492 sentence texts, JestDili.az\'s 500 sentence texts and 150k web sentences ranked by use',
               ['Lexicon', 'AzSLD', 'JestDili.az sentences', 'Web text']) as t:
        for r in log_rows('E24', 'Lexicon | AzSLD | JestDili.az sentences', ['Lexicon', 'AzSLD', 'JestDili.az sentences',
                                                                          'web text']):
            t.add(*r)
        r = log_cell('E24', '| AzSLD only | shipped', r'^words as signs', 'shipped')
        t.add('shipped, with the false-match guard', *[_nopct(x) + ' %' for x in r.split(' / ')])
    return t


def t_negation():
    with Table('p2_negation', 'Negated verbs in text to sign (E16): every negated form of the lexicon\'s verbs in six '
               'tenses', ['Code', 'Own negated sign', 'Verb + YOX', 'Positive sign (meaning flipped)', 'Spelled']) as t:
        for r in log_rows('E16', 'own negated sign | verb + YOX', ['Negated forms', 'own negated sign', 'verb + YOX',
                                                                    'POSITIVE sign', 'spelled']):
            t.add(*r)
    return t


def t_native_rules():
    with Table('p2_native_rules', 'Where a native AzSL user and the AzSLD dataset disagree (E21; the dataset\'s '
               'sentences were given as written text and signed word by word)',
               ['Rule (native user)', 'AzSLD', 'Before E22']) as t:
        for r in log_rows('E21', 'Rule (interview) | AzSLD', ['Rule (interview)', 'AzSLD', 'Today']):
            t.add(*r)
    return t


def t_native_f1():
    with Table('p2_native_f1', 'Following the native rules costs agreement with the dataset by design (E22: the rules '
               'add 142 signs to AzSLD\'s 492 sentences; the signers used the same sign in 4 of those sentences)',
               ['Text to sign, same-gloss P / R / F1', 'Dev (443 sentences)', 'Test (49 held out)']) as t:
        for r in log_rows('E22', 'Text → sign, same-gloss P / R / F1', ['Text → sign', 'dev', 'test']):
            t.add(*r)
    return t


def t_s2t_progress():
    """İşarə → mətn: söz xəta nisbəti (WER) addım-addım."""
    with Table('p2_s2t_progress', 'Sign to text, word error rate (%) against AzSLD\'s Azerbaijani text: annotated '
               'glosses (dev 443 sentences leave-one-out, test 49 held out), the sentence model\'s recognized glosses '
               'with the sentence left out ("new sentence", 1,484 test recordings), and the outside signer\'s JestDili.az '
               'sentences', ['Step', 'Log', 'Dev', 'Test', 'Recognized, new sentence', 'JestDili.az']) as t:
        h16 = 'WER (lower is better) | gloss string'
        t.add('the label string itself (no language layer)', 'E16',
              log_cell('E16', h16, r'^annotated glosses, dev', 'gloss string'),
              log_cell('E16', h16, r'^annotated glosses, test', 'gloss string'),
              log_cell('E16', h16, r'^recognized, new sentence', 'gloss string'), '')
        t.add('gloss2text: counted word forms + agreement rules', 'E16',
              log_cell('E16', h16, r'^annotated glosses, dev', 'gloss2text'),
              log_cell('E16', h16, r'^annotated glosses, test', 'gloss2text'),
              log_cell('E16', h16, r'^recognized, new sentence', 'gloss2text').split(' (')[0], '')
        h17 = '| E16 | E17'
        t.add('+ morphology hygiene, label spelling table', 'E17',
              log_cell('E17', h17, r'^sign → text, dev', 'E17').split(' / ')[0],
              log_cell('E17', h17, r'^sign → text, test', 'E17').split(' / ')[0],
              log_cell('E17', h17, r'^recognized, new sentence', 'E17').split(' / ')[0], '')
        h23 = 'Sign → text, WER / chrF | dev (LOO)'
        t.add('+ native grammar read back (verb + YOX / OLMAQ / OLACAQ …)', 'E23',
              log_cell('E23', h23, r'^native grammar', 'dev (LOO)').split(' / ')[0],
              log_cell('E23', h23, r'^native grammar', 'test').split(' / ')[0],
              log_cell('E23', h23, r'^native grammar', 'recognized new sentence').split(' / ')[0], '')
        h26 = '| dev | test | recognized new | JestDili.az'
        t.add('rules from the outside signer\'s errors (drop threshold, have-sentences, cases)', 'E26',
              *[log_cell('E26', h26, r'^stem vowel elision', c) for c in ('dev', 'test', 'recognized new', 'JestDili.az')])
        t.add('+ grammar rules each checked on all four sets', 'E27',
              *[log_cell('E27', h26, r'^xəbər / cavab', c) for c in ('dev', 'test', 'recognized new', 'JestDili.az')])
        hr6 = 'AzSLD | before | R6'
        r6 = log_cell('E30', hr6, r'^all sentences', 'R6').split(' / ')
        t.add('+ fingerspelled names inside sentences (R6)', 'E30', *r6, '')
        h33 = 'sign → text WER (chrF) | rules'
        g = lambda rx, c: log_cell('E33', h33, rx, c).split(' (')[0].replace(' %', '')
        t.add('+ the learned word-form model under the rules (installed)', 'E33',
              g(r'^annotated glosses, dev', '+ form model'), g(r'^annotated glosses, test', '+ form model'),
              g(r'^recognized glosses, new sentence', '+ form model'), g(r'^JestDili.az held-out 246', '+ form model'))
        try:
            gt = _gates()
            t.add('current code, rules only (CI gates run)', 'tool', f1_(gt['s2t dev WER %']), f1_(gt['s2t test WER %']),
                  '', '')
            t.add('current code, with the form model (CI gates run)', 'tool', f1_(gt['s2t + form tagger dev WER %']),
                  f1_(gt['s2t + form tagger test WER %']), f1_(gt['s2t + form tagger recognized new sentence WER %']), '')
            cross('s2t tagger test now = E33', gt['s2t + form tagger test WER %'],
                  lambda: float(g(r'^annotated glosses, test', '+ form model')))
        except (Missing, KeyError):
            pass
        for r in t.rows:
            r[2:] = [_nopct(x) for x in r[2:]]
    t.note = ('JestDili.az column: E26-E27 on all 500 sentences with the installed recognizer of the time; E33 on the '
              '246 held-out sentences with the held-out twin and the sign LM (E32). Empty = not measured.')
    return t


def t_form_model():
    with Table('p2_form_model', 'The learned word-form model (E33): sign to text WER (chrF) with the rules alone and with '
               'the model mixed under them (λ 0.6); paired bootstrap over sentences',
               ['Set', 'Rules', '+ form model', 'Difference, 95 % interval']) as t:
        for r in log_rows('E33', 'sign → text WER (chrF) | rules', ['sign → text WER (chrF)', 'rules', '+ form model',
                                                                     'difference']):
            t.add(*r)
    return t


def t_corpus():
    with Table('p2_corpus', 'A web corpus as extra examples for the counts (E18): HPLT sentences turned into pseudo-'
               'glosses by the text-to-sign path; sign to text on annotated glosses, WER / chrF',
               ['Counts from', 'Dev (leave-one-out)', 'Test']) as t:
        for r in log_rows('E18', 'Sign → text, annotated glosses: WER / chrF', ['Sign → text', 'dev (LOO)', 'test']):
            t.add(*r)
    return t


def t_sign_lm():
    with Table('p2_sign_lm', 'A sign language model from the pseudo-gloss corpus in the decoder (E32): the outside signer\'s '
               '246 held-out JestDili.az sentences (held-out twin of the installed recipe)',
               ['Decoding', 'Precision', 'Recall (known words)', 'F1', 'Sign to text WER']) as t:
        for r in log_rows('E32', 'precision | recall (known words) | F1 | sign → text WER',
                          ['', 'precision', 'recall (known words)', 'F1', 'sign → text WER']):
            t.add(*r)
    return t


def t_lm_text():
    with Table('p2_lm_text', 'Sign to text on AzSLD\'s recognized new sentences (E32): what decoding can and cannot '
               'recover', ['Recognizer', 'decode()', '+ sign LM (shipped)', 'Best of 3 alternatives',
                           'Annotated glosses (no recognition errors)']) as t:
        for r in log_rows('E32', 'text WER, new sentence', ['text WER, new sentence', '`decode()`', '+ sign LM',
                                                             'the best of the 3 alternatives', 'annotated glosses']):
            t.add(*r)
    return t


def t_face_text():
    with Table('p2_face_text', 'The face channel in the text (E31; annotated glosses through gloss2text, WER without '
               'punctuation): oracle question labels against the face model\'s decisions',
               ['', 'Oracle labels: dev / test WER', 'Face model per recording: dev / test WER']) as t:
        for r in log_rows('E31', 'oracle labels: dev / test WER', ['', 'oracle labels', 'face model per recording']):
            t.add(*r)
    return t


_DOMAIN = {'gündəlik həyat': 'daily life', 'sosial xidmət': 'social services (DOST, ASAN)', 'sağlıq': 'health',
           'bank və pul': 'bank and money'}
_TAG = {'buraxılmış mübtəda': 'dropped subject (1st / 2nd person verb, no pronoun)', 'sual sözü': 'wh-question',
        'hə/yox sualı': 'yes/no question', 'zaman olmaq': 'past tense (native: verb + OLMAQ)', 'inkar': 'negation',
        'rəqəm': 'numbers', 'zaman olacaq': 'future tense (native: verb + OLACAQ)',
        'zaman lazım': '-malı (native: verb + LAZIM)', 'birlikdə': '"ilə" with a person (native: BİRLİKDƏ)'}


def f1_(x):
    return f'{x:.1f}'


def t_setc():
    ref = S + 'ml/setc/setc.csv'
    with Table('p2_setc', 'Set C, the draft test set for both directions (E25; `ml/setc/setc.csv`): 150 sentences '
               'written for the product\'s domains, alternately dev / test within each domain; tags from our own '
               'analysis', ['Domain', 'Dev', 'Test', 'All']) as t:
        data = rows(ref)
        by = Counter((r['domain'], r['split']) for r in data)
        doms = sorted({r['domain'] for r in data}, key=lambda d: -sum(by[(d, s)] for s in ('dev', 'test')))
        for d in doms:
            t.add(_DOMAIN.get(d, d), by[(d, 'dev')], by[(d, 'test')], by[(d, 'dev')] + by[(d, 'test')])
        t.add('all', sum(by[(d, 'dev')] for d in doms), sum(by[(d, 'test')] for d in doms), len(data))
    return t


def t_setc_tags():
    ref = S + 'ml/setc/setc.csv'
    with Table('p2_setc_tags', 'What set C\'s sentences test (tags of `ml/setc/setc.csv`; a sentence can have several)',
               ['Tag', 'Sentences']) as t:
        tags = Counter()
        for r in rows(ref):
            for tg in (r['tags'] or '').split(';'):
                tg = tg.strip()
                if tg:
                    tags[tg] += 1
        for tg, n in tags.most_common():
            t.add(_TAG.get(tg, tg), n)
    return t


def t_review():
    with Table('p2_review', 'The review package for a native AzSL user (E36, rebuilt with section n10 in E43): '
               'questions per section; every answer maps to a data change by script',
               ['Section', 'Questions']) as t:
        for r in log_rows('E36', 'Section | Questions | From', ['Section', 'Questions']):
            t.add(*r)
    return t


def t_space():
    with Table('p2_space', 'Directional verbs from the text (E43, a prototype behind a switch): persons found in the '
               'text and the signing hand\'s palm at the verb\'s first and last frame (x across, z in front of the '
               'chest, cm)', ['Sentence', 'Sign, persons', 'Lexicon form: start → end', 'Spatial: start → end']) as t:
        for r in log_rows('E43', 'sign, persons | lexicon form', ['sentence', 'sign, persons', 'lexicon form',
                                                                   'spatial']):
            t.add(*r)
    return t


TABLES = [t_t2s_progress, t_t2s_lexicon, t_negation, t_native_rules, t_native_f1, t_s2t_progress, t_corpus,
          t_form_model, t_sign_lm, t_lm_text, t_face_text, t_setc, t_setc_tags, t_review, t_space]
