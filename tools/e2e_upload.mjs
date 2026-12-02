/**
 * /qeyd/ və /rey/-in brauzer sınağı (Puppeteer, saxta kamera): göndərmə söndürülmüş build-də heç nə dəyişməyib,
 * açıq build-də isə yerli servislə hər şey işləyir. CI-də işləmir (Chrome və kamera faylı lazımdır), əl ilə:
 *
 *   npx vite build --outDir /tmp/dist-off
 *   VITE_UPLOAD_API=http://localhost:8787 npx vite build --outDir /tmp/dist-on
 *   (cd server && PORT=8787 DB=memory STORE=local BOT_CHECK=off LOCAL_STORE_DIR=/tmp/bucket node src/index.js)
 *   node tools/e2e_upload.mjs --dist /tmp/dist-off [--camera signer.y4m] [--chrome /usr/bin/google-chrome]
 *   node tools/e2e_upload.mjs --dist /tmp/dist-on --api http://localhost:8787 --bucket /tmp/bucket
 *
 * --camera: Chrome-un saxta kamerası üçün .y4m (məsələn, ffmpeg ilə işarə videosundan); verilməsə, Chrome-un öz
 * test şəkli işlədilir (orada insan yoxdur, nöqtələr boş olur, axın yenə də sınanır). Video istifadəçi verisi deyil.
 */
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'

const arg = (name, d) => {
  const i = process.argv.indexOf(`--${name}`)
  return i > 0 ? process.argv[i + 1] : d
}
const DIST = path.resolve(arg('dist', 'dist'))
const API = arg('api', '')
const BUCKET = arg('bucket', '')
const CAMERA = arg('camera', '')
const CHROME = arg('chrome', fs.existsSync('/bin/google-chrome') ? '/bin/google-chrome' : undefined)
const PORT = Number(arg('port', 4199))
const ROOT = path.dirname(path.dirname(new URL(import.meta.url).pathname))
const ORIGIN = `http://localhost:${PORT}`
const puppeteer = createRequire(path.join(ROOT, 'package.json'))('puppeteer')

let fails = 0
const check = (ok, msg) => {
  console.log(`${ok ? '✓' : '✗'} ${msg}`)
  if (!ok) fails++
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/* ── ZIP oxumaq (STORE və DEFLATE) ── */
function unzip(buf) {
  const out = {}
  let o = 0
  while (buf.readUInt32LE(o) === 0x04034b50) {
    const method = buf.readUInt16LE(o + 8), csize = buf.readUInt32LE(o + 18)
    const nlen = buf.readUInt16LE(o + 26), xlen = buf.readUInt16LE(o + 28)
    const name = buf.subarray(o + 30, o + 30 + nlen).toString()
    const raw = buf.subarray(o + 30 + nlen + xlen, o + 30 + nlen + xlen + csize)
    out[name] = method === 8 ? zlib.inflateRawSync(raw) : raw
    o += 30 + nlen + xlen + csize
  }
  return out
}
const walk = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])) : [])

/* ── server: vite preview ── */
const preview = spawn(process.execPath, [path.join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--outDir', DIST, '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] })
const kill = () => { try { preview.kill() } catch { /* artıq dayanıb */ } }
process.on('exit', kill)
await new Promise((resolve, reject) => {
  preview.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) resolve() })
  preview.on('exit', (c) => reject(new Error(`vite preview dayandı (${c})`)))
})

const DL = fs.mkdtempSync(path.join(os.tmpdir(), 'chevir-e2e-'))
const browser = await puppeteer.launch({
  headless: true, executablePath: CHROME,
  args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required',
    ...(CAMERA ? [`--use-file-for-fake-video-capture=${path.resolve(CAMERA)}`] : [])],
})

