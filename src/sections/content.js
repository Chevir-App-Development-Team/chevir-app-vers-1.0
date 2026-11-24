import {
  setupReveal,
  setupSectionBackgrounds,
  setupFullBleedBackgrounds,
} from '../lib/sectionEffects.js'
import { teknofestMarkup } from './teknofest.js'
import { bakuidMarkup } from './bakuid.js'
import { nextMarkup, initNext } from './next.js'
import {
  valuesMarkup,
  roadmapMarkup,
  trustMarkup,
  teamMarkup,
  footerMarkup,
} from './contentSections.js'

// Problem/Pipeline/Loop/Fərqimiz/Harada işləyir/Hazırkı nəticələr/Təsir
// /haqqimizda səhifəsinə köçürülüb (bax contentSections.js, src/haqqimizda/
// main.js) - Home artıq bunları göstərmir, markup TƏKRAR yaradılmır.
export const contentMarkup = `
${valuesMarkup}

${teknofestMarkup}

${bakuidMarkup}

${roadmapMarkup}

${trustMarkup}

${teamMarkup}

${nextMarkup}

${footerMarkup}
`

export function initContent() {
  setupReveal()
  setupSectionBackgrounds()
  setupFullBleedBackgrounds()
  initNext()
}
