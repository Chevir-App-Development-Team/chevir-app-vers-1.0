# Saytdakı rəqəmlər / Site numbers (2026-12-02, E47)

Saytın göstərə biləcəyi rəqəmlər, hər biri mənbəyi (E nömrəsi) və nə demək OLMADIĞI ilə; səhifələr üçün hazır mətnlər
(AZ, EN, RU); `/icma/` sayğaclarını dolduran `public/stats.json`. Mənbələr: `docs/ROADMAP.md` (status 2026-11-28) və
`ml/EXPERIMENTS.md` (E38–E46). İngiliscə surəti aşağıdadır (B hissəsi); hazır mətnlər və kod bir dəfə yazılıb (C hissəsi).

Yuvarlaqlaşdırma: faizlər kəsilir, xeyrimizə yuxarı yuvarlaqlaşdırılmır (0,669 → 66%); xəta faizləri yuxarı
yuvarlaqlaşdırılır (54,8% → 55%). Rəqəm dəyişəndə (yeni model, yeni ölçü) bu fayl da yenilənir.

## A. Azərbaycanca

### A1. Göstərilə bilən rəqəmlər

**1. Yeni insanlar, yeni cümlələr: 66%** (işarə F1 0,669; tapdığı işarələrin 73%-i düzgündür, işarələrin 61%-ni tapır).
Model öyrənmədə olmayan 5 AzSLD iştirakçısının, öyrənmədə olmayan cümlələrindəki (165 yazı) işarələri bu səviyyədə
tanıyır. Mənbə: E38 (bugünkü cümlə reseptinin bu 5 insan və bu cümlələr olmadan öyrədilmiş əkizi, S2; v5 protokolu).
Nə demək deyil: cümlələrin 66%-i düzgündür demək deyil (sayılan işarələrdir, cümlələr yox); kamera və studiya AzSLD-nin
öyrənmə yazılarındakı kimidir; ana dili işarə dili olan insan bunu hələ qiymətləndirməyib. Modelin bildiyi sözlərdə
(öyrənmədə nümunəsi olan işarələr) F1 0,822 (82%).

**2. Yeni insanlar, başqalarından öyrənilmiş cümlələr: 90%** (işarə F1 0,902, 1 484 yazı, 5 insan).
Model öyrənmədə olmayan 5 insanın cümlələrini 90% F1 ilə tanıyır, amma bu cümlələrin 89%-ini başqa iştirakçılardan
öyrənib. Mənbə: E38 (S2). Nə demək deyil: yeni cümlələrdə belə deyil (yuxarıdakı 66%); real istifadəçi əsasən yeni
cümlələr işarə edir. Bu rəqəmi tək göstərmək olmaz, yalnız 66%-in yanında.

**3. Yeni insan və kamera, tək sözlər: 45%** (ilk təxmin; düzgün söz ilk 5 təxmində 64%).
JestDili.az lüğətinin AzSLD-də olan sözlərinin 340 videosunda (studiya, bir insan) quraşdırılmış söz modelinin ilk
təxmini 45% hallarda düzgündür. Mənbə: E38 (`final_all_words_entry`; JestDili.az bu modelin öyrənməsində yoxdur).
Nə demək deyil: söz rejimindəki pəncərə ilə 46% / 63%; lüğət videosu tək sözdür, cümlə içindəki işarə deyil (cümlə
içində eyni işarələr bu insanda daha yaxşı tapılır, E38). Lüğətə Slovo-dan gələn "yeni sözlər"in 66%-i göstərilməməlidir:
o siniflər elə bu videolarla seçilib (E28).

**4. AzSLD-nin yeni insanları, tək sözlər: 84%** (ilk təxmin, 1 290 Words_200 videosu, 5 insan, 858 sinif).
Mənbə: E38 (bugünkü söz reseptinin bu 5 insan olmadan öyrədilmiş əkizi). Nə demək deyil: köhnə "84,85%" ilə eyni rəqəm
deyil; studiya və kamera öyrənmədəki kimidir; yuxarıdakı 45% (başqa kamera) ilə birlikdə göstərilməlidir.

**5. Yeni insan və kamera, cümlələr: 73%** (işarə F1 0,736; JestDili.az-ın 246 cümləsi, 30 kadr/s).
Mənbə: E38 (bugünkü reseptin bu 246 cümləsiz əkizi, işarə dil modeli ilə). Nə demək deyil: bu insan model üçün tam yeni
DEYİL: onun başqa 254 cümləsi əkizin öyrənməsindədir. İnsanı heç görməmiş köhnə model (E27 `seq_splice_local`, köhnə
resept, öz dekodlaması ilə) 0,652 (65%). İşarələr cümlənin mətnindəki söz köklərinə qarşı sayılır, sıra nəzərə alınmır. "Yeni insan" kimi göstəriləcəksə,
65% göstərilməlidir, ya da hər ikisi bu izahla.

