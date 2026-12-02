/**
 * /qeyd/-in "Göndər" hissəsi (yalnız VITE_UPLOAD_API ilə qurulanda, bax src/qeyd/main.js).
 *
 * Razılıq v2 (az/qeyd.json `consentV2`): səhifənin öz pop-up-unda v1-in yerinə göstərilir, "Videonu da göndər"
 * ayrıca seçimdir (standart: yox, yalnız nöqtələr). Başqa səhifədəki pop-up-dan (startModalLauncher.js, v1 mətni)
 * gələn insan v2-ni "Göndər" basanda ayrıca dialoqda görür. Heç nə "Göndər" basılmadan getmir.
 *
 * Növbə: bu kodla cihazdakı hər yazı (IndexedDB chevir-qeyd), göndərilməyibsə, növbədədir. Göndərilənlər ayrıca
 * IndexedDB-də (chevir-upload / sent) iştirakçı açarı ilə qeyd olunur: səhifə bağlanıb açılanda, internet kəsilib
 * gələndə qalan yazılardan davam edir. Hər yazı bir ZIP-dir (endirilən ZIP-dəki eyni consent.json və nöqtələr),
 * video ayrıca fayl; ikisi də serverin verdiyi imzalı URL ilə birbaşa bucket-ə gedir.
 */
import qeydDict from '../i18n/az/qeyd.json'
import { api, putSigned, sha256hex, identity, ensureConsent, forgetIdentity, createSender, UploadError } from './client.js'
import { zipDeflate } from './zip.js'
import { T, esc, fmt, whyText, openDialog, showDeleteCode, openDeleteDialog, deleteResultText } from './ui.js'

const V2 = qeydDict.consentV2
const consentKey = (code) => `chevir-qeyd:consent:${code}`     // src/qeyd/main.js da bura yazır
const onKey = (code) => `chevir-upload:qeyd-on:${code}`
export const clipUid = (c) => `${c.key}@${c.created}`

/* ── IndexedDB: göndərilənlər ── */
const db = await new Promise((resolve, reject) => {
  const req = indexedDB.open('chevir-upload', 1)
  req.onupgradeneeded = () => req.result.createObjectStore('sent', { keyPath: 'uid' })
  req.onsuccess = () => resolve(req.result)
  req.onerror = () => reject(req.error)
})
const tx = (mode, fn) => new Promise((resolve, reject) => {
  const t = db.transaction('sent', mode)
  const out = fn(t.objectStore('sent'))
  t.oncomplete = () => resolve(out?.result ?? out)
  t.onerror = () => reject(t.error)
})

const consentHtml = () => `<p>${esc(V2.intro)}</p>
  <ul>${V2.items.map(([title, text]) => `<li><b>${esc(title)}:</b> ${esc(text)}</li>`).join('')}</ul>`

function readConsent(code) {
  try {
    return JSON.parse(localStorage.getItem(consentKey(code)) ?? 'null')
  } catch {
    return null
  }
}

/* ── pop-up: v1 mətni və seçimləri v2 ilə əvəz olunur ── */
let decorated = null

export function decorateConsent(root) {
  root.querySelector('#consent-text').innerHTML = consentHtml()
  root.querySelector('#code').closest('label').querySelector('span').textContent = V2.codeLabel
  const agree = root.querySelector('#agree')
  agree.closest('label').replaceChildren(agree, ` ${V2.agreeLabel}`)
  const keep = root.querySelector('#keep-video')
  keep.closest('label').insertAdjacentHTML('afterend', `<label class="check"><input type="checkbox" id="send-video" /> ${esc(V2.sendVideoLabel)}</label>`)
  const sendVideo = root.querySelector('#send-video')
  const sync = () => {
    sendVideo.disabled = !keep.checked
    if (!keep.checked) sendVideo.checked = false
  }
  keep.addEventListener('change', sync)
  sync()
  decorated = root
}

/** start() üçün: pop-up v2 ilə göstərilibsə, razılığın versiyası və video seçimi; əks halda null (v1) */
export function popupConsent() {
  if (!decorated) return null
  return { version: V2.version, sendVideo: decorated.querySelector('#send-video').checked }
}

/**
 * start() razılıq qeydini hər dəfə yenidən yazır. Hand-off yolunda (pop-up v2-siz) əvvəl "Göndər" dialoqunda v2-yə
 * razılıq verilibsə, o qalır: başqa səhifədəki v1 pop-up-ı göndərmə razılığını geri almır. Video saxlanmırsa,
 * video da göndərilmir.
 */
export function keepSendConsent(consent) {
  if (decorated) return consent
  const prev = readConsent(consent.code)
  if (prev?.version !== V2.version) return consent
  return { ...prev, video: consent.video, sendVideo: Boolean(prev.sendVideo && consent.video) }
}

