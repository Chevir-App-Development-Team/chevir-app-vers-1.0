// Yerli saxta "bucket": Google Cloud layihəsi olmadan imzalı URL axınını sınamaq üçün. Servis özü
// PUT /_local/o/<yol>?exp=..&sig=.. qəbul edir və faylı LOCAL_STORE_DIR-ə yazır. GCS V4 imzalı URL-in yoxladığı
// şeyləri yoxlayır: vaxtı, Content-Type və x-goog-content-length-range (ölçü dəqiq elan olunan qədər).
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { mkdir, rm, stat, rename } from 'node:fs/promises'
import { createWriteStream } from 'node:fs'
import path from 'node:path'

const encodePath = (p) => p.split('/').map(encodeURIComponent).join('/')

export function createLocalStore({ dir, publicUrl, now = () => Date.now() }) {
  const secret = randomBytes(32)
  const root = path.resolve(dir)
  const sign = (s) => createHmac('sha256', secret).update(s).digest('base64url')
  const file = (p) => {
    const f = path.resolve(root, p)
    if (!f.startsWith(root + path.sep)) throw new Error('yol bucket-dən çıxır')
    return f
  }

  return {
    kind: 'local',
    async signPut(objectPath, { contentType, bytes, ttlS }) {
      const exp = Math.floor(now() / 1000) + ttlS
      const sig = sign(`PUT\n${objectPath}\n${exp}\n${contentType}\n${bytes}`)
      return {
        url: `${publicUrl}/_local/o/${encodePath(objectPath)}?exp=${exp}&sig=${sig}`,
        method: 'PUT',
        headers: { 'Content-Type': contentType, 'x-goog-content-length-range': `${bytes},${bytes}` },
      }
    },
    async exists(objectPath) {
      try {
        return { size: (await stat(file(objectPath))).size }
      } catch {
        return null
      }
    },
    async delete(objectPath) {
      await rm(file(objectPath), { force: true })
    },
    /** PUT /_local/o/... — app.js çağırır. Uğurda 200, əks halda GCS kimi 4xx. */
    async handlePut(req, res, url) {
      const objectPath = url.pathname.slice('/_local/o/'.length).split('/').map(decodeURIComponent).join('/')
      const exp = Number(url.searchParams.get('exp'))
      const range = req.headers['x-goog-content-length-range'] ?? ''
      const [lo, hi] = range.split(',').map(Number)
      const contentType = req.headers['content-type'] ?? ''
      const expected = Buffer.from(sign(`PUT\n${objectPath}\n${exp}\n${contentType}\n${lo}`))
      const given = Buffer.from(url.searchParams.get('sig') ?? '')
      const fail = (status, why) => {
        req.resume()
        res.writeHead(status, { 'Content-Type': 'text/plain' }).end(why)
      }
      if (lo !== hi || given.length !== expected.length || !timingSafeEqual(given, expected)) return fail(403, 'SignatureDoesNotMatch')
      if (!(exp * 1000 > now())) return fail(400, 'ExpiredToken')
      const len = Number(req.headers['content-length'])
      if (len !== lo) return fail(400, 'EntityTooSmall/EntityTooLarge')
      const f = file(objectPath)
      await mkdir(path.dirname(f), { recursive: true })
      const tmp = `${f}.${randomBytes(4).toString('hex')}.part`
      let size = 0
      await new Promise((resolve, reject) => {
        const out = createWriteStream(tmp)
        req.on('data', (c) => { size += c.length })
        req.pipe(out)
        out.on('finish', resolve)
        out.on('error', reject)
        req.on('error', reject)
      })
      if (size !== lo) {
        await rm(tmp, { force: true })
        return fail(400, 'IncompleteBody')
      }
      await rename(tmp, f)
      res.writeHead(200, { 'Content-Type': 'text/plain' }).end('')
    },
  }
}
