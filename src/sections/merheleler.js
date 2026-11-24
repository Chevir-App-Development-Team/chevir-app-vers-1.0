import { t } from '../lib/i18n.js'

const BASE_URL = import.meta.env.BASE_URL

// Avatar hələ hazır deyil (bax CLAUDE.md "Məzmun qaydaları") - mobil tətbiq
// sətrinin vizualı açıq "Hazırlanır" statuslu yer tutucu, team.js-dəki
// AVATAR_PLACEHOLDER_MARKUP-un eyni həndəsəsi.
const AVATAR_PLACEHOLDER_MARKUP = `
  <svg class="merheleler-phone__placeholder" viewBox="0 0 64 64" aria-hidden="true">
    <circle class="merheleler-phone__placeholder-bg" cx="32" cy="32" r="32" />
    <circle class="merheleler-phone__placeholder-face" cx="32" cy="24" r="12" />
    <path class="merheleler-phone__placeholder-face" d="M8 58c4-13.5 13-20.5 24-20.5S52 44.5 56 58" />
  </svg>`

const EXT_ICON_MARKUP = `<svg class="merheleler-card__link-icon" viewBox="0 0 11 11" aria-hidden="true"><path d="M3 8 8 3M4 3h4v4" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>`

// /tercume/-in Lüğət tabındakı real lüğətdən (public/tercume/words/index.json,
// "count": 3173) götürülmüş nümunə sözlər - uydurulmuş deyil, haqqimizda/
// komanda kimi mövcud data mənbəyindən seçilib.
const DICTIONARY_SAMPLE_WORDS = ['abidə', 'abituriyent', 'abonent', 'abort', 'absurd', 'abzas', 'addım', 'adaptasiya']

export const merhelelerHeadMarkup = `
<section class="merheleler-head" aria-labelledby="merheleler-head-heading">
  <div class="reveal">
    <h1 id="merheleler-head-heading" class="merheleler-head__title">
      <span class="merheleler-head__title-light">${t('merheleler.head.title.line1')}</span>
      <span class="merheleler-head__title-bold">${t('merheleler.head.title.line2')}</span>
    </h1>
  </div>
</section>
`

// 3 sətir, hər sətirdə solda mətn, sağda vizual - .merheleler-row--reverse
// 2-ci sətri tərsinə çevirir (bax merheleler.css). Başlıq/mətn home.roadmap.*
// açarlarından gəlir (TƏK mənbə - Home-dan köçürülən eyni üç mərhələ).
export const merhelelerRowsMarkup = `
<section class="merheleler-rows" aria-label="${t('merheleler.head.title.line1')} ${t('merheleler.head.title.line2')}">
  <div class="reveal">
    <ol class="merheleler-rows__list">
      <li class="merheleler-row">
        <div class="merheleler-row__text">
          <p class="merheleler-row__label">${t('merheleler.row.0.label')}</p>
          <h3 class="merheleler-row__title">${t('home.roadmap.item.0.title')}</h3>
          <p class="merheleler-row__desc">${t('home.roadmap.item.0.desc')}</p>
        </div>
        <div class="merheleler-row__visual">
          <div class="merheleler-code">
            <span class="merheleler-code__tag">${t('merheleler.row.0.exampleLabel')}</span>
            <pre class="merheleler-code__block"><code>POST /v1/translate
{ "text": "salam", "to": "azsl" }</code></pre>
          </div>
        </div>
      </li>
      <li class="merheleler-row merheleler-row--reverse">
        <div class="merheleler-row__text">
          <p class="merheleler-row__label">${t('merheleler.row.1.label')}</p>
          <h3 class="merheleler-row__title">${t('home.roadmap.item.1.title')}</h3>
          <p class="merheleler-row__desc">${t('home.roadmap.item.1.desc')}</p>
        </div>
        <div class="merheleler-row__visual">
          <div class="merheleler-phone" role="img" aria-label="${t('merheleler.row.1.visualAlt')}">
            <div class="merheleler-phone__screen">
              ${AVATAR_PLACEHOLDER_MARKUP}
              <span class="merheleler-phone__status">${t('merheleler.row.1.statusLabel')}</span>
            </div>
          </div>
        </div>
      </li>
      <li class="merheleler-row">
        <div class="merheleler-row__text">
          <p class="merheleler-row__label">${t('merheleler.row.2.label')}</p>
          <h3 class="merheleler-row__title">${t('home.roadmap.item.2.title')}</h3>
          <p class="merheleler-row__desc">${t('home.roadmap.item.2.desc')}</p>
        </div>
        <div class="merheleler-row__visual">
          <div class="merheleler-chips">
            <ul class="merheleler-chips__list">
              ${DICTIONARY_SAMPLE_WORDS.map((word) => `<li class="merheleler-chips__item">${word}</li>`).join('\n              ')}
            </ul>
            <p class="merheleler-chips__count">${t('merheleler.row.2.wordCount')}</p>
          </div>
        </div>
      </li>
    </ol>
  </div>
</section>
`

export const merhelelerCardsMarkup = `
<section class="merheleler-cards" aria-label="${t('merheleler.card.0.heading')} / ${t('merheleler.card.1.heading')}">
  <div class="reveal">
    <div class="merheleler-cards__grid">
      <div class="merheleler-card merheleler-card--dark">
        <h3 class="merheleler-card__heading">${t('merheleler.card.0.heading')}</h3>
        <p class="merheleler-card__desc">${t('merheleler.card.0.desc')}</p>
        <!-- TODO: /icma/ hazır olanda href yenilə -->
        <a class="merheleler-card__cta" href="${BASE_URL}icma/">${t('merheleler.card.0.cta')}</a>
      </div>
      <div class="merheleler-card merheleler-card--light">
        <h3 class="merheleler-card__heading">${t('merheleler.card.1.heading')}</h3>
        <p class="merheleler-card__desc">${t('merheleler.card.1.desc')}</p>
        <!-- TODO: Seeder linki gələcək -->
        <a class="merheleler-card__cta" href="#" target="_blank" rel="noopener noreferrer">
          ${t('merheleler.card.1.cta')}
          ${EXT_ICON_MARKUP}
        </a>
      </div>
    </div>
  </div>
</section>
`
