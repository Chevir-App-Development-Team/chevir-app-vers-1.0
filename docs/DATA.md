# Data sources, licences and use (roadmap D1)

Every dataset that enters a model, the avatar lexicon or a test set is listed here with its terms. Raw data stays in
`data/` (outside git). The repository is public: no personal data and no recordings of people enter it.

| Source | What | Licence / terms | Status | Used for |
|---|---|---|---|---|
| [AzSLD](https://zenodo.org/records/14222948) (Zenodo 14222948) | Azerbaijani SL: fingerspelling, Words 100 / 200, 492 sentences (~8,600 front + side recordings, 49k sign annotations) | CC BY 4.0 (attribution) | in use | all recognizer models, avatar lexicon, both NLP evaluations |
| AzSLD Words 500 (team Drive, not on Zenodo) | the Sentences recordings cut at 44,316 annotations, 500 grouped labels | as AzSLD (same recordings) | in `data/azsld/` | label grouping review (E20) |
| [JestDili.az](https://jestdili.az) | AzSL dictionary: 2,766 words with one studio video each, 500 sentences with video | permission granted to the team (2026-11) | fetched to `data/jestdili/`; all 2,766 words are avatar signs in the app (E24, E42: 362 of them second signs for spellings AzSLD has, shown on the lexicon sheet, never chosen by text); the 500 sentences train the app's sentence model through CTC (E27, E29; read at the browser's 30 fps since E38), and its twin trained without 246 of them tests a person and camera outside AzSLD on those 246 (E26–E33, E38, E39, E46; the twin trains on the person's other 254 sentences, so the person is not wholly new: E27's model that never saw them scores F1 0.652); the other 254 help fit the face channel's question detector (E40); the 32 alphabet photos test the letters model (E30) | avatar lexicon (D2), recognizer vocabulary (R4), sentence model training, tests on a person outside AzSLD (E26–E46) |
| [HPLT 2.0 cleaned](https://huggingface.co/datasets/HPLT/HPLT2.0_cleaned), `azj_Latn` | Azerbaijani web text | CC0 | 1 of 54 shards in `data/corpus/` | pseudo-gloss corpus (E18, both styles in E33), word LMs, the sign language model for decoding (E32), the word-form model's training pairs (E33) |
| [Slovo](https://github.com/hukenovs/slovo) | Russian SL: 1,000 signs, 20,400 videos, 194 people | "Public license with attribution and conditions reserved" ([licence](https://github.com/hukenovs/slovo/blob/master/license/en_us.pdf)): a reworking of CC BY-SA 4.0, not a Creative Commons licence; commercial use allowed; attribution with a link to the licence; adapted material under the same or a BY-SA-compatible licence | fetched 2026-11-10 (Kaggle `kapitanov/slovo`, 15.9 GB, clips cut to the sign) to `D:/chevir/slovo/`, landmarks of all 20,400 in `D:/chevir/landmarks/slovo/` (outside git); map of shared signs `ml/slovo_azsld.csv` (v2: 168 glosses → 153 labels, checked on AzSLD clips by `ml/slovo_map_check.py`, not yet confirmed by a native user); 3,357 clips train the installed word model (E27, approved by the team 2026-11-11); 101 new classes from Slovo signs in the word model (E28) and the sentence model (E29, installed on the team's decision 2026-11-19), flagged RSL until a native user confirms them; its clips in the self-supervised pretraining corpus (E39, nothing adopted); no Slovo-derived avatar sign is built or enters the repository until a native user reviews them (82 glosses without an AzSL sign, E42; decided 2026-11-28) | pretraining (R2), word and sentence model training, shared signs (D3) after native review |
| [Logos](https://github.com/ai-forever/Logos) | Russian SL: 2,863 glosses (2,004 classes), 199,668 videos, 381 people | academic research by universities and research institutes only, on request (its README, checked 2026-11-26; the repository's Apache 2.0 licence covers the code, not the videos) | requested by the team, refused (2026-11) | not available: nothing from it is used |
| [FluentSigners-50](https://krslproject.github.io/fluentsigners-50/) | Kazakh-Russian SL: 173 sentences × 50 people, recorded at home on phones and webcams | unclear (catalogue says CC BY 4.0, Zenodo copy 6043738 restricted) | request drafted with K-RSL (2026-11-26), not sent yet | new signers and cameras (R1, V4), continuous pretraining (R2), if allowed |
| [K-RSL](https://krslproject.github.io/krsl-corpus) | Kazakh-Russian SL: 28,250 videos of 415 phrases (question / statement pairs, emotions, minimal pairs), a 600-gloss lexicon, 10 people; manual and non-manual (face, head) annotation | release announced, not yet available; ask the authors | request drafted with FluentSigners-50 (2026-11-26), not sent yet | questions and negation from the face (R3), if allowed |
| [Bukva](https://github.com/ai-forever/bukva) | Russian SL fingerspelling: 33 letters and a "no sign" class, 3,757 videos, 155 people | no licence file in the repository (2026-11-26); terms to confirm with the authors | not fetched | hand-shape variety for the letters model, if allowed (only shapes the Russian and Azerbaijani manual alphabets share) |
| [KRSL-OnlineSchool](https://krslproject.github.io/online-school) | Kazakh-Russian SL: ~890 h of interpreted online-school lessons (~300 h glossed), 7 interpreters | CC BY-NC 4.0 per its paper; release planned | not available | self-supervised pretraining (R2) only if non-commercial terms are acceptable for what ships (a team decision) |
| [Russian SL Corpus](http://rsl.nstu.ru) (NSTU) | 240 recorded texts, monologues and dialogues, ~5.5 h, ELAN glosses, 45 people | registration required | not requested | natural-signing test material, if allowed |
| Own recordings (D4, set C) | missing signs, fresh test sentences | written consent per person; kept in `data/`, never in git | to record | lexicon, recognizer, sets C and D |
| Interviews with native users | recordings, transcripts, notes | private, consent of the interviewee | `data/interview/` only | language facts logged without personal data (E21) |

Looked at and not used (the team's survey of CIS sign language datasets, 2026-11): JWSign and YouTube-SL-25 (web and
JW.org videos under their owners' copyright), Spreadthesign (an online dictionary, not licensed for training),
TheRuSLan (on request; a small food-shopping vocabulary, RGB-D), UkrSL-Annot (Ukrainian SL, ~2 h of broadcast
interpreting), SignWiki Georgia (no licence stated). Belarus, Armenia, Uzbekistan, Kyrgyzstan, Tajikistan,
Turkmenistan and Moldova have no open sign language video dataset that the survey found.

Rules:
- A source enters a model only after its row here says what it may be used for.
- Share-alike (Slovo): a dataset we derive from it (landmarks, clips) is shared under CC BY-SA 4.0 with attribution.
  The word and sentence models trained with Slovo clips credit it in their manifests (`sources`) and in the README;
  whether trained weights are "Adapted Material" under Slovo's licence (and so need a BY-SA-compatible licence) is
  open.
- The repository has no licence (team decision 2026-11-20): the code is public, all rights reserved. What is derived
  from a source keeps that source's terms (AzSLD CC BY 4.0, Slovo as above, JestDili.az only with the owner's
  permission); the avatar files carry their own VRM licence (README).
- Academic-only data (Logos) never enters a model that ships in the app.
- The native review package (E36) holds Slovo and JestDili.az clips and avatar videos: local only, never in git.
- Attribution for AzSLD (CC BY 4.0) is kept in the app's about page and in `public/tercume/words/index.json`'s `source`;
  JestDili.az is credited on the lexicon sheet, in the index's `sources` and in every `jd-` sign file's `source`.
