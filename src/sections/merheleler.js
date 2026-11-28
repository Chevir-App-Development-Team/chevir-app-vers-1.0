import { t } from '../lib/i18n.js'
import { prefersReducedMotion } from '../lib/gsapSetup.js'

const BASE_URL = import.meta.env.BASE_URL

const EXT_ICON_MARKUP = `<svg class="merheleler-card__link-icon" viewBox="0 0 11 11" aria-hidden="true"><path d="M3 8 8 3M4 3h4v4" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>`

// /tercume/-in Lüğət tabındakı real lüğətdən (public/tercume/words/index.json,
// "count": 3173) götürülmüş nümunə sözlər - uydurulmuş deyil, haqqimizda/
// komanda kimi mövcud data mənbəyindən seçilib.
const DICTIONARY_SAMPLE_WORDS = ['abidə', 'abituriyent', 'abonent', 'absurd', 'abzas', 'adaptasiya', 'abort', 'addım']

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
    <div class="merheleler-pin">
      <div class="merheleler-track">
        <div class="merheleler-track__line">
          <div class="merheleler-track__fill" data-track-fill></div>
        </div>
        <div class="merheleler-grid">
          <div class="merheleler-column is-active" data-column="0">
            <div class="merheleler-column__head">
              <span class="merheleler-node is-active" data-node></span>
              <span class="merheleler-pill merheleler-pill--now">${t('merheleler.row.0.label')}</span>
            </div>
            <div class="merheleler-trackcard is-active" data-card>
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
                <div class="merheleler-dict">
                  <ul class="merheleler-dict__list">
                    ${DICTIONARY_SAMPLE_WORDS.slice(0, 6)
                      .map((word) => `<li class="merheleler-dict__item">${word}</li>`)
                      .join('\n                    ')}
                  </ul>
                </div>
              </div>
              <h3 class="merheleler-trackcard__title">${t('home.roadmap.item.2.title')}</h3>
              <p class="merheleler-trackcard__desc">${t('home.roadmap.item.2.desc')}</p>
            </div>
          </div>
          <div class="merheleler-column" data-column="2">
            <div class="merheleler-column__head">
              <span class="merheleler-node" data-node></span>
              <span class="merheleler-pill merheleler-pill--future">${t('merheleler.row.2.label')}</span>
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

