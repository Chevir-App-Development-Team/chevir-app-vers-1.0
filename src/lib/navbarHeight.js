// /qeyd/, /rey/, /danis/, /nsosyal/ üçün real navbar hündürlüyü. /tercume/-dəki
// src/tercume/layout.js-in setNavbarHeightVar()-ının eyni texnikasının kiçik təkrarıdır -
// CLAUDE.md "/tercume/-ə toxunma" qadağasına görə oradan import etmək əvəzinə bura
// ayrıca yazılıb (bax src/lib/toolTheme.js-dəki eyni qərar).
export function initNavbarHeightVar() {
  const navbar = document.querySelector('[data-navbar]')
  if (!navbar) return
  const ro = new ResizeObserver(() => {
    const h = navbar.getBoundingClientRect().height
    document.documentElement.style.setProperty('--navbar-h-real', `${h}px`)
  })
  ro.observe(navbar)
}
