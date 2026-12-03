**Table: Text to sign on the 49 held-out AzSLD test sentences, step by step: share of text words shown as a sign (the rest fingerspelled), letters spelled, and same-gloss F1 against the sign sequence most signers used ("AzSLD style"; "native" = the rules of a native AzSL user, E22)**

| Step | Log | Words as signs | Letters spelled | Same-gloss F1, AzSLD style | Same-gloss F1, native |
|---|---|---|---|---|---|
| exact spelling only, 292 AzSLD signs | E9 | 47.6 % | 849 | 0.616 | – |
| + Azerbaijani word forms to signs (morphology), 292 signs | E9 | 77.1 % | 363 | 0.768 | – |
| + every AzSLD sign in the lexicon (786) | E10 | 92.6 % | 103 | 0.858 | – |
| + negation, hyphens, words with no sign dropped | E16 | 93.8 % | 96 | 0.880 | – |
| + morphology fixes, one label spelling table | E17 | 93.8 % | 96 | 0.885 | – |
| + derived words, numbers, idioms | E18 | 95.2 % | 68 | 0.893 | – |
| native rules (tense, subject, BİRLİKDƏ) as a second mode | E22 |  |  | 0.893 | 0.856 |
| + 2,387 JestDili.az signs with a false-match guard | E24 | 95.6 % |  | 0.890 | 0.853 |
| E36 follow-up fixes | E36 |  |  | 0.890 | 0.853 |
| current code: 3,552 signs (E42), imperatives (E45) | tool | 96.4 % | 56 | 0.890 | 0.853 |

*Empty cells were not reported at that step.* *Source (raw + log): gen:tools/eval_text_gloss.txt, log:ml/EXPERIMENTS.md E10, log:ml/EXPERIMENTS.md E17, log:ml/EXPERIMENTS.md E18, log:ml/EXPERIMENTS.md E22, log:ml/EXPERIMENTS.md E24, log:ml/EXPERIMENTS.md E36 follow-up, log:ml/EXPERIMENTS.md E9.*

**Table: Words shown as signs with a second sign source (JestDili.az), AzSLD style (E24): AzSLD's 492 sentence texts, JestDili.az's 500 sentence texts and 150k web sentences ranked by use**

| Lexicon | AzSLD | JestDili.az sentences | Web text |
|---|---|---|---|
| ours (786) | 96.6 % | 85.7 % | 45.8 % |
| + 500 most used JestDili.az signs | 97.1 % | 89.9 % | 58.9 % |
| + 1,000 most used | 97.3 % | 91.6 % | 61.6 % |
| + all 2,387 (first variant of each) | 97.4 % | 92.4 % | 63.0 % |
| shipped, with the false-match guard | 97.3 % | 91.3 % | 59.4 % |

*Source (log): log:ml/EXPERIMENTS.md E24.*

**Table: Negated verbs in text to sign (E16): every negated form of the lexicon's verbs in six tenses**

| Code | Own negated sign | Verb + YOX | Positive sign (meaning flipped) | Spelled |
|---|---|---|---|---|
| before | 90 | – | 313 | 503 |
| after | 102 | 804 | 0 | 0 |

*Source (log): log:ml/EXPERIMENTS.md E16.*

