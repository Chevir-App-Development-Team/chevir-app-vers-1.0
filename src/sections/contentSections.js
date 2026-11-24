import { t } from '../lib/i18n.js'
import { footerLinksMarkup } from './navbar.js'
import { HAND_POSE_OPEN, HAND_CONNECTIONS } from '../lib/handPoses.js'
import {
  BRAND_LOGO_BLOB_A_D,
  BRAND_LOGO_BLOB_B_D,
  BRAND_LOGO_DOT_LEFT,
  BRAND_LOGO_DOT_RIGHT,
  BRAND_LOGO_VIEWBOX,
} from '../lib/brandLogo.js'

// public/ altındakı asset-lərə mütləq "/..." yolla deyil, BASE_URL ilə
// istinad olunur (kök yolda "/" verir, amma alt qovluqda yayımlansa da işləyər).
const BASE_URL = import.meta.env.BASE_URL

// public/wordmark.svg-nin dəyişməz kopyası (hero.js-in özünün eyni prinsiplə
// WORDMARK_MARKUP-u kimi) - currentColor ilə əlaqə/footer bölməsində böyük,
// fon elementi kimi (aşağı opasitiya, bulanıq). viewBox 0 0 81 24 (əsl fayl
// ilə eyni).
const CONTACT_WORDMARK_MARKUP = `
  <path d="M72.418 13.7919C72.418 8.92787 75.49 6.46387 80.354 6.46387V9.98387C77.794 9.98387 76.258 11.2319 76.258 13.7919V22.7519H72.418V13.7919Z" fill="currentColor"/>
  <path d="M66.6309 2.112C66.6309 0.959999 67.5589 0 68.7429 0C69.9269 0 70.8549 0.959999 70.8549 2.112C70.8549 3.328 69.9269 4.256 68.7429 4.256C67.5589 4.256 66.6309 3.328 66.6309 2.112ZM66.8229 22.752V6.752H70.6629V22.752H66.8229Z" fill="currentColor"/>
  <path d="M55.8488 22.752L49.8008 6.75195H53.9288L57.8328 17.6L61.7368 6.75195H65.8648L59.8168 22.752H55.8488Z" fill="currentColor"/>
  <path d="M38.0373 12.5118H46.0692C45.3972 10.9438 43.9573 10.0478 42.0373 10.0478C40.1493 10.0478 38.7093 10.9438 38.0373 12.5118ZM42.0373 19.5198C43.6372 19.5198 44.8853 18.9118 45.6533 17.7918H49.8452C48.7892 21.0238 45.9412 23.0398 42.0692 23.0398C37.1092 23.0398 33.7812 19.7118 33.7812 14.7518C33.7812 9.82383 37.1092 6.52783 42.0692 6.52783C47.0292 6.52783 50.3252 9.82383 50.3252 14.7518C50.3252 15.1998 50.2932 15.6158 50.2612 16.0318H37.7492C38.1652 18.2398 39.7653 19.5198 42.0373 19.5198Z" fill="currentColor"/>
  <path d="M21.4455 0.352051V7.87205C22.3735 7.00805 23.6855 6.46405 25.4775 6.46405C30.2455 6.46405 32.3255 10.4321 32.3255 13.2161V22.7521H28.4855V13.3121C28.4855 11.0401 26.8215 10.0161 24.9655 10.0161C23.1095 10.0161 21.4455 11.0401 21.4455 13.3121V22.7521H17.6055V0.352051H21.4455Z" fill="currentColor"/>
  <path d="M3.84 14.7838C3.84 17.7598 5.6 19.5198 8.256 19.5198C10.208 19.5198 11.648 18.5918 12.32 16.9598H16.32C15.456 20.6718 12.48 23.0398 8.288 23.0398C3.328 23.0398 0 19.7118 0 14.7518C0 9.82383 3.328 6.52783 8.288 6.52783C12.448 6.52783 15.456 8.86383 16.288 12.5118H12.288C11.616 10.9438 10.176 10.0478 8.256 10.0478C5.6 10.0478 3.84 11.8078 3.84 14.7838Z" fill="currentColor"/>
`

