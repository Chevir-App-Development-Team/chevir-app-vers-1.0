# Chevir

Azərbaycan jest dili ilə danışıq Azərbaycan dili arasında tərcümə: layihənin saytı və
**tamamilə brauzerdə işləyən** tərcümə sistemi bir repo-da.

| Səhifə | Nə var |
|---|---|
| `/` | layihənin saytı — Vite, GSAP (ScrollTrigger), Lenis, three.js 3D əl (`/en/`: ingilis dilində) |
| `/tercume/` | tərcümə sistemi: **Jest → Mətn** (kamera: hərflər, ayrı sözlər, fasiləsiz cümlə) və **Mətn → Jest** (VRM avatar + cyber skeleton) |
| `/danis/` | canlı danışıq: kamera açılır, insan sadəcə işarə ilə danışır, mətn videonun üstündə altyazı kimi yazılır |
| `/nsosyal/` | sistemin NSosyal axınına inteqrasiyası (prototip): jest dili ilə paylaşım və hər postda avatarla tərcümə |
| `/rey/` | işarə dili daşıyıcılarının rəyi: avatarın göstərdiyini və proqramın yazdığını qiymətləndirmək (70 bənd, CSV) |
| `/qeyd/` | yazılış səhifəsi: razılıq mətni, işarələrin landmark-ları və videosu cihazda qalır, ZIP ilə ixrac |

| Modul | Nə edir |
|---|---|
| **Jest → Mətn** | Veb-kamera → MediaPipe (əllər, poza, üz) → landmark modelləri (ONNX, brauzerdə): **hərflər** (32 hərf), **sözlər** (802 söz), **cümlə** (802 söz, fasiləsiz) → işarə dil modeli ilə dekodlama, cümlənin 3 variantı; cümlədəki hər hərfi hərf modeli yenidən oxuyur (32 hərfin hamısı); üzdən bəli/xeyr sualı → `gloss2text`: söz formaları (öyrədilmiş model, üstündə qaydalar), cümlədə hərf-hərf yazılmış adlar, sualda "?" və "-mı" → Azərbaycan dilində cümlə |
| **Mətn → Jest** | Mətn → söz işarələri (3 552 söz: AzSLD 786, JestDili.az 2 766; söz formaları və doğma işarə dilinin qaydaları ilə) + qalanı hərf-hərf → real pozalar → VRM avatar (üzdə sual və inkar, işarələr arası hərəkət; istiqamətli fellər sınaq kimi, standart olaraq söndürülüb) **və** cyber skeleton (yan-yana) |

Tərcümə üçün server yoxdur: video cihazdan çıxmır, gecikmə minimaldır, sayt statik fayl
kimi hər yerdə host oluna bilər (jest dili videosu istifadəçinin üzünü daşıyır — məxfilik
təsadüfi seçim deyil).

> **Hazırkı həcm (2026-11-28):** kamera barmaq əlifbasını, ayrı sözləri və fasiləsiz cümləni tanıyır (~800 söz).
> AzSLD-nin görmədiyi iştirakçıların yeni cümlələrində işarə F1 0.67 (bildiyi sözlər üzrə 0.82); başqa kamerada
> JestDili.az-ın 246 cümləsində 0.74 (bu insanın başqa 254 cümləsi öyrənmədədir; onu heç görməmiş köhnə model 0.65);
> mətnin söz xətası (WER) AzSLD-də 42.5 %, JestDili.az-da 54.8 %. Üz kanalı açıqdır: bəli/xeyr sualını üzdən tanıyıb
> mətnə "?" və "-mı" qoyur (inkar üzdən hələ götürülmür). Avatar 3 552 sözü bütöv işarə kimi (hər iki qolla),
> qalanını hərf-hərf göstərir. Doğma işarə dili daşıyıcılarının rəyi hələ alınmayıb: rəqəmlər AzSLD və JestDili.az
> üzərindəki ölçmələrdir ([`ml/EXPERIMENTS.md`](ml/EXPERIMENTS.md), plan: [`docs/ROADMAP.md`](docs/ROADMAP.md)).

## İşə salmaq

**Node.js 20+** lazımdır:

```bash
npm install
npm run dev
```

Sayt `http://localhost:5173/`, tərcümə sistemi `http://localhost:5173/tercume/` ünvanındadır.
Qısa yol: `./BAŞLAT.sh` (Linux / macOS) və ya `BASLAT.bat` (Windows) — paketləri ilk
dəfə özü qurur və brauzeri açır.

**Production:**

```bash
npm run build      # → dist/ (statik fayllar)
npm run preview    # build-i lokal yoxlamaq üçün
```

Vercel-də Vite layihəsi kimi avtomatik tanınır (build: `npm run build`, çıxış: `dist`).
Kamera yalnız HTTPS və ya `localhost` üzərində işləyir (brauzer qaydası).



### Nə gözləmək

- **Canlı danış** (`/danis/`) — kamera açılır, işarə ilə danışın: göstərilən söz əvvəl boz, bir az sonra ağ yazılır,
  ~3 saniyəlik fasilə cümləni söhbət siyahısına keçirir. Cümlənin altında başqa variantlar var: toxunun və ya
  "Düzəlt" ilə özünüz yazın (düzəlişlər yalnız bu cihazda saxlanılır, ixrac yalnız düymə ilə). Üz kanalı bəli/xeyr
  sualını tanıyır (`?noface` söndürür). Kamerasız sınaq: `/danis/?video=<url>`. Telefonda kamera HTTPS istəyir:
  `npm run dev:https`.