// Desktopda native position:sticky pin (JS scroll-hijack YOX) - track
// .merheleler-pin (hündürlüyü trackHeight+distance) içində sticky, üstü
// (--pin-top) ekranın şaquli mərkəzinə düşür. Proqres pin wrapper-in
// viewport-a nisbətən yuxarı kənarının --pin-top-a çatandan sonra nə qədər
// yuxarı sürüşdüyündən (distance px üzərindən) hesablanır. Kiçik ekranda
// (track+navbar+48 > innerHeight) pin YOX, köhnə mövqe-əsaslı düstur
// (startTop/distance) işləyir. Mobildə (<768px) node-lar öz mövqeyinə görə
// ayrı-ayrı aktivləşir, pin tətbiq olunmur. Proqres (target) hər scroll-da
// yenidən hesablanır - İKİ İSTİQAMƏTLİ-dir (monoton artım/kilid yoxdur).
// Görünən dəyər (current) target-i rAF-da exponential ease ilə təqib edir
// (xətt dolğusu transform: scaleX/scaleY) - sütun aktivləşməsi current-ə
// əsaslanır. 1-ci sütun (threshold 0) həmişə aktivdir. Scroll/resize
// listener-ləri yalnız .merheleler-pin ekrana yaxın olanda (IntersectionObserver,
// rootMargin 100%) qoşulu olur.
export function initMerhelelerTrack() {
  const section = document.querySelector('.merheleler-rows')
  if (!section) return

  const pin = section.querySelector('.merheleler-pin')
  const track = section.querySelector('.merheleler-track')
  const fill = track.querySelector('[data-track-fill]')
  const columns = Array.from(section.querySelectorAll('[data-column]'))
  const nodes = columns.map((col) => col.querySelector('[data-node]'))
  const cards = columns.map((col) => col.querySelector('[data-card]'))
  const navbarEl = document.querySelector('[data-navbar]')

  function setAllActive() {
    columns.forEach((col) => col.classList.add('is-active'))
    nodes.forEach((node) => node.classList.add('is-active'))
    cards.forEach((card) => card.classList.add('is-active'))
    fill.style.transform = 'scale(1)'
  }

  if (prefersReducedMotion) {
    setAllActive()
    return
  }

  const mobileQuery = window.matchMedia('(max-width: 767px)')
  let isMobile = mobileQuery.matches
  let pinned = false
  let distance = 420
  let pinTopPx = 0
  let startTop = 0
  let thresholds = nodes.map(() => 0)
  let target = 0
  let current = 0
  let rafId = null
  let lastTime = null
  let resizeTimer = null
  let listening = false

  function measureThresholds() {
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
    // 1-ci sütun həmişə aktivdir - node-un öz piksel mövqeyi (kənar
    // boşluğuna görə) 0-dan bir qədər fərqli ola bilər, bu kiçik fərq
    // progress 0-da reached yoxlamasını (value >= threshold) uğursuz edib
    // açılışda 1-ci sütunun solğun görünməsinə səbəb olurdu.
    thresholds[0] = 0
  }

  function layoutDesktop() {
    const vh = window.innerHeight
    const navbarH = navbarEl ? navbarEl.getBoundingClientRect().height : 0
    const trackHeight = track.offsetHeight

    if (trackHeight + navbarH + 48 > vh) {
      pinned = false
      pin.classList.remove('is-pinned')
      distance = Math.min(640, Math.max(420, vh * 0.6))
      startTop = Math.min(track.getBoundingClientRect().top, vh * 0.7)
      return
    }

    pinned = true
    distance = Math.min(700, Math.max(450, vh * 0.7))
    pinTopPx = Math.max(navbarH + 24, (vh - trackHeight) / 2)
    pin.style.setProperty('--pin-top', `${pinTopPx}px`)
    pin.style.setProperty('--pin-wrapper-height', `${trackHeight + distance}px`)
    pin.classList.add('is-pinned')
  }

  function clearDesktopPin() {
    pinned = false
    pin.classList.remove('is-pinned')
    pin.style.removeProperty('--pin-top')
    pin.style.removeProperty('--pin-wrapper-height')
  }

  function computeTarget() {
    if (isMobile) {
      const rect = track.getBoundingClientRect()
      if (!rect.height) return 0
      const filled = Math.min(rect.height, Math.max(0, window.innerHeight * 0.7 - rect.top))
      return filled / rect.height
    }
    if (pinned) {
      const rect = pin.getBoundingClientRect()
      return Math.min(1, Math.max(0, (pinTopPx - rect.top) / distance))
    }
    const rect = track.getBoundingClientRect()
    return Math.min(1, Math.max(0, (startTop - rect.top) / distance))
  }

  function applyVisual(value) {
    fill.style.transform = isMobile ? `scaleY(${value})` : `scaleX(${value})`
    columns.forEach((col, i) => {
      const reached = value >= thresholds[i]
      col.classList.toggle('is-active', reached)
      nodes[i].classList.toggle('is-active', reached)
      cards[i].classList.toggle('is-active', reached)
    })
  }

  function loop(now) {
    const dt = lastTime ? now - lastTime : 16.67
    lastTime = now
    current += (target - current) * (1 - Math.pow(0.9, dt / 16.67))
    const diff = Math.abs(target - current)
    if (diff < 0.0005) {
      current = target
      applyVisual(current)
      rafId = null
      lastTime = null
      return
    }
    applyVisual(current)
    rafId = requestAnimationFrame(loop)
  }

  function startLoop() {
    if (rafId) return
    lastTime = null
    rafId = requestAnimationFrame(loop)
  }

  function onScroll() {
    target = computeTarget()
    startLoop()
  }

  function onResize() {
    clearTimeout(resizeTimer)
    resizeTimer = setTimeout(() => {
      isMobile = mobileQuery.matches
      if (isMobile) clearDesktopPin()
      else layoutDesktop()
      measureThresholds()
      target = computeTarget()
      current = target
      applyVisual(current)
    }, 150)
  }

  function addListening() {
    if (listening) return
    listening = true
    target = computeTarget()
    current = target
    applyVisual(current)
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize, { passive: true })
  }

  function removeListening() {
    if (!listening) return
    listening = false
    window.removeEventListener('scroll', onScroll)
    window.removeEventListener('resize', onResize)
    if (rafId) {
      cancelAnimationFrame(rafId)
      rafId = null
    }
    lastTime = null
  }

  function runAutoFill() {
    const duration = 1600
    const start = performance.now()
    target = 1
    function step(now) {
      const t = Math.min(1, (now - start) / duration)
      current = t
      applyVisual(current)
      if (t < 1) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }

  if (!isMobile) layoutDesktop()
  measureThresholds()
  target = computeTarget()
  current = target
  applyVisual(current)

  if (document.documentElement.scrollHeight - window.innerHeight < distance + 40) {
    runAutoFill()
  } else {
    const pinObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) addListening()
          else removeListening()
        })
      },
      { rootMargin: '100% 0px' }
    )
    pinObserver.observe(pin)
  }

  window.addEventListener(
    'load',
    () => {
      isMobile = mobileQuery.matches
      if (!isMobile) layoutDesktop()
      measureThresholds()
      target = computeTarget()
      current = target
      applyVisual(current)
    },
    { once: true }
  )
}