async function newPage() {
  const page = await browser.newPage()
  const requests = []
  page.on('request', (r) => requests.push({ url: r.url(), method: r.method() }))
  page.on('pageerror', (e) => console.log('[page error]', e.message))
  page.on('dialog', (d) => d.accept())
  const cdp = await page.createCDPSession()
  await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: DL })
  return { page, requests }
}
const foreign = (requests) => requests.filter((r) => !r.url.startsWith(ORIGIN) && !r.url.startsWith('data:') && !r.url.startsWith('blob:'))
const apiCalls = (requests) => requests.filter((r) => API && r.url.startsWith(API))
const text = (page, sel) => page.$eval(sel, (e) => e.textContent.trim()).catch(() => null)
async function waitText(page, sel, re, timeout = 180000) {
  try {
    await page.waitForFunction((s, src) => new RegExp(src).test(document.querySelector(s)?.textContent ?? ''), { timeout, polling: 250 }, sel, re.source)
    return true
  } catch {
    return false
  }
}
async function newDownload(before, ext, timeout = 20000) {
  const t0 = Date.now()
  while (Date.now() - t0 < timeout) {
    const f = fs.readdirSync(DL).find((x) => x.endsWith(ext) && !before.includes(x))
    if (f) { await sleep(300); return path.join(DL, f) }
    await sleep(200)
  }
  return null
}

/* ── /qeyd/ ── */
async function startCamera(page) {
  await page.click('#btn-cam')
  await page.waitForFunction(() => !document.querySelector('#btn-rec').disabled, { timeout: 180000 })
}
// Yaz/Dayandır eyni düymədir: yoxlama və klik səhifənin içində bir addımda olur ki, səhifə yazını özü dayandırıbsa
// (tapşırığın ən uzun müddəti; yavaş maşında kadrlar saniyələrlə çəkir) ikinci klik yeni yazı başlatmasın
const clipCount = (page) => page.$eval('#store-info', (e) => Number.parseInt(e.textContent, 10) || 0).catch(() => 0)
async function record(page, ms = 2500) {
  const n0 = await clipCount(page)
  await page.evaluate(() => { const b = document.querySelector('#btn-rec'); if (!b.classList.contains('is-rec')) b.click() })
  await page.waitForSelector('#rec-badge:not([hidden])', { timeout: 120000 })
  await sleep(ms)
  await page.evaluate(() => { const b = document.querySelector('#btn-rec'); if (b.classList.contains('is-rec')) b.click() })
  await page.waitForFunction((n) => (Number.parseInt(document.querySelector('#store-info').textContent, 10) || 0) > n, { timeout: 120000 }, n0)
}
const setCode = (page, sel, code) => page.$eval(sel, (e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })) }, code)
const sendCard = (page) => page.evaluate(() => {
  const h = [...document.querySelectorAll('.card h2')].find((x) => /göndərmək/i.test(x.textContent))
  const card = h?.closest('.card')
  return card ? {
    count: card.querySelector('[data-count]').textContent, status: card.querySelector('[data-status]').textContent,
    button: card.querySelector('[data-send]').textContent, code: card.querySelector('[data-token]')?.textContent ?? null,
  } : null
})
const clickInCard = (page, sel) => page.evaluate((s) => {
  const h = [...document.querySelectorAll('.card h2')].find((x) => /göndərmək/i.test(x.textContent))
  h.closest('.card').querySelector(s).click()
}, sel)

