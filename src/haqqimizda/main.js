import '../styles/base.css'
import '../styles/type-scale.css'
import '../styles/sections/navbar.css'
import '../styles/sections/aboutHead.css'
import '../styles/sections/pipeline.css'
import '../styles/sections/loop.css'
import '../styles/sections/statement.css'
import '../styles/sections/content.css'

import { ScrollTrigger } from 'gsap/ScrollTrigger'
import '../lib/gsapSetup.js'
import { createLenis } from '../lib/lenis.js'
import { navbarMarkup, initScrollShadow, initNavbarSectionMode } from '../sections/navbar.js'
import { aboutHeadMarkup } from '../sections/aboutHead.js'
import { pipelineMarkup, initPipeline } from '../sections/pipeline.js'
import { loopMarkup, initLoop } from '../sections/loop.js'
import {
  problemMarkup,
  differenceMarkup,
  usecasesMarkup,
  resultsMarkup,
  impactMarkup,
  footerMarkup,
} from '../sections/contentSections.js'
import {
  setupReveal,
  setupResultsVideos,
  setupSectionBackgrounds,
  setupFullBleedBackgrounds,
} from '../lib/sectionEffects.js'

document.querySelector('#app').innerHTML = `
${navbarMarkup({ page: 'haqqimizda' })}
${aboutHeadMarkup}
${problemMarkup}
${pipelineMarkup}
${loopMarkup}
${differenceMarkup}
${usecasesMarkup}
${resultsMarkup}
${impactMarkup}
${footerMarkup}
`

createLenis()

// hero.js-dəki initNavbar() BURADA İŞLƏDİLMİR - onun öz tünd/açıq bölmə
// siyahısı (LIGHT_SECTION_SELECTOR) Home-a məxsusdur (.hero, .statement...),
// bu səhifənin açıq bölmələri fərqlidir. Scroll-kölgə + tünd/açıq aşkarlama
// buradakı GENERIK funksiyalarla (navbar.js) öz seçicisi ilə qoşulur.
// Dropdown/hamburger davranışı navbar.js-in modul-səviyyəli kodundan gəlir,
// əlavə init çağırışı tələb etmir.
const navbarEl = document.querySelector('[data-navbar]')
initScrollShadow(navbarEl)
initNavbarSectionMode(navbarEl, { lightSelector: '.about-head, .difference, .usecases, .results' })

initPipeline()
initLoop()
setupReveal()
setupResultsVideos()
setupSectionBackgrounds()
setupFullBleedBackgrounds()

window.addEventListener('load', () => ScrollTrigger.refresh())
