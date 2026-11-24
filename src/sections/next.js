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

// Hover-intent gecikmələri - açılış demək olar ki, dərhaldır (sətirlər arası
// keçiddə mikro-yanıb-sönmənin qarşısını almaq üçün yalnız 30ms), bağlanış
// isə YALNIZ bütün siyahıdan çıxanda (bax initNext-dəki list-level
// mouseleave) 120ms gözləyir - sətirlər arasında keçid heç vaxt bağlanışı
// tətikləmir (mouseleave item-lərdə DEYİL, `.next__list`-in özündədir).
const HOVER_OPEN_DELAY = 30
const HOVER_CLOSE_DELAY = 120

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
            <div class="next__item-content">
              <p class="next__item-desc">${t(`home.next.item.${index}.desc`)}</p>
              <a class="next__cta" href="${item.href}">${t(`home.next.item.${index}.cta`)}</a>
            </div>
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

// Transition büdcəsindən bir az geniş təhlükəsizlik payı - will-change-i
// animasiya bitəndən sonra təmizləmək üçün (bax flagAnimating aşağıda).
// Ən uzun ssenar: açılış - 240ms grid-rows + 80ms gecikmə + 160ms mətn fade.
const ANIMATION_BUDGET = 500

// Qarşılaşdırılan iki vəziyyət: `pinnedIndex` (klik/Enter/Space ilə
// sabitlənmiş, maus/klaviatura çıxanda geri qayıdılan default) və
// `previewIndex` (hover/fokus ilə müvəqqəti göstərilən, heç biri yoxdursa
// null). Ekranda göstərilən = previewIndex ?? pinnedIndex - bu yolla bölmə
// HEÇ VAXT tam bağlı qalmır (CLAUDE.md əlçatanlıq qaydası: `role="region"`
// panel-lər JS olmadan da DOM-dadır, defolt sabitlənmiş bənd açıq başlayır).
export function initNext() {
  const section = document.querySelector('.next')
  if (!section) return

  const list = section.querySelector('.next__list')
  const items = Array.from(section.querySelectorAll('.next__item'))
  const triggers = Array.from(section.querySelectorAll('[data-next-trigger]'))
  const images = Array.from(section.querySelectorAll('[data-next-img]'))
  const bodies = items.map((item) => item.querySelector('.next__item-body'))

  // (hover: none) toxunma/mobil cihazlarda hover preview YOXDUR - yalnız
  // klik/toxunma ilə sabitlənir (bax CLAUDE.md tapşırığı). Bu, səhifə
  // yüklənəndə BİR DƏFƏ yoxlanılır - cihazın pointer tipi sessiya ərzində
  // dəyişmir.
  const hoverCapable = window.matchMedia('(hover: hover) and (pointer: fine)').matches

  let pinnedIndex = DEFAULT_ACTIVE_INDEX
  let previewIndex = null
  let activeIndex = DEFAULT_ACTIVE_INDEX
  let openTimer = null
  let closeTimer = null

  // Yalnız HƏQİQƏTƏN dəyişən iki element (köhnə/yeni aktiv) keçid müddətincə
  // `will-change` alır, sonra təmizlənir - daimi will-change hər kartda
  // lazımsız kompozit qat yaradardı (CLAUDE.md: yalnız animasiya zamanı).
  function flagAnimating(index) {
    const body = bodies[index]
    const img = images[index]
    body.style.willChange = 'grid-template-rows'
    img.style.willChange = 'opacity, transform'
    setTimeout(() => {
      body.style.willChange = ''
      img.style.willChange = ''
    }, ANIMATION_BUDGET)
  }

  function render() {
    const nextActive = previewIndex ?? pinnedIndex
    if (nextActive !== activeIndex) {
      flagAnimating(activeIndex)
      flagAnimating(nextActive)
      activeIndex = nextActive
    }
    items.forEach((item, i) => item.classList.toggle('is-active', i === activeIndex))
    triggers.forEach((trigger, i) => trigger.setAttribute('aria-expanded', String(i === activeIndex)))
    images.forEach((img, i) => img.classList.toggle('is-active', i === activeIndex))
  }

  if (hoverCapable) {
    items.forEach((item, index) => {
      item.addEventListener('mouseenter', () => {
        clearTimeout(closeTimer)
        clearTimeout(openTimer)
        openTimer = setTimeout(() => {
          previewIndex = index
          render()
        }, HOVER_OPEN_DELAY)
      })
    })

    // Bağlanış TƏK list konteynerinə bağlıdır (item-lərə yox) - `mouseleave`
    // uşaqlar arasında keçiddə TƏTİKLƏNMİR, yalnız siyahının bütöv
    // sərhədindən həqiqətən çıxanda. Ona görə sətirlər arası keçid heç vaxt
    // bağlanış taymerini işə salmır, yalnız açılış taymeri yenilənir.
    list.addEventListener('mouseleave', () => {
      clearTimeout(openTimer)
      closeTimer = setTimeout(() => {
        previewIndex = null
        render()
      }, HOVER_CLOSE_DELAY)
    })
  }

  items.forEach((item, index) => {
    const trigger = triggers[index]

    // Klaviatura: fokus özü hover kimi dərhal açır (sürücü gecikməsi
    // lazım deyil - Tab diskret addımdır, siçan "sweep"i deyil).
    trigger.addEventListener('focusin', () => {
      clearTimeout(openTimer)
      clearTimeout(closeTimer)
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
      clearTimeout(openTimer)
      clearTimeout(closeTimer)
      pinnedIndex = index
      previewIndex = null
      render()
    })
  })
}