/* ── kart və növbə ── */
let ctx = null, sent = new Map(), failed = new Map(), state = { phase: 'idle' }, note = '', sender = null
let card = null

const enabled = () => localStorage.getItem(onKey(ctx.code)) === '1'
function setEnabled(on) {
  try {
    if (on) localStorage.setItem(onKey(ctx.code), '1')
    else localStorage.removeItem(onKey(ctx.code))
  } catch { /* yaddaş yoxdur */ }
}

async function loadSent() {
  const cid = identity(ctx.code)?.contributor
  const all = await tx('readonly', (s) => s.getAll())
  sent = new Map(all.filter((r) => r.code === ctx.code && cid && r.contributor === cid).map((r) => [r.uid, r]))
}

const mine = () => ctx.getClips()
const pending = () => mine()
  .filter((c) => !sent.has(clipUid(c)) && !failed.has(clipUid(c)))
  .sort((a, b) => a.created.localeCompare(b.created))

export const isSent = (clip) => sent.has(clipUid(clip))

async function serverConsent() {
  const local = readConsent(ctx.code)
  if (local?.version !== V2.version) throw new UploadError(409, { error: 'consent_outdated' })
  const before = identity(ctx.code)?.contributor
  const id = await ensureConsent(ctx.code, { version: V2.version, created: local.at, has_video_consent: Boolean(local.sendVideo) })
  if (id.contributor !== before) await loadSent()      // yeni açar: köhnə qeydlər bu açara aid deyil
  return { id, local }
}

async function sendClip(clip, id, local) {
  const zip = await zipDeflate(ctx.clipFiles(clip))
  const video = local.sendVideo && clip.video ? clip.video : null
  const r = await api('/v1/uploads', {
    contributor: id.contributor, code: ctx.code, kind: 'clip', prompt_id: clip.promptId, take: clip.take,
    recorded: clip.created, consent_version: V2.version, duration_ms: Math.round(clip.durationMs),
    bytes: zip.size, sha256: await sha256hex(zip), has_video: Boolean(video),
    ...(video ? { video: { bytes: video.size, sha256: await sha256hex(video), type: clip.mime?.includes('mp4') ? 'video/mp4' : 'video/webm' } } : {}),
  })
  if (!r.done) {
    if (r.zip) await putSigned(r.zip, zip)
    if (r.video) await putSigned(r.video, video)
  }
  const rec = { uid: clipUid(clip), code: ctx.code, contributor: id.contributor, uploadId: r.upload_id, at: new Date().toISOString() }
  await tx('readwrite', (s) => s.put(rec))
  sent.set(rec.uid, rec)
}

async function step() {
  const { id, local } = await serverConsent()
  const queue = pending()
  if (!queue.length) return { more: false }
  const clip = queue[0]
  try {
    await sendClip(clip, id, local)
  } catch (err) {
    // Bu yazını server heç vaxt qəbul etməyəcək (çox böyük, çox uzun, səhv sahə): cihazda qalır, növbəti yazıya keç
    if (err instanceof UploadError && [400, 413].includes(err.status)) failed.set(clipUid(clip), err)
    else {
      // açar tanınmır və ya başqa cihazdan silinib: növbəti "Göndər" yeni açar yaradır
      if (err instanceof UploadError && [404, 410].includes(err.status)) forgetIdentity(ctx.code)
      throw err
    }
  }
  render()
  showDeleteCode(card.querySelector('[data-code-box]'), ctx.code)
  return { more: queue.length > 1 }
}

function onState(s) {
  state = s
  if (s.phase === 'stopped') {
    setEnabled(false)
    const e = s.error
    note = e?.code === 'consent_outdated' || e?.code === 'consent_version' ? T.consentOutdated
      : e?.code === 'bot_check' ? T.botFailed
        : e?.status === 410 || e?.code === 'unknown_contributor' ? T.reset
          : fmt(T.stopped, { why: whyText(e) })
  }
  render()
}

function statusText() {
  const left = pending().length
  let text
  if (!sender?.on) text = note || T.qeydOff
  else if (state.phase === 'offline') text = T.offline
  else if (state.phase === 'retry') text = state.error?.code === 'daily_limit' ? T.daily : fmt(T.retry, { why: whyText(state.error), sec: state.retryIn })
  else if (state.phase === 'sending' && left) text = fmt(T.sending, { left })
  else text = left ? fmt(T.sending, { left }) : T.qeydDone
  if (failed.size) text += ` ${fmt(T.failed, { n: failed.size, why: whyText([...failed.values()].at(-1)) })}`
  return text
}

