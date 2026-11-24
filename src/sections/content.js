import {
  setupReveal,
  setupResultsVideos,
  setupSectionBackgrounds,
  setupFullBleedBackgrounds,
} from '../lib/sectionEffects.js'
import { teknofestMarkup } from './teknofest.js'
import { bakuidMarkup } from './bakuid.js'
import { nextMarkup, initNext } from './next.js'
import {
  problemMarkup,
  differenceMarkup,
  valuesMarkup,
  usecasesMarkup,
  resultsMarkup,
  impactMarkup,
  roadmapMarkup,
  trustMarkup,
  teamMarkup,
  footerMarkup,
} from './contentSections.js'

export const contentMarkup = `
${problemMarkup}

${differenceMarkup}

${valuesMarkup}

${usecasesMarkup}

${resultsMarkup}

${teknofestMarkup}

${bakuidMarkup}

${impactMarkup}

${roadmapMarkup}

${trustMarkup}

${teamMarkup}

${nextMarkup}

${footerMarkup}
`

export function initContent() {
  setupReveal()
  setupResultsVideos()
  setupSectionBackgrounds()
  setupFullBleedBackgrounds()
  initNext()
}