async function qeydOff() {
  const { page, requests } = await newPage()
  await page.goto(`${ORIGIN}/qeyd/`, { waitUntil: 'networkidle0' })
  const consent = await text(page, '#consent-text')
  check(/Yazılar yalnız bu cihazda qalır/.test(consent), 'qeyd (off): pop-up shows consent v1')
  check(!(await page.$('#send-video')), 'qeyd (off): no "send video" tick')
  await setCode(page, '#code', 'E2E1')
  await page.click('#agree')
  await page.click('#btn-consent')
  await page.waitForSelector('#rec:not([hidden])')
  check(!(await sendCard(page)), 'qeyd (off): no send card')
  check((await text(page, '#btn-clear')) === 'Endirilmişləri cihazdan sil', 'qeyd (off): clear button unchanged')
  await startCamera(page)
  await record(page)
  const before = fs.readdirSync(DL)
  await page.click('#btn-export-new')
  const zipFile = await newDownload(before, '.zip')
  const files = zipFile ? unzip(fs.readFileSync(zipFile)) : {}
  const names = Object.keys(files).sort()
  check(names[0] === 'clips/n01_t1.json' && names.includes('consent.json'), `qeyd (off): ZIP has ${names.join(', ')}`)
  const c = JSON.parse(files['consent.json'] ?? '{}')
  check(c.version === 1 && Object.keys(c).join() === 'code,version,text,video,at', 'qeyd (off): consent.json is v1 with the same fields')
  const j = JSON.parse(files['clips/n01_t1.json'] ?? '{}')
  check(j.format === 'chevir-qeyd-1' && j.T > 0, `qeyd (off): points file chevir-qeyd-1, ${j.T} frames`)
  check(foreign(requests).length === 0, `qeyd (off): no request leaves the site (${foreign(requests).length})`)
  await page.close()
}

async function qeydOn() {
  const { page, requests } = await newPage()
  await page.goto(`${ORIGIN}/qeyd/`, { waitUntil: 'networkidle0' })
  const consent = await text(page, '#consent-text')
  check(/Google Cloud/.test(consent) && /Göndər/.test(consent), 'qeyd (on): pop-up shows consent v2')
  check(await page.$eval('#send-video', (e) => !e.checked), 'qeyd (on): "send video" tick, off by default')
  check(/18 yaşım/.test(await page.$eval('#agree', (e) => e.parentElement.textContent)), 'qeyd (on): agree label includes the age')
  await setCode(page, '#code', 'E2E2')
  await page.click('#agree')
  await page.click('#btn-consent')
  await page.waitForSelector('#rec:not([hidden])')
  let card = await sendCard(page)
  check(card && /^0 \/ 0/.test(card.count) && card.button === 'Göndər', `qeyd (on): send card "${card?.count}", "${card?.button}"`)
  check((await text(page, '#btn-clear')) === 'Endirilmiş və göndərilmişləri cihazdan sil', 'qeyd (on): clear button covers sent recordings')
  await startCamera(page)
  await record(page)
  card = await sendCard(page)
  check(/^0 \/ 1/.test(card.count), `qeyd (on): recorded, not sent yet (${card.count})`)
  check(apiCalls(requests).length === 0, 'qeyd (on): nothing sent before "Göndər"')

  await clickInCard(page, '[data-send]')
  const sent1 = await waitText(page, '.card [data-count]', /^1 \/ 1/)
  card = await sendCard(page)
  check(sent1, `qeyd (on): first clip sent (${card.count}; ${card.status})`)
  check(/^[2-9A-HJKMNP-Z]{4}(-[2-9A-HJKMNP-Z]{4}){3}$/.test(card.code ?? ''), `qeyd (on): delete code shown once (${card.code})`)
  const calls = apiCalls(requests).map((r) => `${r.method} ${new URL(r.url).pathname.replace(/\/_local\/o\/.*/, '/_local/o/…')}`)
  check(calls.includes('POST /v1/consent') && calls.includes('POST /v1/uploads') && calls.includes('PUT /_local/o/…'), `qeyd (on): requests ${[...new Set(calls)].join(', ')}`)
  if (BUCKET) {
    const objs = walk(BUCKET).filter((f) => f.includes(`${path.sep}E2E2${path.sep}`))
    const zips = objs.filter((f) => f.endsWith('.zip'))
    check(zips.length === 1 && !objs.some((f) => /\.(webm|mp4)$/.test(f)), `qeyd (on): bucket has 1 ZIP, no video (${objs.map((f) => path.relative(BUCKET, f)).join(', ')})`)
    if (zips[0]) {
      const files = unzip(fs.readFileSync(zips[0]))
      const c = JSON.parse(files['consent.json'])
      check(c.version === 'qeyd-2' && c.sendVideo === false, 'qeyd (on): uploaded consent.json is qeyd-2, video not agreed')
      const j = JSON.parse(files['clips/n01_t1.json'])
      check(j.format === 'chevir-qeyd-1' && j.T > 0, `qeyd (on): uploaded points file chevir-qeyd-1, ${j.T} frames (deflated ZIP ${fs.statSync(zips[0]).size} B)`)
    }
  }
  await clickInCard(page, '[data-ok]')
  check(!(await sendCard(page)).code, 'qeyd (on): delete code hidden after "Saxladım"')

  await record(page)
  check(await waitText(page, '.card [data-count]', /^2 \/ 2/), 'qeyd (on): next clip sent automatically')

  await clickInCard(page, '[data-send]')     // Dayandır
  await record(page)
  card = await sendCard(page)
  check(/^2 \/ 3/.test(card.count) && card.button === 'Göndər', `qeyd (on): stopped, new clip stays (${card.count})`)

  await page.setOfflineMode(true)
  await clickInCard(page, '[data-send]')
  await sleep(1500)
  card = await sendCard(page)
  check(/^2 \/ 3/.test(card.count) && /İnternet yoxdur|alınmadı/.test(card.status), `qeyd (on): offline keeps the queue ("${card.status}")`)
  await page.setOfflineMode(false)
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  check(await waitText(page, '.card [data-count]', /^3 \/ 3/), 'qeyd (on): queue resumes when back online')

  // "Göndərdiklərimi sil": sahə boş, bu cihazdakı silmə kodu işlədilir
  await clickInCard(page, '[data-delete]')
  await page.waitForSelector('.tool-modal [data-submit]:not([disabled])')
  await page.click('.tool-modal [data-submit]')
  check(await waitText(page, '.card [data-status]', /Silindi: 3 yazı/), `qeyd (on): delete removes everything (${(await sendCard(page)).status})`)
  card = await sendCard(page)
  check(/^0 \/ 3/.test(card.count) && card.button === 'Göndər', `qeyd (on): after delete ${card.count}, sending stopped`)
  if (BUCKET) check(walk(BUCKET).filter((f) => f.includes(`${path.sep}E2E2${path.sep}`)).length === 0, 'qeyd (on): bucket objects deleted')
  await page.close()
}

