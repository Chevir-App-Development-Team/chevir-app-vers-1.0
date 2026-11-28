import { t } from '../lib/i18n.js'
import { prefersReducedMotion } from '../lib/gsapSetup.js'

const BASE_URL = import.meta.env.BASE_URL

const EXT_ICON_MARKUP = `<svg class="merheleler-card__link-icon" viewBox="0 0 11 11" aria-hidden="true"><path d="M3 8 8 3M4 3h4v4" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>`

// /tercume/-in Lüğət tabındakı real lüğətdən (public/tercume/words/index.json,
// "count": 3173) götürülmüş nümunə sözlər - uydurulmuş deyil, haqqimizda/
// komanda kimi mövcud data mənbəyindən seçilib.
const DICTIONARY_SAMPLE_WORDS = ['abidə', 'abituriyent', 'abonent', 'abort', 'absurd', 'abzas', 'addım', 'adaptasiya']

export const merhelelerHeadMarkup = `
<section class="merheleler-head page-head" aria-labelledby="merheleler-head-heading">
  <div class="reveal">
    <h1 id="merheleler-head-heading" class="merheleler-head__title">
      <span class="merheleler-head__title-light">${t('merheleler.head.title.line1')}</span>
      <span class="merheleler-head__title-bold">${t('merheleler.head.title.line2')}</span>
    </h1>
  </div>
</section>
`

// 3 bərabər sütun, üstündə status-pill-li düyünlər və scroll ilə dolan
// proqres xətti (bax initMerhelelerTrack, merheleler.css). Başlıq/mətn
// home.roadmap.* açarlarından gəlir (TƏK mənbə - Home-dan köçürülən eyni üç
// mərhələ). Pill variantı (indi/növbəti/gələcək) sütunla sabitdir, scroll-dan
// asılı deyil - yalnız node/kart aktiv-qeyri-aktiv görünüşü scroll ilə dəyişir.
export const merhelelerRowsMarkup = `
<section class="merheleler-rows" aria-label="${t('merheleler.head.title.line1')} ${t('merheleler.head.title.line2')}">
  <div class="reveal">
    <div class="merheleler-track">
      <div class="merheleler-track__line">
        <div class="merheleler-track__fill" data-track-fill></div>
      </div>
      <div class="merheleler-grid">
        <div class="merheleler-column" data-column="0">
          <div class="merheleler-column__head">
            <span class="merheleler-node" data-node></span>
            <span class="merheleler-pill merheleler-pill--now">${t('merheleler.row.0.label')}</span>
          </div>
          <div class="merheleler-trackcard" data-card>
            <div class="merheleler-trackcard__visual">
              <div class="merheleler-code">
                <span class="merheleler-code__tag">${t('merheleler.row.0.exampleLabel')}</span>
                <pre class="merheleler-code__block"><code>POST /v1/translate
{ "text": "salam", "to": "azsl" }</code></pre>
              </div>
            </div>
            <h3 class="merheleler-trackcard__title">${t('home.roadmap.item.0.title')}</h3>
            <p class="merheleler-trackcard__desc">${t('home.roadmap.item.0.desc')}</p>
          </div>
        </div>
        <div class="merheleler-column" data-column="1">
          <div class="merheleler-column__head">
            <span class="merheleler-node" data-node></span>
            <span class="merheleler-pill merheleler-pill--next">${t('merheleler.row.1.label')}</span>
          </div>
          <div class="merheleler-trackcard" data-card>
            <div class="merheleler-trackcard__visual">
              <div class="merheleler-phone">
                <div class="merheleler-phone__screen">
                  <img
                    class="merheleler-phone__img"
                    src="${BASE_URL}img/home/card-try.jpg"
                    alt="${t('home.next.item.1.imgAlt')}"
                    loading="lazy"
                  />
                </div>
              </div>
            </div>
            <h3 class="merheleler-trackcard__title">${t('home.roadmap.item.1.title')}</h3>
            <p class="merheleler-trackcard__desc">${t('home.roadmap.item.1.desc')}</p>
          </div>
        </div>
        <div class="merheleler-column" data-column="2">
          <div class="merheleler-column__head">
            <span class="merheleler-node" data-node></span>
            <span class="merheleler-pill merheleler-pill--future">${t('merheleler.row.2.label')}</span>
          </div>
          <div class="merheleler-trackcard" data-card>
            <div class="merheleler-trackcard__visual">
              <div class="merheleler-dict">
                <ul class="merheleler-dict__list">
                  ${DICTIONARY_SAMPLE_WORDS.slice(0, 6)
                    .map((word) => `<li class="merheleler-dict__item">${word}</li>`)
                    .join('\n                  ')}
                </ul>
              </div>
              <p class="merheleler-dict__count">${t('merheleler.row.2.wordCount')}</p>
            </div>
            <h3 class="merheleler-trackcard__title">${t('home.roadmap.item.2.title')}</h3>
            <p class="merheleler-trackcard__desc">${t('home.roadmap.item.2.desc')}</p>
          </div>
        </div>
      </div>
    </div>
  </div>
</section>
`

