/**
 * Söz lüğətinin sınağı: mətnin söz/ifadə/hərflərə bölünməsi və
 * public/tercume/words/ fayllarının formatı (tools/build_words.py çıxışı).
 */
import { readFileSync, existsSync } from 'node:fs';
import { WordLexicon, azLower } from '../src/tercume/words.js';
import { TextToSign } from '../src/tercume/t2s.js';

const W = new URL('../public/tercume/words/', import.meta.url);
const A = new URL('../public/tercume/assets/', import.meta.url);
const rd = (url) => JSON.parse(readFileSync(url, 'utf8'));

let fails = 0;
const check = (ok, msg) => {
  console.log(`${ok ? '✓' : '✗'} ${msg}`);
  if (!ok) fails++;
};
const show = (segs) => segs.map((s) => (s.kind === 'space' ? '_' : `${s.kind[0]}:${s.text}`)).join(' ');

// 1. Bölmə — kiçik süni lüğətlə (ifadələr, durğu işarələri, böyük İ/I)
const toy = new WordLexicon({ words: [
  { id: 'salam', text: 'salam' }, { id: 'zehmet-olmasa', text: 'zəhmət olmasa' },
  { id: 'komek', text: 'kömək' }, { id: 'bu', text: 'bu' }, { id: 'bu-gun', text: 'bu gün' },
  { id: 'isiq', text: 'işıq' },
] });
const cases = [
  ['Salam, zəhmət olmasa kömək!', 'w:salam _ w:zəhmət olmasa _ w:kömək'],
  ['bu gün bu', 'w:bu gün _ w:bu'],
  ['İŞIQ', 'w:işıq'],
  ['salam ana', 'w:salam _ t:ana'],
  ['zəhmət  yox', 't:zəhmət _ t:yox'],
  ['— salam —', '_ w:salam _'],
];
for (const [text, want] of cases) {
  const got = show(toy.segment(text));
  check(got === want, `segment(${JSON.stringify(text)}) → ${got}${got === want ? '' : `  (gözlənilən: ${want})`}`);
}
check(azLower('İLHAM IŞIQ') === 'ilham ışıq', 'azLower: İ → i, I → ı');

