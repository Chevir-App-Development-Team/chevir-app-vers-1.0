// Chevir yükləmə servisi: /qeyd/ yazıları və /rey/ cavabları, yalnız iştirakçı özü "Göndər" basanda.
// Marşrutlar, sahələr, statuslar və Firestore sənədləri: docs/UPLOAD.md. Framework yoxdur: node:http.
//
//   GET  /v1/health    POST /v1/consent   POST /v1/uploads   POST /v1/reviews   POST /v1/delete
//
// Məxfilik: ad, e-poçt, IP və cihaz izi saxlanılmır. İştirakçını yalnız özünün seçdiyi kod və brauzerin yaratdığı
// təsadüfi açar (contributor) tanıdır; hər yükləmə və cavab razılığın versiyası ilə saxlanır.
import { HttpError, bad, code as vCode, str, int, bool, iso, sha256, obj } from './validate.js'
import { newDeleteToken, normalizeDeleteToken, deleteHash, newContributorId, newId, clipId, reviewId, utcDay } from './ids.js'
import { createRateLimiter } from './ratelimit.js'

const VIDEO_TYPES = { 'video/webm': 'webm', 'video/mp4': 'mp4' }
const CONTRIBUTOR_RE = /^[A-Za-z0-9_-]{16,40}$/
const REVIEW_TEXT_MAX = 4000

export function defaultLog(entry) {
  process.stdout.write(`${JSON.stringify({ severity: 'INFO', ...entry })}\n`)
}

async function mapLimit(items, n, fn) {
  let i = 0
  const worker = async () => { while (i < items.length) await fn(items[i++]) }
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, worker))
}

