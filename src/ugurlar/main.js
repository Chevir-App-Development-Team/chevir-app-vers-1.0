import '../styles/base.css'
import '../styles/type-scale.css'
import '../styles/sections/navbar.css'
import '../styles/sections/ugurlarHead.css'
import '../styles/sections/teknofest.css'
import '../styles/sections/bakuid.css'
import '../styles/sections/content.css'

import { ScrollTrigger } from 'gsap/ScrollTrigger'
import '../lib/gsapSetup.js'
import { createLenis } from '../lib/lenis.js'
import { navbarMarkup, initScrollShadow, initNavbarSectionMode } from '../sections/navbar.js'
import { ugurlarHeadMarkup } from '../sections/ugurlarHead.js'
import { teknofestMarkup } from '../sections/teknofest.js'
import { bakuidMarkup } from '../sections/bakuid.js'
import { footerMarkup } from '../sections/contentSections.js'
import { setupReveal } from '../lib/sectionEffects.js'

document.querySelector('#app').innerHTML = `
${navbarMarkup({ page: 'ugurlar' })}
${ugurlarHeadMarkup}
${teknofestMarkup}
${bakuidMarkup}
${footerMarkup}
`

createLenis()

const navbarEl = document.querySelector('[data-navbar]')
initScrollShadow(navbarEl)
// teknofest tünd fondur (daxil edilmir) - bax Home-un eyni siyahısı
// (hero.js LIGHT_SECTION_SELECTOR), bakuid orda da işıqlıdır.
initNavbarSectionMode(navbarEl, { lightSelector: '.ugurlar-head, .bakuid' })

setupReveal()

window.addEventListener('load', () => ScrollTrigger.refresh())
