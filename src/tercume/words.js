/**
 * Söz işarələri lüğəti (tools/build_words.py → public/tercume/words/).
 *
 * İndeks bir dəfə yüklənir; sözün kadrları yalnız oynadılanda gətirilir.
 * Mətn sözlərə bölünür və ən uzun uyğunluq axtarılır — "zəhmət olmasa",
 * "bu gün" kimi ifadələr bütöv işarədir.
 */
import { WORDS_BASE } from './paths.js';
import { Lemmatizer, PRONOUN_OF, infinitive, suffixOnly } from './morph.js';
import { paradigm } from './inflect.js';

/** Azərbaycan qaydası ilə kiçik hərf: I → ı, İ → i (toLowerCase "İ"-ni "i̇" edir). */
export const azLower = (s) => s.replace(/I/g, 'ı').replace(/İ/g, 'i').toLocaleLowerCase('az');

const EDGE_PUNCT = /^[.,!?;:"'“”‘’«»()[\]…–—-]+|[.,!?;:"'“”‘’«»()[\]…–—-]+$/g;

// Lüğətdə işarəsi olmayan köməkçi sözlər: AzSLD iştirakçıları onları göstərmir (ilə 0/6, idi 0/4,
// ki 0/2 cümlədə, ml/EXPERIMENTS.md E16; da / də 0/2, isə, E27), hərf-hərf göstərmək cümləni uzadır
const DROP = new Set(['ilə', 'idi', 'ki', 'da', 'də', 'isə']);

// Rəqəmlər: lüğətdə öz işarəsi olmayan ədəd rəqəm-rəqəm göstərilir (25 → 2 5); işarəsi olmayan
// rəqəm (0, 7, 9) adı ilə hərf-hərf. Sözlə yazılan say və sıra sayı (beş, üçüncü, III) ədədin
// işarəsinə gedir, işarəsi varsa (yoxdursa söz özü kimi). "altı" yoxdur: masanın altı
const DIGIT_NAMES = ['sıfır', 'bir', 'iki', 'üç', 'dörd', 'beş', 'altı', 'yeddi', 'səkkiz', 'doqquz'];
const NUMBER_WORDS = new Map([
  ['üç', 3], ['dörd', 4], ['beş', 5], ['yeddi', 7], ['səkkiz', 8], ['doqquz', 9], ['on', 10], ['iyirmi', 20],
  ['otuz', 30], ['qırx', 40], ['əlli', 50], ['altmış', 60], ['yetmiş', 70], ['səksən', 80], ['doxsan', 90],
  ['yüz', 100], ['min', 1000], ['birinci', 1], ['ikinci', 2], ['üçüncü', 3], ['dördüncü', 4], ['beşinci', 5],
  ['altıncı', 6], ['yeddinci', 7], ['səkkizinci', 8], ['doqquzuncu', 9], ['onuncu', 10],
]);
const ROMAN = { I: 1, V: 5, X: 10 };
// Ədədin adı (JestDili.az-ın işarələri adla yazılıb): 7 → yeddi, 90 → doxsan, 1000 → min
const NUMBER_NAMES = Object.fromEntries([...DIGIT_NAMES.map((w, d) => [d, w]), [10, 'on'], [20, 'iyirmi'], [30, 'otuz'],
  [40, 'qırx'], [50, 'əlli'], [60, 'altmış'], [70, 'yetmiş'], [80, 'səksən'], [90, 'doxsan'], [100, 'yüz'], [1000, 'min']]);

/**
 * Ədədin danışıqdakı hissələri (1 ≤ n ≤ 9999): 1990 → [1000, 9, 100, 90], 2025 → [2, 1000, 20, 5], 115 → [100, 15].
 * "bir min", "bir yüz" deyilmir. İki rəqəmli qalıq öz işarəsi varsa bütöv (15), yoxsa onluq + təklik.
 */
export function spokenParts(n, has = () => false) {
  const out = [];
  const th = Math.floor(n / 1000), h = Math.floor((n % 1000) / 100), r = n % 100;
  if (th) out.push(...(th > 1 ? [th, 1000] : [1000]));
  if (h) out.push(...(h > 1 ? [h, 100] : [100]));
  if (r && (r < 10 || has(r))) out.push(r);
  else if (r) out.push(...(r % 10 ? [r - (r % 10), r % 10] : [r]));
  return out;
}

// Yiyəlik əvəzliyi işarədə əvəzliyin özüdür: AzSLD-də "mənim" olan 83 cümlənin hamısında MƏN (onun 11/11, sizin 11/11,
// heç birində MƏNİM, ONUN, SİZİN); işarə dili daşıyıcısı da belə deyir: MƏNİM işarəsi var, az işlənir (E21)
const POSSESSIVE = new Map([['mənim', 'mən'], ['sənin', 'sən'], ['onun', 'o'], ['bizim', 'biz'], ['sizin', 'siz'], ['onların', 'onlar']]);
// Qısa sözün formasına bənzəyən ayrı sözlər: xanım ("xanım", xan+ım yox) XAN-a, hazırda (indi) HAZIR-a, ali
// (ali təhsil) ALMAQ-a düşməsin. Öz işarəsi varsa (lüğətdə bu yazılış və ya alt) o tapılır; yoxdursa hərflə
const OWN_WORDS = ['xanım', 'hazırda', 'ali'];
const roman = (s) => [...s].reduce((sum, c, i) => sum + (ROMAN[c] < (ROMAN[s[i + 1]] ?? 0) ? -ROMAN[c] : ROMAN[c]), 0);

// Doğma işarə dilinin qaydaları (işarə dili daşıyıcısı ilə müsahibə, ml/EXPERIMENTS.md E21, E22). AzSLD bunları az
// izləyir, çünki cümlələr yazılı mətndən söz-söz göstərilib; `native: false` AzSLD üslubudur (ölçmə üçün).
//  - zaman ayrıca işarədir: keçmiş fel + OLMAQ, gələcək fel + OLACAQ (gəldim = GƏLMƏK OLMAQ); vaciblik fel + LAZIM
//    (daşıyıcının MÜTLƏQ-i lüğətdə yoxdur);
//  - buraxılmış I və II şəxs mübtədası əvəzliklə deyilir: gəldim = MƏN GƏLMƏK OLMAQ;
//  - "ilə" adamla BİRLİKDƏ-dir: anamla bazara getdim = ANA BİRLİKDƏ BAZAR GETMƏK (alətlə yox: qatarla ≠ QATAR BİRLİKDƏ;
//    "ilə bağlı" BAĞLI-dır).
const TENSE_SIGN = { past: 'olmaq', perf: 'olmaq', ev: 'olmaq', fut: 'olacaq', futc: 'olacaq', nec: 'lazım' };
const SUBJECT_OF = { 1: 'mən', 2: 'sən', 4: 'biz', 5: 'siz', 7: 'siz' };
const FINITE = new Set(['pres', 'past', 'perf', 'ev', 'fut', 'futc', 'aor', 'nec', 'cond']);
export const PERSON = new Set(['mən', 'sən', 'o', 'biz', 'siz', 'onlar', 'ana', 'ata', 'bacı', 'qardaş', 'dost', 'uşaq', 'oğul',
  'qız', 'ər', 'arvad', 'nənə', 'baba', 'əmi', 'dayı', 'xala', 'bibi', 'nəvə', 'övlad', 'valideyn', 'ailə', 'yoldaş',
  'həyat yoldaşı', 'adam', 'insan', 'şəxs', 'kişi', 'qadın', 'oğlan', 'körpə', 'həkim', 'müəllim', 'müəllimə', 'tələbə',
  'şagird', 'qonşu', 'qonaq', 'həmkar', 'müdir', 'rəhbər', 'tərcüməçi']);
const COMITATIVE = ['ylə', 'yla', 'lə', 'la'];
const SENTENCE_END = /[.!?…]["'»”)]*$/;
const PAUSE = /[,;:–—]["'»”)]*$/;
// Felin 3-cü şəxsinin isim və feli sifət kimi də işlənən forması (gələcək: "gələcək il", "gələcəkdə"; keçmiş, itmiş):
// cümlənin və ya budağın sonunda, ya da bu sözlərdən əvvəl xəbərdir (fel + zaman işarəsi), başqa yerdə addır.
// -ib də (gəlib) yalnız sonda xəbərdir, ortada feli bağlamadır; isim deyil (BİTİB, İTİB öz işarəsidir)
const NOMINAL = new Set(['fut', 'perf']);
const CLAUSE_FINAL = new Set([...NOMINAL, 'ev']);
const AFTER_PREDICATE = new Set(['idi', 'imiş', 'isə', 'ki', 'mi', 'mı', 'mu', 'mü', 'amma', 'ancaq', 'lakin', 'çünki', 'yoxsa']);
// Şəkilçisiz əmr forması (Mənə ver. Gəl! Kömək et.; E45): qısa fel kökü (morph.js bareVerb) budağın sonunda felin
// işarəsidir. Kökün özü lüğət sözüdürsə (al "qırmızı", at, yaz "fəsil", tut "meyvə"), əmr yalnız bu köklərdə və qabağında
// tamamlıq olanda: al, yaz — yönlük və ya təsirlik hal (kitabı al, mənə yaz); at, tut — yalnız təsirlik (topu at, əlimi tut;
// "sənə at, dəvə verdim" — sadalamada addır). Qalan omonimlər (it, ət, az, qaz, qar) addır
const IMP_HOMONYM = new Map([['al', ['dat', 'acc']], ['yaz', ['dat', 'acc']], ['at', ['acc']], ['tut', ['acc']]]);
// Lüğətdə olmayan başqa sözlə üst-üstə düşən köklər, veb mətnində budağın sonunda çox vaxt fel deyil (E45, 300 min cümlə):
// gül (çiçək), ax (nida), sıx (sifət), en ("(en." ingiliscə), ud (alət), bas (səs), üz (ad); da (ədat), qay, kö —
// "damaq", "qaymaq", "kömək" məsdər deyil
const IMP_STOP = new Set(['gül', 'ax', 'sıx', 'en', 'ud', 'bas', 'üz', 'da', 'qay', 'kö']);
// İnkarlı əmrlə (-mA) üst-üstə düşən, lüğətdə olmayan ad və sifətlər: veb mətnində budağın sonunda da çox vaxt fel deyil
// (E45, 300 min cümlə): doğma (dil), qızdırma (xəstəlik), qazma, seçmə, araşdırma, toxuma, yığma (komanda), aldatma …
// Əmr yalnız təsirlik haldakı tamamlıqdan sonra (məni aldatma)
const NEG_IMP_STOP = new Set(['doğma', 'qızdırma', 'qazma', 'seçmə', 'araşdırma', 'uydurma', 'toxuma', 'qızartma', 'qovurma',
  'basma', 'yazışma', 'toqquşma', 'çoxalma', 'tutulma', 'alınma', 'yığma', 'qoruma', 'yükləmə', 'gücləndirmə',
  'qidalandırma', 'sürmə', 'dolma', 'çalma', 'asma', 'aldatma']);
// Sadalamanın bağlayıcıları (oxuma və yazma)
const LIST_JOIN = new Set(['və', 'yaxud', 'ya', 'həm', 'nə']);
// Tamamlıq kimi əvəzlik: yönlük hal və yer (bura gəl), təsirlik hal
const OBJECT_PRONOUNS = new Map([...['mənə', 'sənə', 'ona', 'bizə', 'sizə', 'onlara', 'buna', 'buraya', 'oraya', 'bura', 'ora']
  .map((t) => [t, 'dat']), ...['məni', 'səni', 'onu', 'bizi', 'sizi', 'onları', 'bunu'].map((t) => [t, 'acc'])]);

/** Əlavə işarə (YOX, zaman, mübtəda, BİRLİKDƏ): mətndə öz sözü yoxdur, from/to aid olduğu sözündür. */
export const isAdded = (seg) => seg.kind === 'word' && ['neg', 'tense', 'subject', 'with'].includes(seg.via);

export class WordLexicon {
  /**
   * native: doğma işarə dilinin qaydaları (zaman, mübtəda, BİRLİKDƏ); false — AzSLD üslubu.
   * added: əlavə mənbənin lüğəti (içəridə qurulur): söz yalnız öz formalarına, ifadə yalnız öz sözləri ilə.
   */
  constructor(index, { native = true, added = false } = {}) {
    this.native = native;
    this.added = added;
    this.forms = new Map();
    this.entries = index?.words ?? [];
    // Sonradan əlavə olunan mənbələr (index.json "sources": JestDili.az, id "jd-") ayrıca lüğətdir və yalnız
    // AzSLD lüğətinin tapmadığı sözə baxır. Onların qısa kökləri (at, ayı, tut, deyin) AzSLD sözlərinin
    // təhlilini dəyişməsin: atam → ATA (AT yox), ayında → AY (AYI yox), deyin → DEMƏK (E24)
    const prefixes = added ? [] : (index?.sources ?? []).map((s) => s.prefix);
    const fromSource = (w) => prefixes.some((p) => w.id?.startsWith(p));
    // "lookup": false — yazılışı AzSLD lüğətində də olan ikinci işarə (ad, ana, ay (peyk)): yalnız lüğət vərəqində
    // oynayır, mətn AzSLD işarəsinə gedir. Daxili lüğətə girmir: onun kökləri (etmək, bilmək) əlavə mənbənin
    // ifadələrinin tutuşunu dəyişməsin (təbrik edirəm → TƏBRİK EDİRƏM qalır, E42)
    const fromAny = this.entries.filter(fromSource);
    const more = fromAny.filter((w) => w.lookup !== false);
    const core = fromAny.length ? this.entries.filter((w) => !fromSource(w)) : this.entries;
    this.extra = more.length ? new WordLexicon({ words: more }, { native, added: true }) : null;
    this.addedIds = new Set(more.map((w) => w.id));
    // Lüğət üzrə ölçülər hər sözə qoşulur: üz blendshape-lərinin adları və diapazonu (avatarın
    // üz ifadəsi), iştirakçıların sinə xətti (sinəyə toxunan əl avatarın sinəsinə köçürülür)
    this.shared = { faceKeys: index?.face ?? null, faceNeutral: index?.faceNeutral ?? null,
      faceFull: index?.faceFull ?? null, chest: index?.chest ?? null };
    // Sonradan əlavə olunan mənbənin (index.json "sources", id prefiksi ilə: JestDili.az "jd-") öz ölçüləri:
    // başqa adam, başqa kamera, üzün sakit və güclü halı da başqadır
    this.groups = (index?.sources ?? []).map((s) => ({ prefix: s.prefix, shared: { ...this.shared,
      faceNeutral: s.faceNeutral ?? null, faceFull: s.faceFull ?? null, chest: s.chest ?? null } }));
    // Açar kiçik hərflə saxlanır: xüsusi adlar lüğətdə böyük hərflə yazılır (Bakı,
    // Azərbaycan), mətndən gələn token isə həmişə kiçik hərfdədir. `alt` — eyni işarənin
    // digər yazılışları (danışıq forması: burada/burda). Eyni yazılışın bir neçə işarəsi varsa
    // (bel: alət / bədən) indeksdə birincisi (əlavə mənbədə ən keyfiyyətlisi əvvəldədir)
    this.byText = new Map();
    for (const w of core) {
      for (const t of [w.text, ...(w.alt ?? [])]) if (!this.byText.has(azLower(t))) this.byText.set(azLower(t), w);
    }
    this.maxTokens = Math.max(1, ...this.entries.flatMap(
      (w) => [w.text, ...(w.alt ?? [])].map((t) => t.split(' ').length)));
    // Söz formaları (evdə → ev, bilmirəm → bilmir): açar kök + inkardır (morph.js).
    // Köklər tək sözlü yazılışlardan çıxarılır; ifadənin sözləri ("ad günü") kök sayılmır, yalnız ifadənin
    // sonundakı məsdər ifadənin öz felidir (yerinə yetirmək). Xəbər sözü (ucuzdur) öz sifətinə də gedir: ucuz → UCUZDUR
    this.lemma = new Lemmatizer([...this.byText.keys()], { predicates: true });
    this.byKey = new Map();
    for (const [t, w] of this.byText) {
      const k = this.#keys(t.split(' '));
      if (k) this.byKey.set(k, [...(this.byKey.get(k) ?? []), { form: t, entry: w }]);
    }
    this.cache = new Map();
  }

  #keys(tokens) {
    if (tokens.length === 1) return this.lemma.key(tokens[0]);
    // ifadənin son felinin kökü (yerinə yetirdim ~ yerinə yetirmək) yalnız AzSLD lüğətində: əlavə mənbənin ifadəsi
    // (təbrik etmək, zəng etmək) AzSLD-nin TƏBRİK EDİRƏM, ZƏNG EDƏ BİLMƏK sözlərinin qabağını kəsməsin (E24)
    return tokens.map((t, k) => this.lemma.phraseKey(t, !this.added && k === tokens.length - 1)).join(' ');
  }

  /**
   * Felin forması {tam, pers, neg, root} (inflect.js paradiqması); fel deyilsə və ya forma tanınmırsa null.
   * `phrase` — ifadənin son sözü: felin kökü ifadənin məsdərindən də ola bilər (yerinə yetirdim → yetir).
   */
  #verb(tok, phrase = false) {
    let root = this.lemma.key(tok)?.replace(/-$/, '');
    if (!root || !this.lemma.verbs.has(root)) root = phrase ? this.lemma.phraseVerb(tok)?.replace(/-$/, '') : null;
    if (!root) return null;
    if (!this.forms.has(root)) {
      const m = new Map();
      for (const p of paradigm(root, 'verb')) if (!m.has(p.form)) m.set(p.form, p.feats);
      this.forms.set(root, m);
    }
    const f = this.forms.get(root).get(tok);
    return f ? { ...f, root } : null;
  }

  /** Sözün inflect.js-in qurduğu formaları (fel: məsdərin kökündən, inkarla; ad: hal, mənsubiyyət, cəm…) + özü. */
  #ownForms(word) {
    if (!this.own) this.own = new Map();
    if (!this.own.has(word)) {
      const verb = /^\p{L}{2,}m[aə][kq]$/u.test(word);
      this.own.set(word, new Set([word, ...paradigm(verb ? word.slice(0, -3) : word, verb ? 'verb' : 'noun').map((p) => p.form)]));
    }
    return this.own.get(word);
  }

  /** Mətnin sözləri lüğət yazılışının öz formasıdır: ifadədə son sözdən əvvəlkilər eynən (tanış oldum ~ tanış olmaq). */
  #isOwn(form, tokens) {
    const words = form.split(' ');
    if (words.length !== tokens.length || words.slice(0, -1).some((w, i) => w !== tokens[i])) return false;
    return this.#ownForms(words.at(-1)).has(tokens.at(-1));
  }

  #isPerson(entry) {
    const t = azLower(entry.text);
    return PERSON.has(t) || PERSON.has(this.lemma.key(t) ?? t);
  }

  /** Söz adamla "ilə"dir: anamla, dostlarımla, onunla, mənimlə (qatarla, ailə yox). */
  #withPerson(tok, entry) {
    const suf = COMITATIVE.find((s) => tok.endsWith(s));
    const base = suf && tok.slice(0, -suf.length);
    if (!base || base.length < 2 || !this.#isPerson(entry)) return false;
    const own = azLower(entry.text);
    return (POSSESSIVE.get(base) ?? this.lemma.key(base) ?? base) === (this.lemma.key(own) ?? own);
  }

  /**
   * Zamanlı fel formasına (v) tapılan söz həmin felin isim kimi də işlənən formasıdırsa (GƏLƏCƏK "future"): felin
   * öz işarəsi (GƏLMƏK), zaman ayrıca işarədir (Sabah gələcək = SABAH GƏLMƏK OLACAQ). OLACAQ özü zaman işarəsidir.
   * Yoxsa null.
   */
  #verbSign(v, entry) {
    if (!FINITE.has(v.tam) || !TENSE_SIGN[v.tam] || v.root === 'ol') return null;
    const e = (this.addedIds.has(entry.id) ? this.extra : this).#verb(azLower(entry.text));
    if (!e || e.root !== v.root || e.neg || e.pers !== 3 || e.q || !NOMINAL.has(e.tam)) return null;
    const t = infinitive(v.root);
    const own = this.byText.get(t) ?? this.extra?.byText.get(t);
    return own && own !== entry ? own : null;
  }

  /** Şəkilçisiz qısa fel kökünün (morph.js bareVerb) məsdərinin işarəsi: ver → VERMƏK; əvvəl AzSLD, sonra əlavə mənbə. */
  #bareVerb(tok) {
    for (const lex of [this, this.extra]) {
      const root = lex?.lemma.bareVerb(tok);
      const e = root && lex.byText.get(infinitive(root));
      if (e) return e;
    }
    return null;
  }

  /**
   * İnkarlı əmr forması (gəlmə, baxmayın, gəlməyiniz, getməsin, getməsinlər): kökü məlum feldirsə, inkarlı məsdərin
   * (gəlməmək) işarəsi — inkarlı felin öz işarəsi (olmamaq, bilmir) və ya felin işarəsi `neg` ilə (YOX). Yoxsa null.
   */
  #negImperative(tok) {
    for (const [ma, I, A] of [['ma', 'ı', 'a'], ['mə', 'i', 'ə']]) {
      for (const rest of ['', `y${I}n`, `y${I}n${I}z`, `s${I}n`, `s${I}nl${A}r`]) {
        const root = tok.slice(0, -(ma + rest).length);
        if (!tok.endsWith(ma + rest) || root.length < 2 || infinitive(root) !== `${root}${ma}${A === 'a' ? 'q' : 'k'}`) continue;
        if (!this.lemma.verbs.has(root) && !this.extra?.lemma.verbs.has(root)) continue;
        const hit = this.lookup([infinitive(root + ma)]);
        if (!hit) continue;
        const own = (this.addedIds.has(hit.entry.id) ? this.extra : this).lemma.key(azLower(hit.entry.text)) ?? '';
        if (hit.neg || own.endsWith('-')) return { entry: hit.entry, via: 'lemma', neg: Boolean(hit.neg), plain: !rest };
      }
    }
    return null;
  }

  /**
   * Felin qabağındakı tamamlığın halı: 'dat' yönlük (mənə, evə, anama, uşağa, bura), 'acc' təsirlik (məni, kitabını, suyu,
   * anamı), yoxsa null. `prev` — o sözün hissəsi, `before` — budaqda ondan əvvəlki tokenlər. Samitdən sonra tək -I (kitabı,
   * fəsli) III şəxsin mənsubiyyəti də ola bilər (onun sevimli fəsli yaz): budaqda yiyəlik hal varsa tamamlıq sayılmır.
   */
  #objectBefore(tok, prev, before) {
    if (OBJECT_PRONOUNS.has(tok)) return OBJECT_PRONOUNS.get(tok);
    if (prev?.kind !== 'word' || prev.via !== 'lemma' || isAdded(prev)) return null;
    const own = azLower(prev.entry.text);
    const key = (this.addedIds.has(prev.entry.id) ? this.extra : this).lemma.key(own) ?? own;
    if (own.includes(' ') || this.lemma.verbs.has(key.replace(/-$/, '')) || this.extra?.lemma.verbs.has(key.replace(/-$/, ''))) return null;
    let n = 0;
    while (n < tok.length && tok[n] === own[n]) n++;
    const suf = tok.slice(n);
    if (!suf) return null;
    // yönlük: -A, -yA, mənsubiyyətdən sonra (anama); yerlik -dA, alət -lA, -cA deyil
    if (/[aə]$/.test(suf)) return /[dtlcç][aə]$/.test(suf) ? null : 'dat';
    if (!/[ıiuü]$/.test(suf) || /[sdt][ıiuü]$/.test(suf)) return null;
    // təsirlik: -nI, -yI, mənsubiyyətdən sonra (anamı); tək -I yiyəlik halı olmayan budaqda
    if (suf.length >= 2 && /[nym][ıiuü]$/.test(suf)) return 'acc';
    return before.some((t) => POSSESSIVE.has(t) || /[ıiuü]n$/.test(t)) ? null : 'acc';
  }

  /** Əlavə işarə (YOX, zaman, BİRLİKDƏ, mübtəda): mətndə öz sözü yoxdur, `at` — aid olduğu söz. */
  #sign(text, via, at) {
    const e = this.byText.get(text);
    return e && { kind: 'word', text: e.text, entry: e, via, from: at.from, to: at.to };
  }

  /**
   * Söz formasına uyğun gələn lüğət sözü: əvvəl yazılışın özü, sonra kökü. Eyni kökdə bir
   * neçə söz varsa: mətndəki söz o sözün davamıdırsa, onu (istəyirsən → istəyir; bilmirəm →
   * bilmir), yoxsa lüğət formasını (olan → olmaq, olar yox), o da yoxdursa ən oxşarını.
   */
  lookup(tokens) {
    // AzSLD: söz, forma → əlavə mənbə (öz sözü, öz formaları) → AzSLD: törəmə sözün kökü (azərbaycanlı:
    // JestDili.az-ın AZƏRBAYCANLI işarəsi AZƏRBAYCAN-dan dəqiqdir)
    if (!this.extra) return this.#find(tokens, true);
    const core = this.#find(tokens, false);
    // Əlavə mənbədə bu yazılışın öz işarəsi var: AzSLD-nin təhlili yalnız söz həqiqətən onun formasıdırsa qalır
    // (ayı → AY: ay-ı; alın → ALMAQ), yoxsa təhlil təsadüfidir (işıq ≠ İŞ, kömür ≠ KÖMƏK, idarə ≠ İT)
    const exact = core && core.via !== 'text' && this.extra.byText.get(tokens.join(' '));
    if (exact && ![core.entry.text, ...(core.entry.alt ?? [])].some((t) => this.#isOwn(azLower(t), tokens))) {
      return { entry: exact, via: 'text' };
    }
    return core ?? this.extra.lookup(tokens) ?? this.#find(tokens, true);
  }

  #find(tokens, derive) {
    const text = tokens.join(' ');
    const pron = tokens.length === 1 && this.byText.get(POSSESSIVE.get(text));
    if (pron) return { entry: pron, via: 'lemma' };
    const exact = this.byText.get(text);
    if (exact) return { entry: exact, via: 'text' };
    // Əvəzliyin formaları əvəzliyindir (onu, ona, ondan → O; ON "on" rəqəmi deyil)
    const pe = tokens.length === 1 && this.byText.get(PRONOUN_OF.get(text));
    if (pe) return { entry: pe, via: 'lemma' };
    let k = this.#keys(tokens);
    let via = 'lemma';
    const single = tokens.length === 1;
    const own = single && OWN_WORDS.find((w) => text.startsWith(w));
    // Əlavə mənbənin (JestDili.az) sözü yalnız öz formalarına: qarşı ≠ QAR, alınır ≠ ALIN (alın), üzü ≠ ÜZMƏK,
    // həkim olmaq ≠ HƏLAK OLMAQ. Qısa köklər çox başqa sözün təhlilinə düşür; AzSLD lüğəti seçilmiş, ona görə
    // sərbəstdir. Ayrı söz (xanım, ali) kökü özündən qısa sözə getmir: ali ≠ ALMAQ
    const rootLength = (form) => (this.lemma.key(form) ?? form).replace(/-$/, '').length;
    const usable = (key) => {
      const f = key && this.byKey.get(key);
      return f && (own || this.added)
        ? f.filter((x) => (!own || rootLength(x.form) >= own.length) && (!this.added || this.#isOwn(x.form, tokens))) : f;
    };
    // Törəmə söz (əlillik → əlil, verilir → ver): yalnız başqa yolla tapılmayanda
    const has = (key) => key && (usable(key)?.length || (key.endsWith('-') && usable(key.slice(0, -1))?.length));
    if (!has(k) && single && derive) {
      const d = this.lemma.derived(tokens[0]).find(has);
      if (d) { k = d; via = 'derived'; }
    }
    let found = usable(k);
    // İnkarlı felin öz işarəsi yoxdursa: felin işarəsi + inkar (neg), müsbət işarə tək qalmasın; ifadədə də
    // (yerinə yetirmədim → TAMAMLAMAQ YOX)
    let neg = false;
    if (!found?.length && (single || !this.added) && k?.endsWith('-')) {
      found = usable(k.slice(0, -1));
      neg = Boolean(found?.length);
    }
    if (!found?.length) return null;
    const common = (a) => { let n = 0; while (n < a.length && a[n] === text[n]) n++; return n; };
    const longer = found.filter((f) => text.startsWith(f.form) && !this.lemma.isBase(f.form)
      && f.form.length >= (this.lemma.key(f.form) ?? '').replace(/-$/, '').length + 2);
    // İfadədə son söz (fel) lüğət formasındadırsa: başa düşməmək, başa düşmədim yox
    const base = found.filter((f) => {
      const ts = f.form.split(' ');
      return ts.length > 1 ? this.lemma.isBase(ts.at(-1), true) : this.lemma.isBase(ts[0]);
    });
    const pool = longer.length ? longer : base.length ? base : found;
    const best = pool.reduce((a, b) => (common(b.form) > common(a.form)
      || (common(b.form) === common(a.form) && b.form.length < a.form.length) ? b : a));
    return neg ? { entry: best.entry, via, neg: true } : { entry: best.entry, via };
  }

  /** İndeksi yükləyir; tapılmasa boş lüğət qaytarır (sistem hərflərlə işləməyə davam edir). */
  static async load(url = `${WORDS_BASE}index.json`) {
    try {
      const res = await fetch(url);
      return new WordLexicon(res.ok ? await res.json() : null);
    } catch {
      return new WordLexicon(null);
    }
  }

  /**
   * Mətni hissələrə bölür: {kind:'word', text, entry, via} | {kind:'text', text} | {kind:'space'}
   * | {kind:'drop', text} — iştirakçıların göstərmədiyi köməkçi söz (oynadılmır).
   * `via`: 'text' — yazılış lüğətdədir, 'lemma' — sözün kökü (evdə → ev), 'derived' — törəmə sözün
   * kökü (əlillik → əlil, verilir → vermək), 'number' — ədəd rəqəmlərin işarələri ilə (25 → 2 5), 'neg' —
   * inkarlı felin öz işarəsi olmadığından felin işarəsindən sonra gələn YOX (oxumadım → OXUMAQ YOX).
   * `text` hissəsi kiçik hərflə və kənar durğu işarələri olmadan qaytarılır; `from`/`to`
   * onun ilkin mətndəki yeridir (oxunan hissəni vurğulamaq üçün).
   */
  segment(text) {
    const parts = text.split(/(\s+)/).filter(Boolean);
    // Kiçik hərfli mətndə böyük hərflərlə yazılmış qısaltma (DOST, ASAN) hərf-hərf göstərilir:
    // "dost" sözünün işarəsi deyil. Lüğətdə böyük hərflə yazılan ad (Covid) işarə ilə qalır;
    // bütün mətn böyük hərflədirsə, sözlər adi qaydada tanınır.
    const upper = (p) => p === p.toLocaleUpperCase('az') && p !== p.toLocaleLowerCase('az');
    const mixed = /\p{Ll}/u.test(text);
    const isAcronym = (raw) => mixed && upper(raw) && [...raw].filter((c) => /\p{L}/u.test(c)).length >= 2;
    // Tokenlər: {tok, from, to, acronym}; tok = null — boşluq, '' — yalnız durğu işarəsi.
    // `from`/`to` — tokenin ilkin mətndə yeri (başdakı durğu işarələri sayılmır).
    const items = [];
    let pos = 0;
    for (const p of parts) {
      if (/^\s+$/.test(p)) { items.push({ tok: null, from: pos, to: pos + p.length }); pos += p.length; continue; }
      const start = pos;
      pos += p.length;
      // Söz içində vergül, iki nöqtə, nöqtəli vergül, çəp xətt: boşluqsuz yazılmış ayrı sözlər
      // (saatı,qrafiki) və vaxt (11:15 → 11 15, AzSLD iştirakçıları da belə göstərir)
      let off = 0;
      for (const s of p.split(/(?<=[\p{L}\d])[,;:/](?=[\p{L}\d])/u)) {
        const at = start + off;
        off += s.length + 1;
        const tok = azLower(s).replace(EDGE_PUNCT, '');
        const from = at + (tok ? azLower(s).indexOf(tok) : 0);
        const raw = text.slice(from, from + tok.length);
        // Defisli söz (6-dan, TSEK-ə, 2-ci, yazıb-oxuya): lüğətdə bütöv yoxdursa, defisdən sonrakı
        // şəkilçi atılır (işarə — rəqəm və ya ad; AzSLD iştirakçıları da TSEK-ə → TSEK göstərir),
        // şəkilçi deyilsə, hissələr ayrı sözlərdir
        const pieces = tok.split('-');
        if (pieces.length > 1 && !this.byText.has(tok) && !this.extra?.byText.has(tok) && pieces.every(Boolean)) {
          if (pieces.length === 2 && suffixOnly(pieces[1])) {
            const r = raw.slice(0, pieces[0].length);
            items.push({ tok: pieces[0], from, to: from + tok.length, acronym: isAcronym(r), raw: r, piece: true });
          } else {
            let o = 0;
            for (const piece of pieces) {
              const r = raw.slice(o, o + piece.length);
              items.push({ tok: piece, from: from + o, to: from + o + piece.length, acronym: isAcronym(r), raw: r, piece: true });
              o += piece.length + 1;
            }
          }
          continue;
        }
        items.push({ tok, from, to: from + tok.length, acronym: Boolean(tok) && isAcronym(raw), raw });
      }
      if (SENTENCE_END.test(p) && items.length) items.at(-1).end = true;
      else if (PAUSE.test(p) && items.length) items.at(-1).pause = true;
    }
    // Söz cümlənin və ya budağın sonundadır (durğu işarəsi, mətnin sonu, "idi", "mi" kimi sözdən əvvəl)
    const clauseEnd = (k) => {
      if (items[k].end || items[k].pause) return true;
      const next = items.slice(k + 1).find((x) => x.tok !== null);
      return !next || !next.tok || AFTER_PREDICATE.has(next.tok);
    };
    const out = [];
    // Cümlə bitəndə: felin I–II şəxsi var, əvəzliyi yoxdursa, əvəzlik cümlənin əvvəlinə (doğma qayda)
    let start = 0, subject = null;
    const close = () => {
      const pron = subject && SUBJECT_OF[subject.pers];
      const has = pron && out.slice(start).some((s) => s.kind === 'word' && azLower(s.entry.text) === pron);
      const sign = pron && !has && this.#sign(pron, 'subject', subject.at);
      if (sign) {
        let k = start;
        while (k < out.length && out[k].kind === 'space') k++;
        out.splice(k, 0, sign);
      }
      start = out.length;
      subject = null;
    };
    for (let i = 0; i < items.length;) {
      const it = items[i];
      if (it.tok === null) { out.push({ kind: 'space', from: it.from, to: it.to }); i++; continue; }
      if (!it.tok) { i++; continue; }                         // yalnız durğu işarəsi
      let match = null;
      for (let n = this.maxTokens; n >= 1 && !match; n--) {
        const idx = [];
        for (let j = i; j < items.length && idx.length < n; j++) if (items[j].tok) idx.push(j);
        if (idx.length < n) continue;
        const hit = this.lookup(idx.map((j) => items[j].tok));
        if (hit && idx.some((j) => items[j].acronym) && hit.entry.text === azLower(hit.entry.text)) continue;
        if (hit) match = { ...hit, last: idx[idx.length - 1] };
      }
      // Əmr forması yalnız budağın sonunda (E45). Cümlənin ortasında böyük hərflə yazılan söz addır (Gül), qısaltma
      // hərf-hərf qalır, defisli sözün hissəsi (gəl-get, Rabin-ov-iç) əmr deyil
      const k = items.slice(0, i).findLastIndex((x) => x.tok);
      const imp = !it.acronym && !it.piece && clauseEnd(i)
        && !(mixed && /^\p{Lu}/u.test(it.raw ?? '') && out.slice(start).some((s) => s.kind !== 'space'));
      // qabaqdakı sözün tamamlıq halı ('dat', 'acc', null): əmrlə üst-üstə düşən lüğət sözü üçün
      const object = () => {
        if (k < 0 || items[k].end || items[k].pause) return null;
        const prev = [...out].reverse().find((s) => s.kind !== 'space' && !isAdded(s));
        const head = items.slice(0, k).findLastIndex((x) => x.end || x.pause) + 1;
        return this.#objectBefore(items[k].tok, prev, items.slice(head, k).filter((x) => x.tok).map((x) => x.tok));
      };
      // Şəkilçisiz əmr forması (Mənə ver. Gəl! Kitabı al.): felin işarəsi. "elə bil" ("sanki") və budağın başında
      // vergüllə "qoy" ("Qoy, onlar gəlsin": ədatdır) əmr deyil
      const homonym = match?.last === i && match.via === 'text' && IMP_HOMONYM.has(it.tok);
      if (imp && (!match || homonym) && !DROP.has(it.tok) && !IMP_STOP.has(it.tok)
        && !(it.tok === 'bil' && items[k]?.tok === 'elə')
        && !(it.tok === 'qoy' && it.pause && (k < 0 || items[k].end || items[k].pause))) {
        const verb = this.#bareVerb(it.tok);
        if (verb && (!homonym || IMP_HOMONYM.get(it.tok).includes(object()))) match = { entry: verb, via: 'lemma', last: i, imp: true };
      }
      // İnkarlı əmr forması (Gəlmə! Narahat olmayın. Qoy getməsin.): inkarlı felin öz işarəsi (OLMAMAQ), yoxsa felin
      // işarəsi + YOX. Söz lüğətin özündədirsə (alma, vurma, çəkmə) və ya NEG_IMP_STOP-dadırsa yalnız təsirlik haldakı
      // tamamlıqdan sonra (kitabı alma, məni aldatma).
      // Tək -mA feli isimdir də, sadalamada (E45, veb mətni): vergül və ya "və" ilə sonrakı söz də -mA ilə bitirsə (oxuma,
      // yazma; döymə, ştamplama) və ya söz vergüldən, "və"-dən dərhal sonra tək durursa (yarımdairə, çatma, nalvarı;
      // təfəkkür, anlama, nitq). "Getmə, gəlmə" kimi inkarlı əmrlər zənciri də belə qalır
      if (imp && (!match || match.last === i)) {
        const neg = this.#negImperative(it.tok);
        const n = items.findIndex((x, j) => j > i && x.tok);
        const maForm = (j) => j >= 0 && /^\p{L}{2,}m[aə]$/u.test(items[j]?.tok ?? '') && !AFTER_PREDICATE.has(items[j].tok);
        const after2 = n >= 0 ? items.findIndex((x, j) => j > n && x.tok) : -1;
        const list = neg?.plain && ((it.pause && maForm(n)) || (LIST_JOIN.has(items[n]?.tok) && maForm(after2))
          || items[k]?.pause || LIST_JOIN.has(items[k]?.tok));
        // budağın başında vergüllə "(sən) demə" ədatdır ("Demə, o artıq getmişdi", "Sən demə, …": məlum oldu ki)
        const first = (j) => j < 0 || items[j].end || items[j].pause;
        const particle = it.tok === 'demə' && it.pause
          && (first(k) || (items[k].tok === 'sən' && first(items.slice(0, k).findLastIndex((x) => x.tok))));
        const noun = match?.via === 'text' || NEG_IMP_STOP.has(it.tok);
        if (neg && !list && !particle && (!noun || object() === 'acc')) match = { ...neg, last: i, imp: true };
      }
      if (match) {
        const at = { from: it.from, to: items[match.last].to };
        const toks = items.slice(i, match.last + 1).filter((x) => x.tok).map((x) => x.tok);
        const lex = this.addedIds.has(match.entry.id) ? this.extra : this;
        // əmrin zamanı yoxdur: zaman işarəsi, mübtəda yox
        let v = match.imp ? null : lex.#verb(toks.at(-1), this.native && toks.length > 1);
        if (v && this.native) {
          // gələcək: budağın sonunda fel (GƏLMƏK + OLACAQ), başqa yerdə isim və ya feli sifət (gələcək il: zaman işarəsi
          // yox); -ib budağın ortasında feli bağlamadır (gəlib getdi: GƏLMƏK GETMƏK OLMAQ, AzSLD-də də OLMAQ-sız)
          const bare = v.pers === 3 && !v.q && !v.neg && CLAUSE_FINAL.has(v.tam);
          const own = toks.length === 1 && (!bare || clauseEnd(match.last)) && this.#verbSign(v, match.entry);
          if (own) match = { ...match, entry: own, via: 'lemma' };
          else if (bare && !clauseEnd(match.last)) v = null;
        }
        // olmaq-ın gələcəyi OLACAQ-dır (olacam, olacağam → OLACAQ; AzSLD: olacaqsınızmı 23/23 OLACAQ). Sözün öz
        // gələcək işarəsi varsa (OLACAQ, OLACAĞIQ) o qalır; inkarda və ifadədə OLACAQ zaman işarəsi kimi gəlir
        // (olmayacağam = OLMAMAQ OLACAQ, tanış olacağıq = TANIŞ OLMAQ OLACAQ)
        let olFuture = false;
        if (v?.root === 'ol' && TENSE_SIGN[v.tam] === 'olacaq') {
          const e = lex.#verb(azLower(match.entry.text));
          const olacaq = this.byText.get('olacaq');
          if (e && TENSE_SIGN[e.tam] === 'olacaq') { /* söz özü gələcəkdir */ }
          else if (toks.length === 1 && !v.neg && !match.neg && olacaq) match = { ...match, entry: olacaq, via: 'lemma' };
          else olFuture = true;
        }
        out.push({ kind: 'word', text: match.entry.text, entry: match.entry, via: match.via, ...at });
        const no = match.neg && this.byText.get('yox');
        if (no) out.push({ kind: 'word', text: no.text, entry: no, via: 'neg', ...at });
        if (this.native) {
          const t = v && TENSE_SIGN[v.tam];
          const mark = t && !(v.root === 'ol' && t !== 'lazım' && !olFuture) && this.#sign(t, 'tense', at);
          if (mark) out.push(mark);
          if (v && FINITE.has(v.tam) && SUBJECT_OF[v.pers] && !subject) subject = { pers: v.pers, at };
          const w = toks.length === 1 && this.#withPerson(toks[0], match.entry) && this.#sign('birlikdə', 'with', at);
          if (w) out.push(w);
        }
        const ends = items.slice(i, match.last + 1).some((x) => x.end);
        i = match.last + 1;
        if (ends) close();
      } else {
        // "ilə" adamdan sonra BİRLİKDƏ-dir ("ilə bağlı" deyilsə); adı hərf-hərf yığılan adamla da (Leylayla)
        const next = items.slice(i + 1).find((x) => x.tok)?.tok;
        const prev = [...out].reverse().find((s) => s.kind !== 'space');
        const pi = items.slice(0, i).reverse().find((x) => x.tok);
        const isName = (x) => x && /^\p{Lu}/u.test(x.raw ?? '') && !x.acronym;
        const afterPerson = prev && (prev.kind === 'word' ? this.#isPerson(prev.entry) : prev.kind === 'text' && isName(pi));
        const first = !out.slice(start).some((s) => s.kind !== 'space');      // cümlənin ilk sözü ad olmaya da bilər
        const w = this.native && it.tok === 'ilə' && next !== 'bağlı' && afterPerson && this.#sign('birlikdə', 'with', it);
        if (w) out.push(w);
        else out.push(...(this.#number(it) ?? [{ kind: DROP.has(it.tok) ? 'drop' : 'text', text: it.tok, from: it.from, to: it.to }]));
        const name = this.native && !first && isName(it) && it.tok !== 'ilə' && COMITATIVE.some((c) => it.tok.endsWith(c));
        const wn = name && this.#sign('birlikdə', 'with', it);
        if (wn) out.push(wn);
        if (it.end) close();
        i++;
      }
    }
    close();
    return out;
  }

  /**
   * Lüğətdə olmayan ədəd: rəqəm-rəqəm işarələr (via 'number'), işarəsi olmayan rəqəm adı ilə
   * hərf-hərf ({kind:'text', text:'yeddi'}). Sözlə yazılan say yalnız ədədin işarəsi varsa. Ədəd deyilsə null.
   */
  #number(it) {
    const at = { from: it.from, to: it.to };
    // rəqəmin işarəsi (AzSLD: "7"), yoxsa adının işarəsi (JestDili.az: "yeddi", "doxsan", "yüz", "min")
    const sign = (n) => {
      const e = this.byText.get(n) ?? this.extra?.byText.get(n) ?? (NUMBER_NAMES[n] && this.extra?.byText.get(NUMBER_NAMES[n]));
      return e && { kind: 'word', text: e.text, entry: e, via: 'number', ...at };
    };
    let n = /^\d+$/.test(it.tok) ? it.tok : null;
    if (!n && /^[IVX]{2,}$/.test(it.raw ?? '')) n = String(roman(it.raw));
    if (!n && NUMBER_WORDS.has(it.tok)) {
      const w = sign(String(NUMBER_WORDS.get(it.tok)));
      return w ? [w] : null;
    }
    if (!n) return null;
    const whole = sign(n);
    if (whole) return [whole];
    // Ədəd danışıqdakı kimi hissələrlə (1990 → MİN DOQQUZ YÜZ DOXSAN, 35 → 30 5): işarə dili daşıyıcısına görə hər
    // ədədin öz işarəsi var və sistemlidir (E21); hissələrin hamısının işarəsi varsa. Uzun ədəd (telefon) və 0 ilə
    // başlayan rəqəm-rəqəm qalır (N7; ədədlərin öz işarələri yazılana qədər)
    if (n.length <= 4 && n[0] !== '0') {
      const parts = spokenParts(Number(n), (x) => Boolean(sign(String(x)))).map((x) => sign(String(x)));
      if (parts.every(Boolean)) return parts;
    }
    return [...n].map((d) => sign(d) ?? { kind: 'text', text: DIGIT_NAMES[d], ...at });
  }

  /** Sözün kadrlarını gətirir (keşlə). */
  get(id) {
    if (!this.cache.has(id)) {
      this.cache.set(id, fetch(`${WORDS_BASE}${id}.json`).then((r) => {
        if (!r.ok) throw new Error(`${id}.json yüklənmədi (${r.status})`);
        const shared = this.groups.find((g) => id.startsWith(g.prefix))?.shared ?? this.shared;
        return r.json().then((w) => ({ ...w, ...shared }));
      }));
    }
    return this.cache.get(id);
  }
}
