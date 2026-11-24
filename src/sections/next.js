import { t } from '../lib/i18n.js'

// public/ altındakı asset-lərə BASE_URL ilə istinad olunur (digər
// bölmələrdə işlədilən eyni konvensiya, bax contentSections.js/teknofest.js).
const BASE_URL = import.meta.env.BASE_URL

// Şəkillərin öz, həqiqi piksel ölçüsü (public/img/home/card-*.jpg, 1600x1000)
// - img width/height atributları buradan gəlir ki, yüklənmədən əvvəl brauzer
// düzgün nisbətlə yer ayırsın (layout shift olmasın).
const IMG_W = 1600
const IMG_H = 1000

// Defolt sabitlənmiş kart (bax design-ref/mockups/01-ana-sehife.png) - "Sistemi
// sına" elementi. Buna görə onun şəkli eager yüklənir, digər ikisi lazy.
const DEFAULT_ACTIVE_INDEX = 1

// Hover ilə sətirlər arasında keçəndə yanıb-sönməni önləyən gecikmə (həm açılış,
// həm bağlanış üçün eyni taymer - bax initNext aşağıda).
const HOVER_INTENT_DELAY = 80

const ITEMS = [
  {
    key: 'how',
    href: `${BASE_URL}haqqimizda/`,
    img: `${BASE_URL}img/home/card-how.jpg`,
  },
  {
    key: 'try',
    href: `${BASE_URL}tercume/`,
    img: `${BASE_URL}img/home/card-try.jpg`,
  },
  {
    // TODO: /ugurlar/ hazır olanda href yenilə (bax navbar.js eyni "wins" qeydi)
    key: 'wins',
    href: '#',
    img: `${BASE_URL}img/home/card-wins.jpg`,
  },
]

function itemMarkup(item, index) {
  const isActive = index === DEFAULT_ACTIVE_INDEX
  const panelId = `next-panel-${item.key}`
  const triggerId = `next-trigger-${item.key}`
  return `
      <li class="next__item${isActive ? ' is-active' : ''}" data-next-item="${index}">
        <button
          type="button"
          class="next__trigger"
          id="${triggerId}"
          data-next-trigger="${index}"
          aria-expanded="${isActive}"
          aria-controls="${panelId}"
        >
          <span class="next__item-title">${t(`home.next.item.${index}.title`)}</span>
        </button>
        <div class="next__item-body" id="${panelId}" role="region" aria-labelledby="${triggerId}">
          <div class="next__item-body-inner">
            <p class="next__item-desc">${t(`home.next.item.${index}.desc`)}</p>
            <a class="next__cta" href="${item.href}">${t(`home.next.item.${index}.cta`)}</a>
          </div>
        </div>
      </li>`
}

function imageMarkup(item, index) {
  const isActive = index === DEFAULT_ACTIVE_INDEX
  const lazyAttr = isActive ? '' : ' loading="lazy"'
  return `
      <img
        class="next__img${isActive ? ' is-active' : ''}"
        data-next-img="${index}"
        src="${item.img}"
        alt="${t(`home.next.item.${index}.imgAlt`)}"
        width="${IMG_W}"
        height="${IMG_H}"${lazyAttr}
      />`
}

export const nextMarkup = `
<section class="next" aria-labelledby="next-heading">
  <div class="reveal">
    <h2 id="next-heading" class="next__heading">${t('home.next.heading')}</h2>
    <div class="next__grid">
      <ol class="next__list">
        ${ITEMS.map(itemMarkup).join('\n')}
      </ol>
      <div class="next__media">
        ${ITEMS.map(imageMarkup).join('\n')}
      </div>
    </div>
  </div>
</section>
`

// Qarşılaşdırılan iki vəziyyət: `pinnedIndex` (klik/Enter/Space ilə
// sabitlənmiş, maus/klaviatura çıxanda geri qayıdılan default) və
// `previewIndex` (hover/fokus ilə müvəqqəti göstərilən, heç biri yoxdursa
// null). Ekranda göstərilən = previewIndex ?? pinnedIndex - bu yolla bölmə
// HEÇ VAXT tam bağlı qalmır (CLAUDE.md əlçatanlıq qaydası: `role="region"`
// panel-lər JS olmadan da DOM-dadır, defolt sabitlənmiş bənd açıq başlayır).
export function initNext() {
  const section = document.querySelector('.next')
  if (!section) return

  const items = Array.from(section.querySelectorAll('.next__item'))
  const triggers = Array.from(section.querySelectorAll('[data-next-trigger]'))
  const images = Array.from(section.querySelectorAll('[data-next-img]'))

  // (hover: none) toxunma/mobil cihazlarda hover preview YOXDUR - yalnız
  // klik/toxunma ilə sabitlənir (bax CLAUDE.md tapşırığı). Bu, səhifə
  // yüklənəndə BİR DƏFƏ yoxlanılır - cihazın pointer tipi sessiya ərzində
  // dəyişmir.
  const hoverCapable = window.matchMedia('(hover: hover) and (pointer: fine)').matches

  let pinnedIndex = DEFAULT_ACTIVE_INDEX
  let previewIndex = null
  let hoveredIndex = null
  let hoverTimer = null

  function render() {
    const activeIndex = previewIndex ?? pinnedIndex
    items.forEach((item, i) => item.classList.toggle('is-active', i === activeIndex))
    triggers.forEach((trigger, i) => trigger.setAttribute('aria-expanded', String(i === activeIndex)))
    images.forEach((img, i) => img.classList.toggle('is-active', i === activeIndex))
  }

  // Tək paylaşılan taymer - həm açılışı, həm bağlanışı eyni 80ms-lik
  // gecikməyə tabe edir. Sətirlər arasında sürətli keçiddə hər mouseenter/
  // mouseleave əvvəlki gözləyən dəyişikliyi ləğv edir, ona görə tranzit
  // zamanı yanıb-sönmə olmur - yalnız mausun HƏQİQƏTƏN dayandığı sətir
  // fiksasiya olunur.
  function scheduleHoverCommit() {
    clearTimeout(hoverTimer)
    hoverTimer = setTimeout(() => {
      previewIndex = hoveredIndex
      render()
    }, HOVER_INTENT_DELAY)
  }

  items.forEach((item, index) => {
    if (hoverCapable) {
      item.addEventListener('mouseenter', () => {
        hoveredIndex = index
        scheduleHoverCommit()
      })
      item.addEventListener('mouseleave', () => {
        hoveredIndex = null
        scheduleHoverCommit()
      })
    }

    const trigger = triggers[index]

    // Klaviatura: fokus özü hover kimi dərhal açır (sürücü gecikməsi
    // lazım deyil - Tab diskret addımdır, siçan "sweep"i deyil).
    trigger.addEventListener('focusin', () => {
      previewIndex = index
      render()
    })
    trigger.addEventListener('focusout', () => {
      if (previewIndex === index) previewIndex = null
      render()
    })

    // Klik VƏ Enter/Space (native <button> hər ikisini 'click' kimi
    // göndərir) - seçimi sabitləyir, preview-u təmizləyir.
    trigger.addEventListener('click', () => {
      pinnedIndex = index
      previewIndex = null
      render()
    })
  })
}
