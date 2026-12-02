/**
 * /qeyd/ və /rey/-in "Göndər" hissəsinin ortaq parçaları: dialoq, silmə kodu qutusu, silmə dialoqu. Yalnız
 * səhifələrin mövcud sinifləri (.card, .tool-modal, .check, .field, .hint, .take-info ...) işlədilir: yeni stil yoxdur.
 */
import T from '../i18n/az/upload.json'
import { initStartModal } from '../lib/startModal.js'
import { CLOSE_ICON_SVG } from '../lib/startModalUi.js'
import { download } from '../tercume/tool.js'
import { deleteSent, forgetIdentity, identity, markDeleteCodeShown, UploadError } from './client.js'

export { T }

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
export const fmt = (s, vars = {}) => s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''))

/** Xətanın qısa izahı (status sətrində) */
export function whyText(err) {
  if (!(err instanceof UploadError)) return T.whyInvalid
  if (err.status === 0) return T.whyNetwork
  if (err.code === 'too_long') return T.whyTooLong
  if (err.code === 'too_large' || err.code === 'too_many_rows') return T.whyTooLarge
  if (err.status === 429) return T.whyBusy
  if (err.status >= 500) return T.whyServer
  return T.whyInvalid
}

/**
 * Modal dialoq (startModal.js ilə: fokus, Tab, Esc, scroll kilidi). `ready(modal)` düyməni açır; `onSubmit(modal)`
 * {keepOpen: true} qaytararsa, dialoq açıq qalır (məsələn, xəta göstərmək üçün). Bağlananda null qaytarır.
 */
export function openDialog({ title, body, submit, ready = () => true, onSubmit }) {
  return new Promise((resolve) => {
    const before = document.activeElement
    const modal = document.createElement('div')
    modal.className = 'tool-modal'
    modal.innerHTML = `
      <div class="tool-modal__backdrop"></div>
      <div class="tool-modal__panel tool-modal__panel--narrow" role="dialog" aria-modal="true" aria-labelledby="upload-dialog-title" tabindex="-1">
        <div class="tool-modal__head">
          <h2 id="upload-dialog-title">${esc(title)}</h2>
          <button type="button" class="tool-modal__close" aria-label="${esc(T.close)}">${CLOSE_ICON_SVG}</button>
        </div>
        <div class="tool-modal__body">
          ${body}
          <div class="row"><button class="btn btn-primary" data-submit disabled>${esc(submit)}</button></div>
        </div>
      </div>`
    document.body.append(modal)
    const btn = modal.querySelector('[data-submit]')
    const update = () => { btn.disabled = !ready(modal) }
    modal.addEventListener('input', update)
    modal.addEventListener('change', update)
    update()
    let settled = false
    initStartModal({
      modal, panel: modal.querySelector('.tool-modal__panel'), closeBtn: modal.querySelector('.tool-modal__close'),
      onClose: () => {
        modal.remove()
        if (!settled) { settled = true; resolve(null) }
      },
    })
    btn.addEventListener('click', async () => {
      btn.disabled = true
      const out = await onSubmit(modal)
      if (out?.keepOpen) return update()
      settled = true
      modal.hidden = true       // startModal.js scroll kilidini bununla açır
      modal.remove()
      before?.focus?.({ preventScroll: true })
      resolve(out ?? true)
    })
  })
}

/**
 * Silmə kodu qutusu: ilk göndərişdən sonra bir dəfə, "Saxladım" basılana qədər. Kod brauzerdə qalır (silmə
 * dialoqu onu işlədə bilir), amma yenidən göstərilmir.
 */
export function showDeleteCode(box, code) {
  const id = identity(code)
  if (!id?.deleteToken || id.deleteShown) {
    box.hidden = true
    box.innerHTML = ''
    return
  }
  box.hidden = false
  box.innerHTML = `
    <p class="hint"><b>${esc(T.codeTitle)}</b></p>
    <p class="prompt-text" data-token>${esc(id.deleteToken)}</p>
    <p class="take-info bad">${esc(T.codeKeep)}</p>
    <div class="row">
      <button class="btn" data-copy>${esc(T.codeCopy)}</button>
      <button class="btn" data-save>${esc(T.codeSave)}</button>
      <button class="btn btn-primary" data-ok>${esc(T.codeOk)}</button>
    </div>`
  box.querySelector('[data-copy]').addEventListener('click', async (e) => {
    try {
      await navigator.clipboard.writeText(id.deleteToken)
      e.target.textContent = T.codeCopied
    } catch { /* icazə yoxdur: kod ekranda qalır */ }
  })
  box.querySelector('[data-save]').addEventListener('click', () => {
    download(`chevir_silme_kodu_${code}.txt`, new Blob([fmt(T.codeFile, { code, token: id.deleteToken })], { type: 'text/plain;charset=utf-8' }))
  })
  box.querySelector('[data-ok]').addEventListener('click', () => {
    markDeleteCodeShown(code)
    showDeleteCode(box, code)
  })
}

/**
 * "Göndərdiklərimi sil": silmə kodu ilə serverdən hər şeyi silir. Uğurda brauzerdəki açar unudulur.
 * Qaytarır: serverin cavabı ({deleted, already}) və ya null (bağlandı).
 */
export function openDeleteDialog(code) {
  const stored = identity(code)?.deleteToken
  return openDialog({
    title: T.deleteTitle,
    submit: T.deleteConfirm,
    body: `
      <p>${esc(fmt(T.deleteText, { code }))}</p>
      <label class="field">
        <span>${esc(T.deleteLabel)}</span>
        <input type="text" data-token maxlength="24" autocomplete="off" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX" />
      </label>
      ${stored ? `<p class="hint">${esc(T.deleteStored)}</p>` : ''}
      <p class="take-info bad" data-error hidden></p>`,
    ready: (m) => Boolean(stored) || m.querySelector('[data-token]').value.trim().length >= 16,
    onSubmit: async (m) => {
      const typed = m.querySelector('[data-token]').value.trim()
      const err = m.querySelector('[data-error]')
      const fail = (text) => { err.textContent = text; err.hidden = false; return { keepOpen: true } }
      const token = typed || stored
      if (token.replace(/[^0-9a-z]/gi, '').length !== 16) return fail(T.deleteBadCode)
      try {
        const r = await deleteSent(code, token)
        forgetIdentity(code)
        return r
      } catch (e) {
        if (e.status === 404) return fail(T.deleteNotFound)
        if (e.status === 400) return fail(T.deleteBadCode)
        return fail(fmt(T.deleteFailed, { why: whyText(e) }))
      }
    },
  })
}

export const deleteResultText = (r) => (r.already ? T.deleteAlready : fmt(T.deleteDone, r.deleted))
