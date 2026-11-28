import '../styles/base.css'
import '../styles/type-scale.css'
import '../styles/sections/navbar.css'
import '../styles/sections/merheleler.css'
import '../styles/sections/content.css'

import { ScrollTrigger } from 'gsap/ScrollTrigger'
import '../lib/gsapSetup.js'
import { createLenis } from '../lib/lenis.js'
import { navbarMarkup, initScrollShadow, initNavbarSectionMode } from '../sections/navbar.js'
import {
  merhelelerHeadMarkup,
  merhelelerRowsMarkup,
  merhelelerCardsMarkup,
  initMerhelelerTrack,
} from '../sections/merheleler.js'
import { footerMarkup } from '../sections/contentSections.js'
import { setupReveal } from '../lib/sectionEffects.js'

document.querySelector('#app').innerHTML = `
${navbarMarkup({ page: 'merheleler' })}
${merhelelerHeadMarkup}
${merhelelerRowsMarkup}
${merhelelerCardsMarkup}
${footerMarkup}
`

createLenis()

const navbarEl = document.querySelector('[data-navbar]')
initScrollShadow(navbarEl)
initNavbarSectionMode(navbarEl, { lightSelector: '.merheleler-head, .merheleler-rows, .merheleler-cards' })

setupReveal()
initMerhelelerTrack()

window.addEventListener('load', () => ScrollTrigger.refresh())
