/**
 * public/stats.json: saytın göstərə biləcəyi saylar (docs/SITE_NUMBERS.md, E47). /icma/ kartlarının sayğacları
 * (src/data/community-stats.js-in forması) və lüğətin, avatarın sayları buradan gəlir.
 *
 *   vocabulary.words    tanıyıcının bildiyi sözlər: söz modelinin və cümlə modelinin İKİSİNİN də bildiyi sözlər,
 *                       eyni işarənin formaları sign_merge.json ilə birləşmiş (bugün 802; 101-i Slovo-dan, E28, E29)
 *   avatar_signs.signs  public/tercume/words/index.json-dakı işarələr (bugün 3 552: AzSLD 786, JestDili.az 2 766)
 *   community.*.target  qeyd: /qeyd/-in tək işarə tapşırıqları (işarə, hərf, hərf-hərf ad) × 3 nəfər;
 *                       rey: 550 (planın sayı); test: set C-nin cümlələri (/qeyd/-in "sentence" tapşırıqları)
 *   community.*.value,  qəbul hesabatından (sessiya 22, --intake); hesabat verilməyəndə public/stats.json-da olan
 *   people              dəyərlər saxlanır, fayl yoxdursa 0
 *
 * "updated": rəqəmlər dəyişməyibsə əvvəlki tarix qalır (təkrar işlətmək fərq yaratmır), dəyişibsə bugünkü
 * (yerli) tarix və ya --date. Sxem ROUND3.md-dəkidir; tools/verify_site_stats.mjs faylı yenidən hesablayıb yoxlayır.
 *
 * İşlətmə: node tools/build_site_stats.mjs [--intake <hesabat.json>] [--date YYYY-MM-DD] [--out <fayl>]
 * Qəbul hesabatı: {"qeyd": N, "rey": N, "test": N, "people": N} (tam ədədlər, ≥ 0).
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

// Hədəflər: docs/ROADMAP.md §5 (lüğət: 1-ci mərhələ, avatar: 2-ci mərhələ), D4 (hər işarə ən azı 3 nəfərdən)
export const VOCAB_GOAL = 1000
export const AVATAR_GOAL = 4000
export const REY_TARGET = 550
export const PEOPLE_PER_SIGN = 3
const SIGN_KINDS = new Set(['sign', 'letter', 'spell'])
export const COMMUNITY_KEYS = ['qeyd', 'rey', 'test']

const readJson = (root, rel) => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'))

/** Modelin etiketləri → sözlər (yazılış düzəlişi, sonra eyni işarənin birləşməsi), boş və naməlum etiketsiz. */
function modelWords(manifest, merge) {
  const skip = new Set([manifest.blank_label, manifest.unknown_label].filter(Boolean))
  const norm = (label) => {
    const spelled = merge.spelling?.[label] ?? label
    return merge.merge?.[spelled] ?? spelled
  }
  return new Set(manifest.labels.filter((l) => !skip.has(l)).map(norm))
}

/** Tanıyıcının lüğəti: iki modelin ortaq sözləri (biri yeni söz öyrənsə də, o biri bilməyənə qədər sayılmır). */
export function recognizerVocabulary(root = ROOT) {
  const merge = readJson(root, 'public/tercume/assets/sign_merge.json')
  const word = modelWords(readJson(root, 'public/tercume/assets/word_model/manifest.json'), merge)
  const sentence = modelWords(readJson(root, 'public/tercume/assets/cont_model/manifest.json'), merge)
  const both = [...word].filter((w) => sentence.has(w))
  return { words: both.length, wordModel: word.size, sentenceModel: sentence.size }
}

/** Avatarın işarələri: lüğət indeksinin bütün girişləri (ikinci işarələr, "lookup": false, də daxil). */
export function avatarSigns(root = ROOT) {
  const index = readJson(root, 'public/tercume/words/index.json')
  if (index.count !== index.words.length) {
    throw new Error(`words/index.json: count ${index.count}, girişlər ${index.words.length}`)
  }
  const second = index.words.filter((w) => w.lookup === false).length
  return { signs: index.words.length, second }
}