**6. İşarədən mətnə xəta: 55%** (WER 54,8%, eyni 246 cümlə, eyni əkiz).
Çıxan mətndə istinad mətninin hər 100 sözünə təxminən 55 düzəliş lazımdır (əvəz, buraxılan, artıq söz). Mənbə: E38.
Nə demək deyil: cümlələrin yarısı səhvdir demək deyil (məna səhv sonluqla da qala bilər); bu insanı heç görməmiş model
ilə 61% (60,6%); mənanın anlaşılması ana dili işarə dili olan insanlarla hələ ölçülməyib.

**7. Lüğət: 802 söz** (hədəf 1 000).
Söz modelinin və cümlə modelinin ikisinin də tanıdığı sözlər, eyni işarənin formaları bir sayılır (`sign_merge.json`).
701-i AzSLD-dən, 101-i rus işarə dili datasetı Slovo-dan (E28, E29). Mənbə: model manifestləri, `public/stats.json`.
Nə demək deyil: 101 Slovo işarəsini hələ heç bir ana dili AzSL olan insan təsdiqləməyib, yeni insanın cümlələrində 19
dəfədən 1-də tanınıb (E29); 802 söz hər formada deyil, söz formaları mətnə dil qatında çevrilir.

**8. Avatarın işarələri: 3 552** (hədəf 4 000).
786-sı AzSLD-dən, 2 766-sı JestDili.az-dan (icazə ilə; E24, E42). Mənbə: `public/tercume/words/index.json`. Nə demək
deyil: 362-si AzSLD-də artıq işarəsi olan sözlərin ikinci işarəsidir, mətndən seçilmir (yalnız lüğət vərəqində);
mətndən seçilən təxminən 3 025 fərqli söz və ifadədir. Avatarın işarələnməsini ana dili işarə dili olan insan hələ
qiymətləndirməyib. Avtomatik geri-oxuma (V3, avatarın cümlələrini tanıyıcı oxuyur): bugünkü cümlə modeli ilə F1 0,595
(59%); E38-dən əvvəlki oxuyucu ilə avatar 0,624 (62%), iştirakçıların öz videoları eyni yolla 0,699 (69%) (E37, E43).
Set C-nin qaralama mətnində sözlərin 92%-i (92,4%) işarə kimi göstərilir, qalanı hərf-hərf.

**9. Canlı sürət: kamera ~30 kadr/s, söz işarə bitəndən 1–1,3 saniyə sonra yazılır.**
Noutbuk veb-kamerasında (`/danis/`): MediaPipe kadr başına ~31 ms, cümlə modeli pəncərə başına 8–14 ms; söz işarə
başlayandan ~0,5–0,8 s sonra boz, bitəndən ~1–1,3 s sonra ağ görünür; cümlə son işarədən ~3 s sonra siyahıya keçir.
Hamısı brauzerdə, cihazın özündə işləyir. Mənbə: E35, E40. Nə demək deyil: real telefonda sınanmayıb; üz modelinin
canlı xərci sakit maşında ölçülməyib.

**10. Sual üzdən: 82%** (sual F1 0,828, AzSLD-nin 5 test insanı, sual işarələri ilə birlikdə). Mənbə: E40. Nə demək
deyil: JestDili.az-da 0,712 (71%; bu insanın başqa 254 cümləsi detektorun qurulmasında var); inkar üzdən oxunmur
(söndürülüb).

**11. Barmaq əlifbası: 32 hərf.** JestDili.az-ın əlifba şəkillərində 24 hərəkətsiz hərfin 19-u tanınır (E30). Nə demək
deyil: hərəkətli hərflərin (g, ç, ö, ü, z, y) az real nümunəsi var, yazılara ehtiyac var (E44).

### A2. Göstərilməməli rəqəmlər

- **84,85%**: mənbəyi qeydlərimizdə yoxdur; tətbiqdəki heç bir model bu rəqəmi vermir.
- **"30 000 annotasiyalı video"**: AzSLD-də 492 cümlə, ~8 600 ön kamera yazısı və onların yan kamera görüntüləri, 49 000
  işarə annotasiyası (`docs/DATA.md`), üstəlik 8 538 Words_200 videosu (E38) var. Modellər bundan əlavə JestDili.az (500
  cümlə; söz videoları yalnız avatarda və testdə) və Slovo-nun videolarının bir hissəsi ilə öyrədilib. 30 000 rəqəmi heç
  birinə uyğun deyil; data göstəriləcəksə, AzSLD-nin bu üç rəqəmi yazılsın.
- **62%**: köhnə "yeni insan" rəqəmi; bugün tək bir "yeni insan dəqiqliyi" yoxdur (yuxarıda 1, 3, 5).
- Manifestlərdəki "test" rəqəmləri (cümlələr 0,97, sözlər 0,89): quraşdırılmış modellər bütün AzSLD insanları ilə
  öyrədilib, bu rəqəmlər gördüyü məlumatdadır.
