// /qeyd/, /rey/, /danis/ üçün tema keçidi. /tercume/-dəki src/tercume/layout.js-in eyni
// localStorage açarını (ona görə tema seçimi bütün alət səhifələri arasında sinxron qalır)
// işlədən kiçik təkrarıdır - CLAUDE.md "/tercume/-ə toxunma" qadağasına görə oradan import
// etmək əvəzinə bura ayrıca yazılıb.
const THEME_KEY = 'chevir-tercume-theme'

function readStoredTheme() {
  try {
    const v = localStorage.getItem(THEME_KEY)
    return v === 'light' || v === 'dark' ? v : 'dark'
  } catch {
    return 'dark'
  }
}

function writeStoredTheme(theme) {
  try {
    localStorage.setItem(THEME_KEY, theme)
  } catch {
    // localStorage yoxdursa seçim sessiya daxilində qalır
  }
}

function applyTheme(theme) {
  const html = document.documentElement
  html.setAttribute('data-theme', theme)
  html.style.colorScheme = theme
  document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', theme)
  const btn = document.querySelector('#theme-toggle')
  if (btn) {
    const isLight = theme === 'light'
    btn.setAttribute('aria-pressed', String(isLight))
    btn.setAttribute('aria-label', isLight ? 'Tünd rejimə keç' : 'Açıq rejimə keç')
  }
  // /tercume/-dəki layout.js-in eyni siqnalı - VrmAvatar/CyberHand (vrm.js/skeleton.js)
  // bu hadisəni dinləyib öz CanvasTexture fonunu təzələyir.
  document.dispatchEvent(new CustomEvent('chevir:theme', { detail: { theme } }))
}

export function initToolTheme() {
  applyTheme(readStoredTheme())
  document.querySelector('#theme-toggle')?.addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light'
    writeStoredTheme(next)
    applyTheme(next)
  })
}