// Söz formaları (morph.js): şəkilçili söz lüğət sözünə gəlir, inkar ayrıca qalır
const forms = new WordLexicon({ words: [
  'ev', 'ana', 'bilmək', 'bilmir', 'olmaq', 'olar', 'itib', 'dost', 'oğul', 'uşaq', 'köynək', 'getmək',
  'yaşamaq', 'istəmək', 'istəyir', 'düşməmək', 'gün', 'ad günü', 'il', 'yatmaq', 'Bakı',
  'oxumaq', 'gəlmək', 'yox', 'kart', 'i', '6', 'yazmaq', 'ay',
  'ucuzdur', 'gedir', 'iş', 'iştirak', 'fikir', 'xatırladım', 'bilər', 'bilərsinizmi',
  'əlil', 'sağlam', 'vermək', 'salam', 'bitmək', 'baş', 'yoldaşım', 'həyat yoldaşı', 'saat', 'qrafik',
  '2', '3', '5', '11', '15', '43', 'mən', 'mənim',
].map((text) => ({ id: text, text })).concat({ id: 'ölmək', text: 'ölmək', alt: ['rəhmətə getmək'] }) }, { native: false });
const formCases = [
  ['evdə', 'w:ev'], ['anam', 'w:ana'], ['Bakıda', 'w:Bakı'], ['oğlum', 'w:oğul'], ['uşağın', 'w:uşaq'],
  ['köynəyini', 'w:köynək'], ['gedəcəm', 'w:getmək'], ['yaşayıram', 'w:yaşamaq'], ['istəyirsən', 'w:istəyir'],
  ['bilirəm', 'w:bilmək'], ['bilmirəm', 'w:bilmir'], ['bilmədim', 'w:bilmir'], ['düşmürəm', 'w:düşməmək'],
  ['olan', 'w:olmaq'], ['itib', 'w:itib'], ['it', 't:it'], ['ilə', 'd:ilə'], ['də', 'd:də'], ['isə', 'd:isə'], ['yadımda', 't:yadımda'],
  ['şənbə günü', 't:şənbə _ w:gün'], ['ad günündə', 'w:ad günü'],
  ['DOST mərkəzi', 't:dost _ t:mərkəzi'], ['DOST', 'w:dost'],
  // inkarlı felin öz işarəsi yoxdursa: fel + YOX (müsbət işarə tək qalmır), hər zamanda
  ['oxumadım', 'w:oxumaq w:yox'], ['oxumuram', 'w:oxumaq w:yox'], ['gəlməyəcəyəm', 'w:gəlmək w:yox'],
  ['gəlmərəm', 'w:gəlmək w:yox'], ['gəlmərik', 'w:gəlmək w:yox'], ['gəlməz', 'w:gəlmək w:yox'],
  // xəbər sözü öz sifətinə gedir (ged-ir isə feldir); isimlər fel kökü yaratmır (işt-ir-ak, fik-ir)
  ['ucuz', 'w:ucuzdur'], ['gedirsən', 'w:gedir'], ['işdir', 'w:iş'], ['fikirlər', 'w:fikir'],
  ['xatırlayıram', 'w:xatırladım'],
  // eyni kökün sözlərindən daha az şəkilçilisi: bilərəm → bilər (bilərsinizmi yox)
  ['bilərəm', 'w:bilər'],
  ['oxuyuram', 'w:oxumaq'], ['oxumaq', 'w:oxumaq'],
  // felin səs dəyişməsi ad kökünə aparmır, bir hərfli kök yoxdur
  ['kardır', 't:kardır'], ['kartı', 'w:kart'], ['iyun', 't:iyun'], ['ayın', 'w:ay'],
  // defis: şəkilçi atılır (rəqəm, ad), söz deyilsə hissələr ayrıdır
  ['6-dan', 'w:6'], ['6-cı', 'w:6'], ['TSEK-ə', 't:tsek'], ['yazıb-oxuya', 'w:yazmaq w:oxumaq'],
  // törəmə söz kökün işarəsinə (E18): -lIK, -lA, məchul, -mA adlığı; icbar, -sIz və başqa mənalı kök yox
  ['əlilliyi', 'w:əlil'], ['sağlamlığımız', 'w:sağlam'], ['verilir', 'w:vermək'], ['verilməsi', 'w:vermək'],
  ['verilmir', 'w:vermək w:yox'], ['salamlayıram', 'w:salam'], ['bitirmək', 't:bitirmək'], ['evsiz', 't:evsiz'],
  ['başlayır', 't:başlayır'], ['istərdim', 'w:istəmək'], ['olunur', 'w:olmaq'], ['düşünürəm', 't:düşünürəm'],
  // ifadənin son sözü başqa formada; eyni mənalı idiom (ml/text_alt.csv)
  ['həyat yoldaşım', 'w:həyat yoldaşı'], ['rəhmətə getdi', 'w:ölmək'],
  // rəqəmlər: işarəsi olmayan ədəd rəqəm-rəqəm, işarəsi olmayan rəqəm adı ilə; sözlə yazılan say
  ['43', 'w:43'], ['25', 'w:2 w:5'], ['7', 't:yeddi'], ['beş', 'w:5'], ['üçüncü', 'w:3'], ['III', 'w:3'],
  ['yeddi', 't:yeddi'],
  // söz içində vergül, iki nöqtə: ayrı sözlər
  ['saatı,qrafiki', 'w:saat w:qrafik'], ['11:15-də', 'w:11 w:15'],
  // yiyəlik əvəzliyi əvəzliyin öz işarəsidir (AzSLD 83/83 MƏN, E21)
  ['mənim', 'w:mən'],
];
for (const [text, want] of formCases) {
  const got = show(forms.segment(text));
  check(got === want, `forma: ${JSON.stringify(text)} → ${got}${got === want ? '' : `  (gözlənilən: ${want})`}`);
}

// Doğma qaydalar (E22, standart): zaman fel + OLMAQ / OLACAQ, vaciblik + LAZIM, I–II şəxsin buraxılmış mübtədası,
// adamla "ilə" BİRLİKDƏ (alətlə və "ilə bağlı" yox)
const nat = new WordLexicon({ words: ['mən', 'sən', 'o', 'siz', 'gəlmək', 'getmək', 'olmaq', 'olacaq', 'lazım', 'birlikdə',
  'ana', 'qatar', 'bazar', 'yox', 'oxumaq', 'bağlı', 'məsələ'].map((text) => ({ id: text, text })) });