async function handoffOn() {
  const { page } = await newPage()
  await page.goto(`${ORIGIN}/?start=qeyd`, { waitUntil: 'networkidle0' })
  await page.waitForSelector('.start-modal-root #code')
  check(!(await page.$('.start-modal-root #send-video')), 'hand-off: other pages keep the v1 pop-up (website person\'s files untouched)')
  await setCode(page, '.start-modal-root #code', 'E2E3')
  await page.click('.start-modal-root #agree')
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.click('.start-modal-root #btn-consent')])
  await page.waitForSelector('#rec:not([hidden])')
  check(true, 'hand-off: /qeyd/ starts without its own pop-up')
  await startCamera(page)
  await record(page)
  await clickInCard(page, '[data-send]')
  const dialog = await page.waitForSelector('.tool-modal [data-agree]', { timeout: 5000 }).catch(() => null)
  check(Boolean(dialog) && /Google Cloud/.test(await text(page, '.tool-modal [data-text]')), 'hand-off: "Göndər" asks for consent v2 first')
  await page.click('.tool-modal [data-send-video]')
  await page.click('.tool-modal [data-agree]')
  await page.click('.tool-modal [data-submit]')
  check(await waitText(page, '.card [data-count]', /^1 \/ 1/), 'hand-off: sent after consent')
  if (BUCKET) {
    const objs = walk(BUCKET).filter((f) => f.includes(`${path.sep}E2E3${path.sep}`))
    check(objs.some((f) => f.endsWith('.zip')) && objs.some((f) => /\.(webm|mp4)$/.test(f)), `hand-off: ZIP and video in the bucket (${objs.length} objects)`)
  }
  await page.close()
}

