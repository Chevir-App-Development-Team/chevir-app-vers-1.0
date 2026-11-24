import '../styles/base.css'
import '../styles/type-scale.css'
import '../styles/sections/navbar.css'
import '../styles/sections/content.css'
import '../styles/sections/team.css'

import { ScrollTrigger } from 'gsap/ScrollTrigger'
import '../lib/gsapSetup.js'
import { createLenis } from '../lib/lenis.js'
import { navbarMarkup, initScrollShadow, initNavbarSectionMode } from '../sections/navbar.js'
import { teamHeadMarkup, teamGridMarkup, teamTrustMarkup } from '../sections/team.js'
import { footerMarkup } from '../sections/contentSections.js'
import { setupReveal } from '../lib/sectionEffects.js'

document.querySelector('#app').innerHTML = `
${navbarMarkup({ page: 'komanda' })}
${teamHeadMarkup}
${teamGridMarkup}
${teamTrustMarkup}
${footerMarkup}
`

createLenis()

const navbarEl = document.querySelector('[data-navbar]')
initScrollShadow(navbarEl)
initNavbarSectionMode(navbarEl, { lightSelector: '.team-head, .team-grid, .team-trust' })

setupReveal()

window.addEventListener('load', () => ScrollTrigger.refresh())