const nativeCases = [
  ['Gəldim.', 'w:mən w:gəlmək w:olmaq'], ['Gələcəyəm', 'w:mən w:gəlmək w:olacaq'], ['Gəlməliyəm', 'w:mən w:gəlmək w:lazım'],
  ['Mən gəlirəm', 'w:mən _ w:gəlmək'], ['O gəldi', 'w:o _ w:gəlmək w:olmaq'], ['Oxumadım', 'w:mən w:oxumaq w:yox w:olmaq'],
  ['Anamla bazara getdim', 'w:mən w:ana w:birlikdə _ w:bazar _ w:getmək w:olmaq'],
  ['Qatarla getdim', 'w:mən w:qatar _ w:getmək w:olmaq'], ['məsələ ilə bağlı', 'w:məsələ _ d:ilə _ w:bağlı'],
  ['Gəldim. Getdim.', 'w:mən w:gəlmək w:olmaq _ w:mən w:getmək w:olmaq'],
];
// Sonradan əlavə olunan lüğət (JestDili.az, id "jd-"): söz yalnız öz formalarına; əvəzliyin formaları əvəzliyindir (E24)
// AzSLD lüğəti əvvəlki kimi işləyir, əlavə mənbə yalnız onun tapmadığı sözə: atam → ATA (AT yox), ayında → AY (AYI yox);
// əlavə ifadə yalnız öz sözləri ilə (həkim olmaq ≠ HƏLAK OLMAQ)
const jd = (text) => ({ id: `jd-${text}`, text });
const added = new WordLexicon({ sources: [{ prefix: 'jd-' }], words: [
  ...['o', 'ata', 'almaq', 'ay', 'demək', 'qız', 'həkim', 'olmaq', 'tanış', 'azərbaycan'].map((text) => ({ id: text, text })),
  { id: 'indi', text: 'indi', alt: ['hazırda'] },
  ...['on', 'qar', 'alın', 'xan', 'hazır', 'at', 'ayı', 'deyinmək', 'qızdırmaq', 'həlak olmaq', 'tanış olmaq', 'ali', 'nəvə', 'azərbaycanlı'].map(jd)] },
{ native: false });
for (const [text, want] of [['onu', 'w:o'], ['ona', 'w:o'], ['qarşı', 't:qarşı'], ['qarı', 'w:qar'], ['alınır', 'w:almaq'],
  ['atası', 'w:ata'], ['alın', 'w:almaq'], ['xanın', 'w:xan'], ['xanım', 't:xanım'], ['xanımla', 't:xanımla'],
  ['hazırdır', 'w:hazır'], ['hazırda', 'w:indi'], ['atam', 'w:ata'], ['atlar', 'w:at'], ['ayında', 'w:ay'],
  ['deyin', 'w:demək'], ['qızdır', 'w:qız'], ['qızdırdım', 'w:qızdırmaq'], ['həkim olmaq', 'w:həkim _ w:olmaq'],
  ['həlak oldu', 'w:həlak olmaq'], ['tanış oldum', 'w:tanış olmaq'], ['ali təhsil', 'w:ali _ t:təhsil'], ['nəvəsinin', 'w:nəvə'],
  ['azərbaycanlıyam', 'w:azərbaycanlı'], ['azərbaycanda', 'w:azərbaycan']]) {
  const got = show(added.segment(text));
  check(got === want, `əlavə lüğət: ${JSON.stringify(text)} → ${got}${got === want ? '' : `  (gözlənilən: ${want})`}`);
}

// Əlavə mənbənin ifadəsi AzSLD sözlərinin qabağını kəsmir: təbrik edirəm → TƏBRİK EDİRƏM (JestDili.az-ın TƏBRİK ETMƏK yox)
{
  const guard = new WordLexicon({ sources: [{ prefix: 'jd-' }], words: [{ id: 'təbrik', text: 'təbrik' },
    { id: 'edirəm', text: 'edirəm' }, jd('təbrik etmək')] }, { native: false });
  for (const [text, want] of [['təbrik edirəm', 'w:təbrik _ w:edirəm'], ['təbrik etmək', 'w:təbrik etmək']]) {
    const got = show(guard.segment(text));
    check(got === want, `əlavə lüğət: ${JSON.stringify(text)} → ${got}${got === want ? '' : `  (gözlənilən: ${want})`}`);
  }
}

