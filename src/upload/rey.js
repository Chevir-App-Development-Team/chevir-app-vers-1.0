/**
 * /rey/-in "Göndər" hissəsi (yalnız VITE_UPLOAD_API ilə qurulanda, bax src/rey/main.js).
 *
 * "CSV endir"in yanında "Göndər": ilk dəfə razılıq (az/rey.json `sendConsent`, rey-1) soruşulur, sonra CSV-yə
 * düşən sətirlər (eyni sütunlar) göndərilir; göndərmə açıq qaldıqca "Saxla" ilə dəyişən hər cavab da arxa planda
 * gedir. Növbə localStorage-dədir: `chevir-rey:sent:<buraxılış>:<kod>` hər bəndin göndərilmiş `saved` vaxtını
 * saxlayır; cavab dəyişibsə (yeni `saved`), yenidən göndərilir və serverdə köhnəsinin yerinə yazılır.
 */
import reyDict from '../i18n/az/rey.json'
import { api, identity, ensureConsent, forgetIdentity, createSender, UploadError } from './client.js'
import { T, esc, fmt, whyText, openDialog, showDeleteCode, openDeleteDialog, deleteResultText } from './ui.js'

const C = reyDict.sendConsent
const BATCH = 200
const consentKey = (code) => `chevir-rey:consent:${code}`
const onKey = (code) => `chevir-upload:rey-on:${code}`

let ctx = null, sender = null, state = { phase: 'idle' }, note = '', failed = new Map(), timer = null
let status = null, btn = null, box = null

const read = (k, d) => {
  try { return JSON.parse(localStorage.getItem(k) ?? 'null') ?? d } catch { return d }
}
const write = (k, v) => {
  try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)) } catch { /* yaddaş yoxdur */ }
}
const sentKey = () => `chevir-rey:sent:${ctx.release}:${ctx.code}`

/** Bu açarla göndərilmiş bəndlər: {item: saved}. Açar dəyişibsə (silinib, yeni açar), boşdur. */
function sentItems() {
  const s = read(sentKey(), null)
  const cid = identity(ctx.code)?.contributor
  return s && cid && s.contributor === cid ? s.items : {}
}

const pending = () => {
  const done = sentItems()
  return ctx.rows().filter((r) => done[r.item] !== r.saved && failed.get(r.item) !== r.saved)
}

async function step() {
  const local = read(consentKey(ctx.code), null)
  if (local?.version !== C.version) throw new UploadError(409, { error: 'consent_outdated' })
  const id = await ensureConsent(ctx.code, { version: C.version, created: local.at })
  const rows = pending().slice(0, BATCH)
  if (!rows.length) return { more: false }
  try {
    await api('/v1/reviews', { contributor: id.contributor, code: ctx.code, consent_version: C.version, rows })
  } catch (err) {
    // Server bir sətri qəbul etmir (məsələn, çox uzun mətn): həmin sətri saxla, qalanlarını göndər
    const k = /^rows\[(\d+)\]/.exec(err.body?.field ?? '')?.[1]
    if (err instanceof UploadError && err.status === 400 && k !== undefined) {
      failed.set(rows[k].item, rows[k].saved)
      failed.last = err
      render()
      return { more: true }
    }
    // açar tanınmır və ya başqa cihazdan silinib: növbəti "Göndər" yeni açar yaradır
    if (err instanceof UploadError && [404, 410].includes(err.status)) forgetIdentity(ctx.code)
    throw err
  }
  const prev = read(sentKey(), null)
  const items = prev?.contributor === id.contributor ? prev.items : {}
  for (const r of rows) items[r.item] = r.saved
  write(sentKey(), { contributor: id.contributor, items })
  render()
  showDeleteCode(box, ctx.code)
  return { more: pending().length > 0 }
}

function onState(s) {
  state = s
  if (s.phase === 'stopped') {
    write(onKey(ctx.code), null)
    const e = s.error
    note = e?.code === 'consent_outdated' || e?.code === 'consent_version' ? T.consentOutdated
      : e?.code === 'bot_check' ? T.botFailed
        : e?.status === 410 || e?.code === 'unknown_contributor' ? T.reset
          : fmt(T.stopped, { why: whyText(e) })
  }
  render()
}

function render() {
  if (!status) return
  const rows = ctx.rows()
  const done = sentItems()
  const sentN = rows.filter((r) => done[r.item] === r.saved).length
  const left = pending().length
  let text
  if (!sender.on) text = note || T.reyOff
  else if (state.phase === 'offline') text = T.offline
  else if (state.phase === 'retry') text = state.error?.code === 'daily_limit' ? T.daily : fmt(T.retry, { why: whyText(state.error), sec: state.retryIn })
  else text = left ? fmt(T.sending, { left }) : T.reyDone
  if (failed.size) text += ` ${fmt(T.failed, { n: failed.size, why: whyText(failed.last) })}`
  status.textContent = `${fmt(T.reyCount, { sent: sentN, total: rows.length })}. ${text}`
  btn.textContent = sender.on ? T.pause : T.send
}

async function onSendClick() {
  if (sender.on) {
    sender.stop()
    write(onKey(ctx.code), null)
    note = T.paused
    return render()
  }
  ctx.collect()
  if (read(consentKey(ctx.code), null)?.version !== C.version) {
    const ok = await openDialog({
      title: C.title,
      submit: T.consentSubmit,
      body: `<p class="consent-text" data-text>${esc(C.text)}</p>
        <label class="check"><input type="checkbox" data-agree /> ${esc(C.agreeLabel)}</label>`,
      ready: (m) => m.querySelector('[data-agree]').checked,
      onSubmit: (m) => {
        write(consentKey(ctx.code), {
          code: ctx.code, version: C.version, text: m.querySelector('[data-text]').innerText.trim(), at: new Date().toISOString(),
        })
        return true
      },
    })
    if (!ok) return
  }
  failed.clear()
  note = ''
  write(onKey(ctx.code), true)
  sender.start()
  render()
}

/**
 * begin()-dən sonra. ctx: {code, release, rows() → CSV sütunları ilə obyektlər, collect(), row (CSV düyməsinin
 * sırası)}
 */
export function attach(context) {
  ctx = context
  btn = document.createElement('button')
  btn.className = 'btn btn-primary'
  btn.textContent = T.send
  ctx.row.append(btn)
  status = document.createElement('p')
  status.className = 'hint'
  box = document.createElement('div')
  box.hidden = true
  const del = document.createElement('div')
  del.className = 'row'
  del.innerHTML = `<button class="btn btn-ghost">${esc(T.deleteOpen)}</button>`
  ctx.row.after(status, box, del)
  sender = createSender({ step, onState })
  btn.addEventListener('click', onSendClick)
  del.querySelector('button').addEventListener('click', async () => {
    const r = await openDeleteDialog(ctx.code)
    if (!r) return
    sender.stop()
    write(onKey(ctx.code), null)
    write(sentKey(), null)
    note = deleteResultText(r)
    showDeleteCode(box, ctx.code)
    render()
  })
  showDeleteCode(box, ctx.code)
  if (read(onKey(ctx.code), false)) sender.start()
  render()
}

/** "Saxla" ilə cavab dəyişəndə (main.js collect) */
export function changed() {
  if (!sender) return
  render()
  if (!sender.on) return
  clearTimeout(timer)
  timer = setTimeout(() => sender.kick(), 1500)
}