export const merhelelerCardsMarkup = `
<section class="merheleler-cards" aria-label="${t('merheleler.card.0.heading')} / ${t('merheleler.card.1.heading')}">
  <div class="reveal">
    <div class="merheleler-cards__grid">
      <div class="merheleler-card merheleler-card--dark">
        <h3 class="merheleler-card__heading">${t('merheleler.card.0.heading')}</h3>
        <p class="merheleler-card__desc">${t('merheleler.card.0.desc')}</p>
        <!-- TODO: /icma/ hazır olanda href yenilə -->
        <a class="merheleler-card__cta" href="${BASE_URL}icma/">${t('merheleler.card.0.cta')}</a>
      </div>
      <div class="merheleler-card merheleler-card--light">
        <h3 class="merheleler-card__heading">${t('merheleler.card.1.heading')}</h3>
        <p class="merheleler-card__desc">${t('merheleler.card.1.desc')}</p>
        <!-- TODO: Seeder linki gələcək -->
        <a class="merheleler-card__cta" href="#" target="_blank" rel="noopener noreferrer">
          ${t('merheleler.card.1.cta')}
          ${EXT_ICON_MARKUP}
        </a>
      </div>
    </div>
  </div>
</section>
`

// Normal scroll (pin/sticky/scroll-hijack YOX) ilə idarə olunan xətt dolğusu.
// Proqres .merheleler-track-in element sayılan .merheleler-track-un özünün
// yuxarı/alt kənarının viewport-a nisbətən mövqeyindən hesablanır: yuxarı
// kənar viewport hündürlüyünün 70%-nə çatanda 0, alt kənar 85%-nə çatanda
// 100% (bax CLAUDE.md tapşırığı). Node-ların mərkəz faizləri (əsas ox üzrə -
// desktopda X, mobildə Y) aktivləşmə həddləridir. Proqres monoton artır
// (maxProgress), 100%-ə çatanda qalıcı kilidlənir və scroll/resize
// listener-ləri söndürülür.
export function initMerhelelerTrack() {
  const section = document.querySelector('.merheleler-rows')
  if (!section) return

  const track = section.querySelector('.merheleler-track')
  const fill = track.querySelector('[data-track-fill]')
  const columns = Array.from(section.querySelectorAll('[data-column]'))
  const nodes = columns.map((col) => col.querySelector('[data-node]'))
  const cards = columns.map((col) => col.querySelector('[data-card]'))

  function setAllActive() {
    columns.forEach((col) => col.classList.add('is-active'))
    nodes.forEach((node) => node.classList.add('is-active'))
    cards.forEach((card) => card.classList.add('is-active'))
    fill.style.width = '100%'
    fill.style.height = '100%'
  }

  if (prefersReducedMotion) {
    setAllActive()
    return
  }

  const mobileQuery = window.matchMedia('(max-width: 767px)')
  let thresholds = nodes.map(() => 0)
  let isMobile = mobileQuery.matches
  let maxProgress = 0
  let locked = false
  let rafId = null

  function measureThresholds() {
    isMobile = mobileQuery.matches
    const trackRect = track.getBoundingClientRect()
    thresholds = nodes.map((node) => {
      const nodeRect = node.getBoundingClientRect()
      if (isMobile) {
        if (!trackRect.height) return 0
        return (nodeRect.top + nodeRect.height / 2 - trackRect.top) / trackRect.height
      }
      if (!trackRect.width) return 0
      return (nodeRect.left + nodeRect.width / 2 - trackRect.left) / trackRect.width
    })
  }

  function computeProgress() {
    const vh = window.innerHeight
    const rect = track.getBoundingClientRect()
    const startTop = vh * 0.7
    const endTop = vh * 0.85 - rect.height
    const span = startTop - endTop
    if (span <= 0) return 1
    return Math.min(1, Math.max(0, (startTop - rect.top) / span))
  }

  function applyProgress(progress) {
    maxProgress = Math.max(maxProgress, progress)
    if (isMobile) {
      fill.style.height = `${maxProgress * 100}%`
      fill.style.width = ''
    } else {
      fill.style.width = `${maxProgress * 100}%`
      fill.style.height = ''
    }
    columns.forEach((col, i) => {
      const reached = maxProgress >= thresholds[i] - 0.001
      col.classList.toggle('is-active', reached)
      nodes[i].classList.toggle('is-active', reached)
      cards[i].classList.toggle('is-active', reached)
    })
    if (maxProgress >= 1) lock()
  }

  function lock() {
    if (locked) return
    locked = true
    window.removeEventListener('scroll', onScroll)
    window.removeEventListener('resize', onResize)
    sectionObserver.disconnect()
  }

  function onScroll() {
    if (locked || rafId) return
    rafId = requestAnimationFrame(() => {
      rafId = null
      applyProgress(computeProgress())
    })
  }

  function onResize() {
    if (locked) return
    measureThresholds()
    applyProgress(computeProgress())
  }

  function runAutoFill() {
    const duration = 1600
    const start = performance.now()
    function step(now) {
      applyProgress(Math.min(1, (now - start) / duration))
      if (!locked) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }

  const sectionObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          measureThresholds()
          const initial = computeProgress()
          if (initial >= 1) {
            runAutoFill()
            return
          }
          applyProgress(initial)
          window.addEventListener('scroll', onScroll, { passive: true })
          window.addEventListener('resize', onResize, { passive: true })
        } else {
          window.removeEventListener('scroll', onScroll)
          window.removeEventListener('resize', onResize)
        }
      })
    },
    { threshold: 0 }
  )
  sectionObserver.observe(section)
}