// Yazılışı AzSLD-də də olan ikinci işarə ("lookup": false, E42): mətn AzSLD işarəsinə gedir; ikinci işarə daxili lüğətə
// girmir, onun kökü (etmək) əlavə ifadənin tutuşunu dəyişmir (təbrik edirəm → TƏBRİK EDİRƏM qalır); lüğət vərəqində var
{
  const words = [{ id: 'təbrik', text: 'təbrik' }, { id: 'edirəm', text: 'edirəm' }, { id: 'etmək', text: 'etmək' },
    { id: 'ay', text: 'ay' }, jd('təbrik etmək'), { id: 'jd-ay', text: 'ay', sense: 'peyk' }, { id: 'jd-etmək', text: 'etmək' }];
  const second = (flag) => new WordLexicon({ sources: [{ prefix: 'jd-' }],
    words: words.map((w) => (flag && ['jd-ay', 'jd-etmək'].includes(w.id) ? { ...w, lookup: false } : w)) }, { native: false });
  const ids = (lex, text) => lex.segment(text).filter((s) => s.kind === 'word').map((s) => s.entry.id).join(' ');
  for (const [text, want] of [['təbrik edirəm', 'təbrik edirəm'], ['ay', 'ay'], ['etmək', 'etmək'], ['təbrik etdim', 'jd-təbrik etmək']]) {
    const got = ids(second(true), text);
    check(got === want, `ikinci işarə: ${JSON.stringify(text)} → ${got}${got === want ? '' : `  (gözlənilən: ${want})`}`);
  }
  // bayraqsız eyni lüğətdə kök sızır (yoxlamanın özü işləyir): təbrik edirəm → JestDili.az-ın TƏBRİK ETMƏK
  check(ids(second(false), 'təbrik edirəm') === 'jd-təbrik etmək', 'ikinci işarə: bayraqsız kök əlavə ifadəyə sızır');
  check(second(true).entries.length === words.length, 'ikinci işarə: lüğət vərəqinin siyahısındadır');
}

// E36-da tapılanlar: gələcək (isim) ilə gələcək (fel) ayrılır; idiomun feli hər formada; ifadənin ad forması (text_alt.csv)
{
  const words = [...['sabah', 'gəlmək', 'gələcək', 'il', 'gözəl', 'olacaq', 'olmaq', 'mən', 'sən', 'o', 'biz', 'siz', 'bu', 'iş',
    'yox', 'var', 'həkim', 'getmək', 'tanış olmaq'].map((text) => ({ id: text, text })),
  { id: 'tamamlamaq', text: 'tamamlamaq', alt: ['yerinə yetirmək'] },
  { id: 'eşitmə məhdudiyyətli', text: 'eşitmə məhdudiyyətli', alt: ['eşitmə məhdudiyyəti'] }];
  const lex = { doğma: new WordLexicon({ words }), AzSLD: new WordLexicon({ words }, { native: false }) };
  for (const [mode, text, want] of [
    // budağın sonunda fel: felin işarəsi + zaman; başqa yerdə isim və ya feli sifət, zaman işarəsi yox
    ['doğma', 'Sabah gələcək.', 'w:sabah _ w:gəlmək w:olacaq'], ['doğma', 'Sən gələcəksən?', 'w:sən _ w:gəlmək w:olacaq'],
    ['doğma', 'Gələcək il gələcək.', 'w:gələcək _ w:il _ w:gəlmək w:olacaq'], ['doğma', 'O gələcək idi.', 'w:o _ w:gəlmək w:olacaq _ d:idi'],
    ['doğma', 'Gələcək gözəl olacaq.', 'w:gələcək _ w:gözəl _ w:olacaq'], ['doğma', 'Gələcəkdə', 'w:gələcək'],
    // AzSLD üslubu yazılışı saxlayır (AzSLD-nin annotasiyası: birisigün gələcək → GƏLƏCƏK)
    ['AzSLD', 'Sabah gələcək.', 'w:sabah _ w:gələcək'],
    ['doğma', 'Bu işi yerinə yetirdim', 'w:mən w:bu _ w:iş _ w:tamamlamaq w:olmaq'],
    ['doğma', 'Yerinə yetirmədim.', 'w:mən w:tamamlamaq w:yox w:olmaq'], ['AzSLD', 'Bu işi yerinə yetirdim', 'w:bu _ w:iş _ w:tamamlamaq'],
    ['AzSLD', 'yerinə yetirəcəyik', 'w:tamamlamaq'], ['AzSLD', 'yerinə yetir', 'w:tamamlamaq'],
    ['doğma', 'Sizin eşitmə məhdudiyyətiniz var?', 'w:siz _ w:eşitmə məhdudiyyətli _ w:var'],
    ['AzSLD', 'eşitmə məhdudiyyətim', 'w:eşitmə məhdudiyyətli'], ['AzSLD', 'eşitmə məhdudiyyətliyəm', 'w:eşitmə məhdudiyyətli'],
    // olmaq-ın gələcəyi OLACAQ-dır; inkarda və ifadədə OLACAQ zaman işarəsidir; keçmişi OLMAQ-ın özü
    ['doğma', 'Həkim olacam.', 'w:mən w:həkim _ w:olacaq'], ['AzSLD', 'Həkim olacam.', 'w:həkim _ w:olacaq'],
    ['doğma', 'Həkim olmayacam.', 'w:mən w:həkim _ w:olmaq w:yox w:olacaq'],
    ['doğma', 'Tanış olacağıq.', 'w:biz w:tanış olmaq w:olacaq'], ['doğma', 'Oldu.', 'w:olmaq'],
    // -ib budağın ortasında feli bağlamadır (zaman işarəsi yox), sonda xəbərdir
    ['doğma', 'Gəlib getdim.', 'w:mən w:gəlmək _ w:getmək w:olmaq'], ['doğma', 'O gəlib.', 'w:o _ w:gəlmək w:olmaq'],
  ]) {
    const got = show(lex[mode].segment(text));
    check(got === want, `E36 (${mode}): ${JSON.stringify(text)} → ${got}${got === want ? '' : `  (gözlənilən: ${want})`}`);
  }
}

