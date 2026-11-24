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
  footerMarkup,
} from './contentSections.js'

// Problem/Pipeline/Loop/Fərqimiz/Harada işləyir/Hazırkı nəticələr/Təsir
// /haqqimizda səhifəsinə köçürülüb (bax contentSections.js, src/haqqimizda/
// main.js) - Home artıq bunları göstərmir, markup TƏKRAR yaradılmır.
// Trust/Team /komanda səhifəsinə köçürülüb (bax team.js) - contentSections.js-
// dəki trustMarkup/teamMarkup eksportları və onların CSS-i hələ qalır (bax
// həmin faylların başındakı şərh), bura yalnız çağırış/import silinib.
export const contentMarkup = `
${valuesMarkup}

${teknofestMarkup}

${bakuidMarkup}

${roadmapMarkup}

${nextMarkup}

${footerMarkup}
`

export function initContent() {
  setupReveal()
  setupSectionBackgrounds()
  setupFullBleedBackgrounds()
  initNext()
}