- F1-i "dəqiqlik" adlandırmaq: F1 tapılan işarələrin düzgünlüyü ilə tapılma faizinin ortasıdır; "tanınma (F1)" yazın.
- Dil qatının köhnə "42,5%" xətası (E33): köhnə cümlə modelinin tanıdığı işarələrlə ölçülüb.

### A3. Səhifələrdə nə dəyişməlidir (qısa)

Hazır mətnlər C hissəsindədir. Bu faylları sayt komandası dəyişir; bu sessiya onlara toxunmayıb.

| Harada | Açar | Problem |
|---|---|---|
| `/haqqimizda/` ("Hazırkı nəticələr"; açarlar `home.json`-dadır, ana səhifə artıq bu bloku göstərmir) | `results.lead`, `results.accuracy.number`, `.desc`, `.caveat` | 84,85%, 30 000, 62% köhnədir; modellər yalnız AzSLD ilə öyrədilmir |
| `/haqqimizda/` | `results.card.0/1` videoları, `results.card.1.desc` | `predict`, `recognise` videoları 2026-09-16-dandır, landmark modellərindən (E1, oktyabr) əvvəl: tətbiqdəki model deyil; "səs çıxışı" yoxdur |
| `/haqqimizda/` | `pipeline.step.1.desc`, `.videoDesc` (video `gradcam`) | Grad-CAM şəkil CNN-i üçün üsuldur: video əvvəlki video modelinindir; bugünkü model nöqtələrlə işləyir, diqqət xəritəsi göstərmir |
| `/haqqimizda/` | `pipeline.step.2.desc`, `loop.lead`, `loop.label.textVoice` | tətbiqdə səs çıxışı yoxdur (`src/`-də nitq sintezi yoxdur) |
| `/haqqimizda/` | `difference.item.2.desc` | "ana dili işarə dili olan insanların anlaması ilə yoxlanılır": ilk qiymətləndirmə hələ keçirilməyib |
| `/haqqimizda/` | `difference.item.1.desc` (istəyə görə) | sual üzdən oxunur, inkar hələ yox, şərt heç yerdə yoxdur |
| `/merheleler/` | `merheleler.row.0.label` "İndi" + `POST /v1/translate` nümunəsi | tərcümə API-si yoxdur və hazırlanmır; bugün tərcümə brauzerdə işləyir |
| `/ugurlar/` | | model iddiası yoxdur. Model olmayan bir qeyd: `bakuid.text` "Beş gün (16-21 sentyabr)" (altı gün) və `bakuid.badge` "17-18 sentyabr" bir-birinə uyğun gəlmir, yoxlayın |

### A4. `public/stats.json` və `/icma/` sayğacları

Fayl `node tools/build_site_stats.mjs` ilə qurulur, CI-da `tools/verify_site_stats.mjs` yoxlayır (sxem, `/icma/`-in
`src/data/community-stats.js` forması, manifestlərlə uyğunluq). Sxem (sessiyalar 18, 22 və `/icma/` ilə ortaq):

```json
{"updated": "2026-12-02", "vocabulary": {"words": 802, "goal": 1000}, "avatar_signs": {"signs": 3552, "goal": 4000},
 "community": {"qeyd": {"value": 0, "target": 246}, "rey": {"value": 0, "target": 550}, "test": {"value": 0, "target": 150}},
 "people": 0}
```

- `vocabulary.words`: iki modelin ortaq sözləri (A1.7), `goal` 1 000: roadmap R4-ün 1-ci mərhələ hədəfi.
- `avatar_signs.signs`: avatar indeksinin işarələri (A1.8), `goal` 4 000: roadmap-in 2-ci mərhələ hədəfi (1-ci
  mərhələnin 3 500-ü keçilib).
- `community.qeyd` ("söz qeyd olunub"): `/qeyd/`-dən gəlib qəbuldan (sessiya 22) keçmiş tək işarə yazıları; bir insanın
  bir tapşırığa qəbul olunmuş yazısı 1 sayılır (təkrarlar bir dəfə). **Hədəf 246 = 82 tapşırıq × 3 insan.** 82: `/qeyd/`
  siyahısının tək işarə tapşırıqları: çatışmayan 38 işarə (19 rəqəm, 11 gündəlik söz, 1 qrammatika işarəsi, 7 ölkə və
  şəhər), 32 hərf, 12 hərf-hərf ad. 3 insan: roadmap D4-ün minimumu (≥ 3 ana dili işarə dili olan insan); üç insanla
  işarə ikisindən öyrənilib üçüncüsündə yoxlana bilər, bizim bölgülərin "yeni insan" qaydası kimi. Bu, çatışmayan işarənin
  tanıyıcıya sinif kimi girməsi vədi deyil (həddi istifadəçi seçir, sessiya 22). Hədəf `public/qeyd/prompts.json`-dan
  hesablanır: tapşırıq əlavə olunsa və ya çıxarılsa, hədəf də dəyişir. Qeyd: hərflər və adlar da sayılır, ona görə
  "işarə qeyd olunub" yazısı daha dəqiq olar. Set C cümlələrinin `/qeyd/` yazıları heç bir sayğacda deyil (sxemdə yeri
  yoxdur); sessiya 22-nin hesabatı onları ayrıca sayır.