// Ədədlər danışıqdakı hissələrlə, hissələrin hamısının işarəsi varsa (N7): rəqəmin işarəsi, yoxsa adının (JestDili.az)
const nums = new WordLexicon({ sources: [{ prefix: 'jd-' }], words: [
  ...['2', '3', '5', '30'].map((text) => ({ id: text, text })), ...['yeddi', 'doqquz', 'doxsan', 'yüz', 'min'].map(jd)] },
{ native: false });
for (const [text, want] of [['7', 'w:yeddi'], ['35', 'w:30 w:5'], ['99', 'w:doxsan w:doqquz'], ['300', 'w:3 w:yüz'],
  ['1990', 'w:min w:doqquz w:yüz w:doxsan'], ['25', 'w:2 w:5'], ['0', 't:sıfır'], ['12345', 't:bir w:2 w:3 t:dörd w:5']]) {
  const got = show(nums.segment(text));
  check(got === want, `ədəd: ${JSON.stringify(text)} → ${got}${got === want ? '' : `  (gözlənilən: ${want})`}`);
}

for (const [text, want] of nativeCases) {
  const got = show(nat.segment(text));
  check(got === want, `doğma: ${JSON.stringify(text)} → ${got}${got === want ? '' : `  (gözlənilən: ${want})`}`);
}

