/**
 * public/stats.json-un sınağı (E47, docs/SITE_NUMBERS.md): sxem dəqiq ROUND3.md-dəkidir, "community" bloku
 * src/data/community-stats.js-in formasındadır, rəqəmlər modellərin manifestlərindən, lüğət indeksindən və /qeyd/-in
 * tapşırıqlarından yenidən hesablananla eynidir (tools/build_site_stats.mjs). Fayl köhnəlibsə:
 * node tools/build_site_stats.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  buildSiteStats, withoutDate, readIntake, recognizerVocabulary, avatarSigns, communityTargets,
  COMMUNITY_KEYS, VOCAB_GOAL, AVATAR_GOAL,
} from './build_site_stats.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

let fails = 0
const check = (ok, msg) => {
  console.log(`${ok ? '✓' : '✗'} ${msg}`)
  if (!ok) fails++
}
const keysAre = (obj, keys) => obj && typeof obj === 'object' && !Array.isArray(obj) &&
  JSON.stringify(Object.keys(obj).sort()) === JSON.stringify([...keys].sort())
const isCount = (x) => Number.isInteger(x) && x >= 0

const file = path.join(ROOT, 'public/stats.json')
const stats = JSON.parse(fs.readFileSync(file, 'utf8'))

// 1. Sxem: açarlar, tiplər, tarix
check(keysAre(stats, ['updated', 'vocabulary', 'avatar_signs', 'community', 'people']), 'kök açarları: updated, vocabulary, avatar_signs, community, people')
check(keysAre(stats.vocabulary, ['words', 'goal']) && isCount(stats.vocabulary.words) && isCount(stats.vocabulary.goal), 'vocabulary: {words, goal}, tam ədədlər')
check(keysAre(stats.avatar_signs, ['signs', 'goal']) && isCount(stats.avatar_signs.signs) && isCount(stats.avatar_signs.goal), 'avatar_signs: {signs, goal}, tam ədədlər')
check(keysAre(stats.community, COMMUNITY_KEYS), 'community: qeyd, rey, test')
for (const k of COMMUNITY_KEYS) {
  const c = stats.community?.[k]
  check(keysAre(c, ['value', 'target']) && isCount(c.value) && isCount(c.target) && c.target > 0, `community.${k}: {value ≥ 0, target > 0}`)
}
check(isCount(stats.people), 'people: tam ədəd ≥ 0')
const date = /^(\d{4})-(\d{2})-(\d{2})$/.exec(stats.updated ?? '')
const day = date && new Date(Date.UTC(+date[1], +date[2] - 1, +date[3]))
const real = day && day.toISOString().slice(0, 10) === stats.updated
check(real && day.getTime() <= Date.now() + 36 * 3600e3, `updated "${stats.updated}": YYYY-MM-DD, real tarix, gələcəkdə deyil`)

// 2. /icma/-in sayğac forması (src/data/community-stats.js, sayt komandasının faylı) ilə eyni. Fayl Node-da
// yüklənmirsə (məsələn brauzerə aid kod alsa) forma yoxlanmır, yalnız xəbərdarlıq: onların dəyişikliyini dayandırmasın.
let communityStats = null
try {
  ({ communityStats } = await import('../src/data/community-stats.js'))
} catch (err) {
  console.log(`⚠ src/data/community-stats.js Node-da yüklənmədi, forma yoxlanmadı: ${err.message}`)
}
if (communityStats) {
  check(keysAre(communityStats, COMMUNITY_KEYS) && COMMUNITY_KEYS.every((k) => keysAre(communityStats[k], ['value', 'target'])),
    'community-stats.js ilə eyni forma: {qeyd, rey, test} × {value, target}')
}

// 3. Manifestlərlə eyni: yenidən hesablanan fayl (dəyərlər və tarix fayldan) dəyişməməlidir
const rebuilt = buildSiteStats({ previous: stats })
check(JSON.stringify(rebuilt) === JSON.stringify(stats), 'manifestlərdən yenidən hesablanan ilə eyni (açar sırası da)')
const vocab = recognizerVocabulary()
const avatar = avatarSigns()
const targets = communityTargets()
check(stats.vocabulary.words === vocab.words && stats.vocabulary.goal === VOCAB_GOAL,
  `lüğət ${stats.vocabulary.words}/${stats.vocabulary.goal} (söz modeli ${vocab.wordModel}, cümlə modeli ${vocab.sentenceModel}, ikisində də ${vocab.words})`)
check(stats.avatar_signs.signs === avatar.signs && stats.avatar_signs.goal === AVATAR_GOAL,
  `avatar ${stats.avatar_signs.signs}/${stats.avatar_signs.goal} (${avatar.second}-i ikinci işarə)`)
check(COMMUNITY_KEYS.every((k) => stats.community[k].target === targets[k]),
  `hədəflər: qeyd ${targets.qeyd} (${targets.signPrompts} tapşırıq × 3), rey ${targets.rey}, test ${targets.test} (set C)`)
const words = fs.readdirSync(path.join(ROOT, 'public/tercume/words')).filter((f) => f.endsWith('.json') && f !== 'index.json')
check(words.length === avatar.signs, `avatarın işarə faylları: ${words.length} = indeksdəki ${avatar.signs}`)

// 4. Qurucunun özü: qəbul hesabatı dəyərləri yazır, rəqəm dəyişəndə tarix yenilənir, səhv hesabat dayanır
const fed = buildSiteStats({ previous: stats, intake: readIntake({ qeyd: 7, rey: 3, test: 1, people: 2 }), date: '2031-01-02' })
check(fed.community.qeyd.value === 7 && fed.community.rey.value === 3 && fed.community.test.value === 1 && fed.people === 2 &&
  fed.community.qeyd.target === targets.qeyd && fed.updated === '2031-01-02', 'qəbul hesabatı sayğacları yazır, tarix yenilənir')
check(JSON.stringify(withoutDate(buildSiteStats({ previous: fed, date: '2031-02-03' }))) === JSON.stringify(withoutDate(fed)) &&
  buildSiteStats({ previous: fed, date: '2031-02-03' }).updated === '2031-01-02', 'hesabatsız təkrar: dəyərlər və tarix qalır')
let threw = 0
for (const bad of [{ qeyd: -1, rey: 0, test: 0, people: 0 }, { qeyd: 1.5, rey: 0, test: 0, people: 0 }, { qeyd: 1, rey: 0, test: 0 }]) {
  try { readIntake(bad) } catch { threw++ }
}
check(threw === 3, 'səhv qəbul hesabatı (mənfi, kəsr, açar yoxdur) qəbul olunmur')

console.log(fails ? `\n${fails} yoxlama keçmədi (köhnəlibsə: node tools/build_site_stats.mjs)` : '\nhamısı keçdi')
process.exit(fails ? 1 : 0)
