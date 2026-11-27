/**
 * İşarə məkanının sınağı (roadmap N10, E43; src/tercume/space.js): istiqamətli felin mübtədası və tamamlığı mətndən,
 * yerlər, cəmdə təkrar, açar söndürüləndə plan()-ın dəyişməməsi və oynatmada avatarın məkanlı sözü alması.
 * Kiçik süni lüğətlə: lüğətin özü (sessiyalar onu dəyişir) sınağa təsir etmir.
 */
import { WordLexicon } from '../src/tercume/words.js';
import { TextToSign } from '../src/tercume/t2s.js';
import { LOCUS } from '../src/tercume/space.js';

let fails = 0;
const check = (ok, msg) => {
  console.log(`${ok ? '✓' : '✗'} ${msg}`);
  if (!ok) fails++;
};

const lexicon = new WordLexicon({ words: [
  'mən', 'sən', 'o', 'biz', 'siz', 'onlar', 'mənə', 'vermək', 'verin', 'kömək', 'zəng', 'zəng etmək', 'edirəm', 'edin',
  'edə bilmək', 'kitab', 'ana', 'dost', 'olmaq', 'olacaq', 'müəllim', 'gəlmək', 'ev',
].map((text) => ({ id: text.replace(/ /g, '-'), text })) });
const t2s = new TextToSign({ poses: { letters: {} }, lexicon });
t2s.opts.space = true;
const T3 = LOCUS.third, T3b = LOCUS.other;
const loc = (x) => (x === null ? '1' : x === 0 ? '2' : String(x));
const show = (text) => t2s.plan(text).filter((s) => s.space)
  .map((s) => `${s.entry.text}:${s.space.persons}:${loc(s.space.from)}>${loc(s.space.to)}`).join(' ');

// 1. Mübtəda felin şəxsindən, tamamlıq yönlük haldan; yerlər: 1 işarə edən (null), 2 qarşıdakı (0), 3 bucaqla
const cases = [
  ['Sənə verirəm.', `vermək:1→2:1>2`],
  ['Mənə verin.', `verin:2→1:2>1`],
  ['Ona verirəm.', `vermək:1→3:1>${T3}`],
  ['O mənə verdi.', `vermək:3→1:${T3}>1`],
  ['O ona verdi.', `vermək:3→3:${T3}>${T3b}`],
  ['Sən ona zəng etdin?', `zəng etmək:2→3:2>${T3}`],
  ['Mən sənə kömək edirəm.', 'kömək:1→2:1>2'],                // köməkçi felin şəxsi (edirəm)
  ['Mənə kömək edin.', 'kömək:2→1:2>1'],
  ['Sizə kömək edə bilərəm?', 'kömək:1→2:1>2'],              // sizə nəzakətli təkdir; şəxs "bilərəm"-dən
  ['Anama kitab verdim.', `vermək:1→3:1>${T3}`],             // adamı bildirən ad yönlükdə
  ['Leylaya kitab verdim.', `vermək:1→3:1>${T3}`],           // hərf-hərf göstərilən ad, -ya
  ['Kitabı həkimə verdim.', `vermək:1→3:1>${T3}`],
  ['Müəllimə mənə kömək etdi.', `kömək:3→1:${T3}>1`],        // "müəllimə" burada adlıq haldır (mübtəda)
  ['Kömək edirəm.', ''],                                     // tamamlıq yoxdur: lüğətdəki kimi
  ['Evə gəlirəm.', ''],                                      // istiqamətli fel deyil
  ['Mənə verdim.', ''],                                      // özünə: istiqamət yoxdur
  ['Mənə zəng edin, sonra ona verin.', `zəng etmək:2→1:2>1 verin:2→3:2>${T3}`],   // hər budaq öz tamamlığı ilə
  // şəkilçisiz əmr forması (E45): felin işarəsidir, mübtədası qarşıdakı adam
  ['Mənə ver.', 'vermək:2→1:2>1'], ['Ona ver.', `vermək:2→3:2>${T3}`], ['Kitabı anama ver.', `vermək:2→3:2>${T3}`],
  ['Mənə kömək et.', 'kömək:2→1:2>1'], ['Ver.', ''],
];
for (const [text, want] of cases) {
  const got = show(text);
  check(got === want, `${JSON.stringify(text)} → ${got || '(yox)'}${got === want ? '' : `  (gözlənilən: ${want || '(yox)'})`}`);
}

// 2. Cəm (onlara, dostlarıma): fel LOCUS.repeats dəfə, hər dəfə başqa yerə; yalnız sonuncusu cümlənin sonu
for (const text of ['Onlara kömək edirik.', 'Dostlarıma kitab verdim.']) {
  const reps = t2s.plan(text).filter((s) => s.space);
  const to = reps.map((s) => s.space.to);
  check(reps.length === LOCUS.repeats && new Set(to).size === LOCUS.repeats && to.every((x) => x > 0)
    && reps.slice(0, -1).every((s) => !s.end), `${JSON.stringify(text)}: ${reps.length} təkrar, yerlər ${to.join(', ')}`);
}

// 3. Açar söndürüləndə (susmaya görə) plan() məkansızdır; açıq plandan məkan və təkrarlar çıxanda eyni addımlar qalır
const off = new TextToSign({ poses: { letters: {} }, lexicon });
check(off.opts.space === false, 'opts.space susmaya görə false');
const strip = (steps) => JSON.stringify(steps.filter((s) => !s.space?.rep).map(({ space, end, ...s }) => s));
for (const text of ['Onlara kömək edirik.', 'Sənə verirəm.', 'Evə gəlirəm.']) {
  const a = off.plan(text), b = t2s.plan(text);
  check(a.every((s) => !s.space) && strip(a) === strip(b),
    `söndürülüb: ${JSON.stringify(text)} → ${a.filter((s) => s.kind === 'word').length} söz, məkan yoxdur`);
}

// 4. Oynatma: avatar istiqamətli felin məkanlı nüsxəsini alır (eyni kadrlar, `base`, `space`), qalan sözlər lüğətinkidir
const seen = [];
const target = { setWordPose: (word) => { if (!seen.includes(word)) seen.push(word); } };
const fake = new Map();
lexicon.get = async (id) => {
  if (!fake.has(id)) fake.set(id, { id, fps: 1000, frames: [{}, {}] });
  return fake.get(id);
};
const player = new TextToSign({ poses: { letters: {} }, lexicon, targets: [target] });
player.opts.speed = 50;
player.opts.space = true;
await player.play('Sənə verirəm.');
const spaced = seen.filter((w) => w.space);
check(spaced.length === 1 && spaced[0].base === fake.get('vermək') && spaced[0].frames === fake.get('vermək').frames
  && spaced[0].space.from === null && spaced[0].space.to === 0,
`oynatma: VERMƏK məkanlı nüsxə ilə (${spaced.length}), MƏN və SƏN lüğətinki (${seen.filter((w) => !w.space).length})`);
seen.length = 0;
player.opts.space = false;
await player.play('Sənə verirəm.');
check(seen.length && seen.every((w) => !w.space && fake.get(w.id) === w), 'oynatma, söndürülüb: bütün sözlər lüğətinki');

if (fails) {
  console.log(`\n${fails} yoxlama keçmədi`);
  process.exit(1);
}
console.log('\nhamısı keçdi');