- **Jest → Mətn** — "Nə tanınsın" seçimi: hərflər, ayrı sözlər və ya cümlə. Hərf rejimi kamerasız da sınana bilər:
  klaviaturadan hərf yazın (`s a l a m`), sağda beam və leksikon canlı işləyir. `Enter` sözü tamamlayır.
- **Mətn → Jest** — mətn yazıb "Jest dilində göstər" düyməsinə basın (lüğətdəki sözlər bütöv
  işarə, qalanı hərf-hərf), ya da Lüğət / Əlifba vərəqindən sözə və ya hərfə toxunun. `/tercume/?space=1`:
  istiqamətli fellər (VERMƏK, KÖMƏK ETMƏK, ZƏNG ETMƏK) şəxslərin yerləri arasında hərəkət edir (sınaq, işarə dili
  daşıyıcıları qiymətləndirənə qədər söndürülüb).
- **Model** — memarlıq və real AzSLD üzərində ölçmələr.
- **NSosyal demosu** (`/nsosyal/`) — postun altındakı "Jest dili" düyməsi avatarı açır;
  "Jest dili ilə paylaş" kamera və ya video ilə altyazı yaradır. Kamerasız sınaq: kamera
  sahəsinə klikləyib klaviaturadan hərf yazın, `Enter` sözü bitirir.

## Qovluq quruluşu

```
index.html               sayt (/)
tercume/index.html       tərcümə sistemi (/tercume/)
nsosyal/index.html       NSosyal inteqrasiyası (/nsosyal/)
src/
  main.js                sayt girişi
  sections/              sayt bölmələri; navbar.js hər iki səhifədə işlədilir
  lib/, styles/          sayt köməkçiləri və stilləri
  tercume/
    main.js              sistem girişi: saytın naviqasiyası + sistem
    model.js             Keras MLP-nin JS irəli keçidi (TensorFlow.js YOX — 4 matmul)
    features.js          landmark-lar → söz modelinin girişi (ml/azsl/features.py preprocess()-in portu)
    landmarks.js         söz modeli üçün iki əl + poza + üz landmark-ları, sağ/sol əl slotları (ml/azsl/landmarks.py-ın əkizi)
    recognizer.js        söz tanıyıcı: manifest.json + model.onnx → onnxruntime-web (WASM), bir işarə → top-k söz
    segment.js           söz rejimi: axını işarələrə bölür (ml/azsl/segment.py-ın əkizi)
    s2w.js               söz rejimi: kamera/video → landmark-lar → bölmə → tanınan sözlər
    decoder.js           beam search + hərf-bigram DM + leksikon yoxlaması
    hands.js             MediaPipe sarğısı + sürüşən kadr pəncərəsi (əl/hərəkət ölçüsü)
    s2t.js / t2s.js      jest → mətn idarəsi (hərflər) / mətn → jest oynatması
    letters.js           hərf modeli (landmark-lar, ONNX)
    continuous.js        cümlə modeli: kadr ehtimalları → işarələr, işarə dil modeli, variantlar (ml/azsl/continuous.py-ın əkizi)
    s2s.js / live.js     cümlə rejimi və /danis/: kamera/video → cümlə modeli → mətn; canlı göstərmə qaydaları
    gloss2text.js        işarələr → mətn: söz formaları, razılaşma, doğma işarə dilinin qaydaları
    formtag.js           söz formalarının öyrədilmiş modeli (BiGRU, JS irəli keçidi; ml/formtag.py)
    inflect.js           kök + xüsusiyyətlər → söz forması
    spelled.js           cümlədə hərf-hərf yazılmış adlar
    nonmanual.js         üz kanalı: bəli/xeyr sualı (açıqdır), inkar üzdən götürülmür
    letterfix.js         cümlədəki hərfləri hərf modeli ilə yenidən oxumaq (32 hərfin hamısı)
    space.js             istiqamətli fellər: mətndən şəxslərin yerləri (sınaq, opts.space)
    correct.js           cümlənin variantları və düzəliş (yalnız bu cihazda)
    words.js             söz lüğəti: mətni söz / ifadə / hərflərə bölür, sözü lazım olanda yükləyir
    morph.js             söz formaları: şəkilçili sözü lüğətin sözünə gətirir (evdə → ev)
    skeleton.js          Three.js cyber skeleton (UnrealBloom)
    retarget.js          landmark → avatar: əl oriyentasiyası, qol IK, oynaq həddləri
    vrm.js               VRM 1.0 avatar: yaylı animasiya, nəfəs, göz qırpma, istirahət
    paths.js             statik faylların yolları
  danis/                 canlı danışıq səhifəsi (/danis/)
  rey/, qeyd/            rəy (/rey/) və yazılış (/qeyd/) səhifələri
  nsosyal/
    main.js              axın, paylaşım paneli (Akış 1), avatar paneli (Akış 2) — tercume/ modulları ilə
    nsosyal.css          açıq axın, tünd avatar paneli
public/
  media/, *.svg, og-image.png   sayt faylları
  tercume/assets/        model.bin, lm.json, vocab.json, poses.json, hand/pose/face_landmarker .task faylları
  tercume/words/         söz işarələri: index.json + hər söz üçün <id>.json
  tercume/wasm/          MediaPipe wasm — @mediapipe/tasks-vision 0.10.14 ilə eyni olmalıdır
  tercume/assets/word_model/   söz modeli: model.onnx + manifest.json (ml/make_manifest.py --install)
  tercume/assets/cont_model/   cümlə modeli (ml/install_continuous.py --install); letter_model/: hərf modeli
  tercume/assets/gloss_text.json  işarələr → mətn (söz formalarının modeli daxil); sign_lm.json: işarə dil modeli
tools/
  export_model.py        model/fingerspelling_33.h5 → model.bin + model.json
  build_lexicon.py       model/lexicon.txt → bigram DM + lüğət + prefikslər
  build_poses.py         AzSLD şəkilləri → poses.json (+ model yoxlaması)
  build_words.py         AzSLD söz videoları → public/tercume/words/ (poza + iki əl)
  build_sentence_words.py  AzSLD Sentences-dən yeni sözlər kəsib lüğətə əlavə edir (HTTP range ilə)
  build_avatar_words.py  yerli AzSLD-dən bütün işarələr → public/tercume/words/ (poza, iki əl, üz)
  azsld_zip.py           AzSLD zip-indən tək videonu açmadan oxuyur
  stereo_depth.py        yan kamera ilə yoxlama: pose lite / heavy-nin dərinliyi hansı düzgündür
  eval_text_gloss.mjs    mətn → işarə ardıcıllığı, AzSLD-nin 492 cümləsi üzərində
  build_gloss_text.mjs   işarələr → mətn modeli (gloss2text.js) → public/tercume/assets/gloss_text.json
  eval_gloss_text.mjs    işarələr → mətn, WER və chrF: annotasiyanın və cümlə modelinin tanıdığı işarələrdən
  corpus_sentences.py    HPLT 2.0 korpusundan (CC0) qısa cümlələr → data/corpus/
  build_pseudo_gloss.mjs korpusun cümlələri → mətn → işarə yolu ilə süni (mətn, işarələr) cütləri
  verify_*.mjs/py        reqressiya yoxlamaları (verify_features.mjs: features.js ↔ Python, ml/fixtures/;
                         verify_recognizer.mjs: brauzerdəki söz modeli ↔ PyTorch;
                         verify_segment.mjs: söz rejiminin bölücüsü ↔ Python; cəmi 15 .mjs skripti)
  ci_gates.mjs           ölçmə hədləri (ml/gates.json); hər PR-da skriptlərlə birlikdə işləyir (.github/workflows/verify.yml)
ml/                      yeni model üçün Kaggle boru xətti: AzSLD → landmark-lar → signer-independent
                         split (bax ml/README.md)
model/
  fingerspelling_33.h5   barmaq əlifbası modeli (mənbə)
  lexicon.txt            dekoder üçün söz korpusu
docs/
  ROADMAP.md             planın hamısı və hər bəndin vəziyyəti; NLP_PLAN.md: dil hissəsi
  DATA.md                datasetlər, lisenziyaları və istifadəsi
  papers/                üç məqalənin qaralaması; cədvəlləri və şəkilləri skriptlər nəticə fayllarından yaradır
  NSosyal_2026.docx      texniki hesabat
```