// side: 'left' | 'right' - dekor ekran kənarına yapışır (bax content.css
// .section-bg--left/--right). Yeni loqonun həndəsəsi (iki damla + iki
// nöqtə, brandLogo.js) - köhnə qövs/ox-ucu formasının tam əvəzi.
export function logoBackgroundMarkup(side) {
  return `
  <div class="section-bg section-bg--logo section-bg--${side}" aria-hidden="true">
    <svg class="section-bg__svg" viewBox="${BRAND_LOGO_VIEWBOX}">
      <g class="section-bg__logo-group">
        <path class="section-bg__logo-shape" d="${BRAND_LOGO_BLOB_A_D}" />
        <path class="section-bg__logo-shape" d="${BRAND_LOGO_BLOB_B_D}" />
        <circle class="section-bg__logo-dot" cx="${BRAND_LOGO_DOT_LEFT.cx}" cy="${BRAND_LOGO_DOT_LEFT.cy}" r="${BRAND_LOGO_DOT_LEFT.r}" />
        <circle class="section-bg__logo-dot" cx="${BRAND_LOGO_DOT_RIGHT.cx}" cy="${BRAND_LOGO_DOT_RIGHT.cy}" r="${BRAND_LOGO_DOT_RIGHT.r}" />
      </g>
    </svg>
  </div>`
}

// 21-nöqtəli əl skeletini (lib/handPoses.js) mərkəzdən aralı salıb sönük
// nöqtə/xətt buludu kimi fon dekoruna çevirir. z oxu 2D fon üçün nəzərə alınmır.
// HAND_CONNECTIONS iki əli ehtiva edir (0-20 və 21-41), amma dekor yalnız
// tək əl (HAND_POSE_OPEN, 21 nöqtə) işlədir - yalnız birinci əlin bağlantıları.
const SINGLE_HAND_CONNECTIONS = HAND_CONNECTIONS.filter(([a, b]) => a < 21 && b < 21)

export function dotsBackgroundMarkup(side) {
  const disperse = 2.4
  const scale = 60
  const offsetX = 100
  const offsetY = 20
  const points = HAND_POSE_OPEN.map(([x, y]) => [
    x * disperse * scale + offsetX,
    y * disperse * scale + offsetY,
  ])
  const lines = SINGLE_HAND_CONNECTIONS.map(([a, b]) => {
    const [x1, y1] = points[a]
    const [x2, y2] = points[b]
    return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" />`
  }).join('')
  const dots = points
    .map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.4" />`)
    .join('')
  return `
  <div class="section-bg section-bg--dots section-bg--${side}" aria-hidden="true">
    <svg class="section-bg__svg" viewBox="0 0 200 200">
      <g class="section-bg__cloud">${lines}${dots}</g>
    </svg>
  </div>`
}

// Hər bölmə ayrıca eksport olunur ki, həm Home (content.js), həm yeni
// alt-səhifələr (məs. haqqimizda/main.js) istədiklərini seçib öz
// sıralarında birləşdirə bilsinlər - TƏKRARLANMIR, TƏK mənbə.

export const problemMarkup = `
<section class="problem" aria-labelledby="problem-heading">
  ${logoBackgroundMarkup('left')}
  <div class="reveal">
    <div class="problem__stat">
      <p class="problem__number">${t('home.problem.stat.number')}</p>
      <p class="problem__stat-desc">
        ${t('home.problem.stat.desc')}
      </p>
    </div>
    <div class="problem__content">
      <h2 id="problem-heading" class="problem__heading">
        ${t('home.problem.heading')}
      </h2>
      <div class="problem__body">
        <p class="problem__paragraph">
          ${t('home.problem.paragraph1')}
        </p>
        <p class="problem__paragraph">
          ${t('home.problem.paragraph2')}
        </p>
      </div>
    </div>
  </div>
</section>
`

export const differenceMarkup = `
<section class="difference" aria-labelledby="difference-heading">
  <div class="reveal">
    <h2 id="difference-heading" class="difference__heading">${t('home.difference.heading')}</h2>
    <div class="difference__grid">
      <div class="difference__item">
        <h3 class="difference__item-title">${t('home.difference.item.0.title')}</h3>
        <p class="difference__item-desc">
          ${t('home.difference.item.0.desc')}
        </p>
      </div>
      <div class="difference__item">
        <h3 class="difference__item-title">${t('home.difference.item.1.title')}</h3>
        <p class="difference__item-desc">
          ${t('home.difference.item.1.desc')}
        </p>
      </div>
      <div class="difference__item">
        <h3 class="difference__item-title">${t('home.difference.item.2.title')}</h3>
        <p class="difference__item-desc">
          ${t('home.difference.item.2.desc')}
        </p>
      </div>
    </div>
  </div>
</section>
`

export const valuesMarkup = `
<section class="values" aria-labelledby="values-heading">
  <div class="reveal">
    <p id="values-heading" class="values__statement">
      ${t('home.values.statement')}
    </p>
    <p class="values__slogan">${t('home.values.slogan')}</p>
    <p class="values__principle">
      ${t('home.values.principle')}
    </p>
  </div>
</section>
`

