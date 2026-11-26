// /qeyd/ və /rey/-in başlanğıc modalları üçün paylaşılan davranış: ilk fokus, Tab-trap,
// bağlama (× və ya Esc) `onClose`-u çağırır. `onClose` çağıranın öz işidir - öz səhifəsində
// açılanda başqa səhifəyə aparır (naviqasiya), başqa səhifədən açılanda (bax
// startModalLauncher.js) sadəcə pop-up-ı DOM-dan silir və fokusu geri qaytarır. Modalın
// özünün açıq/bağlı vəziyyəti valideyn `hidden` atributu ilə idarə olunur.
const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
const FIELD_FOCUSABLE = 'input, select, textarea'
const SCROLLBAR_VAR = '--start-modal-scrollbar-w'

function focusableIn(panel) {
  return [...panel.querySelectorAll(FOCUSABLE)].filter((el) => !el.disabled && el.offsetParent !== null)
}

// İlkin fokus × bağlama düyməsinə yox, birinci doldurulan sahəyə (kod sahəsi) düşsün - əks
// halda × skript ilə fokuslanmış kimi "basılmış" görünürdü (bax tool.css/start-modal.css-dəki
// :focus-visible qaydası).
function firstFieldIn(panel) {
  const fields = [...panel.querySelectorAll(FIELD_FOCUSABLE)].filter((el) => !el.disabled && el.offsetParent !== null)
  return fields[0] ?? focusableIn(panel)[0]
}

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

// Pop-up açıq ikən səhifə scroll-u kilidlənir. Scrollbar-ın yoxa çıxması səhifəni sağa
// sürüşdürüb "sıçrayış" yaratmasın deyə scrollbar eni qədər padding-right kompensasiyası
// (bax tool.css/start-modal.css-dəki `body...start-modal-open` qaydası) CSS dəyişəninə yazılır.
function lockScroll() {
  const scrollbarWidth = Math.max(0, window.innerWidth - document.documentElement.clientWidth)
  document.documentElement.style.setProperty(SCROLLBAR_VAR, `${scrollbarWidth}px`)
  document.body.classList.add('start-modal-open')
}

function unlockScroll() {
  document.body.classList.remove('start-modal-open')
  document.documentElement.style.removeProperty(SCROLLBAR_VAR)
}

export function initStartModal({ modal, panel, closeBtn, onClose }) {
  const previouslyFocused = document.activeElement
  let closed = false

  lockScroll()

  // "Başla" basılanda bu modulun bağlama yolundan (aşağıdakı close()) KEÇMƏDƏN, çağıranın öz
  // start()/begin() funksiyası birbaşa `modal.hidden = true` edir (mövcud, dəyişməz davranış)
  // - scroll kilidini o yolda da açmaq üçün bu atributu izləyirik (qeyd/rey-in öz koduna
  // toxunmadan).
  const hiddenObserver = new MutationObserver(() => {
    if (modal.hidden) {
      unlockScroll()
      hiddenObserver.disconnect()
    }
  })
  hiddenObserver.observe(modal, { attributes: true, attributeFilter: ['hidden'] })

  const onKeydown = (e) => {
    if (e.key !== 'Escape' || modal.hidden) return
    close()
  }

  function close() {
    if (closed) return
    closed = true
    document.removeEventListener('keydown', onKeydown)
    hiddenObserver.disconnect()
    modal.classList.remove('is-open')
    modal.classList.add('is-closing')
    window.setTimeout(() => {
      unlockScroll()
      onClose()
      previouslyFocused?.focus?.({ preventScroll: true })
    }, prefersReducedMotion() ? 100 : 150)
  }

  closeBtn?.addEventListener('click', close)
  document.addEventListener('keydown', onKeydown)

  panel.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return
    const items = focusableIn(panel)
    if (!items.length) return
    const first = items[0], last = items.at(-1)
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
  })

  firstFieldIn(panel)?.focus({ preventScroll: true })

  // Markup əlavə olunduğu kadrda opacity/transform dəyişsə brauzer keçidi büsbütün atlaya
  // bilər (eyni stilin iki yazılışı bir renderə düşür) - iki `requestAnimationFrame` ilə
  // başlanğıc (gizli) vəziyyətin bir kadr çəkildiyi təmin olunur, sonra `.is-open` qoşulur.
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      modal.classList.add('is-open')
    })
  })
}