`@mediapipe/tasks-vision` versiyası dəqiq bağlanıb (`0.10.14`): paketi yeniləsəniz,
`node_modules/@mediapipe/tasks-vision/wasm/` fayllarını `public/tercume/wasm/`-a köçürün.
`onnxruntime-web` də dəqiq bağlanıb (`1.30.0`). Onun `.wasm` faylını Vite özü build-ə çıxarır
(`vite.config.js`-də `optimizeDeps.exclude`), ona görə əl ilə köçürmək lazım deyil.

## Assetləri yenidən qurmaq

Saytı işə salmaq üçün lazım deyil — hazır fayllar `public/tercume/assets/`-dədir.
Yalnız model, leksikon və ya pozalar dəyişəndə (Python 3):

```bash
python3 -m venv .venv && .venv/bin/pip install -r tools/requirements.txt
.venv/bin/python tools/export_model.py     # model → model.bin + model.json
.venv/bin/python tools/build_lexicon.py    # leksikon → lm.json, vocab.json, prefixes.json
.venv/bin/python tools/build_poses.py      # AzSLD şəkilləri → poses.json
.venv/bin/python tools/build_words.py      # AzSLD söz videoları → public/tercume/words/
.venv/bin/python tools/build_sentence_words.py --count 100   # cümlələrdən yeni sözlər
.venv/bin/python -I tools/build_avatar_words.py   # yerli data/azsld/-dən bütün lüğət (~1 saat, 22 proses)
```

`build_poses.py` üçün AzSLD Fingerspelling datasetini (Zenodo 14222948, ~1.1 GB)
`data/AzSLD_Fingerspelling/` altına açın və ya `--fs-dir` ilə yolunu verin. `data/` git-ə düşmür.

`build_words.py` AzSLD Words 200 videolarını (`--words-dir`, standart `data/AzSLD_Words_200/`)
və MediaPipe Pose modelini (`--pose-model`, standart `data/models/pose_landmarker_lite.task`,
[yükləmə](https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task))
istifadə edir; hər söz üçün 6-ya qədər video emal edib ən təmizini seçir.

## Modelin dəqiq portu