export const usecasesMarkup = `
<section class="usecases" aria-labelledby="usecases-heading">
  ${dotsBackgroundMarkup('right')}
  <div class="reveal">
    <h2 id="usecases-heading" class="usecases__heading">${t('home.usecases.heading')}</h2>
    <div class="usecases__grid">
      <div class="usecases__item">
        <h3 class="usecases__item-title">${t('home.usecases.item.0.title')}</h3>
        <p class="usecases__item-desc">
          ${t('home.usecases.item.0.desc')}
        </p>
      </div>
      <div class="usecases__item">
        <h3 class="usecases__item-title">${t('home.usecases.item.1.title')}</h3>
        <p class="usecases__item-desc">
          ${t('home.usecases.item.1.desc')}
        </p>
      </div>
      <div class="usecases__item">
        <h3 class="usecases__item-title">${t('home.usecases.item.2.title')}</h3>
        <p class="usecases__item-desc">
          ${t('home.usecases.item.2.desc')}
        </p>
      </div>
      <div class="usecases__item">
        <h3 class="usecases__item-title">${t('home.usecases.item.3.title')}</h3>
        <p class="usecases__item-desc">
          ${t('home.usecases.item.3.desc')}
        </p>
      </div>
    </div>
  </div>
</section>
`

export const resultsMarkup = `
<section class="results" aria-labelledby="results-heading">
  ${logoBackgroundMarkup('left')}
  <div class="reveal">
    <div class="results__intro">
      <h2 id="results-heading" class="results__heading">${t('home.results.heading')}</h2>
      <p class="results__lead">
        ${t('home.results.lead')}
      </p>
    </div>
    <div class="results__accuracy">
      <p class="results__accuracy-number">${t('home.results.accuracy.number')}</p>
      <p class="results__accuracy-desc">
        ${t('home.results.accuracy.desc')}
      </p>
      <p class="results__accuracy-caveat">
        ${t('home.results.accuracy.caveat')}
      </p>
    </div>
    <div class="results__grid">
      <figure class="results__card">
        <div class="results__video-frame">
          <video
            class="results__video"
            data-autoplay-in-view
            muted
            loop
            playsinline
            preload="metadata"
            poster="${BASE_URL}media/predict.jpg"
            aria-labelledby="results-title-0"
            aria-describedby="results-desc-0"
          >
            <source src="${BASE_URL}media/predict.webm" type="video/webm" />
            <source src="${BASE_URL}media/predict.mp4" type="video/mp4" />
          </video>
        </div>
        <figcaption>
          <h3 class="results__card-title" id="results-title-0">${t('home.results.card.0.title')}</h3>
          <p class="results__card-desc" id="results-desc-0">
            ${t('home.results.card.0.desc')}
          </p>
        </figcaption>
      </figure>
      <figure class="results__card">
        <div class="results__video-frame">
          <video
            class="results__video"
            data-autoplay-in-view
            muted
            loop
            playsinline
            preload="metadata"
            poster="${BASE_URL}media/recognise.jpg"
            aria-labelledby="results-title-1"
            aria-describedby="results-desc-1"
          >
            <source src="${BASE_URL}media/recognise.webm" type="video/webm" />
            <source src="${BASE_URL}media/recognise.mp4" type="video/mp4" />
          </video>
        </div>
        <figcaption>
          <h3 class="results__card-title" id="results-title-1">${t('home.results.card.1.title')}</h3>
          <p class="results__card-desc" id="results-desc-1">
            ${t('home.results.card.1.desc')}
          </p>
        </figcaption>
      </figure>
    </div>
  </div>
</section>
`

// Gizlədilib (bax statement.css: .impact{display:none}) - kod silinmir,
// geri qaytarmaq üçün həmin qaydanı sil. Markup hələ DOM-da qalır ki, geri
// qaytarılanda işi yalnız CSS/initLineCarousel-ə qalsın.
export const impactMarkup = `
<section class="impact" id="impact" aria-label="${t('home.impact.ariaLabel')}">
  <div class="line-carousel">
    <p class="line-carousel__line">
      ${t('home.impact.line1')}
    </p>
    <p class="line-carousel__line">
      ${t('home.impact.line2')}
    </p>
  </div>
</section>
`