**Table: Where a native AzSL user and the AzSLD dataset disagree (E21; the dataset's sentences were given as written text and signed word by word)**

| Rule (native user) | AzSLD | Before E22 |
|---|---|---|
| "ilə" is BİRLİKDƏ (MƏN ANA BİRLİKDƏ BAZAR GETMƏK) | not signed, 0 of 6 | dropped (E16) |
| a dropped subject is signed ("gəldim" = MƏN GƏLMƏK) | not added, 0 of 25 | not added |
| past = verb + OLMAQ, future = verb + OLACAQ, "always" | 4 of 65 past, 5 of 21 future sentences | not shown |
| "-malı" = verb + MÜTLƏQ (no clip; LAZIM is the closest) | LAZIM 1 of 12 | dropped: "gəlməliyəm" plays GƏLMƏK |

*Source (log): log:ml/EXPERIMENTS.md E21.*

**Table: Following the native rules costs agreement with the dataset by design (E22: the rules add 142 signs to AzSLD's 492 sentences; the signers used the same sign in 4 of those sentences)**

| Text to sign, same-gloss P / R / F1 | Dev (443 sentences) | Test (49 held out) |
|---|---|---|
| AzSLD style (E18 + possessive pronouns) | 0.907 / 0.896 / 0.901 | 0.899 / 0.886 / 0.893 |
| native rules (the app) | 0.855 / 0.897 / 0.875 | 0.827 / 0.886 / 0.856 |

*Source (log): log:ml/EXPERIMENTS.md E22.*

**Table: Sign to text, word error rate (%) against AzSLD's Azerbaijani text: annotated glosses (dev 443 sentences leave-one-out, test 49 held out), the sentence model's recognized glosses with the sentence left out ("new sentence", 1,484 test recordings), and the outside signer's JestDili.az sentences**

| Step | Log | Dev | Test | Recognized, new sentence | JestDili.az |
|---|---|---|---|---|---|
| the label string itself (no language layer) | E16 | 62.7 | 68.6 | 66.1 |  |
| gloss2text: counted word forms + agreement rules | E16 | 49.7 | 50.2 | 53.0 |  |
| + morphology hygiene, label spelling table | E17 | 48.6 | 49.3 | 51.8 |  |
| + native grammar read back (verb + YOX / OLMAQ / OLACAQ …) | E23 | 48.5 | 49.3 | 51.8 |  |
| rules from the outside signer's errors (drop threshold, have-sentences, cases) | E26 | 46.5 | 47.2 | 50.1 | 65.3 |
| + grammar rules each checked on all four sets | E27 | 42.0 | 44.1 | 46.5 | 62.3 |
| + fingerspelled names inside sentences (R6) | E30 | 41.9 | 42.8 | 46.3 |  |
| + the learned word-form model under the rules (installed) | E33 | 37.9 | 39.3 | 42.5 | 57.5 |
| current code, rules only (CI gates run) | tool | 41.9 | 42.8 |  |  |
| current code, with the form model (CI gates run) | tool | 37.9 | 39.3 | 42.5 |  |

*JestDili.az column: E26-E27 on all 500 sentences with the installed recognizer of the time; E33 on the 246 held-out sentences with the held-out twin and the sign LM (E32). Empty = not measured.* *Source (raw + log): gen:tools/ci_gates.txt, log:ml/EXPERIMENTS.md E16, log:ml/EXPERIMENTS.md E17, log:ml/EXPERIMENTS.md E23, log:ml/EXPERIMENTS.md E26, log:ml/EXPERIMENTS.md E27, log:ml/EXPERIMENTS.md E30, log:ml/EXPERIMENTS.md E33.*

**Table: A web corpus as extra examples for the counts (E18): HPLT sentences turned into pseudo-glosses by the text-to-sign path; sign to text on annotated glosses, WER / chrF**

| Counts from | Dev (leave-one-out) | Test |
|---|---|---|
| AzSLD only (E17 and this run) | 48.6 % / 61.1 | 49.3 % / 60.2 |
| + 10,000 pairs, α 0.1 / 0.3 | 47.7 % / 61.4 · 47.8 % / 61.4 | 50.2 % / 59.3 · 48.0 % / 61.7 |
| + 13,820 pairs with MƏN / SƏN / BİZ / SİZ, α 0.1 / 0.3 | 47.7 % / 61.6 · 47.6 % / 61.7 | 50.7 % / 58.7 · 47.6 % / 61.2 |
| + 62,010 pairs, α 0.03 (best on dev) | 47.0 % / 62.0 | 49.8 % / 59.1 |
| + 62,010 pairs, α 0.1 | 47.3 % / 62.0 | 48.9 % / 61.2 |
| + 62,010 pairs, α 0.3 | 48.0 % / 61.8 | 46.3 % / 62.8 |

*Source (log): log:ml/EXPERIMENTS.md E18.*

**Table: The learned word-form model (E33): sign to text WER (chrF) with the rules alone and with the model mixed under them (λ 0.6); paired bootstrap over sentences**

| Set | Rules | + form model | Difference, 95 % interval |
|---|---|---|---|
| annotated glosses, dev 443 (counts leave-one-out, model 10-fold) | 41.9 % (66.6) | 37.9 % (69.3) | −4.0 [−5.4, −2.8]; 101 sentences better, 36 worse |
| annotated glosses, test 49 | 42.8 % (66.2) | 39.3 % (70.0) | −3.5 [−6.9, −0.4]; 10 better, 3 worse |
| recognized glosses, new sentence, 1,484 test recordings | 46.3 % (62.8) | 42.5 % (65.5) | −3.8 [−4.5, −3.2]*; 315 better, 88 worse |
| recognized, nearest AzSLD sentence else gloss2text (new / known) | 48.1 / 4.7 % | 44.2 / 4.9 % |  |
| R6: spelled sentences dev 23 / test 4 / recognized 96 | 41.0 / 38.5 / 47.5 % | 33.8 / 38.5 / 44.0 % | spelled words right 21/23, 4/5 (same) |
| JestDili.az held-out 246 (outside signer), installed decoding (E32) | 57.5 % | 57.5 % | 0.0 [−1.8, +1.8]; 25 better, 24 worse |
| JestDili.az held-out, greedy decoding | 60.3 % | 60.2 % | −0.1 [−2.0, +1.7] |

*Source (log): log:ml/EXPERIMENTS.md E33.*

**Table: A sign language model from the pseudo-gloss corpus in the decoder (E32): the outside signer's 246 held-out JestDili.az sentences (held-out twin of the installed recipe)**

| Decoding | Precision | Recall (known words) | F1 | Sign to text WER |
|---|---|---|---|---|
| `decode()` | 0.618 | 0.755 | 0.680 | 60.3 % |
| + sign LM, left to right (shipped) | 0.659 | 0.754 | 0.703 | 57.5 % |
| + sign LM, beam's best | 0.652 | 0.752 | 0.698 | 58.3 % |

*Source (log): log:ml/EXPERIMENTS.md E32.*

**Table: Sign to text on AzSLD's recognized new sentences (E32): what decoding can and cannot recover**

| Recognizer | decode() | + sign LM (shipped) | Best of 3 alternatives | Annotated glosses (no recognition errors) |
|---|---|---|---|---|
| `cont_v15/final_merged` (the eval's default) | 46.3 % | 46.2 % | 43.1 % | 41.3 % |
| `e29_v5_slovo` | 49.0 % | 48.8 % (beam's best 48.4 %) | 45.0 % | 41.3 % |

*Source (log): log:ml/EXPERIMENTS.md E32.*

**Table: The face channel in the text (E31; annotated glosses through gloss2text, WER without punctuation): oracle question labels against the face model's decisions**

|  | Oracle labels: dev / test WER | Face model per recording: dev / test WER |
|---|---|---|
| no face channel | 41.95 / 44.10 | 40.71 / 39.92 |
| "?" only | 41.95 / 44.10 ("?" always right) | 40.71 / 39.92 ("?" P 0.82, R 0.76) |
| "?" + "-mı" on yes/no questions | 41.67 / 43.23 | 41.04 / 39.92 |
| negation (only when there is no manual negation) | 41.95 / 44.10 (never fires) | 41.56 / 40.94 |

*Source (log): log:ml/EXPERIMENTS.md E31.*

**Table: Set C, the draft test set for both directions (E25; `ml/setc/setc.csv`): 150 sentences written for the product's domains, alternately dev / test within each domain; tags from our own analysis**

| Domain | Dev | Test | All |
|---|---|---|---|
| daily life | 23 | 22 | 45 |
| social services (DOST, ASAN) | 20 | 20 | 40 |
| health | 18 | 17 | 35 |
| bank and money | 15 | 15 | 30 |
| all | 76 | 74 | 150 |

*Source (raw): repo:ml/setc/setc.csv.*

**Table: What set C's sentences test (tags of `ml/setc/setc.csv`; a sentence can have several)**

| Tag | Sentences |
|---|---|
| dropped subject (1st / 2nd person verb, no pronoun) | 40 |
| wh-question | 27 |
| yes/no question | 22 |
| past tense (native: verb + OLMAQ) | 21 |
| negation | 14 |
| numbers | 11 |
| future tense (native: verb + OLACAQ) | 8 |
| -malı (native: verb + LAZIM) | 7 |
| "ilə" with a person (native: BİRLİKDƏ) | 3 |

*Source (raw): repo:ml/setc/setc.csv.*

**Table: The review package for a native AzSL user (E36, rebuilt with section n10 in E43): questions per section; every answer maps to a data change by script**

| Section | Questions |
|---|---|
| Slovo classes already in the word model (flagged RSL) | 102 (101 labels) |
| Slovo map v2 | 168 |
| D5 word forms | 23 |
| N9 grammar rules | 13 |
| N8 synonyms | 13 |
| Multi-word signs: native or word by word (D5) | 21 |
| Slovo glosses matching AzSLD labels | 55 |
| Slovo new classes not checked | 105 |
| V2 | 50 |

*Source (log): log:ml/EXPERIMENTS.md E36.*

**Table: Directional verbs from the text (E43, a prototype behind a switch): persons found in the text and the signing hand's palm at the verb's first and last frame (x across, z in front of the chest, cm)**

| Sentence | Sign, persons | Lexicon form: start → end | Spatial: start → end |
|---|---|---|---|
| Sənə verirəm. | VERMƏK 1→2 | -8, 17 → -7, 16 | -7, 8 → -5, 30 |
| Mənə verin. | VERİN 2→1 | -6, 16 → 1, 14 | -5, 30 → -5, 9 |
| Ona verirəm. | VERMƏK 1→3 | -8, 17 → -7, 16 | -8, 12 → -26, 22 |
| O mənə verdi. | VERMƏK 3→1 | -8, 17 → -7, 16 | -26, 21 → -10, 12 |
| O ona verdi. | VERMƏK 3→3 | -8, 17 → -7, 16 | -27, 22 → 16, 22 |
| Sən ona zəng etdin? | ZƏNG ETMƏK 2→3 | -15, 6 → -13, 10 | -9, 32 → -27, 21 |
| Mən sənə kömək edirəm. | KÖMƏK 1→2 | -14, 22 → -3, 19 | -6, 12 → -5, 30 |
| Mənə kömək edin. | KÖMƏK 2→1 | -14, 22 → -3, 19 | -4, 30 → -7, 8 |
| Onlara kömək edirik. | KÖMƏK 1→3+ ×3 | -14, 22 → -3, 19 | -5, 12 → -15, 28; -26, 22; -33, 11 |
| Dostlarıma kitab verdim. | VERMƏK 1→3+ ×3 | -8, 17 → -7, 16 | -5, 12 → -15, 28; -26, 22; -33, 11 |
| Sənə zəng edəcəm. | ZƏNG ETMƏK 1→2 | -15, 6 → -13, 10 | -7, 10 → -5, 30 |
| Anama zəng etdim. | ZƏNG ETMƏK 1→3 | -15, 6 → -13, 10 | -5, 9 → -27, 21 |
| Mənə zəng edin. | ZƏNG 2→1 | 0, 13 → -7, 18 | -5, 30 → -5, 8 |

*Source (log): log:ml/EXPERIMENTS.md E43.*
