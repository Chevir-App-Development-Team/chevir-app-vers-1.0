// Başlanğıc pop-up-ını (/qeyd/ "Razılıq", /rey/ "Başlamaq") İSTƏNİLƏN səhifədən açır (məsələn
// gələcək İcma səhifəsindəki kartdan). Bu fayl navbar.js-dən (bütün səhifələrdə yüklənən
// paylaşılan giriş nöqtəsi) idxal olunur ki, dinləyici hər yerdə BİR DƏFƏ qoşulsun - amma
// pop-up-ın öz markup-u/mətni/stili (startModalUi.js, start-modal.css, i18n JSON) yalnız
// həqiqətən açılanda dinamik import olunur ki, bunları işlətməyən səhifələrin ilkin yükü
// böyüməsin.
//
// "Başla" basılanda: kod/əl/kamera/video seçimləri sessionStorage-ə (chevir-start-v1) yazılır
// və istifadəçi uyğun alət səhifəsinə yönləndirilir - həmin səhifə bu açarı görüb öz pop-up-ını
// göstərmədən birbaşa yazılışa/rəyə başlayır (bax src/qeyd/main.js, src/rey/main.js).
import { currentLang, loadNamespace } from './i18n.js'
import { initStartModal } from './startModal.js'
import { writeStartHandoff } from './startHandoff.js'

const BASE = import.meta.env?.BASE_URL ?? '/'
let openRoot = null

function toolHref(kind) {
  // qeyd/rey-in EN/RU qarşılığı yoxdur (bax sections/navbar.js pageHref), ona görə həmişə
  // AZ yoluna gedir - dil nəzərə alınması elə budur.
  return `${BASE}${kind}/`
}

function detectModalTheme() {
  try {
    return localStorage.getItem('chevir-tercume-theme') === 'light' ? 'light' : 'dark'
  } catch {
    return 'dark'
  }
}

