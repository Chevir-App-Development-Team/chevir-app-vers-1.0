// /qeyd/ və /rey/-in başlanğıc modalları üçün paylaşılan davranış: ilk fokus, Tab-trap,
// bağlama (× və ya Esc) `onClose`-u çağırır. `onClose` çağıranın öz işidir - öz səhifəsində
// açılanda başqa səhifəyə aparır (naviqasiya), başqa səhifədən açılanda (bax
// startModalLauncher.js) sadəcə pop-up-ı DOM-dan silir və fokusu geri qaytarır. Modalın
// özünün açıq/bağlı vəziyyəti valideyn `hidden` atributu ilə idarə olunur.
const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'

function focusableIn(panel) {
  return [...panel.querySelectorAll(FOCUSABLE)].filter((el) => !el.disabled && el.offsetParent !== null)
}

export function initStartModal({ modal, panel, closeBtn, onClose }) {
  const previouslyFocused = document.activeElement

  const onKeydown = (e) => {
    if (e.key !== 'Escape' || modal.hidden) return
    close()
  }

  function close() {
    document.removeEventListener('keydown', onKeydown)
    onClose()
    previouslyFocused?.focus?.()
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

  focusableIn(panel)[0]?.focus()
}
