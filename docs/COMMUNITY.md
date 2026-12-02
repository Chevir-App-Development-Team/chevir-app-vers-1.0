# Community contributions: what each role sends (draft, 2026-12-02)

**Status: a draft for the team's approval. Nothing here is built yet.** Today `/qeyd/`, `/rey/` and the corrections in
`/tercume/` and `/danis/` keep everything on the device and only download files (ZIP, CSV, JSON). Once this is approved,
session 21 builds a Send step from it. The consent texts in §6 are **drafts for legal review**: they must not be shown
to anyone until a lawyer has read them.

Why now: most of the next model gains need people ([ROADMAP.md](ROADMAP.md) D3, D4, V1, V2):
- **missing signs** (numbers, everyday words without a sign, the letters Ç G Ğ X I Ö P and the moving letters) need
  recordings;
- the recognizer is weaker on **new people** (sentence F1 0.74 on a new signer, 0.90 on AzSLD's test people). Only
  many different signers and cameras close that gap;
- **550 review questions** (E36) wait for a native signer;
- **corrections of wrong translations** show where the language layer fails.

The three role cards on `/icma/` stay as they are. This document describes what happens behind each one.

## 1. Rules for all three roles

1. **Nothing leaves the device until the person presses Göndər** on a Send panel and ticks what it asks for. The
   ZIP, CSV and JSON downloads stay for people who prefer to hand files over themselves.
2. **A self-chosen code is the only name**: 1–12 letters, digits, `_` or `-`, as the pages check today. The texts
   must say "choose your own" (today's /qeyd/ label says the team gives the code). For each code, the browser also
   creates a random **contributor key**, which is never shown. It keeps two people who both chose "P01" apart, and it
   keeps one person's clips in one train/test split. No name, e-mail, phone number, IP address or device fingerprint is
   stored with a contribution.
3. **Contributions are never linked to an /icma/ signup.** They have their own storage (their own bucket and tables,
   their own key) with no field in common with `community_signups`. An upload carries nothing from the signup form, and
   the form asks for no code. The team never matches the two. An e-mail asking for deletion is used for the deletion
   only.
4. **Every upload records its consent**: role, consent version (`qeyd-2`, `rey-1`, `corr-1`), time of consent, app
   version (git commit) and page language. The exact text of each version stays in `src/i18n/`, so "which text did they
   agree to" can always be answered.
5. **Where it is stored and who can see it**: the team's cloud storage, private. The proposal is a private Supabase
   Storage bucket plus tables, written only through one upload function and with no public read access. The region is
   to be confirmed by a lawyer. Only team members with access to that project can see the data. Nothing goes into git;
   `data/` stays outside it, as it is today.
6. **How long it is kept**: until the person withdraws, or until the project ends (question 2).
7. **Age**: the Send panel asks "I am 18 or older, or my parent or guardian agreed". Göndər stays disabled until it is
   ticked.
8. **The delete code**: on the first send under a code, the browser creates a random delete code (16 characters,
   `XXXX-XXXX-XXXX-XXXX`, with no look-alike characters) and shows it with Copy and Download (.txt) buttons. The server
   stores only a hash of it. The browser keeps the code, so later sends under the same code reuse it and the panel can
   show it again. If the person uses the same code in /qeyd/, /rey/ and for corrections, one delete code covers all
   three. Once the browser's data is cleared, the person's own copy is the only one left. The team cannot find someone's
   data without the code, and that is intentional.
9. **Deleting**: "Göndərdiklərimi sil" on every Send panel → enter the delete code → confirm. Everything sent under it
   is deleted from storage at once (files and rows) and from the test sets at once. It is gone from training data
   before the next training run; a model that is already published is not retrained just for this. The counters drop
   at their next update. Sending the code by e-mail to devteam@chevirapp.com works too.

## 2. The roles

| | İşarə yaz | İşarələri qiymətləndir | Səhv tərcüməni düzəlt |
|---|---|---|---|
| Page | `/qeyd/` | `/rey/` | `/tercume/` (sentence mode), `/danis/` |
| For | işarə dili daşıyıcıları, with a webcam or a phone | people who know the language well, native signers first | anyone trying the translator |
| What they do | sign the prompts to the camera | watch the avatar, write what they understood, rate 1–5 | pick another alternative, or type the right sentence |
| Time (estimate, to be measured) | 10–15 s per take with the countdown; the 82 single signs, letters and names take ≈ 25 min; the 150 sentences ≈ 1 h, in several sittings | ≈ 1 min per item; 70 items ≈ 70 min, can be paused | a few seconds per correction |
| Sent by default | the points (hands, body, face) of each clip, plus clip details | the answers, in the CSV columns | the recognized signs, the model's text and alternatives, the corrected text |
| Sent only with an extra tick | video | (nothing) | the sentence's points (never video) |
| What it improves | D4, R4, N7 (missing signs), R5 and V4 (new people and cameras), V1 (set C) | V2, and D3, D5, N8, N9 if the E36 questions move in (question 7) | N2, N3, N4 (where text and decoding fail); R1 and V4 with points |

### 2.1 İşarə yaz → /qeyd/

What is sent: each clip as today's ZIP has it (format `chevir-qeyd-1`, `src/qeyd/main.js` `exportZip`), gzipped JSON:
- **details**: prompt id, text, group, kind (`sign`, `letter`, `spell`, `sentence`), split (`dev` or `test` for set C),
  take, hand, camera (front or back), created, frame size, fps, `durationMs`, quality (the share of frames with body,
  hands and face), T.
- **points**: `t` (ms from the start of the clip) and 562 numbers per frame, rounded to 5 decimals: `hand` 126,
  `hand_world` 126, `pose` 27, `pose_world` 27, `face` 204, `blend` 52. At 30 fps that is about 135 KB per second as
  JSON before compression: ≈ 0.4 MB for a 3-second sign, at most ≈ 5 MB for a 40-second sentence (the page's limit).
- **video, only with the tick**: WebM (VP9 or VP8) or MP4 at 2.5 Mbit/s, up to 1280×720. That is ≈ 0.3 MB per second:
  ≈ 1 MB for a sign, ≤ 12.5 MB for the longest sentence.
- **per batch**: code, contributor key, the hash of the delete code, the consent record (version, time, video yes or
  no), app version, language.
- Only clips not sent before. The upload function rejects a clip longer than 40 s or larger than 15 MB.

It improves: new recognizer classes and avatar signs for the missing words and numbers (R4, N7); real examples of the
moving letters for the letter model; many signers and cameras for the new-person gap (R5, V4); set C (V1). Clips marked
`test` never enter training.

### 2.2 İşarələri qiymətləndir → /rey/

What is sent: the rows of the CSV export, with the same columns (`src/rey/main.js` `COLUMNS`): `release, reviewer`
(the code), `item, direction, source, text, signs, answer, comprehension, naturalness, adequacy, fluency, correction,
comment, plays, seconds, saved`. On top of that: contributor key, consent version and app version. A row is about
200 bytes, so 70 items come to under 20 KB. As in the CSV, only rows the person touched are sent (done, or with some
text). If they change an answer and send again, the new answer replaces the old one (key: contributor key + release +
item). The free-text fields (`answer`, `correction`, `comment`) are sent as typed, so the panel reminds people not to
write names or contact details.

It improves: the first native judgement of the avatar (comprehension, naturalness) and of sign → text (adequacy,
fluency): that is V2, set D. The 550-question package (E36: Slovo signs D3, word forms D5, grammar N9, synonyms N8) is
an offline folder today. Its answers count here when the team imports its CSVs (question 7).

### 2.3 Səhv tərcüməni düzəlt → /tercume/ and /danis/

This already exists (E32, `src/tercume/correct.js`). When a sentence closes, the person can tap another alternative,
or tap "Düzəlt" and type the text. Each correction is kept in `localStorage` (`chevir.duzelisler.v1`, up to 1,000),
and the person can download them as JSON.

What is sent, per correction: the same record, plus a sentence id (new, so that several edits of one sentence count
once) and the model versions (sentence model, sign LM, `gloss_text`):
- `page`, `via` (`alternative` or `edit`), `t`;
- `shown` `{text, signs, conf}`, `chosen` `{text, signs, conf}`;
- `alternatives` `[{text, signs, conf}]`.

That is about 1 KB each. The Send panel lists every correction with a checkbox, so a sentence with something private
in it can be left out. These pages ask for no code today, so the panel asks for one, prefilled with the last code used.

**Points, only with the tick**: the closed sentence's frames, in the same format as /qeyd/. These pages never send
video. This part needs new work: `s2s.js` keeps only a rolling window of frames, so a page switch "keep the signing
points" (off by default) has to store each corrected sentence's frames in IndexedDB.

It improves: it shows where word forms fail (N2) and where decoding picked the wrong alternative (N3, N4), using real
sentences from new people. With points, those sentences also become test data for R1 and V4. Text → sign has no
correction today, although the card says "Cümlə yaz və ya göstər" (question 8).

## 3. The flow, screen by screen

All three pages use one Send panel, built in each page's existing modal style. The layout and styles of the pages stay
the same.

1. **Göndər** sits next to the existing download button: "Yeniləri endir" / "Hamısını endir" on /qeyd/, "CSV endir" on
   /rey/, and "Yüklə (JSON)" in the corrections bar.
2. **The panel** shows:
   - what will be sent, for example "12 yeni yazı, 3.4 MB, video daxil deyil";
   - the short consent text, with the full text expandable;
   - the ticks: (a) 18+ or a parent's consent, required; (b) only on /qeyd/, "Videonu da göndər", off; (c) only for
     corrections, "Nöqtələri də göndər", off; (d) optional, "Buraxılış qeydlərində mənə bu adla təşəkkür edin:
     [____]" (§5).

   Göndər stays disabled until (a) is ticked.
3. **Sending**: progress per file. A file that fails stays "not sent" and can be retried. Nothing is deleted from the
   device.
4. **After sending**: "Göndərildi: 12 yazı", the delete code (the first time in full, with Copy and Download; later as
   "the same delete code covers this", with a Show button), and a tick next to each sent item in the page's list.
   /qeyd/'s "Endirilmişləri sil" also clears the clips that were sent.
5. **Later**: "Göndərdiklərimi sil" → delete-code field → "Hamısını sil" → "Silindi: N yazı, M cavab, K düzəliş".

On /qeyd/, the consent comes first in the start modal, as today: v2's full text goes in place of v1's. The modal's
"Videonu da saxla" stays about keeping the video **on the device** (on, as today). Sending the video is the separate
tick on the Send panel, off by default. The start modal's hand-off through `sessionStorage` does not change and sends
nothing. On /rey/ and for corrections, the short consent appears on the Send panel only, because nothing is collected
before that.

## 4. Counters

`/icma/` shows `src/data/community-stats.js` `{qeyd, rey, test}`, each `{value, target}`, read from `public/stats.json`:

```json
{ "community": { "updated": "2026-12-15",
  "qeyd": { "value": 0, "target": 2000 }, "rey": { "value": 0, "target": 1100 }, "test": { "value": 0, "target": 500 } } }
```

- **qeyd: words recorded that passed the quality check.**
  - It counts once per contributor key and prompt: more takes by the same person add nothing, while the same prompt
    from another person counts again.
  - A sign, a letter or a spelled name counts 1. A set C sentence counts its words (the 150 sentences have 603), so one
    full pass is 685.
  - The quality check has two parts:
    - automatic: body ≥ 0.8 and hands ≥ 0.3 (the page's own "Yaxşıdır"), ≥ 15 fps or the video sent, and a length
      within the kind's limit;
    - a team member's look: the prompted sign, the whole sign in frame, one person. Reasons for a rejection are logged.
- **rey: review answers received.** It counts rows with `done` (both ratings of their direction given), once per
  contributor key, release and item, plus the rows the team imports from the E36 package.
- **test: corrected sentences received.** It counts a closed sentence once if its final text differs from the text
  first shown, whether the person picked an alternative or typed it. Empty texts and repeats are dropped.
- A deleted contribution leaves the count at the next update.
- **Updates**: a script reads only the totals (no rows leave the storage) and commits `stats.json` weekly and at every
  release. The file holds numbers only, so it is safe in the public repository.
- **When a counter is shown**: when both value and target are set (the /icma/ card already hides it otherwise) and the
  value is ≥ 10, so the page never shows "1 / 2000".
- **Targets**: the team sets them. The proposal is:
  - qeyd 2,000: three signers × 685, which is D4 plus set C;
  - rey 1,100: two native signers × 550 questions;
  - test 500.

## 5. Credits

Release notes thank contributors by their code by default, for example "P07, R2". A person who ticks (d) and gives a
display name (any name or nickname, ≤ 40 characters) is thanked by that name in the notes of the release that used
their contributions. Deleting with the delete code also removes the display name. Past release notes are edited on
request. Display names are never committed: the repo is public, and names do not go into it (question 9).

## 6. Consent drafts (DRAFT FOR LEGAL REVIEW, not for use)

### 6.1 /qeyd/, version `qeyd-2` (replaces `consent*` in `src/i18n/az/qeyd.json`)

**AZ.** Chevir layihəsi Azərbaycan işarə dilini tanıyan və göstərən proqram hazırlayır. Bu səhifədə siz işarələri,
hərfləri və cümlələri kameraya göstərirsiniz.
- **Nə yazılır:** əllərin, bədənin və üzün hərəkət nöqtələri (cihazınızda hesablanır) və istəsəniz video. Nöqtələrdə
  üzün forması da var, videoda isə siz görünürsünüz: hər ikisi şəxsi məlumatdır.
- **Nə vaxt göndərilir:** yazılar əvvəl yalnız bu cihazda qalır. Komandaya yalnız siz "Göndər" düyməsini basanda
  gedir: nöqtələr həmişə, video yalnız "Videonu da göndər" seçsəniz.
- **Nə üçün:** Chevir-in modellərini öyrətmək və yoxlamaq üçün (işarələrin tanınması, avatarın işarələri, test
  dəstləri). Modellər və avatar hamıya açıq olacaq, sizin yazılarınız yox.
- **Harada, kim görür:** komandanın qapalı bulud yaddaşında (region: hüquqşünas təsdiqləyəcək). Yalnız Chevir
  komandası görür; yazılar açıq paylaşılmır, git repozitoriyasına qoyulmur, heç kimə verilmir.
- **Nə qədər:** razılığınızı geri alana qədər və ya layihə bitənə qədər.
- **Geri almaq:** ilk göndərişdən sonra sizə silmə kodu göstərilir. Onunla "Göndərdiklərimi sil" bölməsində və ya
  devteam@chevirapp.com ünvanına yazaraq bütün yazılarınızı sildirə bilərsiniz. Silinən yazı növbəti təlimə daxil
  olmur; artıq dərc olunmuş model yalnız bunun üçün yenidən öyrədilmir.
- **Kim iştirak edə bilər:** 18 yaşı tamam olanlar və ya valideyninin (qəyyumunun) razılığı olanlar.
- **Adsız:** adınızı yazmayın; sizi yalnız özünüzün seçdiyi kod tanıdır. Yazılarınız /icma/ səhifəsindəki qeydiyyatla
  (ad, e-poçt) əlaqələndirilmir.

**EN.** The Chevir project builds software that recognizes and shows Azerbaijani Sign Language. On this page you sign
words, letters and sentences to the camera.
- **What is recorded:** the movement points of your hands, body and face (computed on your device) and, if you choose,
  video. The points include the shape of your face and the video shows you: both are personal data.
- **When it is sent:** recordings stay on this device first. They reach the team only when you press "Send": the
  points always, the video only if you tick "Send the video too".
- **What for:** to train and test Chevir's models (sign recognition, the avatar's signs, test sets). The models and
  the avatar will be open to everyone, your recordings will not.
- **Where, who sees it:** the team's private cloud storage (region to be confirmed by a lawyer). Only the Chevir team
  sees it; recordings are not shared publicly, not put in the git repository, not given to anyone.
- **How long:** until you withdraw your consent or the project ends.
- **Withdrawing:** after your first send you are shown a delete code. With it, under "Delete what I sent" or by writing
  to devteam@chevirapp.com, you can have all your recordings deleted. A deleted recording is left out of the next
  training; a model already published is not retrained just for this.
- **Who can take part:** people aged 18 or over, or with a parent's or guardian's consent.
- **No names:** do not write your name; only a code you choose identifies you. Your recordings are not linked to a
  signup on the /icma/ page (name, e-mail).

### 6.2 /rey/, version `rey-1` (on the Send panel)

**AZ.** "Göndər" düyməsini basanda cavablarınız (qiymətlər, yazdığınız mətnlər, neçə dəfə baxdığınız, vaxt) və
kodunuz Chevir komandasına gedir. Onlarla Chevir-in modelləri və avatarı yoxlanır və yaxşılaşdırılır. Komandanın qapalı
bulud yaddaşında saxlanır (region: hüquqşünas təsdiqləyəcək), yalnız komanda görür, razılığınızı geri alana qədər və ya
layihə bitənə qədər qalır. Silmə kodu ilə istənilən vaxt sildirə bilərsiniz. Mətn sahələrinə ad və əlaqə məlumatı
yazmayın. 18 yaşı tamam olanlar və ya valideyn (qəyyum) razılığı ilə. Cavablar /icma/ qeydiyyatı ilə əlaqələndirilmir.

**EN.** When you press "Send", your answers (ratings, the texts you wrote, how often you played each item, time) and
your code go to the Chevir team. They are used to test and improve Chevir's models and avatar. They are kept in the
team's private cloud storage (region to be confirmed by a lawyer), seen only by the team, until you withdraw or the
project ends. You can have them deleted at any time with your delete code. Do not write names or contact details in the
text fields. 18 or over, or with a parent's or guardian's consent. Answers are not linked to an /icma/ signup.

### 6.3 Corrections, version `corr-1` (on the Send panel of /tercume/ and /danis/)

**AZ.** "Göndər" düyməsini basanda seçdiyiniz düzəlişlər Chevir komandasına gedir: tanınan işarələrin adları,
proqramın yazdığı mətn və variantları, sizin yazdığınız düzgün mətn və kodunuz. İşarələrin hərəkət nöqtələri yalnız
"Nöqtələri də göndər" seçsəniz gedir; video heç vaxt göndərilmir. Onlarla Chevir-in modelləri öyrədilir və yoxlanır.
Komandanın qapalı bulud yaddaşında saxlanır (region: hüquqşünas təsdiqləyəcək), yalnız komanda görür, razılığınızı geri
alana qədər və ya layihə bitənə qədər qalır; silmə kodu ilə sildirə bilərsiniz. Şəxsi məlumat olan cümlənin
seçimini götürün. 18 yaşı tamam olanlar və ya valideyn (qəyyum) razılığı ilə. Düzəlişlər /icma/ qeydiyyatı ilə
əlaqələndirilmir.

**EN.** When you press "Send", the corrections you ticked go to the Chevir team: the names of the recognized signs,
the program's text and its alternatives, the right text you gave, and your code. The movement points of your signing
go only if you tick "Send the points too"; video is never sent. They are used to train and test Chevir's models. They
are kept in the team's private cloud storage (region to be confirmed by a lawyer), seen only by the team, until you
withdraw or the project ends; your delete code deletes them. Untick any sentence with personal details. 18 or over, or
with a parent's or guardian's consent. Corrections are not linked to an /icma/ signup.

## 7. FAQ for /icma/ (the website person may add it)

| AZ | EN |
|---|---|
| **Videom göndərilir?** Yox, özünüz "Videonu da göndər" seçməsəniz. Standart olaraq yalnız hərəkət nöqtələri gedir. Tərcümə və canlı danışıq səhifələrindən video heç vaxt göndərilmir. | **Is my video sent?** No, unless you tick "Send the video too". By default only movement points are sent. The translator and live signing pages never send video. |
| **Göndərdiklərimi silə bilərəm?** Bəli. İlk göndərişdən sonra silmə kodu göstərilir: saxlayın. "Göndərdiklərimi sil" bölməsində yazın və ya devteam@chevirapp.com ünvanına göndərin. | **Can I delete what I sent?** Yes. After your first send you get a delete code: keep it. Enter it under "Delete what I sent" or send it to devteam@chevirapp.com. |
| **İşarə dilini çox yaxşı bilməliyəm?** Yox. Gündəlik danışdığınız kimi göstərin: fərqli insanların fərqli göstərməsi modelə lazımdır. Hər yazını komanda yoxlayır. | **Do I need to sign perfectly?** No. Sign the way you do every day: the model needs many different people. The team checks every recording. |
| **Adım harada görünür?** İstəməsəniz, heç yerdə. Sizi yalnız seçdiyiniz kod tanıdır. İstəsəniz, buraxılış qeydlərində seçdiyiniz adla təşəkkür edirik. | **Where does my name appear?** Nowhere, unless you want it to. Only the code you choose identifies you. If you like, we thank you by a name you choose in the release notes. |
| **İcmaya qoşulmalıyam?** Yox. Qoşulmaq yalnız xəbər almaq üçündür; yazılarınız, cavablarınız və düzəlişləriniz qeydiyyatla (ad, e-poçt) əlaqələndirilmir. | **Do I have to join the community?** No. Joining is only for news; your recordings, answers and corrections are not linked to the signup (name, e-mail). |
| **Nə qədər vaxt aparır?** Bir işarə 10–15 saniyə. İstədiyiniz vaxt dayanıb sonra davam edə bilərsiniz: göndərənə qədər yazılar cihazınızda qalır. | **How long does it take?** About 10–15 seconds per sign. Stop whenever you like and continue later: recordings stay on your device until you send them. |
| **Nə lazımdır?** Kameralı kompüter və ya telefon, işıqlı yer, belinizdən yuxarı kadrda olmaq. 18 yaşınız tamam deyilsə, valideyninizin razılığı. | **What do I need?** A computer or phone with a camera, good light, and you in frame from the waist up. Under 18: a parent's consent. |

## 8. Open questions for the team

1. **Storage**: should contributions use the same Supabase project as `community_signups` or a separate one? A
   separate one is recommended, so that "not linked" holds by construction. Which region (lawyer)?
2. **How long data is kept**: until the person withdraws or the project ends, or a fixed limit (for example 5 years)?
3. **Legal review**: who reviews §6, and under which law (Azerbaijan's law on personal data; GDPR if the region or the
   users are in the EU)? Is a tick enough for a parent's consent, or is it 18+ only?
4. **Quality check**: who does the human check (it needs someone who knows the signs), and how soon after a send?
5. **qeyd counter**: should a sentence count its words, or should every accepted recording count 1? The card label
   "söz qeyd olunub" fits the first.
6. **Targets**: are 2,000 / 1,100 / 500 right?
7. **The 550 E36 questions**: should they move into /rey/? That would host Slovo (CC BY-SA) and JestDili.az clips on the
   public site: does JestDili.az's permission cover that? Or does the package stay offline for invited reviewers, with
   their CSVs imported?
8. **Text → sign corrections** ("the avatar signed it wrong"): are they in scope for the third card, or a later item?
9. **Release notes**: where do they live (GitHub Releases, the site)? Display names must never be committed.
10. **Deletion and trained models**: is "left out of the next training run, no retraining of a published model"
    acceptable (lawyer)?
11. **Access**: which team roles get access to the storage, and who approves new access?
12. **Logs and limits**: the cloud provider keeps request logs with IP addresses. Is that acceptable, and for how long?
    What rate limits and size limits should the upload function have?
13. **Russian**: the consent texts need a Russian version, and the EN and RU `qeyd.json` and `rey.json` files are still
    untranslated copies of AZ. Who translates them?

## 9. Notes for the website person (no edits made)

- `src/lib/startModalUi.js` `renderQeydModal` builds the consent from fixed keys (`consentP1`, `consentLi1`,
  `consentLi2`, `consentP2`). v2 has nine points, so the renderer has to take a list (for example `consentItems`).
  Its `keep-video` box can stay as it is (keeping video on the device).
- On `/icma/`, the second card's stat label (`cards.1.statLabel`, "işarə təsdiqlənib", signs approved) does not match
  what the rey counter counts (answers received). Proposal: "rəy cavabı alınıb".
- §7 is the proposed FAQ for `/icma/`.