// Şəkilçisiz əmr forması (E45): qısa fel kökü budağın sonunda felin işarəsidir (ver, et, gəl, bax). Kökün özü lüğət sözüdürsə
// (al "qırmızı", at, yaz "fəsil") yalnız al / yaz qabağında yönlük və ya təsirlik, at / tut təsirlik halda tamamlıq olanda; it, ət,
// az həmişə addır. Budağın ortasında, böyük hərfli ad, qısaltma, defisli söz, "elə bil", stop siyahısı (gül, ax, üz, da): fel deyil
{
  const imp = new WordLexicon({ sources: [{ prefix: 'jd-' }], words: [
    ...['mən', 'sən', 'mənə', 'o', 'bu', 'bura', 'əl', 'tutmaq', 'vermək', 'etmək', 'gəlmək', 'baxmaq', 'getmək', 'bilmək', 'almaq', 'yazmaq', 'kömək',
      'kitab', 'pul', 'ev', 'it', 'ət', 'az', 'gözəl', 'elə', 'fəsil', 'sevimli', 'yox'].map((text) => ({ id: text, text })),
    ...['al', 'at', 'atmaq', 'yaz', 'top', 'azmaq', 'gülmək', 'axmaq', 'damaq', 'qoymaq', 'üzmək', 'tut'].map(jd)] }, { native: false });
  for (const [text, want] of [
    ['Mənə ver.', 'w:mənə _ w:vermək'], ['Mənə kömək et.', 'w:mənə _ w:kömək _ w:etmək'], ['Gəl!', 'w:gəlmək'],
    ['Bura gəl.', 'w:bura _ w:gəlmək'], ['Bax!', 'w:baxmaq'], ['Gəl, gedək.', 'w:gəlmək _ w:getmək'], ['Bil ki, o gəlir.', 'w:bilmək _ d:ki _ w:o _ w:gəlmək'],
    ['VER', 'w:vermək'],
    // omonim: al / yaz yönlük və ya təsirlik haldakı tamamlıqdan sonra fel, at / tut yalnız təsirlikdən sonra
    ['Kitabı al.', 'w:kitab _ w:almaq'], ['Onun kitabını al.', 'w:o _ w:kitab _ w:almaq'], ['Topu at.', 'w:top _ w:atmaq'],
    ['Mənə yaz.', 'w:mənə _ w:yazmaq'], ['Əlimi tut.', 'w:əl _ w:tutmaq'],
    ['Evə at.', 'w:ev _ w:at'], ['Sənə at, dəvə verdim.', 'w:sən _ w:at _ t:dəvə _ w:vermək'], ['Ona tut.', 'w:o _ w:tut'],
    ['Al.', 'w:al'], ['At!', 'w:at'], ['Bu at gözəldir.', 'w:bu _ w:at _ w:gözəl'], ['Kitab al.', 'w:kitab _ w:al'],
    ['Onun sevimli fəsli yaz.', 'w:o _ w:sevimli _ w:fəsil _ w:yaz'],   // fəsli: III şəxsin mənsubiyyəti, yiyəlik halla
    ['it', 'w:it'], ['İt!', 'w:it'], ['Bu it.', 'w:bu _ w:it'], ['et', 'w:etmək'], ['ət', 'w:ət'], ['Pulu az.', 'w:pul _ w:az'],
    // budağın ortasında, ad, qısaltma, defisli söz, "elə bil", stop siyahısı
    ['Ver mənə.', 't:ver _ w:mənə'], ['Adı Gəl.', 't:adı _ t:gəl'], ['Bunu VER.', 'w:bu _ t:ver'], ['gəl-get', 't:gəl t:get'],
    ['Elə bil, gəldi.', 'w:elə _ t:bil _ w:gəlmək'], ['Ona gül.', 'w:o _ t:gül'], ['Ax!', 't:ax'], ['O da.', 'w:o _ d:da'],
    // budağın başında vergüllə "qoy" ədatdır (qoy, o gəlsin), sonda feldir
    ['Qoy, o gəlsin.', 't:qoy _ w:o _ w:gəlmək'], ['Kitabı qoy.', 'w:kitab _ w:qoymaq'], ['Üz.', 't:üz'],
  ]) {
    const got = show(imp.segment(text));
    check(got === want, `əmr: ${JSON.stringify(text)} → ${got}${got === want ? '' : `  (gözlənilən: ${want})`}`);
  }
  // doğma qaydalarda əmrin zaman işarəsi və mübtədası yoxdur
  const got = show(new WordLexicon({ words: imp.entries.filter((w) => !w.id.startsWith('jd-')) }).segment('Mənə ver.'));
  check(got === 'w:mənə _ w:vermək', `əmr (doğma): "Mənə ver." → ${got}`);
}

// İnkarlı əmr forması (E45): -mA, -mAyIn, -mAyInIz, -mAsIn budağın sonunda inkarlı felin öz işarəsi (OLMAMAQ), yoxsa fel + YOX.
// -mA feli isimdir də: budağın ortasında (gəlmə vaxtı) və sadalamada (oxuma, yazma) müsbət qalır; lüğətin sözü (alma)
// yalnız təsirlik haldakı tamamlıqdan sonra
{
  const words = [...['mən', 'mənə', 'bir', 'kitab', 'vaxt', 'yox', 'narahat', 'olmaq', 'olmamaq', 'gəlmək', 'getmək', 'vermək',
    'danışmaq', 'oxumaq', 'yazmaq', 'hesablamaq', 'almaq', 'o', 'sən', 'demək', 'döymək', 'doğmaq'].map((text) => ({ id: text, text })), jd('alma')];
  const neg = new WordLexicon({ sources: [{ prefix: 'jd-' }], words }, { native: false });
  for (const [text, want] of [
    ['Gəlmə!', 'w:gəlmək w:yox'], ['Getməyin.', 'w:getmək w:yox'], ['Gəlməyiniz.', 'w:gəlmək w:yox'], ['Danışma!', 'w:danışmaq w:yox'],
    ['Mənə vermə.', 'w:mənə _ w:vermək w:yox'], ['Narahat olma.', 'w:narahat _ w:olmamaq'], ['Qoy getməsin.', 't:qoy _ w:getmək w:yox'],
    ['Getmə, qal.', 'w:getmək w:yox _ t:qal'], ['Kitabı alma.', 'w:kitab _ w:almaq w:yox'],
    ['Alma!', 'w:alma'], ['Bir alma.', 'w:bir _ w:alma'],
    ['Gəlmə vaxtı', 'w:gəlmək _ w:vaxt'], ['Oxuma və yazma.', 'w:oxumaq _ t:və _ w:yazmaq'],
    ['Oxuma, yazma, hesablama.', 'w:oxumaq _ w:yazmaq _ w:hesablamaq'], ['Döymə, ştamplama.', 'w:döymək _ t:ştamplama'],
    ['Kitab, oxuma.', 'w:kitab _ w:oxumaq'],   // vergüldən sonra tək söz: sadalama
    // budağın başında vergüllə "demə" ədatdır; stop siyahısı (doğma: sifət): YOX yoxdur
    ['Demə, o getdi.', 'w:demək _ w:o _ w:getmək'], ['Sən demə, o getdi.', 'w:sən _ w:demək _ w:o _ w:getmək'], ['Ona demə.', 'w:o _ w:demək w:yox'], ['Mənə doğma.', 'w:mənə _ w:doğmaq'], ['Kitabı doğma.', 'w:kitab _ w:doğmaq w:yox'],
  ]) {
    const got = show(neg.segment(text));
    check(got === want, `inkarlı əmr: ${JSON.stringify(text)} → ${got}${got === want ? '' : `  (gözlənilən: ${want})`}`);
  }
  const got = show(new WordLexicon({ sources: [{ prefix: 'jd-' }], words }).segment('Gəlmə!'));
  check(got === 'w:gəlmək w:yox', `inkarlı əmr (doğma): "Gəlmə!" → ${got}`);
}