export const roadmapMarkup = `
<section class="roadmap" aria-labelledby="roadmap-heading">
  ${logoBackgroundMarkup('right')}
  <div class="reveal">
    <h2 id="roadmap-heading" class="roadmap__heading">${t('home.roadmap.heading')}</h2>
    <ol class="roadmap__list">
      <li class="roadmap__item">
        <span class="roadmap__number">01</span>
        <h3 class="roadmap__item-title">${t('home.roadmap.item.0.title')}</h3>
        <p class="roadmap__item-desc">
          ${t('home.roadmap.item.0.desc')}
        </p>
      </li>
      <li class="roadmap__item">
        <span class="roadmap__number">02</span>
        <h3 class="roadmap__item-title">${t('home.roadmap.item.1.title')}</h3>
        <p class="roadmap__item-desc">
          ${t('home.roadmap.item.1.desc')}
        </p>
      </li>
      <li class="roadmap__item">
        <span class="roadmap__number">03</span>
        <h3 class="roadmap__item-title">${t('home.roadmap.item.2.title')}</h3>
        <p class="roadmap__item-desc">
          ${t('home.roadmap.item.2.desc')}
        </p>
      </li>
    </ol>
  </div>
</section>
`

export const trustMarkup = `
<section class="trust" aria-labelledby="trust-heading">
  <div class="reveal">
    <div class="trust__intro">
      <h2 id="trust-heading" class="trust__heading">${t('home.trust.heading')}</h2>
      <p class="trust__lead">
        ${t('home.trust.lead')}
      </p>
    </div>
    <div class="trust__grid">
      <div class="trust__item">
        <h3 class="trust__item-title">${t('home.trust.item.0.title')}</h3>
        <p class="trust__item-desc">${t('home.trust.item.0.desc')}</p>
        <p class="trust__item-meta">
          ${t('home.trust.item.0.meta')}
        </p>
      </div>
      <div class="trust__item">
        <h3 class="trust__item-title">${t('home.trust.item.1.title')}</h3>
        <p class="trust__item-desc">
          ${t('home.trust.item.1.desc')}
        </p>
      </div>
      <div class="trust__item">
        <h3 class="trust__item-title">${t('home.trust.item.2.title')}</h3>
        <p class="trust__item-desc">${t('home.trust.item.2.desc')}</p>
      </div>
    </div>
  </div>
</section>
`

export const teamMarkup = `
<section class="team" aria-labelledby="team-heading">
  ${dotsBackgroundMarkup('left')}
  <div class="reveal">
    <h2 id="team-heading" class="team__heading">${t('home.team.heading')}</h2>
    <div class="team__grid">
      <div class="team__card">
        <h3 class="team__name">${t('home.team.member.0.name')}</h3>
        <p class="team__role">${t('home.team.member.0.role')}</p>
        <p class="team__bio">
          ${t('home.team.member.0.bio')}
        </p>
      </div>
      <div class="team__card">
        <h3 class="team__name">${t('home.team.member.1.name')}</h3>
        <p class="team__role">${t('home.team.member.1.role')}</p>
        <p class="team__bio">
          ${t('home.team.member.1.bio')}
        </p>
      </div>
      <div class="team__card">
        <h3 class="team__name">${t('home.team.member.2.name')}</h3>
        <p class="team__role">${t('home.team.member.2.role')}</p>
        <p class="team__bio">
          ${t('home.team.member.2.bio')}
        </p>
      </div>
    </div>
  </div>
</section>
`

// Footer-in keçid sırası (Haqqımızda/Alətlər/İcma/Komanda/Uğurlar/Növbəti)
// footerLinksMarkup() ilə navbar.js-in buildMenu()-dən gəlir - TƏK mənbə,
// TƏKRARLANMIR (bax navbar.js şərhi). Hər səhifədə eyni (pilot-müraciət
// məqsədi hər yerdə eynidir, bax CLAUDE.md).
export const footerMarkup = `
<footer class="contact" id="pilot" aria-labelledby="contact-heading">
  <div class="contact__bg" aria-hidden="true"></div>
  <div class="contact__grain" aria-hidden="true"></div>
  <svg class="contact__wordmark" viewBox="0 0 81 24" aria-hidden="true">${CONTACT_WORDMARK_MARKUP}</svg>
  <div class="reveal">
    <span class="visually-hidden">${t('common.brand.name')}</span>
    <div class="contact__content">
      <h2 id="contact-heading" class="contact__heading">${t('home.contact.heading')}</h2>
      <ul class="contact__asks">
        <li>${t('home.contact.ask.0')}</li>
        <li>${t('home.contact.ask.1')}</li>
      </ul>
      <a class="contact__cta" href="mailto:${t('home.contact.email')}">${t('home.contact.email')}</a>
      <nav class="contact__page-links" aria-label="${t('common.nav.footerAriaLabel')}">
        ${footerLinksMarkup()}
      </nav>
      <div class="contact__meta">
        <p class="contact__meta-copyright">${t('home.contact.meta.copyright')}</p>
        <p class="contact__meta-slogan">${t('home.contact.meta.slogan')}</p>
      </div>
    </div>
  </div>
</footer>
`
