import './styles/base.css'
import './styles/type-scale.css'
import './styles/sections/navbar.css'
import './styles/sections/splash.css'
import './styles/sections/hero.css'
import './styles/sections/statement.css'
import './styles/sections/content.css'
import './styles/sections/teknofest.css'
import './styles/sections/bakuid.css'

import { ScrollTrigger } from 'gsap/ScrollTrigger'
import './lib/gsapSetup.js'
import { createLenis } from './lib/lenis.js'
import { splashMarkup, initPreloader } from './sections/preloader.js'
import { navbarMarkup, heroMarkup, setupHero, initNavbar } from './sections/hero.js'
import { statementMarkup } from './sections/statement.js'
import { contentMarkup, initContent } from './sections/content.js'

document.querySelector('#app').innerHTML = `
${navbarMarkup}
${splashMarkup}
${heroMarkup}
${statementMarkup}
${contentMarkup}
`

const lenis = createLenis()
setupHero()
initPreloader(lenis, () => {})
initNavbar()
initContent()

// Şəkil/video yüklənməsi bölmələrin hündürlüyünü səhifə tam yerləşəndən
// sonra dəqiqləşdirə bilər - scroll-scrub fon dekorlarının (setupSectionBackgrounds)
// trigger sərhədlərini bu andan sonra təzələyir.
window.addEventListener('load', () => ScrollTrigger.refresh())