- `community.rey` ("işarə təsdiqlənib"): `/rey/`-dən və baxış paketindən gələn cavablar, bir insanın bir suala cavabı 1.
  **Hədəf 550**: ortaq plandakı rəqəm, baxış paketinin E36-dakı sual sayı (bir ana dili işarə dili olan insanın tam
  baxışı). E43-dən bəri paketdə 563 sual var (12 istiqamətli fel, 1 sinonim sualı əlavə olunub); 550 saxlanılıb, komanda
  563 istəsə `tools/build_site_stats.mjs`-də `REY_TARGET` dəyişir.
- `community.test` ("test cümləsi toplanıb"): `/tercume/` və `/danis/`-dən gələn düzəldilmiş cümlələr (sessiya 20,
  istifadəçinin razılığı ilə). **Hədəf 150 = set C-nin cümlə sayı** (V1: yarısı dev, yarısı test): real istifadədən
  set C boyda ikinci test dəsti. 150 cümlə dil qatının AzSLD test dəstinin (49 cümlə, E33) təxminən üç qatıdır, WER
  fərqinin etibar intervalı təxminən 0,6 dəfə dar olur. `prompts.json`-un cümlə tapşırıqlarından hesablanır.
- `people`: ən azı bir qəbul olunmuş töhfəsi olan fərqli iştirakçı kodları (sessiya 22); `/icma/` hələ göstərmir.

**0 göstərilsin? Xeyr: say 1 olana qədər blok gizli qalsın.** `/qeyd/` və `/rey/` hələ heç nə göndərmir (sessiya 21
yükləməni hüquqşünasın cavabına qədər söndürülmüş açarla gətirir), ona görə bugünkü 0 ölçü deyil, dəyişə bilməyən yer
tutucudur. İlk qəbul olunmuş töhfə ilə say 1 olur və blok görünür. Aşağıdakı kod belə edir.

**Yenilənmə.** Sayğaclar canlı deyil: sessiya 22 qəbul hesabatı ilə `node tools/build_site_stats.mjs --intake
<hesabat.json>` işlədir (`{"qeyd": N, "rey": N, "test": N, "people": N}`), `public/stats.json` commit olunur, main-ə
birləşəndən sonra Vercel onu göstərir. Hesabatsız işlədiləndə sayğaclar fayldakı kimi qalır, rəqəmlər dəyişməyibsə tarix
də dəyişmir. Fayl köhnələndə (yeni model, yeni avatar işarələri) CI "verify" keçmir.

`/icma/`-ə qoşmaq üçün kod: C3. `src/data/community-stats.js` olduğu kimi qalır (null = gizli); kod onun obyektini
`/stats.json` gələndə doldurur. Brauzerdə sınanıb (müvəqqəti, commit olunmayıb): 12 və 3 dəyərləri göründü, 0 gizli qaldı,
fayl olmayanda (dev server HTML qaytarır) hamısı gizli qaldı, konsolda xəta yoxdur.

## B. English copy

### B1. Numbers the site may show

Percentages are cut, never rounded up in our favour (0.669 → 66%); error rates are rounded up (54.8% → 55%).

1. **New people, new sentences: 66%** (sign F1 0.669; 73% of the signs it finds are right, it finds 61% of the
   signs). The model recognizes the signs of 5 AzSLD participants it never trained on, in sentences it never trained on
   (165 recordings). Source: E38 (today's sentence recipe trained without these 5 people and these sentences, S2, v5
   protocol). Does not mean: 66% of sentences are right (signs are counted, not sentences); the studio and camera are
   AzSLD's, as in training; no native signer has rated it. On words the model knows: F1 0.822 (82%).
2. **New people, sentences learned from others: 90%** (sign F1 0.902, 1,484 recordings, 5 people), but 89% of these
   sentences were learned from other participants. Source: E38 (S2). Does not mean: the same on new sentences (66%
   above), which is what real users sign. Never show it alone, only next to the 66%.