`fingerspelling_33.h5` sadə `Flatten → Dense(300) → Dense(256) → Dense(128) → Dense(35)`
olduğu üçün TensorFlow.js gətirmək lazım deyil: çəkilər xam `float32` kimi
çıxarılıb, irəli keçid JS-də 4 matmul ilə hesablanır (~492K parametr, 1.9 MB).

Port numpy referansı ilə yoxlanılır:

```bash
.venv/bin/python tools/verify_forward.py   # referans yaradır
node tools/verify_forward.mjs              # JS ilə tutuşdurur
# → maks fərq 4.8e-7 (float32 həddi)
```

## Dekoder

Top-3 proqnoz → beam → hərf-bigram dil modeli → leksikon yoxlaması, üç təkmilləşdirmə ilə:

1. **artımlı beam** — cartesian product yerinə addım-addım kəsmə
2. **loq fəzası** — ehtimal hasilləri sıfıra yuvarlanmır
3. **leksikon prefiks kəsməsi** — `strict` / `soft` / `off` rejimləri

Bigram hesablamasında söz-başı keçidi yalnız boşluq kontekstindən sayılır (ilkin
versiyada `j==0` halında sözün son hərfindən sayılırdı). Görünməmiş bigramlar üçün
Laplace hamarlaşdırma əlavə olunub.

```bash
node tools/verify_decoder.mjs
# "insan"-da 3-cü hərf p=0.25 verilsə belə leksikon onu düzəldir
```

## Kameradan hərf nə vaxt yazılır

Model 20 kadrlıq pəncərə ilə işləyir. Əvvəl pəncərə hər 30 kadrdan bir **şərtsiz**
hərf yazırdı — ona görə əlin kadra girdiyi və bir pozadan digərinə keçdiyi anlar da
hərfə çevrilirdi (ölçülüb: 5 boş kadr + 15 kadr "s" → model **"ö" 0.89** ilə deyir,
yəni sadəcə əminlik həddi bunu tutmur). İndi pəncərə sürüşür və hərf yalnız bu
şərtlər ödənəndə yazılır:

| Şərt | Dəyər | Niyə |
|---|---|---|
| Pəncərənin bütün kadrlarında əl görünür | 20/20 | əl kadra girəndə boş kadrlar dinamik hərf kimi oxunur |
| Hərəkət ölçüsü kiçikdir | < 0.05 | sabit poza 0.00–0.04, pozalar arası keçid 0.06–0.11 |
| Model əmindir | ≥ 0.45 | modelin özü bəzi hərflərdə alçaq qalır (sabit "m" → 0.56) |
| Eyni hərf ardıcıl təsdiqlənir | 3 proqnoz | anlıq titrəmə hərf yazmasın |
| Yazılan hərf kilidlənir | əl tərpənənə qədər | eyni hərf təkrar-təkrar yazılmasın |

Praktikada: hər hərfi ~1 saniyə sabit saxlamaq, sonra əli tərpədib növbətiyə keçmək.
Kameranın altındakı halqa vəziyyəti göstərir (əl yoxdur / hərəkət / saxla / yazıldı).

```bash
node tools/verify_s2t.mjs
# süni kamera ardıcıllığı: "salam" hərf-hərf yazılır, keçidlər və boş kadrlar heç nə yazmır
```

## Hərf pozaları

`poses.json` AzSLD barmaq əlifbası şəkillərindən (Zenodo 14222948, CC BY 4.0)
MediaPipe ilə çıxarılıb — **brauzerdə işlədilən eyni `hand_landmarker.task`**,
beləcə landmark konvensiyası uyğun qalır.

- 24 statik hərf → medoid poza (ən tipik nümunə)
- 8 dinamik hərf (ç d g k ö ü y z) → **tək video klipdən** 12–14 ardıcıl kadr.
  Qovluqda bir neçə klip var (kadr nömrəsində >20 boşluq klip sərhədidir); model
  onu yaxşı tanıyan, əlin tərəfi ardıcıl olan və ovucu titrəməyən klip seçilir

Hər kadr üçün normallaşdırılmış landmark-lardan başqa `world` (MediaPipe-in metrik
3D koordinatları), `size` (mənbə şəklin ölçüsü), `handedness` və `files` (mənbə şəkil) saxlanılır.

Çıxarma zamanı model real data üzərində yoxlanılır (bax `public/tercume/assets/eval.json`):

| Qrup | Hərf | Orta top-1 | Median | ≥90% |
|---|---|---|---|---|
| Statik | 24 | 77.7% | 91.9% | 15/24 |
| Dinamik | 8 | 1.9% | 0.0% | 0/8 |

**İki qeyd.** Dinamik hərflərin sıfıra yaxın nəticəsi modelin uğursuzluğu deyil:
ölçmədə bir kadr 20 dəfə təkrarlanır, hərəkət isə belə təmsil oluna bilmir
(real ardıcıllıqla `ç` və `ö` düzgün tanınır). Həmçinin bu şəkillər modelin
təlim datası ola bilər — rəqəmlər **optimistdir**, kənarlaşdırılmış test dəsti deyil.

## Avatar