function render() {
  if (!card) return
  const total = mine().length
  const done = mine().filter((c) => sent.has(clipUid(c))).length
  card.querySelector('[data-count]').textContent = fmt(T.qeydCount, { sent: done, total })
  card.querySelector('[data-status]').textContent = statusText()
  const btn = card.querySelector('[data-send]')
  btn.textContent = sender?.on ? T.pause : T.send
  btn.classList.toggle('btn-primary', !sender?.on)
  const local = readConsent(ctx.code)
  const v2 = local?.version === V2.version
  const videoText = card.querySelector('[data-video-text]')
  videoText.hidden = !v2
  videoText.textContent = local?.sendVideo ? T.videoOn : T.videoOff
  card.querySelector('[data-video-change]').hidden = !v2
}

/** v2 razılığı dialoqda: başqa səhifədən gələnlər üçün və video seçimini dəyişmək üçün */
async function consentDialog() {
  const prev = readConsent(ctx.code)
  const v2 = prev?.version === V2.version
  const ok = await openDialog({
    title: T.consentTitle,
    submit: T.consentSubmit,
    body: `
      <div class="consent-text" data-text>${consentHtml()}</div>
      <label class="check"><input type="checkbox" data-send-video ${ctx.keepVideo ? '' : 'disabled'} ${v2 && prev.sendVideo ? 'checked' : ''} /> ${esc(V2.sendVideoLabel)}</label>
      ${ctx.keepVideo ? '' : `<p class="hint">${esc(T.videoNeedsKeep)}</p>`}
      <label class="check"><input type="checkbox" data-agree /> ${esc(V2.agreeLabel)}</label>`,
    ready: (m) => m.querySelector('[data-agree]').checked,
    onSubmit: (m) => {
      const rec = {
        code: ctx.code, version: V2.version, text: m.querySelector('[data-text]').innerText.trim(), video: ctx.keepVideo,
        sendVideo: m.querySelector('[data-send-video]').checked, at: new Date().toISOString(),
        ...(prev && !v2 ? { previous: prev } : {}),
      }
      localStorage.setItem(consentKey(ctx.code), JSON.stringify(rec))
      return true
    },
  })
  return Boolean(ok)
}

async function onSendClick() {
  if (sender.on) {
    sender.stop()
    setEnabled(false)
    note = T.paused
    return render()
  }
  if (readConsent(ctx.code)?.version !== V2.version && !(await consentDialog())) return
  failed.clear()
  note = ''
  setEnabled(true)
  sender.start()
  render()
}

/**
 * start()-dan sonra: kartı qurur, göndərmə bu kod üçün açıqdırsa davam edir.
 * ctx: {code, keepVideo, side, getClips, clipFiles(clip) → [{name, data}], clearButton}
 */
export async function attach(context) {
  ctx = context
  await loadSent()
  ctx.clearButton.textContent = T.clearSentLabel
  card = document.createElement('div')
  card.className = 'card'
  card.innerHTML = `
    <div class="card-head"><h2>${esc(T.cardTitle)}</h2><span class="badge" data-count>-</span></div>
    <p class="hint" data-status></p>
    <div class="row"><button class="btn btn-primary" data-send>${esc(T.send)}</button></div>
    <div data-code-box hidden></div>
    <p class="hint" data-video-text hidden></p>
    <div class="row">
      <button class="btn btn-ghost" data-video-change hidden>${esc(T.videoChange)}</button>
      <button class="btn btn-ghost" data-delete>${esc(T.deleteOpen)}</button>
    </div>`
  ctx.side.append(card)
  sender = createSender({ step, onState })
  card.querySelector('[data-send]').addEventListener('click', onSendClick)
  card.querySelector('[data-video-change]').addEventListener('click', async () => {
    if (await consentDialog()) sender.kick()
    render()
  })
  card.querySelector('[data-delete]').addEventListener('click', async () => {
    const r = await openDeleteDialog(ctx.code)
    if (!r) return
    sender.stop()
    setEnabled(false)
    const mineSent = await tx('readonly', (s) => s.getAll())
    await tx('readwrite', (s) => { for (const x of mineSent) if (x.code === ctx.code) s.delete(x.uid) })
    sent = new Map()
    note = deleteResultText(r)
    showDeleteCode(card.querySelector('[data-code-box]'), ctx.code)
    render()
  })
  showDeleteCode(card.querySelector('[data-code-box]'), ctx.code)
  if (enabled()) sender.start()
  render()
}

/** Yeni yazı saxlananda və ya yazılar dəyişəndə (main.js refreshClips) */
export function changed() {
  if (!card) return
  if (sender.on) sender.kick()
  render()
}

/** "Endirilmiş və göndərilmişləri sil" təsdiqi */
export const clearConfirmText = (n) => fmt(T.clearSentConfirm, { n })
