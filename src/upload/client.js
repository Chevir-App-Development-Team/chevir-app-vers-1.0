/**
 * Göndərmə: yükləmə servisinə sorğular (server/, docs/UPLOAD.md), iştirakçı açarı və silmə kodu.
 *
 * Bu modul yalnız VITE_UPLOAD_API ilə qurulanda yüklənir (src/qeyd/main.js, src/rey/main.js-də dinamik import):
 * dəyişən yoxdursa, build-ə ümumiyyətlə düşmür və səhifələr əvvəlki kimi işləyir.
 *
 * Hər kod üçün brauzer bir "iştirakçı açarı" (contributor) saxlayır: localStorage `chevir-upload:<kod>`.
 * /qeyd/ və /rey/ eyni açarı işlədir, ona görə bir silmə kodu ikisini də əhatə edir. Açar heç vaxt göstərilmir;
 * silmə kodu ilk göndərişdən sonra bir dəfə göstərilir.
 */
export const API = String(import.meta.env.VITE_UPLOAD_API ?? '').replace(/\/$/, '')
const SITE_KEY = import.meta.env.VITE_RECAPTCHA_SITE_KEY ?? ''

export class UploadError extends Error {
  constructor(status, body = {}, retryAfter = null) {
    super(body.message ?? body.error ?? `HTTP ${status}`)
    this.status = status
    this.code = body.error ?? (status === 0 ? 'network' : 'http')
    this.retryAfter = retryAfter
    this.body = body
  }

  /** şəbəkə, server və ya müvəqqəti hədd: sonra yenidən cəhd etmək olar */
  get retryable() {
    return this.status === 0 || this.status === 408 || this.status >= 500 || (this.status === 429 && this.code !== 'daily_limit')
  }
}

export async function api(path, body) {
  let res
  try {
    res = await fetch(`${API}${path}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    })
  } catch {
    throw new UploadError(0)
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new UploadError(res.status, data, Number(res.headers.get('Retry-After')) || null)
  return data
}

/** Faylı serverin verdiyi imzalı URL ilə birbaşa bucket-ə yükləyir (Cloud Run-dan keçmir). */
export async function putSigned(signed, blob) {
  let res
  try {
    res = await fetch(signed.url, { method: signed.method, headers: signed.headers, body: blob })
  } catch {
    throw new UploadError(0)
  }
  // 400 (vaxtı keçib) və 403: yeni URL ilə yenidən cəhd
  if (!res.ok) throw new UploadError(res.status >= 500 ? res.status : 503, { error: 'put' })
}

export async function sha256hex(blob) {
  const buf = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/* ── iştirakçı açarı ── */
const idKey = (code) => `chevir-upload:${code}`

export function identity(code) {
  try {
    return JSON.parse(localStorage.getItem(idKey(code)) ?? 'null')
  } catch {
    return null
  }
}

function saveIdentity(code, value) {
  try {
    if (value) localStorage.setItem(idKey(code), JSON.stringify(value))
    else localStorage.removeItem(idKey(code))
  } catch { /* yaddaş yoxdur: növbəti göndərişdə yenidən razılıq soruşulur */ }
}

export const forgetIdentity = (code) => saveIdentity(code, null)

export function markDeleteCodeShown(code) {
  const id = identity(code)
  if (id) saveIdentity(code, { ...id, deleteShown: true })
}

/* ── reCAPTCHA Enterprise: skript yalnız ilk göndərişdə yüklənir ── */
let recaptcha = null
function loadRecaptcha() {
  recaptcha ??= new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = `https://www.google.com/recaptcha/enterprise.js?render=${encodeURIComponent(SITE_KEY)}`
    s.async = true
    s.onload = () => window.grecaptcha.enterprise.ready(() => resolve(window.grecaptcha.enterprise))
    s.onerror = () => { recaptcha = null; reject(new UploadError(0)) }
    document.head.append(s)
  })
  return recaptcha
}