3. **New person and camera, single words: 45%** (first guess; the right word in the top 5: 64%). On 340 JestDili.az
   dictionary videos of words AzSLD has (studio, one person), the installed word model's first guess is right 45% of the
   time. Source: E38 (`final_all_words_entry`; JestDili.az is not in its training). Does not mean: the word-mode window
   gives 46% / 63%; a dictionary video is a word on its own, not a sign inside a sentence. Do not show the 66% of the
   Slovo "new words": those classes were chosen with these same videos (E28).
4. **AzSLD's new people, single words: 84%** (first guess, 1,290 Words_200 videos, 5 people, 858 classes). Source: E38
   (today's word recipe trained without these 5 people). Does not mean: the same figure as the old "84,85%"; studio and
   camera as in training; show it with the 45% above (another camera).
5. **New person and camera, sentences: 73%** (sign F1 0.736, JestDili.az's 246 sentences, at 30 fps). Source: E38
   (today's recipe trained without these 246 sentences, with the sign LM). Does not mean: a person the model never saw:
   the person's other 254 sentences are in that model's training. A model that never saw the person (E27
   `seq_splice_local`, an older recipe with its own decoding) scores 0.652 (65%). Signs are counted against the word stems of the sentence's text, order
   ignored. If shown as "a new person", show 65%, or both with this explanation.
6. **Sign to text error: 55%** (WER 54.8%, the same 246 sentences and model). The output text needs about 55 edits
   (substituted, missing or extra words) per 100 words of the reference text. Source: E38. Does not mean: half of the
   sentences are wrong (meaning can survive a wrong ending); 61% (60.6%) with the model that never saw the person; how
   well native signers understand it is not measured yet.
7. **Vocabulary: 802 words** (goal 1,000). Words both the word and the sentence model recognize, forms of one sign
   counted once (`sign_merge.json`); 701 from AzSLD, 101 from the Russian Sign Language dataset Slovo (E28, E29).
   Does not mean: the 101 Slovo signs are not yet confirmed by a native AzSL user and were recognized 1 time in 19 in the
   new person's sentences (E29); word forms come from the language layer, not from 802 forms.
8. **Avatar signs: 3,552** (goal 4,000). 786 from AzSLD, 2,766 from JestDili.az (with permission; E24, E42). Does not
   mean: 362 of them are second signs of words AzSLD already has, never chosen by text (lexicon sheet only); text
   reaches about 3,025 different words and phrases. No native signer has rated the avatar yet. The automatic read-back
   (V3, the recognizer reads the avatar's sentences): F1 0.595 (59%) with today's sentence model; with the reader before
   E38 the avatar scored 0.624 (62%) and the participants' own clips 0.699 (69%) through the same path (E37, E43).
   92% (92.4%) of the words of set C's draft text are shown as signs, the rest spelled.
9. **Live speed: camera ~30 fps, a word is final 1 to 1.3 s after its sign ends.** On a laptop webcam (`/danis/`):
   MediaPipe ~31 ms per frame, the sentence model 8 to 14 ms per window; a word turns grey ~0.5 to 0.8 s after its sign
   starts and white ~1 to 1.3 s after it ends; the sentence moves to the list ~3 s after the last sign. All in the
   browser, on the device. Source: E35, E40. Does not mean: tested on a real phone (not yet); the face model's live cost
   is not measured on a quiet machine.
10. **Questions from the face: 82%** (question F1 0.828, AzSLD's 5 test people, together with question signs). Source:
    E40. Does not mean: 0.712 (71%) on JestDili.az, where the person's other 254 sentences helped fit the detector;
    negation is not read from the face (off).
11. **Fingerspelling: 32 letters.** 19 of the 24 static letters are recognized on JestDili.az's alphabet photos (E30).
    Does not mean: moving letters (g, ç, ö, ü, z, y) have few real examples and need recordings (E44).

### B2. Numbers not to show

- **84,85%**: its source is not in our log; no model in the app gives it.
- **"30,000 annotated videos"**: AzSLD has 492 sentences, ~8,600 front camera recordings and their side views, 49,000
  sign annotations (`docs/DATA.md`), plus 8,538 Words_200 videos (E38). The models also train on JestDili.az (500
  sentences; its word videos are used only by the avatar and in tests) and part of Slovo's videos. 30,000 matches none
  of these; if data is shown, write AzSLD's three figures.
- **62%**: the old "new person" figure; there is no single "new person accuracy" today (1, 3, 5 above).
- The manifests' "test" figures (sentences 0.97, words 0.89): the installed models train on all AzSLD people, so these
  are seen data.
- Calling F1 "accuracy": F1 is the mean of how many found signs are right and how many signs are found; write
  "recognition (F1)".
- The language layer's old "42.5%" error (E33): measured on the signs an older sentence model recognized.

### B3. What should change on the pages (short)

The table in A3 lists the keys; the replacement texts are in part C. Those files belong to the website person; this
session did not touch them. In short: the "Hazırkı nəticələr" block (on `/haqqimizda/`; the home page no longer shows
it) has outdated numbers and says the models train on AzSLD only; its two videos and the pipeline's `gradcam` video date
from 2026-09-16, before the landmark models (E1, October), and show an earlier video model (Grad-CAM is a method for
image CNNs); the app has no speech output, so "voice" in `pipeline.step.2`, `loop.lead`, `loop.label.textVoice` and
`results.card.1.desc` is wrong; `difference.item.2` says outputs are checked by native signers, but the first review has
not happened; `difference.item.1` (optional) promises negation and conditionals from the face; `/merheleler/` shows a
`POST /v1/translate` API under "Now" that does not exist and is not being built; `/ugurlar/` has no model claims (one
non-model note: `bakuid.text` says five days, 16 to 21 September, which is six, and `bakuid.badge` says 17 to 18).

### B4. `public/stats.json` and the `/icma/` counters

Built by `node tools/build_site_stats.mjs`, checked in CI by `tools/verify_site_stats.mjs` (schema, the shape of
`src/data/community-stats.js`, agreement with the manifests). The schema is in A4.

- `vocabulary.words`: the words both models know (B1.7); `goal` 1,000 is roadmap R4's phase 1 target.
- `avatar_signs.signs`: the avatar index's signs (B1.8); `goal` 4,000 is the roadmap's phase 2 target (phase 1's 3,500
  is passed).
- `community.qeyd` ("words recorded"): single-sign recordings from `/qeyd/` that passed the intake (session 22); one
  person's accepted recording of one prompt counts 1 (repeats once). **Target 246 = 82 prompts × 3 people.** 82: the
  single-sign prompts of `/qeyd/`'s list: 38 missing signs (19 numbers, 11 everyday words, 1 grammar sign, 7 countries
  and cities), 32 letters, 12 spelled names. 3 people: roadmap D4's minimum (≥ 3 native signers); with three people a
  sign can be learned from two and checked on the third, the same "new person" rule as our splits. It is not a promise
  that a missing sign becomes a recognizer class (the user sets that threshold, session 22). The target is computed from
  `public/qeyd/prompts.json`: adding or retiring prompts moves it. Letters and names count too, so "signs recorded"
  would be a more exact label. Set C sentence recordings from `/qeyd/` are in no counter (the schema has no slot);
  session 22's report counts them separately.
- `community.rey` ("signs confirmed"): answers from `/rey/` and the review package, one person's answer to one question
  counts 1. **Target 550**: the shared plan's figure, the review package's question count in E36 (one native signer's
  full pass). Since E43 the package has 563 questions (12 directional-verb items and 1 synonym item added); 550 is kept,
  and `REY_TARGET` in `tools/build_site_stats.mjs` changes it if the team prefers 563.
- `community.test` ("test sentences collected"): corrected sentences from `/tercume/` and `/danis/` (session 20, opt-in).
  **Target 150 = set C's sentence count** (V1: half dev, half test): a second test set from real use, as large as set C.
  150 sentences are about three times the language layer's AzSLD test set (49 sentences, E33), so the confidence
  interval of a WER difference is about 0.6 times as wide. Computed from the sentence prompts of `prompts.json`.
- `people`: distinct contributor codes with at least one accepted contribution (session 22); `/icma/` does not show it
  yet.

**Show 0? No: keep the block hidden until the value is 1.** `/qeyd/` and `/rey/` send nothing yet (session 21 brings
uploads behind a switch that stays off until the lawyer answers), so today's 0 is not a measurement but a placeholder
that cannot move. The first accepted contribution makes it 1 and the block appears. The snippet in C3 does this.

**Updating.** The counters are not live: session 22 runs `node tools/build_site_stats.mjs --intake <report.json>`
(`{"qeyd": N, "rey": N, "test": N, "people": N}`), commits `public/stats.json`, and Vercel shows it after the merge into
main. Without a report the counters stay as they are in the file, and if no number changed the date does not change
either. When the file is stale (a new model, new avatar signs), CI "verify" fails.

To wire `/icma/`: the snippet in C3. `src/data/community-stats.js` stays as it is (null = hidden); the snippet fills its
object when `/stats.json` arrives. Tested in the browser (temporarily, not committed): values 12 and 3 showed, 0 stayed
hidden, and with no file (the dev server answers with HTML) everything stayed hidden, with no console errors.

## C. Hazır mətnlər və kod / Replacement texts and code

### C1. "Hazırkı nəticələr" (`src/i18n/{az,en,ru}/home.json`, shown on `/haqqimizda/`)

**AZ**

```json
"results.lead": "Modellərimiz AzSLD (Azərbaycan Jest Dili Datasetı), JestDili.az (icazə ilə) və rus işarə dili datasetı Slovo üzərində öyrədilib. Rəqəm modelin öyrənmədə görmədiyi insanlarda ölçülüb.",
"results.accuracy.number": "66%",
"results.accuracy.desc": "Model öyrənmədə görmədiyi 5 insanın, heç öyrənmədiyi cümlələrində işarələri bu səviyyədə tanıyır (F1): tapdığı işarələrin 73%-i düzgündür, cümlələrdəki işarələrin 61%-ni tapır.",
"results.accuracy.caveat": "Bu sahədə tez-tez 95%-dən yuxarı rəqəmlər elan olunur; onlar adətən eyni insanların videoları həm öyrənmədə, həm testdə olanda alınır, biz belə rəqəm göstərmirik. Başqalarından öyrəndiyi cümlələrdə model yeni insanlarda 90% alır, amma real istifadəçi yeni cümlələr işarə edir. Başqa kamerada çəkilmiş bir insanın tək sözlərində ilk təxmin 45% hallarda düzgündür. Ana dili işarə dili olan insanlar nəticəni hələ qiymətləndirməyib.",
```

**EN**

```json
"results.lead": "Our models are trained on AzSLD (Azerbaijani Sign Language Dataset), JestDili.az (with permission) and the Russian Sign Language dataset Slovo. The number is measured on people the model never saw in training.",
"results.accuracy.number": "66%",
"results.accuracy.desc": "Recognition (F1) of the signs of 5 people the model never trained on, in sentences it never trained on: 73% of the signs it finds are right, and it finds 61% of the signs in the sentences.",
"results.accuracy.caveat": "Figures above 95% are often announced in this field; they usually come from testing on the same people the model trained on, and we do not show such figures. On sentences it learned from other people the model scores 90% with new people, but real users sign new sentences. On single words from a person filmed with another camera, its first guess is right 45% of the time. People whose first language is sign language have not rated the results yet.",
```

**RU**

```json
"results.lead": "Наши модели обучены на AzSLD (Азербайджанском датасете жестового языка), JestDili.az (с разрешения) и датасете русского жестового языка Slovo. Цифра измерена на людях, которых модель не видела при обучении.",
"results.accuracy.number": "66%",
"results.accuracy.desc": "Распознавание жестов (F1) пяти человек, которых модель не видела при обучении, в предложениях, которых она не учила: 73% найденных жестов верны, и она находит 61% жестов в предложениях.",
"results.accuracy.caveat": "В этой области часто заявляют показатели выше 95%; обычно они получаются, когда в тесте те же люди, что и в обучении, и такие цифры мы не приводим. На предложениях, выученных у других людей, модель получает 90% с новыми людьми, но реальные пользователи показывают новые предложения. На отдельных словах человека, снятого другой камерой, её первый вариант верен в 45% случаев. Люди, для которых жестовый язык родной, результаты пока не оценивали.",
```

The two result cards' videos (`media/predict.*`, `media/recognise.*`) show the earlier video model: replace them with
screen recordings of `/danis/` (signing to captions) and `/tercume/` (text to the avatar). Then:

| Key | AZ | EN | RU |
|---|---|---|---|
| `results.card.0.desc` | Kamera görüntüsü və modelin altyazısı yan-yana. | The camera image and the model's captions side by side. | Изображение с камеры и субтитры модели рядом. |
| `results.card.1.desc` | Tanınan işarələrin Azərbaycan dilində mətnə çevrilməsi. | The recognized signs turned into Azerbaijani text. | Распознанные жесты превращаются в текст на азербайджанском языке. |

### C2. Other keys on `/haqqimizda/` and `/merheleler/`

| Key | AZ | EN | RU |
|---|---|---|---|
| `home.pipeline.step.1.desc` | Model işarələri kameradan çıxarılan əl, bədən və üz nöqtələrindən tanıyır; tanıma cihazın özündə, brauzerdə işləyir. | The model recognizes signs from hand, body and face points taken from the camera; recognition runs on the device, in the browser. | Модель распознаёт жесты по точкам рук, тела и лица, полученным с камеры; распознавание работает на устройстве, в браузере. |
| `home.pipeline.step.1.videoDesc` (with a new `/danis/` video) | Video: kameradan çıxarılan nöqtələr və modelin altyazısı. | Video: the points taken from the camera and the model's captions. | Видео: точки, полученные с камеры, и субтитры модели. |
| `home.pipeline.step.2.desc` | Tanınan işarələr Azərbaycan dilində mətnə çevrilir; model 2–3 variant təklif edir, səhvi bir toxunuşla düzəltmək olar. | Recognized signs are turned into Azerbaijani text; the model offers 2 to 3 alternatives, and a mistake can be fixed with one tap. | Распознанные жесты превращаются в текст на азербайджанском языке; модель предлагает 2–3 варианта, ошибку можно исправить одним касанием. |
| `home.loop.lead` | Eşitmə məhdudiyyətli şəxsin işarələri mətnə çevrilir, eşidən tərəfin cavabı avatarla işarə dilinə qayıdır. Söz işarə bitəndən təxminən bir saniyə sonra ekranda olur. | A hearing-impaired person's signing is turned into text, and the hearing person's reply returns as sign language through the avatar. A word is on screen about one second after its sign ends. | Жесты человека с нарушением слуха превращаются в текст, а ответ слышащего собеседника возвращается на жестовый язык через аватар. Слово появляется на экране примерно через секунду после конца жеста. |
| `home.loop.label.textVoice` | mətn | text | текст |
| `home.difference.item.2.desc` | Laboratoriya rəqəmləri kifayət deyil: nəticələri ana dili işarə dili olan insanların anlamasına görə yoxlamaq istəyirik. Bunun üçün qiymətləndirmə səhifəsi və baxış paketi hazırdır; ilk qiymətləndirmə hələ keçirilməyib, o vaxta qədər rəqəmlərimiz laboratoriya ölçüləridir. | Laboratory numbers are not enough: we want results judged by how well people whose first language is sign language understand them. A review page and a review package are ready; the first review has not taken place yet, so until then our numbers are laboratory measurements. | Лабораторных цифр недостаточно: мы хотим проверять результаты тем, насколько их понимают люди, для которых жестовый язык родной. Страница оценки и пакет для проверки готовы; первая проверка ещё не проведена, поэтому пока наши цифры лабораторные. |
| `home.difference.item.1.desc`, add at the end (optional) | Bu gün tanıyıcı sualı üzdən oxuyur, inkarı hələ yox; avatar sualı və inkarı üz və başla göstərir; şərt hələ yoxdur. | Today the recognizer reads questions from the face, not yet negation; the avatar shows questions and negation with the face and head; conditionals are not done yet. | Сейчас распознавание считывает вопрос по лицу, отрицание пока нет; аватар показывает вопрос и отрицание лицом и головой; условие пока не сделано. |
| `/merheleler/` column "İndi" (recommended: show what works now; the API moves to "Növbəti") | title: Brauzerdə tərcümə; desc: İşarədən mətnə və mətndən işarəyə tərcümə bu gün chevirapp.com-da, brauzerdə, cihazın özündə işləyir. | title: Translation in the browser; desc: Sign to text and text to sign work today on chevirapp.com, in the browser, on the device. | title: Перевод в браузере; desc: Перевод с жестов в текст и с текста в жесты уже работает на chevirapp.com, в браузере, на устройстве. |
| or, if the layout stays: `merheleler.row.0.exampleLabel` | plan | planned | план |
| and `home.roadmap.item.0.desc` | Bank, dövlət və səhiyyə sistemlərinin birbaşa qoşula biləcəyi tərcümə xidməti. Hələ yoxdur: bu gün tərcümə chevirapp.com-da brauzerdə işləyir. | A translation service that banks, government and healthcare systems can connect to directly. Not available yet: today translation runs on chevirapp.com in the browser. | Сервис перевода, к которому банки, госорганы и системы здравоохранения смогут подключаться напрямую. Пока его нет: сейчас перевод работает на chevirapp.com в браузере. |

A code comment in `src/sections/merheleler.js` says the lexicon has `"count": 3173`; it is 3,552 now.

### C3. `/stats.json` → `/icma/` counters (for `src/icma/main.js`, at the end of the file)

```js
// /stats.json-dakı sayğaclar (tools/build_site_stats.mjs, docs/SITE_NUMBERS.md). Səhifə açılanda bir dəfə yüklənir.
// Fayl gəlməsə, forması səhv olsa və ya say hələ 0-dırsa kartın say bloku gizli qalır (community-stats.js-dəki null kimi).
async function loadCommunityStats() {
  let community
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}stats.json`, { cache: 'no-cache' })
    if (!res.ok) return
    community = (await res.json())?.community
  } catch {
    return
  }
  const cardEls = document.querySelectorAll('.icma-card')
  CARDS.forEach((card, i) => {
    const stat = community?.[card.statKey]
    if (!Number.isInteger(stat?.value) || !Number.isInteger(stat?.target) || stat.value < 1 || stat.target < 1) return
    communityStats[card.statKey] = { value: stat.value, target: stat.target }
    const el = cardEls[i]
    if (!el || el.querySelector('.icma-card__stat')) return
    el.querySelector('.icma-card__cta')?.insertAdjacentHTML('beforebegin',
      statBlockMarkup(communityStats[card.statKey], t(`icma.cards.${i}.statLabel`)))
  })
  ScrollTrigger.refresh()
}
loadCommunityStats()
```

It uses the page's own `CARDS`, `statBlockMarkup`, `t`, `communityStats` and `ScrollTrigger`, so nothing new is
imported. To show a 0 as well (not recommended while nothing is sent), change `stat.value < 1` to `stat.value < 0`.