export function createApp({ config, db, store, bot, now = () => new Date(), log = defaultLog }) {
  const L = config.limits
  const hit = createRateLimiter({ now: () => now().getTime() })

  const originAllowed = (o) => config.origins.includes(o) || config.originPatterns.some((re) => re.test(o))

  // Cloud Run-da X-Forwarded-For-un SONUNCU elementi müştərinin IP-sidir (əvvəlkiləri müştəri özü yaza bilər)
  function clientIp(req) {
    if (config.trustProxy) {
      const xff = String(req.headers['x-forwarded-for'] ?? '').split(',').map((s) => s.trim()).filter(Boolean)
      if (xff.length) return xff.at(-1)
    }
    return req.socket.remoteAddress ?? '?'
  }

  function limit(req, route, n) {
    if (!hit(route, clientIp(req), n)) throw new HttpError(429, 'rate_limited', 'too many requests, try later')
  }

  async function readJson(req, max) {
    if (!String(req.headers['content-type'] ?? '').startsWith('application/json')) {
      throw new HttpError(415, 'content_type', 'expected application/json')
    }
    const declared = Number(req.headers['content-length'] ?? 0)
    if (declared > max) throw new HttpError(413, 'too_large', 'body too large')
    const chunks = []
    let size = 0
    for await (const c of req) {
      size += c.length
      if (size > max) throw new HttpError(413, 'too_large', 'body too large')
      chunks.push(c)
    }
    let body
    try {
      body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    } catch {
      throw new HttpError(400, 'invalid_json')
    }
    return obj(body, 'body')
  }

  const contributorField = (v) => str(v, 'contributor', { max: 40, re: CONTRIBUTOR_RE })

  function checkContributor(ctr, code) {
    if (!ctr) throw new HttpError(404, 'unknown_contributor', 'consent first')
    if (ctr.status !== 'active') throw new HttpError(410, 'deleted', 'contributions under this key were deleted')
    if (ctr.code !== code) throw new HttpError(409, 'code_mismatch')
  }

  function checkConsent(ctr, kind, version) {
    const c = ctr.consent?.[kind]
    if (!c || c.version !== version || !config.consentVersions.includes(version)) {
      throw new HttpError(409, 'consent_outdated', 'the consent text changed: ask again', { accepted: config.consentVersions })
    }
    return c
  }

  const usageToday = (ctr, day) => (ctr.usage?.day === day ? ctr.usage : { day, clips: 0, bytes: 0, review_rows: 0 })

  /* ── GET /v1/health ── */
  async function health() {
    return {
      body: {
        ok: true, version: config.version, consent_versions: config.consentVersions,
        limits: {
          max_zip_bytes: L.maxZipBytes, max_video_bytes: L.maxVideoBytes, max_duration_ms: L.maxDurationMs,
          max_review_rows: L.maxReviewRows,
        },
      },
    }
  }

  /* ── POST /v1/consent ── */
  async function consent(req) {
    limit(req, 'consent', L.ipConsent)
    const b = await readJson(req, 16 * 1024)
    const code = vCode(b.code)
    const version = str(b.version, 'version', { max: 20, re: /^[a-z]+-\d+$/ })
    if (!config.consentVersions.includes(version)) {
      throw new HttpError(422, 'consent_version', 'this consent version is not accepted', { accepted: config.consentVersions })
    }
    const kind = version.split('-')[0]
    const hasVideo = kind === 'qeyd' ? bool(b.has_video_consent, 'has_video_consent') : false
    const t = now()
    const record = { version, has_video_consent: hasVideo, agreed: iso(b.created, 'created'), received: t }
    const meta = {
      lang: str(b.lang, 'lang', { max: 5, re: /^[a-z]{2}$/, optional: true }),
      app: str(b.app, 'app', { max: 40, re: /^[\w.-]+$/, optional: true }),
    }
    const consentId = newId()
    const consentDoc = (cid) => ({ contributor: cid, code, kind, ...record, ...meta, withdrawn: null })

    // Bu brauzerin artıq açarı var (məsələn, eyni kodla əvvəl /qeyd/-dən göndərib): yeni razılıq ona əlavə olunur,
    // silmə kodu dəyişmir — bir silmə kodu bütün göndərdiklərini əhatə edir
    if (b.contributor !== undefined) {
      const cid = contributorField(b.contributor)
      await db.tx(async (tx) => {
        const ctr = await tx.get('contributors', cid)
        checkContributor(ctr, code)
        tx.update('contributors', cid, { [`consent.${kind}`]: record })
        tx.set('consents', consentId, consentDoc(cid))
      })
      return { body: { contributor: cid, consent_id: consentId } }
    }

    const check = await bot.verify(b.bot_token, 'consent')
    if (!check.ok) throw new HttpError(403, 'bot_check', `bot check failed: ${check.reason}`)
    const day = utcDay(t)
    const cid = newContributorId()
    const token = newDeleteToken()
    await db.tx(async (tx) => {
      const codeDoc = await tx.get('codes', `code_${code}`)
      const n = codeDoc?.day === day ? codeDoc.new_contributors : 0
      if (n >= L.newContributorsPerCode) throw new HttpError(429, 'code_limit', 'too many new keys under this code today')
      tx.set('codes', `code_${code}`, { day, new_contributors: n + 1 })
      tx.set('contributors', cid, {
        code, delete_hash: deleteHash(normalizeDeleteToken(token)), status: 'active', created: t,
        consent: { [kind]: record }, usage: { day, clips: 0, bytes: 0, review_rows: 0 }, deleted_at: null,
      })
      tx.set('consents', consentId, consentDoc(cid))
    })
    return { status: 201, body: { contributor: cid, delete_token: token, consent_id: consentId } }
  }

  /* ── POST /v1/uploads ── */
  async function uploads(req) {
    limit(req, 'uploads', L.ipUploads)
    const b = await readJson(req, 16 * 1024)
    const code = vCode(b.code)
    const cid = contributorField(b.contributor)
    if (b.kind !== 'clip') throw bad('kind', 'only "clip" is accepted')
    const promptId = str(b.prompt_id, 'prompt_id', { max: 40, re: /^[A-Za-z0-9_-]+$/ })
    const take = int(b.take, 'take', { min: 1, max: 999 })
    const recorded = iso(b.recorded, 'recorded')
    const consentVersion = str(b.consent_version, 'consent_version', { max: 20 })
    const durationMs = int(b.duration_ms, 'duration_ms', { min: 0 })
    if (durationMs > L.maxDurationMs) throw new HttpError(413, 'too_long', 'clip too long', { max: L.maxDurationMs })
    const bytes = int(b.bytes, 'bytes', { min: 1 })
    if (bytes > L.maxZipBytes) throw new HttpError(413, 'too_large', 'points file too large', { field: 'bytes', max: L.maxZipBytes })
    const hash = sha256(b.sha256, 'sha256')
    const hasVideo = bool(b.has_video, 'has_video')
    let video = null
    if (hasVideo) {
      const v = obj(b.video, 'video')
      const vb = int(v.bytes, 'video.bytes', { min: 1 })
      if (vb > L.maxVideoBytes) throw new HttpError(413, 'too_large', 'video too large', { field: 'video.bytes', max: L.maxVideoBytes })
      const type = str(v.type, 'video.type', { max: 20 })
      if (!VIDEO_TYPES[type]) throw bad('video.type', 'video/webm or video/mp4')
      video = { bytes: vb, sha256: sha256(v.sha256, 'video.sha256'), type }
    }
    const app = str(b.app, 'app', { max: 40, re: /^[\w.-]+$/, optional: true })
    const t = now()
    const id = clipId(cid, promptId, take, recorded)
    const videoAt = (base, v) => (v ? { path: `${base}.${VIDEO_TYPES[v.type]}`, ...v } : null)

    const { doc, existing } = await db.tx(async (tx) => {
      const ctr = await tx.get('contributors', cid)
      checkContributor(ctr, code)
      const c = checkConsent(ctr, 'qeyd', consentVersion)
      if (hasVideo && !c.has_video_consent) throw new HttpError(403, 'no_video_consent', 'video was not agreed to')
      const prev = await tx.get('uploads', id)
      if (prev) {
        if (prev.contributor !== cid) throw new HttpError(409, 'conflict')
        if (prev.status === 'deleted') throw new HttpError(410, 'deleted')
        return { doc: prev, existing: true }
      }
      const day = utcDay(t)
      const usage = usageToday(ctr, day)
      const total = bytes + (video?.bytes ?? 0)
      if (usage.clips + 1 > L.dailyClips || usage.bytes + total > L.dailyBytes) {
        throw new HttpError(429, 'daily_limit', 'daily limit for this contributor reached, continue tomorrow')
      }
      const base = `contrib/${day}/${code}/${id}`
      const fresh = {
        contributor: cid, code, kind: 'clip', prompt_id: promptId, take, recorded, duration_ms: durationMs,
        consent_version: consentVersion, has_video: hasVideo, zip: { path: `${base}.zip`, bytes, sha256: hash },
        video: videoAt(base, video), status: 'new', created: t, updated: t, app,
      }
      tx.set('uploads', id, fresh)
      tx.update('contributors', cid, { usage: { ...usage, clips: usage.clips + 1, bytes: usage.bytes + total } })
      return { doc: fresh, existing: false }
    })

    let rec = doc
    let needZip = true, needVideo = Boolean(rec.video)
    if (existing) {
      // Təkrar cəhd: komanda artıq götürübsə və ya fayllar yerindədirsə, yenidən yükləmək lazım deyil
      if (rec.status !== 'new') return { body: { upload_id: id, done: true } }
      const [z, v] = await Promise.all([store.exists(rec.zip.path), rec.video ? store.exists(rec.video.path) : null])
      needZip = !(z && z.size === rec.zip.bytes)
      const videoThere = Boolean(rec.video && v && v.size === rec.video.bytes)
      // Çatışmayan fayllar üçün qeydi bu sorğuya uyğunlaşdır: brauzer ZIP-i yenidən qurub (başqa vaxt damğası)
      // və ya video seçimi dəyişib
      const patch = {}
      if (needZip && (rec.zip.bytes !== bytes || rec.zip.sha256 !== hash)) patch.zip = { ...rec.zip, bytes, sha256: hash }
      if (!videoThere) {
        const want = videoAt(rec.zip.path.replace(/\.zip$/, ''), video)
        if (JSON.stringify(want) !== JSON.stringify(rec.video)) Object.assign(patch, { video: want, has_video: Boolean(want) })
      }
      if (Object.keys(patch).length) {
        await db.update('uploads', id, { ...patch, updated: t })
        rec = { ...rec, ...patch }
      }
      needVideo = Boolean(rec.video) && !videoThere
      if (!needZip && !needVideo) return { body: { upload_id: id, done: true } }
    }

    const ttlS = config.signedUrlTtlS
    const [zipPut, videoPut] = await Promise.all([
      needZip ? store.signPut(rec.zip.path, { contentType: 'application/zip', bytes: rec.zip.bytes, ttlS }) : null,
      needVideo ? store.signPut(rec.video.path, { contentType: rec.video.type, bytes: rec.video.bytes, ttlS }) : null,
    ])
    return {
      body: {
        upload_id: id, done: false, zip: zipPut, video: videoPut,
        expires: new Date(t.getTime() + ttlS * 1000).toISOString(),
      },
    }
  }

  /* ── POST /v1/reviews ── */
  function reviewRow(r, i, code) {
    const f = (k) => `rows[${i}].${k}`
    obj(r, `rows[${i}]`)
    const reviewer = str(r.reviewer, f('reviewer'), { max: 12 })
    if (reviewer !== code) throw bad(f('reviewer'), 'must equal code')
    if (!['t2s', 's2t'].includes(r.direction)) throw bad(f('direction'))
    const text = (k, max = REVIEW_TEXT_MAX) => str(r[k], f(k), { max, optional: true })
    const rating = (k) => int(r[k], f(k), { min: 1, max: 5, optional: true })
    return {
      release: str(r.release, f('release'), { max: 40, re: /^[\w .:-]+$/ }),
      reviewer,
      item: str(r.item, f('item'), { max: 40, re: /^[A-Za-z0-9_-]+$/ }),
      direction: r.direction,
      source: text('source', 200),
      text: text('text', 2000),
      signs: text('signs', 2000),
      answer: text('answer'),
      comprehension: rating('comprehension'),
      naturalness: rating('naturalness'),
      adequacy: rating('adequacy'),
      fluency: rating('fluency'),
      correction: text('correction'),
      comment: text('comment'),
      plays: int(r.plays, f('plays'), { min: 0, max: 100_000, optional: true }),
      seconds: int(r.seconds, f('seconds'), { min: 0, max: 10_000_000, optional: true }),
      saved: iso(r.saved, f('saved')),
    }
  }

  async function reviews(req) {
    limit(req, 'reviews', L.ipReviews)
    const b = await readJson(req, 1024 * 1024)
    const code = vCode(b.code)
    const cid = contributorField(b.contributor)
    const consentVersion = str(b.consent_version, 'consent_version', { max: 20 })
    if (!Array.isArray(b.rows) || !b.rows.length) throw bad('rows')
    if (b.rows.length > L.maxReviewRows) throw new HttpError(413, 'too_many_rows', 'too many rows', { max: L.maxReviewRows })
    // Eyni bənd bir sorğuda iki dəfə gəlsə, sonuncusu qalır
    const byId = new Map()
    for (const [i, raw] of b.rows.entries()) {
      const row = reviewRow(raw, i, code)
      byId.set(reviewId(cid, row.release, row.item), row)
    }
    const app = str(b.app, 'app', { max: 40, re: /^[\w.-]+$/, optional: true })
    const t = now()

    const out = await db.tx(async (tx) => {
      const ctr = await tx.get('contributors', cid)
      checkContributor(ctr, code)
      checkConsent(ctr, 'rey', consentVersion)
      const ids = [...byId.keys()]
      const prev = await Promise.all(ids.map((id) => tx.get('reviews', id)))
      const changed = []
      ids.forEach((id, k) => {
        const p = prev[k]
        if (p && p.contributor !== cid) throw new HttpError(409, 'conflict')
        if (p && p.saved === byId.get(id).saved) return    // dəyişməyib
        changed.push([id, p])
      })
      const usage = usageToday(ctr, utcDay(t))
      if (usage.review_rows + changed.length > L.dailyReviewRows) {
        throw new HttpError(429, 'daily_limit', 'daily limit for this contributor reached, continue tomorrow')
      }
      for (const [id, p] of changed) {
        tx.set('reviews', id, {
          ...byId.get(id), contributor: cid, code, consent_version: consentVersion, status: 'new',
          created: p?.created ?? t, updated: t, app,
        })
      }
      if (changed.length) tx.update('contributors', cid, { usage: { ...usage, review_rows: usage.review_rows + changed.length } })
      return { saved: changed.length, unchanged: ids.length - changed.length }
    })
    return { body: out }
  }

  /* ── POST /v1/delete ── */
  // Kod + silmə kodu → həmin açarın bütün yazıları (bucket-dən dərhal), cavabları (mətn sahələri silinir) və
  // razılıqları (geri alındı kimi). Qeydlər "deleted" statusu ilə qalır ki, komandanın qəbul skripti öz
  // kompüterindəki nüsxələri də silsin (docs/UPLOAD.md §4). Yarımçıq qalsa, eyni sorğu təkrar edilə bilər.
  async function del(req) {
    limit(req, 'delete', L.ipDelete)
    const b = await readJson(req, 4 * 1024)
    const code = vCode(b.code)
    const token = normalizeDeleteToken(b.delete_token)
    if (!token) throw bad('delete_token')
    const matches = (await db.where('contributors', 'delete_hash', deleteHash(token))).filter((m) => m.data.code === code)
    if (!matches.length) throw new HttpError(404, 'not_found', 'no contributions under this code and delete code')
    const deleted = { clips: 0, videos: 0, reviews: 0 }
    let already = true
    for (const { id: cid, data: ctr } of matches) {
      if (ctr.status === 'deleted') continue
      already = false
      const t = now()
      await db.update('contributors', cid, { status: 'deleting' })
      const ups = await db.where('uploads', 'contributor', cid)
      await mapLimit(ups, 8, async ({ id, data: u }) => {
        if (u.status === 'deleted') return
        await store.delete(u.zip.path)
        if (u.video) await store.delete(u.video.path)
        await db.update('uploads', id, { status: 'deleted', deleted_at: t, updated: t })
        deleted.clips++
        if (u.video) deleted.videos++
      })
      const revs = await db.where('reviews', 'contributor', cid)
      await mapLimit(revs, 8, async ({ id, data: r }) => {
        if (r.status === 'deleted') return
        await db.set('reviews', id, {
          contributor: cid, code: r.code, release: r.release, item: r.item, status: 'deleted',
          created: r.created, updated: t, deleted_at: t,
        })
        deleted.reviews++
      })
      const cons = await db.where('consents', 'contributor', cid)
      await mapLimit(cons, 8, ({ id, data: c }) => (c.withdrawn ? null : db.update('consents', id, { withdrawn: t })))
      await db.update('contributors', cid, { status: 'deleted', deleted_at: t, consent: {}, usage: null })
    }
    return { body: { deleted, already } }
  }

  const routes = {
    'GET /v1/health': health,
    'POST /v1/consent': consent,
    'POST /v1/uploads': uploads,
    'POST /v1/reviews': reviews,
    'POST /v1/delete': del,
  }
  const paths = new Set(Object.keys(routes).map((k) => k.split(' ')[1]))

  function send(res, status, body, headers = {}) {
    if (res.headersSent) return
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...headers })
    res.end(body === undefined ? '' : JSON.stringify(body))
  }

  return async function handler(req, res) {
    const t0 = Date.now()
    const url = new URL(req.url, 'http://localhost')
    const origin = req.headers.origin
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    let status = 500, error
    try {
      if (origin !== undefined) {
        if (!originAllowed(origin)) throw new HttpError(403, 'origin', 'origin not allowed')
        res.setHeader('Access-Control-Allow-Origin', origin)
        res.setHeader('Vary', 'Origin')
      }
      const localPut = store.kind === 'local' && url.pathname.startsWith('/_local/o/')
      if (req.method === 'OPTIONS') {
        status = 204
        res.writeHead(204, {
          'Access-Control-Allow-Methods': localPut ? 'PUT' : 'GET, POST',
          'Access-Control-Allow-Headers': localPut ? 'Content-Type, x-goog-content-length-range' : 'Content-Type',
          'Access-Control-Max-Age': '3600',
        }).end()
        return
      }
      if (localPut && req.method === 'PUT') {
        await store.handlePut(req, res, url)
        status = res.statusCode
        return
      }
      const route = routes[`${req.method} ${url.pathname}`]
      if (!route) throw new HttpError(paths.has(url.pathname) ? 405 : 404, paths.has(url.pathname) ? 'method' : 'not_found')
      const out = await route(req)
      status = out.status ?? 200
      send(res, status, out.body)
    } catch (err) {
      if (err instanceof HttpError) {
        status = err.status
        error = err.code
        send(res, status, { error: err.code, message: err.message, ...err.extra })
      } else {
        status = 500
        error = 'internal'
        log({ severity: 'ERROR', msg: 'unhandled', path: url.pathname, err: String(err?.stack ?? err) })
        send(res, 500, { error: 'internal' })
      }
      // Oxunmamış gövdəni at ki, bağlantı ilişməsin
      if (!req.readableEnded) req.resume()
    } finally {
      // Loqda IP, gövdə və kod yoxdur: yalnız marşrut, status və vaxt
      log({ msg: 'request', method: req.method, path: url.pathname.startsWith('/_local/') ? '/_local/o' : url.pathname, status, error, ms: Date.now() - t0 })
    }
  }
}
