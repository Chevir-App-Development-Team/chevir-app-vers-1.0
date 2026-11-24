import { t } from '../lib/i18n.js'
import { TEAM_LEADS, TEAM_MEMBERS } from './teamData.js'

// public/ altındakı şəkillərə BASE_URL ilə istinad (bax contentSections.js
// eyni şərhi) - teamData.js-dəki yol kök "/"-siz saxlanılır (məs.
// "team/ad.jpg"), burada BASE_URL-lə birləşdirilir.
const BASE_URL = import.meta.env.BASE_URL

const EXT_ICON_MARKUP = `<svg class="team-trust__card-link-icon" viewBox="0 0 11 11" aria-hidden="true"><path d="M3 8 8 3M4 3h4v4" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>`

// "No profile" yer tutucusu - brend rəngləri (Chevir Blue/Midnight, opasitiya
// ilə yumşaldılmış), hələ heç bir real avatar yoxdur. teamData.js-dəki
// `avatar` sahəsi dolduranda bu placeholder YOX, <img> render olunur.
const AVATAR_PLACEHOLDER_MARKUP = `
  <svg class="team-avatar__placeholder" viewBox="0 0 64 64" aria-hidden="true">
    <circle class="team-avatar__placeholder-bg" cx="32" cy="32" r="32" />
    <circle class="team-avatar__placeholder-icon" cx="32" cy="24" r="12" />
    <path class="team-avatar__placeholder-icon" d="M8 58c4-13.5 13-20.5 24-20.5S52 44.5 56 58" />
  </svg>`

function avatarMarkup(member, name) {
  if (member.avatar) {
    return `<img class="team-avatar__img" src="${BASE_URL}${member.avatar}" alt="${name}" loading="lazy" />`
  }
  return AVATAR_PLACEHOLDER_MARKUP
}

function cardMarkup(ns, index, avatarData) {
  const name = t(`komanda.${ns}.${index}.name`)
  return `
      <div class="team-card">
        <div class="team-avatar">${avatarMarkup(avatarData, name)}</div>
        <h3 class="team-card__name">${name}</h3>
        <p class="team-card__role">${t(`komanda.${ns}.${index}.role`)}</p>
        <p class="team-card__bio">${t(`komanda.${ns}.${index}.bio`)}</p>
      </div>`
}

// /komanda səhifəsinin tək adlandırılmış başlığı - haqqimizda-nın tam-ekran
// about-head-indən FƏRQLİ olaraq KOMPAKT (bax design-ref/mockups/04-komanda.png):
// bir sətirlik başlıq, dərhal altında komanda şəbəkəsi görünür.
export const teamHeadMarkup = `
<section class="team-head page-head" aria-labelledby="team-head-heading">
  <div class="reveal">
    <h1 id="team-head-heading" class="team-head__title">
      <span class="team-head__title-light">${t('komanda.head.title.line1')}</span>
      <span class="team-head__title-bold">${t('komanda.head.title.line2')}</span>
    </h1>
    <p class="team-head__lead">${t('komanda.head.lead')}</p>
  </div>
</section>
`

// Birinci sətir: 3 rəhbər, ortalanmış, öz sətrində. Altında qalan 6 nəfər
// (bax team.css: ≥1200px tək sətir, 700-1199px 3 sütun, <700px 1 sütun -
// design-ref/mockups/04-komanda.png və 04b-komanda-mobil.png-ə uyğun).
export const teamGridMarkup = `
<section class="team-grid" aria-label="${t('komanda.head.title.line1')} ${t('komanda.head.title.line2')}">
  <div class="reveal">
    <div class="team-leads">
      ${TEAM_LEADS.map((member, i) => cardMarkup('leads', i, member)).join('\n      ')}
    </div>
    <div class="team-members">
      ${TEAM_MEMBERS.map((member, i) => cardMarkup('members', i, member)).join('\n      ')}
    </div>
  </div>
</section>
`

// "Arxamızda nə dayanır" - c2 variantı: açıq fonun üstündə tünd künclü blok
// (bax design-ref/mockups/04-komanda.png) - Home-un köhnə nazik-xətli
// .trust-undan FƏRQLİ, komanda səhifəsinə məxsus görünüş (team.css).
export const teamTrustMarkup = `
<section class="team-trust" aria-labelledby="team-trust-heading">
  <div class="reveal">
    <div class="team-trust__panel">
      <div class="team-trust__intro">
        <h2 id="team-trust-heading" class="team-trust__heading">${t('komanda.trust.heading')}</h2>
        <p class="team-trust__lead">${t('komanda.trust.lead')}</p>
      </div>
      <div class="team-trust__grid">
        <div class="team-trust__card">
          <p class="team-trust__kicker">${t('komanda.trust.card.0.kicker')}</p>
          <h3 class="team-trust__card-title">${t('komanda.trust.card.0.title')}</h3>
          <p class="team-trust__card-desc">${t('komanda.trust.card.0.desc')}</p>
          <a class="team-trust__card-link" href="${t('komanda.trust.card.0.linkHref')}" target="_blank" rel="noopener noreferrer">
            ${t('komanda.trust.card.0.linkLabel')}
            ${EXT_ICON_MARKUP}
          </a>
        </div>
        <div class="team-trust__card">
          <p class="team-trust__kicker">${t('komanda.trust.card.1.kicker')}</p>
          <h3 class="team-trust__card-title">${t('komanda.trust.card.1.title')}</h3>
          <ul class="team-trust__card-list">
            <li>${t('komanda.trust.card.1.list.0')}</li>
            <li>${t('komanda.trust.card.1.list.1')}</li>
            <li>${t('komanda.trust.card.1.list.2')}</li>
            <li>${t('komanda.trust.card.1.list.3')}</li>
          </ul>
        </div>
        <div class="team-trust__card">
          <p class="team-trust__kicker">${t('komanda.trust.card.2.kicker')}</p>
          <h3 class="team-trust__card-title">${t('komanda.trust.card.2.title')}</h3>
          <p class="team-trust__card-desc">${t('komanda.trust.card.2.desc')}</p>
        </div>
      </div>
    </div>
  </div>
</section>
`
