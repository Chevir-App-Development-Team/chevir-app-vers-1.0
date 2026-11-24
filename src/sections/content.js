import {
  setupReveal,
  setupSectionBackgrounds,
  setupFullBleedBackgrounds,
} from '../lib/sectionEffects.js'
import { nextMarkup, initNext } from './next.js'
import {
  valuesMarkup,
  footerMarkup,
} from './contentSections.js'

// Problem/Pipeline/Loop/Fərqimiz/Harada işləyir/Hazırkı nəticələr/Təsir
// /haqqimizda səhifəsinə köçürülüb (bax contentSections.js, src/haqqimizda/
// main.js) - Home artıq bunları göstərmir, markup TƏKRAR yaradılmır.
// Trust/Team /komanda səhifəsinə köçürülüb (bax team.js) - contentSections.js-
// dəki trustMarkup/teamMarkup eksportları və onların CSS-i hələ qalır (bax
// həmin faylların başındakı şərh), bura yalnız çağırış/import silinib.
// Teknofest/Bakuid /ugurlar səhifəsinə köçürülüb (bax teknofest.js/bakuid.js,
// src/ugurlar/main.js) - eyni qayda, markup/CSS qalır, bura yalnız
// çağırış/import silinib.
// Roadmap (Mərhələlər) /merheleler səhifəsinə köçürülüb (bax merheleler.js,
// src/merheleler/main.js) - eyni qayda, contentSections.js-dəki
// roadmapMarkup eksportu qalır, bura yalnız çağırış/import silinib.
export const contentMarkup = `
${valuesMarkup}

${nextMarkup}

${footerMarkup}
`

export function initContent() {
  setupReveal()
  setupSectionBackgrounds()
  setupFullBleedBackgrounds()
  initNext()
}
