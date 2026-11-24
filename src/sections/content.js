import gsap from 'gsap'
import { prefersReducedMotion } from '../lib/gsapSetup.js'
import { initLineCarousel } from '../lib/lineCarousel.js'
import { teknofestMarkup } from './teknofest.js'
import { bakuidMarkup } from './bakuid.js'
import { nextMarkup, initNext } from './next.js'
import { topSectionsMarkup, bottomSectionsMarkup, footerMarkup } from './contentSections.js'

export const contentMarkup = `
${topSectionsMarkup}

${teknofestMarkup}

${bakuidMarkup}

${bottomSectionsMarkup}

${nextMarkup}

${footerMarkup}
`

function setupReveal() {
  const targets = document.querySelectorAll('.reveal')
  if (!targets.length) return

  if (prefersReducedMotion) {
    targets.forEach((el) => el.classList.add('is-visible'))
    return
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible')
          observer.unobserve(entry.target)
        }
      })
    },
    { threshold: 0.15 }
  )
  targets.forEach((el) => observer.observe(el))
}

function setupResultsVideos() {
  const videos = document.querySelectorAll('.results__video[data-autoplay-in-view]')
  if (!videos.length) return

  // Videolar kiçik mənbədən gəlir; çərçivə böyüyə bilər, amma video özü öz
  // doğma piksel ölçüsündən böyüməsin (böyüdükdə bulanıqlaşır).
  const capNativeSize = (video) => {
    if (!video.videoWidth || !video.videoHeight) return
    video.style.maxWidth = `min(100%, ${video.videoWidth}px)`
    video.style.maxHeight = `min(100%, ${video.videoHeight}px)`
  }

  videos.forEach((video) => {
    if (video.readyState >= 1) capNativeSize(video)
    else video.addEventListener('loadedmetadata', () => capNativeSize(video), { once: true })
  })

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.play().catch(() => {})
        } else {
          entry.target.pause()
        }
      })
    },
    { threshold: 0.1, rootMargin: '200px' }
  )
  videos.forEach((video) => observer.observe(video))
}

// Fərqli sürətdə, scroll-scrub ilə idarə olunan fon dekorları (tam loqo
// forması / əl nöqtə buludu). Avtomatik hərəkət yoxdur - yalnız scroll ilə.
// "logo" tipi ardıcıl bölmələrdə istiqaməti növbələşir (saat / saat əksinə).
const SECTION_BG_CONFIG = [
  { selector: '.problem', type: 'logo', rotate: 150 },
  { selector: '.usecases', type: 'dots', distance: 34, rotate: -40 },
  { selector: '.results', type: 'logo', rotate: -150 },
  { selector: '.roadmap', type: 'logo', rotate: 150 },
  { selector: '.team', type: 'dots', distance: 30, rotate: 42 },
]

function setupSectionBackgrounds() {
  if (prefersReducedMotion) return

  SECTION_BG_CONFIG.forEach(({ selector, type, distance, rotate }) => {
    const section = document.querySelector(selector)
    if (!section) return

    const scrollTrigger = {
      trigger: section,
      start: 'top bottom',
      end: 'bottom top',
      scrub: 1.3,
    }

    if (type === 'logo') {
      // Mərkəzi nöqtə (viewBox 540,540 - BRAND_LOGO_VIEWBOX-un mərkəzi)
      // ətrafında fırlanır. CSS transform-box: view-box etibarsız çıxdı
      // (qrupu SVG-nin öz sərhədindən kənara fırladıb görünməz edirdi) -
      // svgOrigin GSAP-ın SVG-üçün xüsusi, etibarlı mexanizmidir.
      const group = section.querySelector('.section-bg__logo-group')
      gsap.fromTo(
        group,
        { rotate: 0, svgOrigin: '540 540' },
        { rotate, ease: 'none', scrollTrigger }
      )
    } else {
      const cloud = section.querySelector('.section-bg__cloud')
      gsap.fromTo(
        cloud,
        { yPercent: -distance, rotate: 0 },
        { yPercent: distance, rotate, ease: 'none', scrollTrigger }
      )
    }
  })
}

// .section-bg-lər dar (max-width) mərkəzləşmiş bölmələrin içindən ekranın
// həqiqi kənarına "full-bleed" çıxır. CSS-də 100vw/-50vw ilə edilsəydi,
// klassik scroll zolaqlı brauzerlərdə (100vw zolağı daxil edir,
// clientWidth isə yox) səhifədə üfüqi scroll yaranardı - bax content.css-
// dəki şərh. Əvəzinə clientWidth-ə əsaslanan piksel dəyərləri JS ilə tətbiq
// olunur.
//
// Bu tək başına kifayət deyildi - səbəb TİMİNQ idi: bu funksiya səhifə
// yüklənən kimi işə düşür, o an hələ `html.preloading` aktivdir (base.css:
// `overflow:hidden`), yəni səhifə hələ scroll-lana bilməz və brauzer heç bir
// scroll zolağı ayırmır - clientWidth bu anda TAM pəncərə enidir. Preloader
// bitəndə `preloading` sinfi silinir, səhifə real scroll-lanan olur və
// (klassik/enlik tutan scroll zolaqlı sistemlərdə) zolaq görünür -
// clientWidth bir neçə piksel KİÇİLİR, amma artıq tətbiq olunmuş inline
// width/left köhnə (daha geniş) ölçüdə qalıb qalır. ResizeObserver
// documentElement-in content-box ölçüsündəki İSTƏNİLƏN dəyişikliyi (window
// resize-dən əlavə, məhz scroll zolağının görünüb-yox olmasını da) tutur və
// yenidən tətbiq edir.
function setupFullBleedBackgrounds() {
  const bgs = Array.from(document.querySelectorAll('.section-bg'))
  if (!bgs.length) return

  function update() {
    const vw = document.documentElement.clientWidth
    bgs.forEach((bg) => {
      const parentLeft = bg.parentElement.getBoundingClientRect().left
      bg.style.width = `${vw}px`
      bg.style.left = `${-parentLeft}px`
    })
  }

  update()
  window.addEventListener('resize', update, { passive: true })

  if (window.ResizeObserver) {
    const ro = new ResizeObserver(update)
    ro.observe(document.documentElement)
  }
}

export function initContent() {
  setupReveal()
  setupResultsVideos()
  setupSectionBackgrounds()
  setupFullBleedBackgrounds()
  initNext()
  // Təsir bölməsi müvəqqəti gizlədilib (bax statement.css: .impact{display:none}).
  // Geri qaytarmaq üçün aşağıdakı sətri aç.
  // initLineCarousel('.impact')
}