// Hədəfi /qeyd/ və ya /rey/ olan keçidləri tutmaq üçün: dil prefiksi (en/ru) və baş/son
// sleş-lər normallaşdırılır, /danis/, /tercume/ və bunların alt-yolları (məsələn /qeydiyyat/)
// toxunulmadan ötürülür (yalnız TAM "qeyd"/"rey" seqmentinə uyğun gəlsə tutulur).
function matchToolKind(href) {
  let url
  try {
    url = new URL(href, location.href)
  } catch {
    return null
  }
  if (url.origin !== location.origin) return null
  const path = url.pathname.replace(/^\/+|\/+$/g, '').replace(/^(en|ru)\//, '')
  if (path === 'qeyd') return 'qeyd'
  if (path === 'rey') return 'rey'
  return null
}

// Keçid tutulanda mobil hamburger menyusu və masaüstü açılan dropdown-u bağlanır (navbar.js-in
// özü işlətdiyi eyni siniflər/atributlar - navbar.js-ə toxunmadan, sadəcə DOM-dan oxunur).
function closeOpenNavMenus() {
  const openNavbar = document.querySelector('.navbar.is-menu-open')
  if (openNavbar) {
    openNavbar.classList.remove('is-menu-open')
    openNavbar.querySelector('.navbar__toggle')?.setAttribute('aria-expanded', 'false')
  }
  document.querySelectorAll('[data-dropdown].is-open').forEach((el) => {
    el.dataset.pinned = 'false'
    el.classList.remove('is-open')
    el.querySelector('.navbar__link--trigger')?.setAttribute('aria-expanded', 'false')
  })
}

function wireSubmit(kind, root) {
  const code = root.querySelector('#code')
  const agree = kind === 'qeyd' ? root.querySelector('#agree') : null
  const btn = root.querySelector(kind === 'qeyd' ? '#btn-consent' : '#btn-begin')
  const codeOk = () => /^[\p{L}\d_-]{1,12}$/u.test(code.value.trim())
  const update = () => { btn.disabled = !(codeOk() && (!agree || agree.checked)) }

  if (kind === 'qeyd') {
    const saved = JSON.parse(localStorage.getItem('chevir-qeyd:last') ?? '{}')
    code.value = saved.code ?? ''
    root.querySelector('#hand').value = saved.hand ?? 'right'
    root.querySelector('#facing').value = saved.facing ?? 'user'
  } else {
    code.value = localStorage.getItem('chevir-rey:code') ?? ''
  }

  code.addEventListener('input', update)
  agree?.addEventListener('change', update)
  update()

  btn.addEventListener('click', () => {
    writeStartHandoff({
      kind,
      code: code.value.trim(),
      hand: kind === 'qeyd' ? root.querySelector('#hand').value : undefined,
      facing: kind === 'qeyd' ? root.querySelector('#facing').value : undefined,
      keepVideo: kind === 'qeyd' ? root.querySelector('#keep-video').checked : undefined,
      consentAt: new Date().toISOString(),
    })
    window.location.href = toolHref(kind)
  })
}

async function openStartModal(kind) {
  if (openRoot || (kind !== 'qeyd' && kind !== 'rey')) return
  try {
    const [, { renderQeydModal, renderReyModal, initConsentDisclosure }, dict] = await Promise.all([
      import('../styles/start-modal.css'),
      import('./startModalUi.js'),
      loadNamespace(currentLang, kind),
    ])

    const root = document.createElement('div')
    root.className = 'start-modal-root'
    root.dataset.modalTheme = detectModalTheme()
    const wrapperId = kind === 'qeyd' ? 'consent' : 'start'
    const inner = kind === 'qeyd' ? renderQeydModal(dict) : renderReyModal(dict)
    root.innerHTML = `<div class="tool-modal" id="${wrapperId}">${inner}</div>`
    document.body.appendChild(root)
    openRoot = root
    if (kind === 'qeyd') initConsentDisclosure(root)

    // Scroll kilidi/kompensasiyası initStartModal() daxilində mərkəzləşib (bax startModal.js) -
    // burda təkrarlanmır.
    initStartModal({
      modal: root.querySelector('.tool-modal'),
      panel: root.querySelector('.tool-modal__panel'),
      closeBtn: root.querySelector('.tool-modal__close'),
      onClose: () => {
        root.remove()
        openRoot = null
      },
    })

    wireSubmit(kind, root)
  } catch (err) {
    console.error('[start-modal]', err)
  }
}

document.addEventListener('click', (e) => {
  const trigger = e.target.closest('[data-start-modal]')
  if (trigger) {
    e.preventDefault()
    closeOpenNavMenus()
    openStartModal(trigger.dataset.startModal)
    return
  }

  // Ctrl/Cmd/Shift/Alt, orta düymə və ya target="_blank" olan keçidlər toxunulmadan adi
  // davranışını (yeni tab və s.) saxlayır.
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  const link = e.target.closest('a[href]')
  if (!link || link.target === '_blank') return
  const kind = matchToolKind(link.href)
  if (!kind) return
  if (matchToolKind(location.href) === kind) {
    // Artıq bu alət səhifəsindəyik. Sessiya aktivdirsə (yazılış/rəy başlayıb, bax
    // qeyd/main.js `#rec`, rey/main.js `#review` - hər ikisi `.tool-main` sinfini
    // paylaşır) adi keçid tam reload edib vəziyyəti sıfırlayırdı - bloklanır, istifadəçi
    // olduğu yerdə qalır.
    if (document.querySelector('.tool-main:not([hidden])')) {
      e.preventDefault()
      closeOpenNavMenus()
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' })
    }
    return
  }
  e.preventDefault()
  closeOpenNavMenus()
  openStartModal(kind)
})

const urlStart = new URLSearchParams(location.search).get('start')
if (urlStart === 'qeyd' || urlStart === 'rey') openStartModal(urlStart)