// Mövqelər: hər hissə ilkin mətndə öz yerini göstərir (postda vurğulama üçün)
{
  const text = '«Salam», zəhmət   olmasa İŞIQ!';
  const got = toy.segment(text).filter((s) => s.kind !== 'space')
    .map((s) => text.slice(s.from, s.to)).join('|');
  const want = 'Salam|zəhmət   olmasa|İŞIQ';
  check(got === want, `mövqelər: ${got}${got === want ? '' : `  (gözlənilən: ${want})`}`);
}

// 2. Plan: lüğət sözü bütöv addım, qalan hərf-hərf
const poses = rd(new URL('poses.json', A));
check(!('words' in poses), 'poses.json-da köhnə "words" bölməsi yoxdur');
const t2s = new TextToSign({ poses, lexicon: toy });
const plan = t2s.plan('Salam ana').map((s) => `${s.kind}:${s.char}`).join(' ');
check(plan === 'word:salam space:  letter:a letter:n letter:a', `plan("Salam ana") → ${plan}`);
const pos = t2s.plan('Salam ana').map((s) => `${s.from}-${s.to}`).join(' ');
check(pos === '0-5 5-6 6-7 7-8 8-9', `plan mövqeləri → ${pos}`);

// Cümlənin qrammatikası üzdə (N6): sual sözü ilə sual "wh", hə/yox sualı "yn", inkar (YOX və onun feli) başı yelləyir
{
  const gt = new TextToSign({ poses: { letters: {} }, lexicon: nat });
  const marks = (text) => gt.plan(text).filter((s) => s.kind === 'word')
    .map((s) => `${s.entry.text}${s.gram ? `[${s.gram.q ?? ''}${s.gram.shake ? '~' : ''}]` : ''}`).join(' ');
  for (const [text, want] of [['Sən haradasan?', 'sən[wh]'], ['Sən evdəsən?', 'sən[yn]'],
    ['Oxumadım.', 'mən oxumaq[~] yox[~] olmaq'], ['Gəldim. Gəlmədin?', 'mən gəlmək olmaq sən[yn] gəlmək[yn~] yox[yn~] olmaq[yn]'],
    ['Gəlmə!', 'gəlmək[~] yox[~]']]) {
    const got = marks(text);
    check(got === want, `qrammatika: ${JSON.stringify(text)} → ${got}${got === want ? '' : `  (gözlənilən: ${want})`}`);
  }
}

