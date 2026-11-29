import { t } from '../lib/i18n.js'

// /haqqimizda səhifəsinin tək adlandırılmış anı - tam ekran başlıq (bax
// design-ref/mockups/03-haqqimizda.png, head variantı "e"). Hero.js-dəki
// 3D əl/preloader TOXUNULMUR - bu, fərqli, sadə bir bölmədir (yalnız mətn +
// aşağı sürüşdür oxu). Oxun hədəfi #problem-heading - contentSections.js-
// dəki .problem bölməsinin öz başlığı (əlavə id lazım deyil).
export const aboutHeadMarkup = `
<section class="about-head" aria-labelledby="about-head-heading">
  <div class="about-head__inner">
    <h1 id="about-head-heading" class="about-head__title">
      <span class="about-head__title-light">${t('haqqimizda.hero.title.line1')}</span>
      <span class="about-head__title-bold">${t('haqqimizda.hero.title.line2')}</span>
    </h1>
    <p class="about-head__lead">${t('haqqimizda.hero.lead')}</p>
  </div>
  <a class="about-head__cue" href="#problem-heading">
    <span>${t('haqqimizda.hero.scrollCue')}</span>
    <svg class="about-head__cue-icon" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M8 3v10M3.5 8.5 8 13l4.5-4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  </a>
</section>
`
