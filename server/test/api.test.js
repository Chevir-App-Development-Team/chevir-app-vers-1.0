// Yükləmə servisinin API sınağı: razılıq, imzalı URL ilə yükləmə, hədlər, rəylər və silmə.
//   node --test server/test/api.test.js              — yaddaş bazası (CI-də tools/verify_upload.mjs bunu işlədir)
//   FIRESTORE_EMULATOR_HOST=127.0.0.1:8085 node --test server/test/api.test.js   — eyni sınaqlar Firestore emulyatorunda da
// Yerli saxta bucket (store/local.js) GCS V4 imzalı URL-in yoxlamalarını təqlid edir.
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { createApp } from '../src/app.js'
import { loadConfig } from '../src/config.js'
import { createMemoryDb } from '../src/db/memory.js'
import { createLocalStore } from '../src/store/local.js'

const EMU = process.env.FIRESTORE_EMULATOR_HOST
const PROJECT = 'demo-chevir-test'
const ORIGIN = 'http://localhost:5173'
const GOOD_BOT = 'good-bot-token-0123456789'
const sha = (b) => createHash('sha256').update(b).digest('hex')

const backends = [['memory', async () => createMemoryDb()]]
if (EMU) {
  backends.push(['firestore emulator', async () => {
    // Hər qaçışdan əvvəl emulyatorun bu layihədəki sənədlərini sil
    await fetch(`http://${EMU}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' })
    const { createFirestoreDb } = await import('../src/db/firestore.js')
    return createFirestoreDb({ projectId: PROJECT, databaseId: '(default)' })
  }])
}

function request(base, method, pathname, { headers = {}, body } = {}) {
  const url = new URL(pathname, base)
  const data = body === undefined ? undefined : Buffer.isBuffer(body) ? body : Buffer.from(JSON.stringify(body))
  return new Promise((resolve, reject) => {
    const req = http.request(url, {
      method,
      headers: {
        ...(data && !Buffer.isBuffer(body) ? { 'Content-Type': 'application/json' } : {}),
        ...(data ? { 'Content-Length': data.length } : {}),
        ...headers,
      },
    }, (res) => {
      const chunks = []
      res.on('data', (c) => chunks.push(c))
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString()
        let json = null
        try { json = text ? JSON.parse(text) : null } catch { json = text }
        resolve({ status: res.statusCode, body: json, headers: res.headers })
      })
    })
    req.on('error', reject)
    if (data) req.write(data)
    req.end()
  })
}

async function startServer(makeDb, { limits = {} } = {}) {
  let handler
  const server = http.createServer((req, res) => handler(req, res))
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  const base = `http://127.0.0.1:${server.address().port}`
  const dir = await mkdtemp(path.join(os.tmpdir(), 'chevir-bucket-'))
  const clock = { ms: Date.parse('2026-12-03T10:00:00.000Z') }
  const config = loadConfig({ DB: 'memory', STORE: 'local', BOT_CHECK: 'off', PUBLIC_URL: base })
  Object.assign(config.limits, limits)
  const db = await makeDb()
  const store = createLocalStore({ dir, publicUrl: base, now: () => clock.ms })
  const bot = { kind: 'test', verify: async (token) => (token === GOOD_BOT ? { ok: true } : { ok: false, reason: 'invalid' }) }
  handler = createApp({ config, db, store, bot, now: () => new Date(clock.ms), log: () => {} })
  const api = (pathname, body, opts = {}) => request(base, opts.method ?? 'POST', pathname, {
    headers: { Origin: ORIGIN, ...opts.headers }, body,
  })
  return {
    base, db, store, clock, api, dir,
    close: async () => {
      await new Promise((r) => server.close(r))
      await db.close?.()
      await rm(dir, { recursive: true, force: true })
    },
  }
}

// Brauzerin etdiyi kimi: serverin verdiyi başlıqlarla birbaşa "bucket"-ə PUT
const put = (s, signed, data, extra = {}) => {
  const u = new URL(signed.url)
  return request(`${u.protocol}//${u.host}`, signed.method, u.pathname + u.search, {
    headers: { ...signed.headers, Origin: ORIGIN, ...extra }, body: data,
  })
}

const consentBody = (over = {}) => ({
  code: 'P01', version: 'qeyd-2', has_video_consent: false, created: '2026-12-03T09:59:00.000Z', lang: 'az',
  app: 'test', bot_token: GOOD_BOT, ...over,
})

const clipBody = (cid, zip, over = {}) => ({
  contributor: cid, code: 'P01', kind: 'clip', prompt_id: 'n01', take: 1, recorded: '2026-12-03T10:00:00.123Z',
  consent_version: 'qeyd-2', duration_ms: 3100, bytes: zip.length, sha256: sha(zip), has_video: false, ...over,
})

const reviewRows = (code, over = {}) => [
  {
    release: '2026-11-09 cc1612c', reviewer: code, item: 't01', direction: 't2s', source: 'set-d', text: 'Salam.',
    signs: '', answer: 'salam', comprehension: 5, naturalness: 4, adequacy: null, fluency: null, correction: '',
    comment: '', plays: 2, seconds: 31, saved: '2026-12-03T10:05:00.000Z', ...over,
  },
  {
    release: '2026-11-09 cc1612c', reviewer: code, item: 's01', direction: 's2t', source: 'set-d', text: 'Mən evə gedirəm.',
    signs: 'MƏN EV GETMƏK', answer: '', comprehension: null, naturalness: null, adequacy: 4, fluency: 5,
    correction: '', comment: 'yaxşı', plays: 1, seconds: 20, saved: '2026-12-03T10:06:00.000Z',
  },
]

for (const [name, makeDb] of backends) {
  describe(`upload API (${name})`, () => {
    let s
    before(async () => { s = await startServer(makeDb, { limits: { dailyClips: 4 } }) })
    after(async () => { await s.close() })

    test('health and CORS', async () => {
      const h = await s.api('/v1/health', undefined, { method: 'GET' })
      assert.equal(h.status, 200)
      assert.equal(h.body.ok, true)
      assert.deepEqual(h.body.consent_versions, ['qeyd-2', 'rey-1'])
      assert.equal(h.headers['access-control-allow-origin'], ORIGIN)
      assert.equal(h.headers['cache-control'], 'no-store')

      const pre = await s.api('/v1/consent', undefined, { method: 'OPTIONS', headers: { 'Access-Control-Request-Method': 'POST' } })
      assert.equal(pre.status, 204)
      assert.match(pre.headers['access-control-allow-methods'], /POST/)

      for (const origin of ['https://chevirapp.com', 'https://chevir-site-git-main-guen.vercel.app']) {
        assert.equal((await s.api('/v1/health', undefined, { method: 'GET', headers: { Origin: origin } })).status, 200)
      }
      const evil = await s.api('/v1/health', undefined, { method: 'GET', headers: { Origin: 'https://evil.example' } })
      assert.equal(evil.status, 403)
      assert.equal(evil.headers['access-control-allow-origin'], undefined)
      // Origin-siz (brauzer olmayan) sorğu: CORS tətbiq olunmur
      assert.equal((await request(s.base, 'GET', '/v1/health')).status, 200)
      assert.equal((await s.api('/v1/nope', {})).status, 404)
      assert.equal((await s.api('/v1/consent', undefined, { method: 'GET' })).status, 405)
    })

    test('consent: validation, bot check, new key with delete code', async () => {
      assert.equal((await s.api('/v1/consent', consentBody({ code: 'Ad Soyad' }))).status, 400)
      assert.equal((await s.api('/v1/consent', consentBody({ code: '' }))).status, 400)
      const v = await s.api('/v1/consent', consentBody({ version: 'qeyd-1' }))
      assert.equal(v.status, 422)
      assert.deepEqual(v.body.accepted, ['qeyd-2', 'rey-1'])
      assert.equal((await s.api('/v1/consent', consentBody({ bot_token: 'nope' }))).status, 403)
      assert.equal((await s.api('/v1/consent', consentBody({ has_video_consent: 'yes' }))).status, 400)
      const txt = await request(s.base, 'POST', '/v1/consent', { headers: { Origin: ORIGIN, 'Content-Type': 'text/plain' }, body: Buffer.from('{}') })
      assert.equal(txt.status, 415)

      const r = await s.api('/v1/consent', consentBody({ code: 'Ə1' }))   // kodda Azərbaycan hərfi
      assert.equal(r.status, 201)
      assert.match(r.body.delete_token, /^[2-9A-HJKMNP-Z]{4}(-[2-9A-HJKMNP-Z]{4}){3}$/)
      assert.match(r.body.contributor, /^[A-Za-z0-9_-]{22}$/)
      const ctr = await s.db.get('contributors', r.body.contributor)
      assert.equal(ctr.code, 'Ə1')
      assert.equal(ctr.consent.qeyd.version, 'qeyd-2')
      assert.notEqual(ctr.delete_hash, r.body.delete_token)
      assert.ok(!JSON.stringify(ctr).includes(r.body.delete_token.replace(/-/g, '')), 'delete code is stored only as a hash')
      const logs = await s.db.where('consents', 'contributor', r.body.contributor)
      assert.equal(logs.length, 1)
      assert.equal(logs[0].data.version, 'qeyd-2')
      assert.equal(logs[0].data.agreed, '2026-12-03T09:59:00.000Z')
    })

    test('consent: same key adds /rey/ consent, delete code unchanged', async () => {
      const a = await s.api('/v1/consent', consentBody({ code: 'K1' }))
      const cid = a.body.contributor
      const b = await s.api('/v1/consent', { code: 'K1', version: 'rey-1', created: '2026-12-03T10:01:00.000Z', contributor: cid })
      assert.equal(b.status, 200)
      assert.equal(b.body.contributor, cid)
      assert.equal(b.body.delete_token, undefined)
      const ctr = await s.db.get('contributors', cid)
      assert.equal(ctr.consent.rey.version, 'rey-1')
      assert.equal(ctr.consent.qeyd.version, 'qeyd-2')
      assert.equal((await s.api('/v1/consent', { code: 'K2', version: 'rey-1', created: '2026-12-03T10:01:00.000Z', contributor: cid })).status, 409)
      assert.equal((await s.api('/v1/consent', { code: 'K1', version: 'rey-1', created: '2026-12-03T10:01:00.000Z', contributor: 'x'.repeat(22) })).status, 404)
    })

    test('uploads: consent, limits, signed PUT, retries', async () => {
      const c = await s.api('/v1/consent', consentBody())
      const cid = c.body.contributor
      const zip = Buffer.from('PK\u0003\u0004 test clip')

      assert.equal((await s.api('/v1/uploads', clipBody(cid, zip, { consent_version: 'qeyd-1' }))).status, 409)
      assert.equal((await s.api('/v1/uploads', clipBody(cid, zip, { code: 'P02' }))).status, 409)
      const noVideo = await s.api('/v1/uploads', clipBody(cid, zip, { has_video: true, video: { bytes: 10, sha256: sha('v'), type: 'video/webm' } }))
      assert.equal(noVideo.status, 403)
      assert.equal(noVideo.body.error, 'no_video_consent')
      const big = await s.api('/v1/uploads', clipBody(cid, zip, { bytes: 13 * 1024 * 1024 }))
      assert.equal(big.status, 413)
      assert.equal((await s.api('/v1/uploads', clipBody(cid, zip, { duration_ms: 60_000 }))).status, 413)
      assert.equal((await s.api('/v1/uploads', clipBody(cid, zip, { kind: 'video' }))).status, 400)
      assert.equal((await s.api('/v1/uploads', clipBody(cid, zip, { sha256: 'abc' }))).status, 400)
      assert.equal((await s.api('/v1/uploads', clipBody(cid, zip, { prompt_id: '../x' }))).status, 400)

      const r = await s.api('/v1/uploads', clipBody(cid, zip))
      assert.equal(r.status, 200)
      assert.equal(r.body.done, false)
      assert.equal(r.body.video, null)
      assert.match(r.body.upload_id, /^n01-[a-z2-7]{13}$/)
      const rec = await s.db.get('uploads', r.body.upload_id)
      assert.equal(rec.zip.path, `contrib/2026-12-03/P01/${r.body.upload_id}.zip`)
      assert.equal(rec.status, 'new')
      assert.equal(rec.consent_version, 'qeyd-2')
      assert.equal(rec.zip.sha256, sha(zip))

      // imzalı URL: başqa ölçü (GCS: 400 EntityTooLarge), pozulmuş imza və başqa Content-Type (403) qəbul olunmur
      assert.equal((await put(s, r.body.zip, Buffer.concat([zip, Buffer.from('x')]))).status, 400)
      assert.equal((await put(s, r.body.zip, zip, { 'x-goog-content-length-range': `${zip.length + 1},${zip.length + 1}` })).status, 403)
      assert.equal((await put(s, { ...r.body.zip, url: r.body.zip.url.replace(/sig=./, 'sig=A') }, zip)).status, 403)
      assert.equal((await put(s, r.body.zip, zip, { 'Content-Type': 'text/html' })).status, 403)
      assert.equal(await s.store.exists(rec.zip.path), null)

      // təkrar sorğu fayl yoxdursa yeni URL verir, sayğac artmır
      const again = await s.api('/v1/uploads', clipBody(cid, zip))
      assert.equal(again.body.upload_id, r.body.upload_id)
      assert.equal(again.body.done, false)
      const ok = await put(s, again.body.zip, zip)
      assert.equal(ok.status, 200)
      assert.deepEqual(await s.store.exists(rec.zip.path), { size: zip.length })
      const done = await s.api('/v1/uploads', clipBody(cid, zip))
      assert.equal(done.body.done, true)
      assert.equal((await s.db.get('contributors', cid)).usage.clips, 1)

      // vaxtı keçmiş URL
      const late = await s.api('/v1/uploads', clipBody(cid, zip, { take: 2 }))
      s.clock.ms += 11 * 60 * 1000
      assert.equal((await put(s, late.body.zip, zip)).status, 400)
      s.clock.ms -= 11 * 60 * 1000
    })

    test('uploads: video only with video consent, separate object', async () => {
      const c = await s.api('/v1/consent', consentBody({ code: 'V1', has_video_consent: true }))
      const cid = c.body.contributor
      const zip = Buffer.from('PK zip with points')
      const webm = Buffer.alloc(2048, 7)
      const body = clipBody(cid, zip, { code: 'V1', has_video: true, video: { bytes: webm.length, sha256: sha(webm), type: 'video/webm' } })
      assert.equal((await s.api('/v1/uploads', { ...body, video: { ...body.video, type: 'video/avi' } })).status, 400)
      assert.equal((await s.api('/v1/uploads', { ...body, video: { ...body.video, bytes: 21 * 1024 * 1024 } })).status, 413)
      const r = await s.api('/v1/uploads', body)
      assert.equal(r.status, 200)
      assert.ok(r.body.zip && r.body.video)
      assert.equal(r.body.video.headers['Content-Type'], 'video/webm')
      assert.equal((await put(s, r.body.zip, zip)).status, 200)
      // yalnız ZIP çatıb: təkrar sorğu yalnız videonu istəyir
      const half = await s.api('/v1/uploads', body)
      assert.equal(half.body.zip, null)
      assert.ok(half.body.video)
      assert.equal((await put(s, half.body.video, webm)).status, 200)
      const rec = await s.db.get('uploads', r.body.upload_id)
      assert.equal(rec.video.path, `contrib/2026-12-03/V1/${r.body.upload_id}.webm`)
      assert.equal((await s.api('/v1/uploads', body)).body.done, true)
    })

    test('uploads: daily limit per contributor, resets next day', async () => {
      const c = await s.api('/v1/consent', consentBody({ code: 'D1' }))
      const cid = c.body.contributor
      const zip = Buffer.from('PK daily')
      for (let take = 1; take <= 4; take++) {
        assert.equal((await s.api('/v1/uploads', clipBody(cid, zip, { code: 'D1', take }))).status, 200)
      }
      const over = await s.api('/v1/uploads', clipBody(cid, zip, { code: 'D1', take: 5 }))
      assert.equal(over.status, 429)
      assert.equal(over.body.error, 'daily_limit')
      // eyni yazının təkrarı hədd sayılmır
      assert.equal((await s.api('/v1/uploads', clipBody(cid, zip, { code: 'D1', take: 1 }))).status, 200)
      s.clock.ms += 24 * 60 * 60 * 1000
      const next = await s.api('/v1/uploads', clipBody(cid, zip, { code: 'D1', take: 5 }))
      assert.equal(next.status, 200)
      assert.match((await s.db.get('uploads', next.body.upload_id)).zip.path, /^contrib\/2026-12-04\/D1\//)
      s.clock.ms -= 24 * 60 * 60 * 1000
    })

    test('reviews: consent, upsert by item, validation', async () => {
      const c = await s.api('/v1/consent', consentBody({ code: 'R1' }))
      const cid = c.body.contributor
      const send = (rows, over = {}) => s.api('/v1/reviews', { contributor: cid, code: 'R1', consent_version: 'rey-1', rows, ...over })
      assert.equal((await send(reviewRows('R1'))).status, 409)     // yalnız qeyd razılığı var
      await s.api('/v1/consent', { code: 'R1', version: 'rey-1', created: '2026-12-03T10:02:00.000Z', contributor: cid })

      const r = await send(reviewRows('R1'))
      assert.equal(r.status, 200)
      assert.deepEqual(r.body, { saved: 2, unchanged: 0 })
      assert.deepEqual((await send(reviewRows('R1'))).body, { saved: 0, unchanged: 2 })
      const changed = await send(reviewRows('R1', { answer: 'salam, necəsən', saved: '2026-12-03T10:09:00.000Z' }))
      assert.deepEqual(changed.body, { saved: 1, unchanged: 1 })
      const docs = await s.db.where('reviews', 'contributor', cid)
      assert.equal(docs.length, 2)
      const t01 = docs.find((d) => d.data.item === 't01').data
      assert.equal(t01.answer, 'salam, necəsən')
      assert.equal(t01.consent_version, 'rey-1')
      assert.equal(t01.status, 'new')

      assert.equal((await send(reviewRows('R1', { comprehension: 6 }))).status, 400)
      assert.equal((await send(reviewRows('R1', { reviewer: 'R2' }))).status, 400)
      assert.equal((await send(reviewRows('R1', { direction: 'x' }))).status, 400)
      assert.equal((await send(reviewRows('R1', { comment: 'x'.repeat(4001) }))).status, 400)
      assert.equal((await send([])).status, 400)
      const many = Array.from({ length: 201 }, (_, i) => ({ ...reviewRows('R1')[0], item: `t${i}` }))
      assert.equal((await send(many)).status, 413)
    })

    test('delete: wrong code, then everything under the key, other people untouched', async () => {
      // Eyni kodu seçən iki adam: biri silir, o birinin yazısı qalır
      const a = await s.api('/v1/consent', consentBody({ code: 'S1', has_video_consent: true }))
      const b = await s.api('/v1/consent', consentBody({ code: 'S1' }))
      assert.notEqual(a.body.contributor, b.body.contributor)
      const cidA = a.body.contributor, cidB = b.body.contributor
      const zip = Buffer.from('PK delete me'), webm = Buffer.alloc(100, 1)
      const upA = await s.api('/v1/uploads', clipBody(cidA, zip, {
        code: 'S1', has_video: true, video: { bytes: webm.length, sha256: sha(webm), type: 'video/webm' },
      }))
      await put(s, upA.body.zip, zip)
      await put(s, upA.body.video, webm)
      const upB = await s.api('/v1/uploads', clipBody(cidB, zip, { code: 'S1' }))
      assert.notEqual(upA.body.upload_id, upB.body.upload_id)
      await put(s, upB.body.zip, zip)
      await s.api('/v1/consent', { code: 'S1', version: 'rey-1', created: '2026-12-03T10:02:00.000Z', contributor: cidA })
      await s.api('/v1/reviews', { contributor: cidA, code: 'S1', consent_version: 'rey-1', rows: reviewRows('S1') })
      const recA = await s.db.get('uploads', upA.body.upload_id)

      assert.equal((await s.api('/v1/delete', { code: 'S1', delete_token: 'nope' })).status, 400)
      assert.equal((await s.api('/v1/delete', { code: 'S1', delete_token: 'AAAA-AAAA-AAAA-AAAA' })).status, 404)
      // düzgün silmə kodu, amma başqa kod
      assert.equal((await s.api('/v1/delete', { code: 'S2', delete_token: a.body.delete_token })).status, 404)

      // kiçik hərf və boşluqlarla yazılsa da tanınır
      const typed = a.body.delete_token.toLowerCase().replace(/-/g, ' ')
      const d = await s.api('/v1/delete', { code: 'S1', delete_token: typed })
      assert.equal(d.status, 200)
      assert.deepEqual(d.body, { deleted: { clips: 1, videos: 1, reviews: 2 }, already: false })
      assert.equal(await s.store.exists(recA.zip.path), null)
      assert.equal(await s.store.exists(recA.video.path), null)
      assert.equal((await s.db.get('uploads', upA.body.upload_id)).status, 'deleted')
      const revs = await s.db.where('reviews', 'contributor', cidA)
      assert.ok(revs.every((r) => r.data.status === 'deleted' && r.data.answer === undefined && r.data.comment === undefined))
      const cons = await s.db.where('consents', 'contributor', cidA)
      assert.ok(cons.length === 2 && cons.every((c) => c.data.withdrawn))
      assert.equal((await s.db.get('contributors', cidA)).status, 'deleted')

      // o biri adam
      assert.equal((await s.db.get('uploads', upB.body.upload_id)).status, 'new')
      assert.ok(await s.store.exists((await s.db.get('uploads', upB.body.upload_id)).zip.path))

      // silinmiş açarla yeni yükləmə və razılıq olmur; ikinci silmə zərərsizdir
      assert.equal((await s.api('/v1/uploads', clipBody(cidA, zip, { code: 'S1', take: 9 }))).status, 410)
      assert.equal((await s.api('/v1/consent', { code: 'S1', version: 'rey-1', created: '2026-12-03T10:02:00.000Z', contributor: cidA })).status, 410)
      const again = await s.api('/v1/delete', { code: 'S1', delete_token: a.body.delete_token })
      assert.deepEqual(again.body, { deleted: { clips: 0, videos: 0, reviews: 0 }, already: true })
    })
  })
}

describe('rate limits', () => {
  let s
  before(async () => { s = await startServer(async () => createMemoryDb(), { limits: { ipConsent: 3, ipDelete: 2, newContributorsPerCode: 2 } }) })
  after(async () => { await s.close() })

  test('per IP and per code', async () => {
    assert.equal((await s.api('/v1/consent', consentBody({ code: 'L1' }))).status, 201)
    assert.equal((await s.api('/v1/consent', consentBody({ code: 'L1' }))).status, 201)
    const code = await s.api('/v1/consent', consentBody({ code: 'L1' }))
    assert.equal(code.status, 429)
    assert.equal(code.body.error, 'code_limit')
    const ip = await s.api('/v1/consent', consentBody({ code: 'L2' }))
    assert.equal(ip.status, 429)
    assert.equal(ip.body.error, 'rate_limited')
    await s.api('/v1/delete', { code: 'L1', delete_token: 'AAAA-AAAA-AAAA-AAAA' })
    await s.api('/v1/delete', { code: 'L1', delete_token: 'AAAA-AAAA-AAAA-AAAA' })
    assert.equal((await s.api('/v1/delete', { code: 'L1', delete_token: 'AAAA-AAAA-AAAA-AAAA' })).status, 429)
    s.clock.ms += 61 * 60 * 1000
    assert.equal((await s.api('/v1/consent', consentBody({ code: 'L2' }))).status, 201)
  })
})

describe('config', () => {
  test('refuses to start without an explicit bot check or bucket', () => {
    assert.throws(() => loadConfig({ DB: 'memory', STORE: 'local' }), /BOT_CHECK/)
    assert.throws(() => loadConfig({ BOT_CHECK: 'off' }), /BUCKET/)
    assert.throws(() => loadConfig({ BOT_CHECK: 'recaptcha', BUCKET: 'b' }), /RECAPTCHA_SITE_KEY/)
    assert.throws(() => loadConfig({ BOT_CHECK: 'off', STORE: 'local', DB: 'memory', CONSENT_VERSIONS: 'foo' }), /CONSENT_VERSIONS/)
    const c = loadConfig({ BOT_CHECK: 'off', STORE: 'local', DB: 'memory', LIMIT_DAILY_CLIPS: '7' })
    assert.equal(c.limits.dailyClips, 7)
  })
})
