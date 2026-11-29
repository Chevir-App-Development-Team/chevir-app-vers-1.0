/**
 * İşarə məkanı: istiqamətli fellər (roadmap N10, ml/EXPERIMENTS.md E43). Tədqiqat prototipidir, susmaya görə
 * söndürülüb (TextToSign opts.space; tətbiqdə /tercume/?space=1): işarə dili daşıyıcısı təsdiqləyənə qədər açılmır
 * (yerli rəy paketi, bölmə n10).
 *
 * Azərbaycan işarə dilində, Rus işarə dilində olduğu kimi, bəzi fellər (VERMƏK, KÖMƏK ETMƏK, ZƏNG ETMƏK) işarə
 * edənin qarşısındakı məkanda bir adamın yerindən o birinin yerinə hərəkət edir: "sənə verirəm" — işarə edəndən
 * izləyiciyə, "mənə verin" — qarşıdan işarə edənə, "ona verirəm" — işarə edəndən yana (üçüncü şəxsin yeri).
 * Cəm (onlara): hərəkət məkanda bir neçə yerə təkrarlanır.
 *
 * Mətndən, eyni budaqda: mübtəda felin şəxs şəkilçisindən (verirəm → mən, verin → siz, verdi → o; ad + etmək felində
 * köməkçi felin: kömək edirəm, zəng edə bilərəm), tamamlıq yönlük haldakı əvəzlikdən və ya adamdan (mənə, sənə, ona,
 * onlara, anama, dostlarıma, Leylaya). Tamamlıq yoxdursa (kömək edirəm) fel lüğətdəki kimi qalır.
 *
 * Yer (avatar, vrm.js): null — işarə edənin özü (sinənin önü); ədəd — başqa adam qarşıda, bucaq dərəcə ilə (0 —
 * izləyici, + işarə edən əlin tərəfi). Üçüncü şəxs +45°, ikinci üçüncü şəxs (o ona verir) o biri tərəfdə, −45°.
 */
import { azLower, PERSON, isAdded } from './words.js';
import { paradigm } from './inflect.js';

// Lüğətin yazılışı → şəxs şəkilçisini daşıyan felin kökü (ad + etmək: köməkçi fel "et")
export const DIRECTIONAL = new Map([
  ['vermək', 'ver'], ['verin', 'ver'], ['kömək', 'et'], ['zəng', 'et'], ['zəng etmək', 'et'],
]);
// Yerlər: üçüncü şəxs, ikinci üçüncü şəxs (dərəcə); cəmdə təkrarların aralığı
export const LOCUS = { third: 45, other: -45, spread: 25, repeats: 3 };

// Yönlük hal: şəxs ('3+' — cəm üçüncü şəxs). "sizə" nəzakətli təkdir (sizə kömək edə bilərəm?), cəm sayılmır
const DATIVE = new Map([['mənə', '1'], ['sənə', '2'], ['ona', '3'], ['bizə', '1'], ['sizə', '2'], ['onlara', '3+']]);
// Feli bitirən zamanlar (words.js FINITE) və əmr forması
const FINITE = new Set(['pres', 'past', 'perf', 'ev', 'fut', 'futc', 'aor', 'nec', 'cond', 'imp']);
// Budağı başlayan bağlayıcılar
const JOIN = new Set(['və', 'amma', 'ancaq', 'lakin', 'çünki', 'ki', 'yoxsa', 'həm']);

const forms = new Map();
/** Felin formasının əlamətləri (inflect.js-in paradiqması) və ya null. */
function verbForm(root, tok) {
  if (!forms.has(root)) {
    const m = new Map();
    for (const p of paradigm(root, 'verb')) if (!m.has(p.form) && FINITE.has(p.feats.tam)) m.set(p.form, p.feats);
    forms.set(root, m);
  }
  return forms.get(root).get(tok) ?? null;
}

let personDative = null;
/** Adamı bildirən adın yönlük halı (anama, dostlarıma, müəllimə): '3' və ya cəmdə '3+'. */
function personOf(tok) {
  if (!personDative) {
    personDative = new Map();
    for (const p of PERSON) {
      if (p.includes(' ') || ['mən', 'sən', 'o', 'biz', 'siz', 'onlar'].includes(p)) continue;
      for (const { form, feats } of paradigm(p, 'noun')) {
        // "müəllimə" həm də adlıq haldır (qadın müəllim): lüğətin öz sözü yönlük sayılmır
        if (feats.case === 'dat' && !feats.cop && !feats.q && !PERSON.has(form)) personDative.set(form, feats.pl ? '3+' : '3');
      }
    }
  }
  return personDative.get(tok) ?? null;
}