/* ── /rey/ ── */
async function answerFirst(page, word) {
  await page.waitForSelector('#review:not([hidden])')
  await page.$eval('#answer', (e, w) => { e.value = w }, word)
  await page.click('#btn-reveal').catch(() => {})
  await page.$$eval('input[name="comprehension"][value="4"], input[name="naturalness"][value="3"]', (xs) => xs.forEach((x) => { x.checked = true }))
  await page.click('#btn-next')
}

async function rey(on) {
  const { page, requests } = await newPage()
  await page.goto(`${ORIGIN}/rey/`, { waitUntil: 'networkidle0' })
  await setCode(page, '#code', on ? 'R2E' : 'R1E')
  await page.click('#btn-begin')
  await page.waitForSelector('#review:not([hidden])')
  const sendBtn = () => page.evaluate(() => [...document.querySelector('#btn-export').parentElement.querySelectorAll('button')].map((b) => b.textContent))
  if (!on) check((await sendBtn()).join() === 'CSV endir', 'rey (off): only "CSV endir"')
  else check((await sendBtn()).join() === 'CSV endir,Göndər', 'rey (on): "Göndər" next to "CSV endir"')
  await page.click('#btn-prev').catch(() => {})
  await page.evaluate(() => document.querySelector('#items button[data-k="0"]').click())
  await answerFirst(page, 'salam')
  const before = fs.readdirSync(DL)
  await page.click('#btn-export')
  const csvFile = await newDownload(before, '.csv')
  const lines = csvFile ? fs.readFileSync(csvFile, 'utf8').replace(/^﻿/, '').trim().split(/\r\n/) : []
  check(lines[0] === 'release,reviewer,item,direction,source,text,signs,answer,comprehension,naturalness,adequacy,fluency,correction,comment,plays,seconds,saved' && lines.length === 2,
    `rey (${on ? 'on' : 'off'}): CSV header and 1 row`)
  if (!on) {
    check(foreign(requests).length === 0, 'rey (off): no request leaves the site')
    return page.close()
  }
  const statusSel = '#btn-export'
  const status = () => page.evaluate((s) => document.querySelector(s).parentElement.nextElementSibling.textContent, statusSel)
  check(/^0 \/ 1 cavab/.test(await status()) && apiCalls(requests).length === 0, `rey (on): nothing sent yet (${await status()})`)
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent === 'Göndər').click())
  await page.waitForSelector('.tool-modal [data-agree]')
  await page.click('.tool-modal [data-agree]')
  await page.click('.tool-modal [data-submit]')
  const ok = await page.waitForFunction((s) => /^1 \/ 1 cavab/.test(document.querySelector(s).parentElement.nextElementSibling.textContent), { timeout: 20000 }, statusSel).then(() => true, () => false)
  check(ok, `rey (on): answer sent (${await status()})`)
  const body = requests.length
  // cavabı dəyiş: "Saxla" ilə avtomatik yenidən göndərilir
  await page.evaluate(() => document.querySelector('#items button[data-k="0"]').click())
  await answerFirst(page, 'salam, necəsən')
  await sleep(3500)
  const resent = apiCalls(requests.slice(body)).filter((r) => r.url.endsWith('/v1/reviews')).length
  check(resent === 1 && /^1 \/ 1 cavab/.test(await status()), `rey (on): changed answer re-sent automatically (${resent} request)`)
  await page.close()
}

try {
  if (!API) {
    await qeydOff()
    await rey(false)
  } else {
    await qeydOn()
    await rey(true)
    await handoffOn()
  }
} catch (err) {
  console.log(err)
  fails++
} finally {
  await browser.close()
  kill()
  fs.rmSync(DL, { recursive: true, force: true })
}
console.log(fails ? `\n${fails} check(s) failed` : '\nall checks passed')
process.exit(fails ? 1 : 0)