// 3. Real lüğətin faylları
if (!existsSync(new URL('index.json', W))) {
  check(false, 'public/tercume/words/index.json yoxdur — tools/build_words.py işlədilməyib');
} else {
  const index = rd(new URL('index.json', W));
  const lex = new WordLexicon(index);
  check(index.count === index.words.length && index.count > 100, `indeksdə ${index.count} söz`);
  check(new Set(index.words.map((w) => w.id)).size === index.count, 'söz id-ləri təkrarlanmır');
  check(show(lex.segment('Salam, ana!')) === 'w:salam _ w:ana', 'real lüğət: "Salam, ana!" → salam | ana');
  // ml/text_alt.csv lüğətdədir; JestDili.az sözlərinin öz alt-ları qalıb (build_avatar_words.py --alt-only, E36)
  const esitme = show(lex.segment('eşitmə məhdudiyyətiniz'));
  check(esitme === 'w:eşitmə məhdudiyyətli', `real lüğət: "eşitmə məhdudiyyətiniz" → ${esitme}`);
  const jdAlt = index.words.filter((w) => w.id.startsWith('jd-') && w.alt?.length).length;
  check(!index.sources?.length || jdAlt > 0, `real lüğət: ${jdAlt} JestDili.az sözünün öz alt-ı var`);
  // "lookup": false yalnız AzSLD-də də olan yazılışdadır (ikinci işarə, E42): mətn AzSLD işarəsinə gedir
  const prefixes = (index.sources ?? []).map((s) => s.prefix);
  const coreTexts = new Set(index.words.filter((w) => !prefixes.some((p) => w.id.startsWith(p)))
    .flatMap((w) => [w.text, ...(w.alt ?? [])].map(azLower)));
  const second = index.words.filter((w) => w.lookup === false);
  const stray = second.filter((w) => !coreTexts.has(azLower(w.text)) || !prefixes.some((p) => w.id.startsWith(p)));
  check(!stray.length, `real lüğət: ${second.length} ikinci işarənin yazılışı AzSLD lüğətində var${stray.length ? `; yoxdur: ${stray.slice(0, 5).map((w) => w.id)}` : ''}`);
  const ay = lex.segment('ay').find((s) => s.kind === 'word')?.entry.id;
  check(!second.some((w) => w.text === 'ay') || !ay?.startsWith('jd-'), `real lüğət: "ay" → ${ay} (AzSLD işarəsi)`);
  // şəkilçisiz əmr forması felin işarəsidir, omonim ad qalır, inkarlı əmr YOX və ya inkarlı felin işarəsi ilə (E45)
  const ids = (text) => lex.segment(text).filter((s) => s.kind === 'word').map((s) => s.entry.id).join(' ');
  for (const [text, want] of [['Mənə ver.', 'mene vermek'], ['Mənə kömək et.', 'mene komek etmek'], ['Gəl!', 'gelmek'],
    ['Kitabı al.', 'kitab almaq'], ['İt!', 'it'], ['ət', 'et'], ['Gəlmə!', 'gelmek yox'],
    ['Zəhmət olmasa mənə mane olma', 'zehmet-olmasa mene olmamaq']]) {
    check(ids(text) === want, `real lüğət: ${JSON.stringify(text)} → ${ids(text)}${ids(text) === want ? '' : `  (gözlənilən: ${want})`}`);
  }

  const bad = [];
  for (const e of index.words) {
    const url = new URL(`${e.id}.json`, W);
    if (!existsSync(url)) { bad.push(`${e.id}: fayl yoxdur`); continue; }
    const w = rd(url);
    const problems = [];
    if (w.text !== e.text || w.hands !== e.hands || w.frames.length !== e.frames) problems.push('indekslə uyğun deyil');
    if (!(w.fps > 0) || w.size?.length !== 2) problems.push('fps/size');
    for (const [k, fr] of w.frames.entries()) {
      if (!fr.b || fr.b.length !== 9) { problems.push(`kadr ${k}: bədən`); break; }
      for (const s of ['L', 'R']) {
        const h = fr[s];
        if (h && (h.n.length !== 21 || h.w.length !== 21)) { problems.push(`kadr ${k}: ${s} əli 21 nöqtə deyil`); break; }
        if (h && !e.hands.includes(s)) { problems.push(`kadr ${k}: ${s} əli işarədə yoxdur`); break; }
      }
    }
    for (const s of e.hands) {
      if (!w.frames.some((fr) => fr[s])) problems.push(`${s} əli heç bir kadrda yoxdur`);
    }
    if (problems.length) bad.push(`${e.id}: ${problems.join(', ')}`);
  }
  check(!bad.length, `bütün söz faylları formatda${bad.length ? `:\n    ${bad.slice(0, 10).join('\n    ')}` : ''}`);
}

console.log(fails ? `\n${fails} yoxlama uğursuz` : '\nhamısı keçdi');
process.exit(fails ? 1 : 0);
