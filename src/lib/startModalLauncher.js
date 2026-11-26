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
    const [, { renderQeydModal, renderReyModal }, dict] = await Promise.all([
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
    document.body.classList.add('start-modal-open')
    openRoot = root

    initStartModal({
      modal: root.querySelector('.tool-modal'),
      panel: root.querySelector('.tool-modal__panel'),
      closeBtn: root.querySelector('.tool-modal__close'),
      onClose: () => {
        root.remove()
        document.body.classList.remove('start-modal-open')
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
  if (!trigger) return
  e.preventDefault()
  openStartModal(trigger.dataset.startModal)
})

const urlStart = new URLSearchParams(location.search).get('start')
if (urlStart === 'qeyd' || urlStart === 'rey') openStartModal(urlStart)