İki avatar var: `avatar.vrm` (standart) və `avatarfem.vrm` (qadın) — komandanın öz VRM 1.0
modelləri, [VRM Public License 1.0](https://vrm.dev/licenses/1.0/) ilə (şərtlər hər faylın öz meta-məlumatındadır).
`avatar.vrm` (© Chevir Team): yenidən paylaşmaq olar, müəllifi göstərmək lazımdır, istifadə şəxsi və
qeyri-kommersiya, faylın özünü dəyişdirmək olmaz. `avatarfem.vrm`: yenidən paylaşmağa, kommersiya istifadəsinə və
dəyişdirməyə icazə verir. VRoid-in
`AvatarSample_*` nümunələri isə yenidən paylaşmağı qadağan edir — onlar repo-ya əlavə
olunmamalıdır (`.gitignore`-dadır).

VRM 1.0 (VRoid Studio), 30 barmaq sümüyü. Poza bütün qola ötürülür — çiyin, dirsək,
bilək, barmaqlar (`src/tercume/retarget.js` riyazi hissə, `src/tercume/vrm.js` animasiya):

1. **Əlin oriyentasiyası** şəkil koordinatlarından (en/hündürlük nisbəti düzəldilir),
   **barmaq forması** metrik 3D koordinatlardan (`world`).
2. **Qol** iki-sümüklü IK ilə qurulur. Dirsəyin fırlanması və əlin kiçik yerdəyişməsi
   elə axtarılır ki, bilək bükülməsi (−65°…90°), yana əyilmə və önqol burulması (±95°)
   anatomik həddlərdə qalsın, dirsək bədənə girməsin və "qanad" kimi qalxmasın.
   Barmaqları aşağı olan hərflərdə əl sinə səviyyəsində sallanır, yuxarı olanlarda çiyin önündədir.
3. **Barmaqlar**: MCP 2 sərbəstlik (bükülmə + yana açılma), PIP/DIP menteşə,
   baş barmaq istiqamət izləmə — hamısı oynaq həddləri ilə.
4. **Hərəkət** kritik sönümlü yaylarla: sürət kəsilmir, qol barmaqlardan yavaş çatır.
   Sözlər arasında əl hazır vəziyyətə keçir, işarə bitəndə qol aşağı enir.
5. **Canlılıq**: nəfəs, göz qırpma, baxış izləyiciyə, başın kiçik hərəkəti.

Datadan gələn üç tələ nəzərə alınıb:

- AzSLD-də bəzi hərflər sol əllə və ya güzgülü selfi ilə çəkilib. Əlin tərəfi etiketlə
  yox, barmaqların hansı tərəfə büküldüyü ilə təyin olunur və avatarın əlinə güzgülənir.
- MediaPipe bəzi kadrlarda dərinliyi güzgü həll edir (tərs əl kimi) — həmin kadrda z çevrilir.
- Dinamik hərfdə tək kadrlıq ovuc sıçrayışı (qonşulardan 60°+) oynadılmır.

İlkin (yalnız barmaq bükülməsi) və hazırkı avatar eyni metrika ilə, 32 hərf üzrə:

| | İlkin | Hazırkı |
|---|---|---|
| Əlin oriyentasiya xətası (orta) | 67.8° | 0.8° |
| Oriyentasiyası 45°-dən çox səhv olan hərf | 17/32 | 0/32 |
| Barmaq seqmenti xətası (orta) | 27.7° | 9.2° |
| Bilək həddini aşan hərf | — | 0 |

Barmaq xətasının qalanı əsasən oynaq həddlərindən gəlir: MediaPipe-in təxmin etdiyi
yana və ya arxaya bükülmə anatomik mümkün deyilsə, avatar onu təkrarlamır.

## Söz işarələri

786 söz və ifadə (AzSLD, CC BY 4.0): cümlə datasetində ən azı 3 dəfə annotasiya olunmuş hər işarə
(tək hərflər barmaq əlifbasıdır, "o" isə əvəzlikdir). Mətn sözlərə bölünür və ən uzun uyğunluq
axtarılır: "zəhmət olmasa", "bu gün" bütöv işarədir, lüğətdə olmayan söz hərf-hərf göstərilir.

Üstəlik 2 766 söz JestDili.az lüğətindən (komandaya icazə ilə, `docs/DATA.md`; E24, E42): hər söz bir videoda, bir
nəfər, ayaq üstə; `tools/build_jestdili_words.py` eyni emalla işarəni qurur, `--install` onu buraya köçürür (id-lər
`jd-`, indeksin `sources` bölməsində bu adamın üz diapazonu). Mətnin lüğət sözünə çatması 45.8 %-dən 59.4 %-ə qalxır
(veb mətni). Əlavə lüğət ayrıca lüğətdir: söz əvvəl AzSLD lüğətində axtarılır (öz kökləri ilə, əvvəlki kimi), JestDili.az
yalnız onun tapmadığı sözə və yalnız öz formaları ilə (qarşı ≠ QAR, atam → ATA, AT yox; həkim olmaq ≠ HƏLAK OLMAQ).
AzSLD-nin təsadüfi təhlilini sözün öz işarəsi üstələyir (işıq → İŞIQ, İŞ yox), həqiqi forma isə qalır (ayı → AY). Eyni yazılışın iki mənası varsa (bel: alət / bədən), mətn ən keyfiyyətli işarəyə gedir, lüğət
vərəqində isə hər ikisi məna qeydi ilə görünür. 362 söz AzSLD-də eyni yazılışı olan sözün ikinci işarəsidir: lüğət
vərəqində görünür, mətn isə AzSLD işarəsinə gedir (`"lookup": false`, E42).

**Lüğətin qurulması** (`tools/build_avatar_words.py`, dataset yerli `data/azsld/`-dədir). Hər işarə
üçün 8-ə qədər fərqli iştirakçının nümunəsi emal olunur (MediaPipe Pose lite + Hands + Face, VIDEO
rejimi — kadrdan kadra izləmə, titrəmə iki dəfə az) və ən tipik təmiz nümunə seçilir: keyfiyyəti
yaxşı olanlardan digərlərinə DTW ilə ən yaxın olan (medoid). Annotasiyadakı yazı xətaları
(YARDİM → yardım, QİRMİZİ → qırmızı) cümlə mətnlərinin sözləri ilə düzəldilir. Pose heavy şəkildə
biləyi daha dəqiq tapır və yan kamera ilə yoxlamada (`tools/stereo_depth.py`, E11) əlin bədəndən nə
qədər irəlidə olduğunu düzgün görən odur: öndən və yandan təxminləri uyğun gəlir (r 0.79), lite-ninki
isə demək olar sabit təxmindir (r 0.06). Lüğət hələlik lite ilədir: avatarın qol həlli ona
uyğundur, heavy ilə isə (sinə təması ilə də) əllər və qollar gövdəyə daha tez-tez girir (E12).
Heavy variantının kodu hazırdır: `build_avatar_words.py --pose-model data/models/pose_landmarker_heavy.task
--chest` sinə xəttini lüğətin özündən ölçür (index.json-da `chest`), avatar isə gövdə önündə
dərinliyi iştirakçının sinəsindən ölçür və sinəyə toxunan əli öz sinəsinə köçürür. Hər kadrda üz də saxlanılır: 51 blendshape və
başın fırlanması (`f`); avatar onları VRM ifadələrinə (ağız formaları, göz, qaşlar) və başın
hərəkətinə çevirir. Üz hər iki avatarda görünür: standart avatarın (`avatar.vrm`) yeni versiyasında
üz rigi var (ağız formaları, göz qırpma, qaşlar üçün 29 morph target, göz sümükləri; E14).

İki mənbə var: **Words 200** (təkbaşına çəkilmiş kliplər) və **Sentences** (cümlə videoları,
hər sözün kadr aralığı etiketlənib — 10 104 cümlə, ~49 000 söz nümunəsi, 841 fərqli söz).
`tools/build_sentence_words.py` cümlə datasetindən istənilən sözü kəsib lüğətə əlavə edir:
43.8 GB-lıq arxiv endirilmir, zip-in kataloqu oxunub yalnız lazımi fayllar HTTP range ilə
götürülür (Cam2 — 1280×960, annotasiyadakı kadr nömrələri ona aiddir). Hər sözün faylında
mənbə qeydi saxlanılır: hansı cümlədən, hansı kadr aralığından kəsilib.

**Söz formaları.** Mətndəki söz çox vaxt şəkilçilidir ("evdə", "anam", "yaşayıram"), işarə isə
sözün lüğət formasıdır. `src/tercume/morph.js` sözü sağdan şəkilçilərə bölür (sıra gözlənilir: zaman,
cəm, mənsubiyyət, hal, xəbərlik, şəxs, sual), səs dəyişmələrini bərpa edir (uşağ → uşaq, ged → get,
oğl → oğul) və kökü lüğətin sözləri ilə tutuşdurur: evdə → ev, yaşayıram → yaşamaq. İnkarlı fel
ayrıca işarədir və ayrıca qalır: bilmirəm → bilmir; inkarlı işarəsi olmayan fel felin işarəsi + YOX
ilə göstərilir (oxumadım → OXUMAQ YOX), müsbət işarə tək qalmır. Defisdən sonrakı şəkilçi atılır
(6-dan → 6, TSEK-ə → T S E K), iştirakçıların göstərmədiyi "ilə", "idi", "ki" buraxılır (E16).
Törəmə söz başqa yolla tapılmayanda kökünün işarəsinə gedir (əlillik → ƏLİL, verilir → VERMƏK,
salamlayıram → SALAM); öz işarəsi olmayan ədəd rəqəm-rəqəm göstərilir (25 → 2 5), eyni mənalı idiomlar
`ml/text_alt.csv`-dədir (rəhmətə getmək → ÖLMƏK; E18).
Avatar doğma işarə dilinin qaydaları ilə göstərir (E21, E22): zaman ayrıca işarədir (gəldim = MƏN GƏLMƏK OLMAQ,
gələcəm = MƏN GƏLMƏK OLACAQ), "-malı" fel + LAZIM, adamla "ilə" BİRLİKDƏ (anamla = ANA BİRLİKDƏ), buraxılmış I–II şəxs
mübtədası əvəzliklə; AzSLD üslubu `new WordLexicon(index, { native: false })`. Kiçik
hərfli mətndə böyük hərflərlə yazılmış qısaltma (DOST) hərf-hərf göstərilir. AzSLD-nin 492 cümləsində sözlərin 47 %-i əvəzinə 75–77 %-i
işarə ilə göstərilir (`node tools/eval_text_gloss.mjs`, nəticələr: `ml/EXPERIMENTS.md` E9).

Söz id-ləri fayl adı və URL üçün yalnız `[a-z0-9-]` olur; transliterasiya iki sözü eyni id-yə
gətirəndə (şəhər və səhər → `seher`) sıra nömrəsi əlavə olunur (`seher-2`), göstərilən mətn
isə həmişə tam yazılışdır.

`tools/build_words.py` hər video kadrında iki şeyi çıxarır: MediaPipe **Pose** — çiyinlər,
dirsəklər, biləklər, burun (əlin bədənə görə yeri) və MediaPipe **Hands** — hər iki əlin
forması. Sağ/sol əl ekrandakı yerə görə yox, pozanın biləklərinə yaxınlığa görə təyin olunur
(əllər çarpazlaşanda da düzgün qalır).

Avatarda (`vrm.js`, `setWordPose`) hər iki qol birlikdə qurulur:

1. **Yer bədənə nisbətəndir.** İştirakçının çiyin çərçivəsi avatarın çiyinlərinə köçürülür
   (miqyas — çiyin eninin nisbəti). "Yuxarı" şaquldur: oturan iştirakçının gövdə oxu ~20°
   kameraya əyilir, ona görə öndəki əllər yuxarı qalxardı.
2. **Üzə yaxın işarələr** (yanaq, çənə, qulaq) burundan ölçülür, üzə ən yaxın barmaq ucu
   üzə köçürülür və ovuc ondan geri hesablanır — anime avatarın başı böyük, əli kiçikdir,
   toxunma belə saxlanır. Ovuc başa və gövdəyə girmir.
3. **Dirsək** iştirakçının dirsəyinə uyğun seçilir, bilək anatomik həddlərdə qalır.
4. MediaPipe tək kameradan əlin dərinliyini hərdən güzgü kimi tərs verir. Hər kadrda iki
   variant yoxlanır və bütün söz üzrə ən mümkün, ən hamar ardıcıllıq seçilir (Viterbi).
   Tək kadrlıq səhv oriyentasiya oynadılmır.
5. Dizin üstündə dayanan (işarədə iştirak etməyən) əl istirahətə enir; baza əl qalır.
6. Kamera bütün işarəni — hər iki əlin bütün kadrlarını — kadra sığdırır.

Əllərin bir-birinə toxunduğu işarələrdə (BİRLİKDƏ, TƏZYİQ, KİTAB, MƏSƏLƏ; 38 söz, sözün
iştirakçılarının çoxunda barmaqlar 1.6 sm-dən yaxındır, `contact`) barmaqlar bir-birinin arasından
keçir, ovuc o biri əlin üstündə olur. Avatar belə sözdə iştirakçının öz əllərinin üst-üstə düşməsinə
(2.5 sm-ə qədər) icazə verir və iki ovucun nisbətini qoruyur; qalan sözlərdə əllər bir-birinə keçmir (E13).

786 söz üzrə brauzerdə ölçülüb (`node tools/measure_hands.mjs`): ovucun hədəfdən məsafəsi median
1.2 sm (90% — 3.7 sm-dən az), ovucu gövdəyə 5 mm-dən çox girən söz 302, əli kadrdan çıxan söz 16,
biləyin sərt həddini aşan söz 20, iki əlin iştirakçınınkından dərin bir-birinə keçdiyi söz 3 (heavy
və sinə təması ilə: ovuc gövdədə 442, kadrdan çıxan 13, bilək 39; E12). Söz fayllarının formatı və mətnin bölünməsi:

```bash
node tools/verify_words.mjs
```

## NSosyal inteqrasiyası

`/nsosyal/` texniki hesabatın 3.3-cü bölməsindəki iki axını sistemin real modulları ilə
göstərir (NSosyal-ın özü deyil — dizayn nümunəsi; postlar nümunədir).

**Akış 1 — paylaşan.** "Jest dili ilə paylaş" gizli simvol deyil, başlığı və bağlama
düyməsi olan ayrıca paneldir. Kamera və ya yüklənmiş video → `SignToText` → altyazı.
Yüklənmiş video real vaxtda yox, kadr-kadr (30 kadr/s) emal olunur — zəif cihazda da kadr
buraxılmır. Yoxlanmalı sözlər işarələnir: lüğətdə yoxdursa, əminlik aşağıdırsa və ya dekoder
kameranın oxuduğu hərfləri düzəldibsə (məs. "salal" → "salam"). İstifadəçi altyazını
düzəldir; yoxlanmamış söz qalıbsa, paylaşmadan əvvəl təsdiq istənir. Post video ilə birgə
axına düşür və altyazısı ilə axtarılır. Video cihazdan çıxmır.

**Akış 2 — oxuyan.** Hər postun əməliyyat sırasında bəyən / şərh / paylaş ilə eyni ölçüdə
"Jest dili" düyməsi. Postun altında tünd avatar paneli açılır, mətn yerində qalır və oxunan
söz vurğulanır (hərf-hərf göstərilən sözdə cari hərf də). Sürət (0.5×–1.25×), dayandırma,
təkrar və güvən göstəricisi: neçə söz real insanın işarəsi ilə, neçəsi hərf-hərf
göstərilir, hansı simvolun işarəsi yoxdur. Panel klaviatura ilə idarə olunur, `Esc` bağlayır.

Ağır hissələr lazım olanda yüklənir: avatar ilk "Jest dili" düyməsində, model və MediaPipe
paylaşım paneli açılanda.

## Mənbələr

1. **World Health Organization (WHO)** - *Deafness and hearing loss* (2026). [Link](https://www.who.int/news-room/fact-sheets/detail/deafness-and-hearing-loss)
2. **T.C. Sağlık Bakanlığı** - *Uluslararası İşitme Engelliler Haftası*. [Link](https://www.saglik.gov.tr/)
3. Traxler, C. B. (2000). *The Stanford Achievement Test, 9th Edition: National Norming and Performance Standards for Deaf and Hard-of-Hearing Students*. Journal of Deaf Studies and Deaf Education. [DOI: 10.1093/deafed/5.4.337](https://doi.org/10.1093/deafed/5.4.337)
4. Qi, S. & Mitchell, R. E. (2012). *Large-Scale Academic Achievement Testing of Deaf and Hard-of-Hearing Students*. [DOI: 10.1093/deafed/enr028](https://doi.org/10.1093/deafed/enr028)
5. Mayer, C., Trezek, B. J. & Hancock, G. R. (2021). *Reading Achievement of Deaf Students*. [DOI: 10.1093/deafed/enab013](https://doi.org/10.1093/deafed/enab013)
6. Öztürk, Ş. & Keleş, H. Y. (2024). *E-TSL: A Continuous Educational Turkish Sign Language Dataset with Baseline Methods*. [arXiv](https://arxiv.org/abs/2405.02984)
7. *Türk İşaret Dili Sisteminin Oluşturulması ve Uygulanmasına Yönelik Usul ve Esasların Belirlenmesine İlişkin Yönetmelik*, Resmî Gazete (2006). [Link](https://www.resmigazete.gov.tr/eskiler/2006/04/20060414-2.htm)
8. Signapse - *How does our AI technology work*. [Link](https://www.signapse.ai/post/how-does-our-ai-technology-work)
9. Google I/O 2025 - *SignGemma*. [Link](https://deepmind.google/blog/putting-sign-language-ai-into-users-hands/)
10. Zero Project (2025). *Signapse: AI Sign Language*. [Link](https://zeroproject.org/view/project/100ff85a-f64c-f011-8779-7c1e527683f1)
11. Sincan, O. M. & Keleş, H. Y. (2020). *AUTSL: A Large Scale Multi-Modal Turkish Sign Language Dataset and Baseline Methods*. IEEE Access. [DOI: 10.1109/ACCESS.2020.3028072](https://doi.org/10.1109/ACCESS.2020.3028072)
12. Camgöz, N. C., et al. (2016). *BosphorusSign: A Turkish Sign Language Recognition Corpus in Health and Finance Domains*. LREC'16. [PDF Link](https://aclanthology.org/L16-1220.pdf)
13. SyncWords & Signapse (2025). *SyncWords and Signapse Launch Live Automatic Sign Language for Streaming*. [Link](https://www.prnewswire.com/news-releases/syncwords-and-signapse-launch-live-automatic-sign-language-for-streaming-302605280.html)
14. Alishzade, N. & Hasanov, J. (2025). *AzSLD: Azerbaijani Sign Language Dataset for Fingerspelling, Word, and Sentence Translation with Baseline Software*. Data in Brief. [DOI: 10.1016/j.dib.2024.111230](https://doi.org/10.1016/j.dib.2024.111230)
15. Kapitanov, A., Kvanchiani, K., Nagaev, A. & Petrova, E. (2023). *Slovo: Russian Sign Language Dataset*. International Conference on Computer Vision Systems (ICVS), 63–73. [arXiv: 2305.14527](https://arxiv.org/abs/2305.14527), [dataset](https://github.com/hukenovs/slovo)

**Üçüncü tərəf komponentlər:** three.js (MIT), @pixiv/three-vrm (MIT), GSAP, Lenis (MIT), onnxruntime-web (MIT),
MediaPipe Tasks Vision və `hand_landmarker.task` (Apache-2.0), AzSLD (CC BY 4.0).
Söz və cümlə modelləri AzSLD-dən (CC BY 4.0) başqa Slovo-nun klipləri ilə də öyrədilib (AzSL ilə ortaq işarələr
`ml/slovo_azsld.csv`, 101 yeni işarə `ml/slovo_new.csv`; işarə dili daşıyıcısı təsdiqləyənə qədər rus işarə dilinin
işarəsi kimi qeyd olunub): Slovo © Kapitanov və b., [lisenziya](https://github.com/hukenovs/slovo/blob/master/license/en_us.pdf)
(CC BY-SA 4.0 əsasında, müəllif göstərilməklə; landmark-lar çıxarılıb, kliplər paylaşılmır).
Cümlə modeli JestDili.az-ın 500 cümləsi ilə də öyrədilib, avatarın 2 766 işarəsi JestDili.az lüğətindəndir (komandaya
verilən icazə ilə). Avatarda Slovo-dan alınmış işarə yoxdur: işarə dili daşıyıcısı baxana qədər saxlanılır (E42).
Mətn korpusu: HPLT 2.0 (CC0).
Saytın ilkin versiyası [Gulshan-hu/chevir-site](https://github.com/Gulshan-hu/chevir-site) repo-sundan köçürülüb.

## Lisenziya

Repo-nun hələlik lisenziyası yoxdur (komandanın qərarı, 2026-11-20): kod açıqdır, amma bütün hüquqlar qorunur.
Mənbələrdən alınanlar öz şərtləri ilədir: AzSLD (CC BY 4.0), Slovo (yuxarıda), JestDili.az (yalnız sahibinin icazəsi
ilə), avatarlar öz VRM lisenziyaları ilə ("Avatar" bölməsi). Ətraflı: [`docs/DATA.md`](docs/DATA.md).