async function botToken(action) {
  if (!SITE_KEY) return undefined     // yerli sınaq: server BOT_CHECK=off
  const g = await loadRecaptcha()
  return g.execute(SITE_KEY, { action })
}

/**
 * Razılığı serverə yazır (lazım olanda). `consent`: {version: 'qeyd-2' | 'rey-1', created, has_video_consent?}.
 * Bu kod üçün açar yoxdursa, yenisi yaradılır və silmə kodu qaytarılır. Serverə artıq eyni razılıq gedibsə, sorğu
 * göndərilmir. Qaytarır: identity {contributor, deleteToken, deleteShown, consents}.
 */
export async function ensureConsent(code, consent) {
  const kind = consent.version.split('-')[0]
  const body = {
    code, version: consent.version, created: consent.created, lang: 'az',
    ...(kind === 'qeyd' ? { has_video_consent: Boolean(consent.has_video_consent) } : {}),
  }
  let id = identity(code)
  const same = (c) => c && c.version === body.version && Boolean(c.has_video_consent) === Boolean(body.has_video_consent)
  if (id && same(id.consents?.[kind])) return id
  if (id) {
    try {
      await api('/v1/consent', { ...body, contributor: id.contributor })
      id = { ...id, consents: { ...id.consents, [kind]: body } }
      saveIdentity(code, id)
      return id
    } catch (err) {
      // açar başqa cihazdan silinib və ya tanınmır: yenisi yaradılır (yeni silmə kodu ilə)
      if (![404, 409, 410].includes(err.status)) throw err
      forgetIdentity(code)
    }
  }
  const r = await api('/v1/consent', { ...body, bot_token: await botToken('consent') })
  id = { contributor: r.contributor, deleteToken: r.delete_token, deleteShown: false, consents: { [kind]: body } }
  saveIdentity(code, id)
  return id
}

export const deleteSent = (code, token) => api('/v1/delete', { code, delete_token: token })

/**
 * Arxa planda göndərmə dövrü: `step()` bir iş görür və {more: boolean} qaytarır; xəta olanda gecikmə ilə
 * yenidən cəhd edir (5 s, 15 s, 45 s ... ən çoxu 10 dəq), internet yoxdursa `online` hadisəsini gözləyir.
 * `onState` hər dəyişiklikdə çağırılır: {phase: 'idle'|'sending'|'offline'|'retry'|'stopped', error, retryIn}.
 */
export function createSender({ step, onState }) {
  let running = false, stopped = true, timer = null, failures = 0, pending = false

  // İşləyərkən gələn yeni iş (məsələn, yeni yazı) itməsin: dövr bitəndə bir də yoxlayır
  const wake = () => {
    if (stopped) return
    if (running) { pending = true; return }
    clearTimeout(timer)
    timer = null
    loop()
  }
  window.addEventListener('online', wake)

  async function loop() {
    if (running || stopped) return
    if (!navigator.onLine) return onState({ phase: 'offline' })
    running = true
    try {
      onState({ phase: 'sending' })
      while (!stopped) {
        pending = false
        const { more } = await step()
        failures = 0
        if (!more && !pending) break
      }
      if (!stopped) onState({ phase: 'idle' })
    } catch (err) {
      if (stopped) return
      if (err instanceof UploadError && (err.retryable || err.code === 'daily_limit')) {
        failures++
        const s = err.code === 'daily_limit' ? 3600 : err.retryAfter ?? Math.min(600, 5 * 3 ** (failures - 1))
        onState({ phase: navigator.onLine ? 'retry' : 'offline', error: err, retryIn: s })
        timer = setTimeout(wake, s * 1000)
      } else {
        stopped = true
        onState({ phase: 'stopped', error: err })
      }
    } finally {
      running = false
    }
  }

  return {
    start() { stopped = false; failures = 0; wake() },
    stop() { stopped = true; clearTimeout(timer); timer = null },
    kick: wake,
    get on() { return !stopped },
  }
}