/** /icma/ sayğaclarının hədəfləri /qeyd/-in tapşırıq siyahısından. */
export function communityTargets(root = ROOT) {
  const { prompts } = readJson(root, 'public/qeyd/prompts.json')
  const signPrompts = prompts.filter((p) => SIGN_KINDS.has(p.kind)).length
  const sentencePrompts = prompts.filter((p) => p.kind === 'sentence').length
  return {
    qeyd: signPrompts * PEOPLE_PER_SIGN,
    rey: REY_TARGET,
    test: sentencePrompts,
    signPrompts,
    sentencePrompts,
  }
}

const isCount = (x) => Number.isInteger(x) && x >= 0

/** Qəbul hesabatını yoxla: {qeyd, rey, test, people}, hamısı tam ədəd ≥ 0. */
export function readIntake(report) {
  const keys = [...COMMUNITY_KEYS, 'people']
  for (const k of keys) {
    if (!isCount(report?.[k])) throw new Error(`qəbul hesabatı: "${k}" tam ədəd (≥ 0) olmalıdır, ${JSON.stringify(report?.[k])} gəldi`)
  }
  return Object.fromEntries(keys.map((k) => [k, report[k]]))
}

const todayLocal = () => {
  const d = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/**
 * stats.json-un məzmunu. previous: əvvəlki fayl (dəyərlər və tarix ondan saxlanır), intake: qəbul hesabatı
 * (readIntake-in forması), date: rəqəmlər dəyişəndə yazılacaq tarix.
 */
export function buildSiteStats({ root = ROOT, previous = null, intake = null, date = todayLocal() } = {}) {
  const vocab = recognizerVocabulary(root)
  const avatar = avatarSigns(root)
  const targets = communityTargets(root)
  const counts = intake ?? {
    qeyd: previous?.community?.qeyd?.value ?? 0,
    rey: previous?.community?.rey?.value ?? 0,
    test: previous?.community?.test?.value ?? 0,
    people: previous?.people ?? 0,
  }
  const body = {
    vocabulary: { words: vocab.words, goal: VOCAB_GOAL },
    avatar_signs: { signs: avatar.signs, goal: AVATAR_GOAL },
    community: Object.fromEntries(COMMUNITY_KEYS.map((k) => [k, { value: counts[k], target: targets[k] }])),
    people: counts.people,
  }
  const same = previous && JSON.stringify(withoutDate(previous)) === JSON.stringify(body)
  return { updated: same ? previous.updated : date, ...body }
}

export const withoutDate = ({ updated, ...rest }) => rest

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  const args = process.argv.slice(2)
  const opt = (name) => {
    const i = args.indexOf(name)
    return i >= 0 ? args[i + 1] : undefined
  }
  const out = path.resolve(opt('--out') ?? path.join(ROOT, 'public/stats.json'))
  const date = opt('--date') ?? todayLocal()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`--date YYYY-MM-DD olmalıdır: ${date}`)
  const previous = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null
  const intakePath = opt('--intake')
  const intake = intakePath ? readIntake(JSON.parse(fs.readFileSync(intakePath, 'utf8'))) : null
  const stats = buildSiteStats({ previous, intake, date })
  fs.writeFileSync(out, JSON.stringify(stats, null, 2) + '\n')
  const vocab = recognizerVocabulary()
  const avatar = avatarSigns()
  const t = communityTargets()
  console.log(`${path.relative(ROOT, out).split(path.sep).join('/')}: updated ${stats.updated}`)
  console.log(`  lüğət ${stats.vocabulary.words} söz (söz modeli ${vocab.wordModel}, cümlə modeli ${vocab.sentenceModel})`)
  console.log(`  avatar ${stats.avatar_signs.signs} işarə (${avatar.second}-i ikinci işarə, mətndən seçilmir)`)
  console.log(`  icma: qeyd ${stats.community.qeyd.value}/${stats.community.qeyd.target} (${t.signPrompts} tapşırıq × ${PEOPLE_PER_SIGN}), ` +
    `rey ${stats.community.rey.value}/${stats.community.rey.target}, test ${stats.community.test.value}/${stats.community.test.target}, ` +
    `iştirakçı ${stats.people}${intake ? ' (qəbul hesabatından)' : ''}`)
}