/**
 * Mətnin sözləri yeri və budağı ilə: [{tok, raw, from, to, clause, spelled}]. `spelled` — söz lüğətdə yoxdur, hərf-hərf
 * göstərilir (plan()-ın söz addımı onu örtmür): adam adı ola bilər.
 */
function tokens(text, steps) {
  const words = steps.filter((s) => s.kind === 'word' && !isAdded(s));
  const out = [];
  let clause = 0, last = 0;
  for (const m of text.matchAll(/[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*/gu)) {
    const tok = azLower(m[0]);
    if (/[.?!…;:,–—]/.test(text.slice(last, m.index)) || JOIN.has(tok)) clause++;
    const from = m.index, to = m.index + m[0].length;
    out.push({ tok, raw: m[0], from, to, clause, spelled: !words.some((s) => s.from <= from && to <= s.to) });
    last = to;
  }
  return out;
}

/**
 * Yönlük haldakı adam: əvəzlik, adamı bildirən ad, hərf-hərf göstərilən böyük hərfli ad saitlə bitəndə (Leylaya,
 * Əliyə). Samitlə bitən adın yönlüyü (Elnura) saitlə bitən adın özündən (Leyla, Aida) seçilmir: götürülmür.
 */
function dative(t) {
  return DATIVE.get(t.tok) ?? personOf(t.tok) ?? (t.spelled && /^\p{Lu}\p{Ll}+y[aə]$/u.test(t.raw) ? '3' : null);
}

/** Felin şəxsi → yer: '1' işarə edən, '2' qarşıdakı, '3' üçüncü şəxs, '3+' cəm. */
function subjectOf(f) {
  if (f.tam === 'imp') return '2';
  return { 1: '1', 4: '1', 2: '2', 5: '2', 7: '2', 3: '3', 6: '3+' }[f.pers] ?? null;
}

/**
 * Bir addımın istiqaməti: {from, to, persons} (from/to — yer: null və ya bucaq), cəmdə `to` massivdir; tapılmasa null.
 */
export function directionOf(step, toks) {
  const root = step.kind === 'word' && !isAdded(step) && DIRECTIONAL.get(azLower(step.entry?.text ?? ''));
  if (!root) return null;
  const own = toks.filter((t) => t.from >= step.from && t.to <= step.to);
  if (!own.length) return null;
  const clause = own[0].clause;
  const inClause = toks.filter((t) => t.clause === clause);
  // Felin şəxsi: felin öz sözündən başlayaraq ən çoxu 3 söz (kömək edirəm, zəng edə bilərəm)
  const k0 = toks.indexOf(own[0]);
  let subj = null;
  for (let k = k0; k < toks.length && k <= toks.indexOf(own.at(-1)) + 3 && toks[k].clause === clause; k++) {
    const f = [root, 'bil'].map((r) => verbForm(r, toks[k].tok)).find(Boolean);
    if (f) { subj = subjectOf(f); break; }
  }
  if (!subj) return null;
  const obj = inClause.filter((t) => !own.includes(t)).map(dative).find(Boolean);
  if (!obj) return null;
  const s = subj === '3+' ? '3' : subj;
  if (s === obj && s !== '3') return null;             // mən — mənə: istiqamət yoxdur (o — ona: iki üçüncü şəxs)
  // Yerlər: üçüncü şəxs işarə edən əlin tərəfində; mübtəda da üçüncü şəxsdirsə tamamlıq o biri tərəfdə
  const third = s === '3' ? LOCUS.other : LOCUS.third;
  const at = (p, side) => (p === '1' ? null : p === '2' ? 0 : side);
  const from = at(s, LOCUS.third);
  let to = at(obj === '3+' ? '3' : obj, third);
  if (obj === '3+') {
    const sign = Math.sign(to) || 1;
    to = Array.from({ length: LOCUS.repeats }, (_, k) => to + sign * LOCUS.spread * (k - (LOCUS.repeats - 1) / 2));
  }
  return { from, to, persons: `${subj}→${obj}` };
}

/**
 * plan()-ın addımlarına məkan: istiqamətli felin addımı `space` ({from, to, persons}) alır, cəmdə addım təkrarlanır
 * (hər təkrar başqa yerə, yalnız sonuncusu cümlənin sonudur). Yeni massiv qaytarır.
 */
export function spaceSteps(text, steps) {
  const toks = tokens(text, steps);
  const out = [];
  for (const s of steps) {
    const d = directionOf(s, toks);
    if (!d) { out.push(s); continue; }
    if (!Array.isArray(d.to)) { out.push({ ...s, space: d }); continue; }
    d.to.forEach((to, k) => {
      const last = k === d.to.length - 1;
      const copy = { ...s, space: { ...d, to, rep: k } };
      if (!last) delete copy.end;
      out.push(copy);
    });
  }
  return out;
}
