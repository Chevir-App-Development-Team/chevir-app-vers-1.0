// Ortaq scroll kilidi - navbar.js-dəki mobil/planşet drawer VƏ startModal.js-dəki
// /qeyd//rey başlanğıc pop-up-ı eyni `--start-modal-scrollbar-w` dəyişənini/
// `body.start-modal-open` sinfini paylaşır (bax start-modal.css/tool.css). Sayğaç
// iki mexanizmin nəzəri üst-üstə düşməsi halında (biri hələ bağlanmamış ikincisi
// açılırsa) birinin bağlanması digərinin kilidini açmasın deyə - təcrübədə drawer
// "Sistemi sına"/CTA basılanda modal açılmazdan ƏVVƏL bağlanır (navbar.js
// closeOpenNavMenus()), ona görə normalda sayğac heç vaxt 1-dən yuxarı çıxmır.
const SCROLLBAR_VAR = '--start-modal-scrollbar-w'
let lockCount = 0

export function lockScroll() {
  lockCount += 1
  if (lockCount > 1) return
  const scrollbarWidth = Math.max(0, window.innerWidth - document.documentElement.clientWidth)
  document.documentElement.style.setProperty(SCROLLBAR_VAR, `${scrollbarWidth}px`)
  document.body.classList.add('start-modal-open')
}

export function unlockScroll() {
  lockCount = Math.max(0, lockCount - 1)
  if (lockCount > 0) return
  document.body.classList.remove('start-modal-open')
  document.documentElement.style.removeProperty(SCROLLBAR_VAR)
}
