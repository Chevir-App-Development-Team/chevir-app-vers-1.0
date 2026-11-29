import { BRAND_LOGO_MARKUP_WHITE, buildBrandLogoMarkupBlue, BRAND_LOGO_VIEWBOX } from '../lib/brandLogo.js'
import { t, currentLang } from '../lib/i18n.js'
import { lockScroll, unlockScroll } from '../lib/scrollLock.js'
// `[data-start-modal]`/`?start=` ilə İSTƏNİLƏN səhifədən açılan /qeyd/ və /rey/ başlanğıc
// pop-up-ı - navbar.js hər səhifədə yükləndiyi üçün dinləyici bura qoşulur (bax faylın özü:
// markup/CSS/mətn yalnız həqiqətən açılanda dinamik yüklənir, burda əlavə çəki yoxdur).
import '../lib/startModalLauncher.js'

// Naviqasiya paneli üçün loqonun iki nüsxəsi (ağ + göy) üst-üstə yerləşdirilir
// və navbar.css-dəki .is-light sinfinə görə bir-birinin üzərinə sönür/yanır -
// göy nüsxənin gradient id-ləri "navbar" açarı ilə unikaldır (bax brandLogo.js),
// ona görə preloader klonu ilə (başqa açar) heç vaxt toqquşmur.
const NAVBAR_LOGO_MARKUP_BLUE = buildBrandLogoMarkupBlue('navbar')

const BASE = import.meta.env.BASE_URL

// İnvestorlar üçün xarici keçid - həm "Növbəti" dropdown-unda, həm footer-də
// işlədilir (bax footerLinksMarkup aşağıda) - TƏK yerdə saxlanılır.
const INVESTORS_URL = 'https://bakuid.seeder.so/r/bakuid-2026/s/chevir'

// Bütün səhifələrdə eyni mobil/planşet hamburger davranışı (bax navbar.css
// breakpoint bloku - selektorlar `[data-nav-menu]`-a bağlıdır, səhifə adına
// yox, ona görə bura səhifə əlavə etmək CSS-ə TOXUNMADAN kifayətdir).
const MENU_ENABLED_PAGES = ['home', 'tercume', 'nsosyal', 'haqqimizda', 'komanda', 'ugurlar', 'merheleler', 'icma']

// Səhifənin EN/RU qarşılığı. Qarşılığı olmayan səhifədə həmin dil düyməsi
// "tezliklə" bildirişinə düşür (bax langSwitchMarkup). RU-nu bir yerdə
// söndürmək üçün bu xəritəni boş obyektə ({}) qaytarmaq kifayətdir - hamısı
// avtomatik "tezliklə" vəziyyətinə düşər.
const PAGE_EN_PATH = { home: 'en/', haqqimizda: 'en/haqqimizda/', komanda: 'en/komanda/', ugurlar: 'en/ugurlar/', merheleler: 'en/merheleler/', icma: 'en/icma/' }
const PAGE_RU_PATH = { home: 'ru/', haqqimizda: 'ru/haqqimizda/', komanda: 'ru/komanda/', ugurlar: 'ru/ugurlar/', merheleler: 'ru/merheleler/', icma: 'ru/icma/' }

// RU düyməsinin "tezliklə" bildirişi səhifənin dilindən asılı olmayaraq
// HƏMİŞƏ rusca göstərilir (bax langSwitchMarkup) - AZ/EN səhifələrindəki
// i18n `nav.lang.ruSoon` dəyərləri bu düymə üçün artıq işlədilmir.
const RU_SOON_MESSAGE = 'Русская версия скоро появится.'

// AZ səhifə açarı -&gt; cari dilə uyğun href. PAGE_EN_PATH/PAGE_RU_PATH-da
// qarşılığı olmayan açar (tercume, qeyd, rey, danis, nsosyal) üçün
// qəsdən AZ-a düşür - naviqasiya, footer, CTA, loqo və next.js kartları
// BU TƏK funksiyadan keçir ki, dil davranışı bir yerdə qalsın.
export function pageHref(key) {
  const azHref = key === 'home' ? BASE : `${BASE}${key}/`
  if (currentLang === 'en' && PAGE_EN_PATH[key]) return `${BASE}${PAGE_EN_PATH[key]}`
  if (currentLang === 'ru' && PAGE_RU_PATH[key]) return `${BASE}${PAGE_RU_PATH[key]}`
  return azHref
}

// Alət səhifələrinə xas tema (dark/light) keçid düyməsi - `page === 'tercume'` ötürən
// səhifələrin (/tercume/, /qeyd/, /rey/, /danis/ - bunların hamısı eyni açarı ötürür)
// navbar-ına əlavə olunur, digər səhifələrin markup-u dəyişmir. Klik/localStorage məntiqi
// /tercume/-də src/tercume/layout.js-dədir, qeyd/rey/danis-da isə src/lib/toolTheme.js-dədir
// (id ilə seçir, DOM-dakı yerindən asılı deyil).
const TERCUME_THEME_TOGGLE_MARKUP = `
    <button type="button" id="theme-toggle" class="theme-toggle" aria-pressed="false" aria-label="Açıq rejimə keç">
      <svg class="theme-toggle__sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="5" />
        <line x1="12" y1="1" x2="12" y2="3" />
        <line x1="12" y1="21" x2="12" y2="23" />
        <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
        <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
        <line x1="1" y1="12" x2="3" y2="12" />
        <line x1="21" y1="12" x2="23" y2="12" />
        <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
        <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
      </svg>
      <svg class="theme-toggle__moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
      </svg>
    </button>`

const CHEVRON_MARKUP = `<svg class="navbar__chevron" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.4 4.2 6 7.8 9.6 4.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`
const EXT_ICON_MARKUP = `<svg class="navbar__ext-icon" viewBox="0 0 11 11" aria-hidden="true"><path d="M3 8 8 3M4 3h4v4" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>`
const DRAWER_CLOSE_ICON_MARKUP = `<svg class="navbar__drawer-close-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 2l12 12M14 2 2 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`

// Naviqasiyanın məzmun ağacı - həm masaüstü dropdown-lar, həm mobil
// qruplanmış menyu (bax navbar.css breakpoint bloku), həm də footer keçid
// sırası (footerLinksMarkup) BU massivdən qidalanır, TƏKRARLANMIR.
// item sahələri: label, href, todo (hələ səhifə yoxdur), soon (keçid yoxdur,
// "Tezliklə" nişanı), ext (xarici keçid, yeni pəncərə + ↗ ikon).
function buildMenu() {
  return [
    { key: 'about', label: t('common.nav.menu.about.label'), type: 'link', href: pageHref('haqqimizda') },
    {
      key: 'tools',
      label: t('common.nav.menu.tools.label'),
      type: 'dropdown',
      items: [
        { label: t('common.nav.tercume'), desc: t('common.nav.menu.tools.items.0.desc'), href: pageHref('tercume') },
        { label: t('common.nav.menu.tools.items.1.label'), desc: t('common.nav.menu.tools.items.1.desc'), href: pageHref('danis') },
        { label: t('common.nav.nsosyal'), desc: t('common.nav.menu.tools.items.2.desc'), href: pageHref('nsosyal') },
      ],
    },
    {
      key: 'community',
      label: t('common.nav.menu.community.label'),
      type: 'dropdown',
      items: [
        // items.3 /icma/ hazır olanda bura, ilk yerə köçürülüb (əvvəl todo:true, href:'#' idi -
        // eyni etiket/təsvir artıq "İcmaya qoşul" üçün hazırlanmışdı, bax i18n az/common.json).
        { label: t('common.nav.menu.community.items.3.label'), desc: t('common.nav.menu.community.items.3.desc'), href: pageHref('icma') },
        { label: t('common.nav.menu.community.items.0.label'), desc: t('common.nav.menu.community.items.0.desc'), href: pageHref('qeyd') },
        { label: t('common.nav.menu.community.items.1.label'), desc: t('common.nav.menu.community.items.1.desc'), href: pageHref('rey') },
        { label: t('common.nav.menu.community.items.2.label'), desc: t('common.nav.menu.community.items.2.desc'), href: pageHref('danis') },
      ],
    },
    { key: 'team', label: t('common.nav.menu.team.label'), type: 'link', href: pageHref('komanda') },
    { key: 'wins', label: t('common.nav.menu.wins.label'), type: 'link', href: pageHref('ugurlar') },
    {
      key: 'next',
      label: t('common.nav.menu.next.label'),
      type: 'dropdown',
      items: [
        { label: t('common.nav.menu.next.items.0.label'), desc: t('common.nav.menu.next.items.0.desc'), href: pageHref('merheleler') },
        { label: t('common.nav.menu.next.items.1.label'), desc: t('common.nav.menu.next.items.1.desc'), soon: true },
        { label: t('common.nav.investors'), desc: t('common.nav.menu.next.items.2.desc'), href: INVESTORS_URL, ext: true },
      ],
    },
  ]
}

// Dropdown panelinin tək elementi (başlıq + ya təsvir, ya "tezliklə"/xarici
// nişanı) - həm masaüstü üzən paneldə, həm mobil qruplanmış siyahıda eyni
// markup işlədilir (bax navbar.css breakpoint-ə görə yenidən-stilləndirmə).
function panelItemMarkup(item) {
  if (item.soon) {
    return `
      <span class="navbar__panel-item is-muted" aria-disabled="true">
        <span class="navbar__panel-item-row">
          <span class="navbar__panel-item-title">${item.label}</span>
          <span class="navbar__soon-badge">${t('common.nav.soonBadge')}</span>
        </span>
        ${item.desc ? `<span class="navbar__panel-item-desc">${item.desc}</span>` : ''}
      </span>`
  }
  const extAttrs = item.ext ? ' target="_blank" rel="noopener noreferrer"' : ''
  const extIcon = item.ext ? EXT_ICON_MARKUP : ''
  const extHint = item.ext ? `<span class="visually-hidden"> ${t('common.nav.externalHint')}</span>` : ''
  return `
      <a class="navbar__panel-item" href="${item.href}"${extAttrs}>
        <span class="navbar__panel-item-row">
          <span class="navbar__panel-item-title">${item.label}</span>
          ${extIcon}
        </span>
        ${item.desc ? `<span class="navbar__panel-item-desc">${item.desc}${extHint}</span>` : extHint}
      </a>`
}

function menuEntryMarkup(entry) {
  if (entry.type === 'link') {
    const todoComment = entry.todo ? `<!-- TODO: ${entry.key} səhifəsi hazır olanda href yenilə -->` : ''
    return `${todoComment}<a class="navbar__link" href="${entry.href}">${entry.label}</a>`
  }
  const panelId = `navbar-panel-${entry.key}`
  return `
    <div class="navbar__item navbar__item--dropdown" data-dropdown>
      <button type="button" class="navbar__link navbar__link--trigger" aria-expanded="false" aria-haspopup="true" aria-controls="${panelId}">
        ${entry.label}
        ${CHEVRON_MARKUP}
      </button>
      <div class="navbar__panel" id="${panelId}">
        <div class="navbar__panel-inner">
          ${entry.items.map(panelItemMarkup).join('\n          ')}
        </div>
      </div>
    </div>`
}

// Mobil qruplanmış menyu (bax navbar.css breakpoint bloku, mockup 02c):
// dropdown-lar qrup etiketi + flat keçidlər kimi, sadə link-lər (Komanda,
// Uğurlar) qalın/qrupsuz görünür. Masaüstü ilə EYNİ `.navbar__item`/
// `.navbar__panel` elementləri işlədilir - CSS breakpoint-ə görə görünüşü
// dəyişir (üzən panel → statik siyahı), JS/DOM TƏKRARLANMIR.
function menuMarkup(menu) {
  return menu.map((entry) => menuEntryMarkup(entry)).join('\n    ')
}

// "AZ | EN | RU" keçidi - iki yerdə işlədilir (masaüstündə CTA-nın yanında,
// hamburger menyusunda ayrıca sətirdə) - bax navbarMarkup aşağıda.
// modifierClass ilə iki nüsxə eyni DOM/CSS əsasını paylaşır, yalnız
// görünmə şərti (media query) fərqlidir.
const LOCALES = [
  { code: 'az', pathMap: null },
  { code: 'en', pathMap: PAGE_EN_PATH },
  { code: 'ru', pathMap: PAGE_RU_PATH },
]

function langSwitchMarkup(page, modifierClass = '') {
  const azHref = page === 'home' ? BASE : `${BASE}${page}/`
  const blocks = LOCALES.map(({ code, pathMap }) => {
    const label = t(`common.nav.lang.${code}`)
    if (code === 'az') {
      const isActive = currentLang === 'az'
      return `<a class="navbar__lang-link${isActive ? ' is-active' : ''}" href="${azHref}" lang="az" hreflang="az"${isActive ? ' aria-current="page"' : ''}>${label}</a>`
    }
    const path = pathMap?.[page]
    const isActive = currentLang === code
    if (path) {
      return `<a class="navbar__lang-link${isActive ? ' is-active' : ''}" href="${BASE}${path}" lang="${code}" hreflang="${code}"${isActive ? ' aria-current="page"' : ''}>${label}</a>`
    }
    // Qarşılığı olmayan dil (bax PAGE_EN_PATH/PAGE_RU_PATH) - heç yerə
    // aparmayan düymə, öz sarğısına (`.navbar__lang-en-wrap`) alınır ki,
    // bitişik tooltip (bax document click listener aşağıda) MƏHZ bu
    // düymənin altında mərkəzlənsin - bütöv "AZ EN RU" sətrinin yox.
    // RU düyməsinin bildirişi səhifənin dilindən asılı olmayaraq həmişə
    // rusca göstərilir (RU_SOON_MESSAGE) - EN üçün mövcud t() davranışı
    // dəyişmir.
    const soonMessage = code === 'ru' ? RU_SOON_MESSAGE : t(`common.nav.lang.${code}Soon`)
    return `<span class="navbar__lang-en-wrap">
        <button type="button" class="navbar__lang-link navbar__lang-link--soon" lang="${code}">${label}</button>
        <span class="navbar__lang-soon" role="status" aria-live="polite" data-message="${soonMessage}"></span>
      </span>`
  })
  return `
    <span class="navbar__lang${modifierClass}">
      ${blocks.join('\n      ')}
    </span>`
}

// Footer-in keçid sırası (bax content.js footerMarkup) - Haqqımızda, Alətlər
// və İcma dropdown-larının bütün uşaqları, Komanda, Uğurlar, Növbəti
// dropdown-unun "tezliklə" olmayan uşaqları ("Oyun" buraya DÜŞMÜR). Href/
// label dəyərləri buildMenu()-dən gəlir ki, TƏK mənbə qalsın.
export function footerLinksMarkup() {
  const menu = buildMenu()
  const about = menu.find((e) => e.key === 'about')
  const tools = menu.find((e) => e.key === 'tools')
  const community = menu.find((e) => e.key === 'community')
  const team = menu.find((e) => e.key === 'team')
  const wins = menu.find((e) => e.key === 'wins')
  const next = menu.find((e) => e.key === 'next')
  const items = [
    about,
    ...tools.items,
    ...community.items,
    team,
    wins,
    ...next.items.filter((item) => !item.soon),
  ]
  return items
    .map((item) => {
      const extAttrs = item.ext ? ' target="_blank" rel="noopener noreferrer"' : ''
      return `<a class="contact__page-link" href="${item.href}"${extAttrs}>${item.label}</a>`
    })
    .join('\n      ')
}

/**
 * Ana səhifə və bütün alt-səhifələr üçün eyni naviqasiya. Ana səhifədə loqo
 * və CTA səhifə daxili anchor-lardır; digər səhifələrdə naviqasiya splash
 * gözləmədən görünür və keçidlər ana səhifəyə qayıdır.
 * @param {{page?: string, light?: boolean}} opts
 */
export function navbarMarkup({ page = 'home', light = false } = {}) {
  const home = page === 'home'
  const hasMenu = MENU_ENABLED_PAGES.includes(page)
  const menu = buildMenu()
  const links = menuMarkup(menu)
  const ctaHref = `${home ? '' : pageHref('home')}#pilot`
  // Drawer-in alt bloku (scroll olmayan hissə) - dil, "Sistemi sına",
  // "Pilot tərəfdaş olun". Masaüstündə bu HEÇ render olunmur (yalnız
  // `hasMenu` səhifələrdə, drawer-list-in bir hissəsi kimi) - masaüstü
  // nüsxələr (.navbar__end-dəki) ayrıca, aşağıda qalır, TƏKRARLANMIR
  // (CSS breakpoint-ə görə hansı nüsxənin göründüyünü seçir).
  const drawerBottomMarkup = hasMenu
    ? `
    <div class="navbar__drawer-bottom">
      ${langSwitchMarkup(page, ' navbar__lang--menu')}
      <a class="navbar__try navbar__try--menu" href="${pageHref('tercume')}">${t('common.nav.tercume')}</a>
      <a class="navbar__cta navbar__cta--menu" href="${ctaHref}">${t('common.nav.cta')}</a>
    </div>`
    : ''
  // "Sistemi sına" outline düyməsi - masaüstündə və planşet topbar-da bütün
  // səhifələrdə görünür, mobil (<768px) topbar-da gizlənir (bax navbar.css) -
  // drawer-in alt blokundaki nüsxə həmin enlərdə onu əvəz edir.
  const tryButtonMarkup = `<a class="navbar__try" href="${pageHref('tercume')}">${t('common.nav.tercume')}</a>`
  const cls = `${home ? '' : ' is-revealed'}${light ? ' is-light' : ''}`
  const navMenuAttr = hasMenu ? ' data-nav-menu' : ''
  return `
<header class="navbar${cls}" data-navbar data-page="${page}"${navMenuAttr}>
  <a class="navbar__brand" href="${home ? '#top' : pageHref('home')}">
    <span class="navbar__logo" aria-hidden="true">
      <svg class="navbar__logo-svg navbar__logo-svg--dark" viewBox="${BRAND_LOGO_VIEWBOX}">${BRAND_LOGO_MARKUP_WHITE}</svg>
      <svg class="navbar__logo-svg navbar__logo-svg--light" viewBox="${BRAND_LOGO_VIEWBOX}">${NAVBAR_LOGO_MARKUP_BLUE}</svg>
    </span>
    <span class="navbar__name">${t('common.brand.name')}</span>
  </a>
  <div class="navbar__end">
    ${langSwitchMarkup(page)}${page === 'tercume' ? TERCUME_THEME_TOGGLE_MARKUP : ''}${tryButtonMarkup}
    <a class="navbar__cta" href="${ctaHref}">${t('common.nav.cta')}</a>
  </div>
  <button class="navbar__toggle" type="button" aria-expanded="false" aria-controls="navbar-links" aria-label="${t('common.nav.toggleAriaLabel')}">
    <svg class="navbar__toggle-icon" viewBox="0 0 16 16" aria-hidden="true">
      <line class="navbar__toggle-bar" x1="0" y1="4" x2="16" y2="4" />
      <line class="navbar__toggle-bar" x1="0" y1="8" x2="16" y2="8" />
      <line class="navbar__toggle-bar" x1="0" y1="12" x2="16" y2="12" />
    </svg>
  </button>
  <div class="navbar__scrim" data-nav-scrim></div>
  <nav class="navbar__links" id="navbar-links" role="dialog" aria-modal="true" aria-label="${t('common.nav.toggleAriaLabel')}">
    <div class="navbar__drawer-head">
      <button type="button" class="navbar__drawer-close" data-nav-close aria-label="${t('common.nav.toggleAriaLabel')}">
        ${DRAWER_CLOSE_ICON_MARKUP}
      </button>
    </div>
    <div class="navbar__drawer-list">
      ${links}
    </div>${drawerBottomMarkup}
  </nav>
</header>
`
}

// Scroll > 0px-dən sonra görünən qatı fon/"kölgə" (.is-scrolled) - home-da
// hero.js-dəki initNavbar() özü idarə edir (digər bölmə detektoru ilə
// birləşik), digər səhifələrdə həmin EYNİ sinif üçün bu kiçik köməkçi
// istifadə olunur ki, xətt scroll vəziyyətindən asılı olmayaraq həmişə
// görünməsin (əvvəlki bug: markup-a hardcode olunurdu).
// Həddin əvvəlki dəyəri (40px) ölçülüb: /qeyd/, /rey/, /danis/, /nsosyal/
// kimi səhifələrdə başlıq mətni navbarın altından elə yaxın başlayır ki,
// scrollY təxminən 10-17px-də artıq navbarla üst-üstə düşür - 40px həddi
// isə bu məzmun şəffaf navbarın ARXASINDAN keçərkən hələ fon qoymur
// (Playwright-də iPhone 13 emulyasiyası ilə ölçülüb: scrollY=17-də
// overlap=true, isScrolled hələ false). 0-a endirilib ki, fon scroll
// başlayan kimi dərhal qoyulsun.
export function initScrollShadow(navbarEl) {
  if (!navbarEl) return
  const update = () => navbarEl.classList.toggle('is-scrolled', scrollY > 0)
  update()
  addEventListener('scroll', update, { passive: true })
}

// Ümumi tünd/açıq keçid - NAVBAR-ın öz hündürlüyünün ortasını probe nöqtəsi
// kimi işlədir, verilmiş CSS seçicisinə uyan bölmələrdən biri bu nöqtəni
// örtəndə `.is-light` əlavə olunur. Əvvəllər bu məntiq (updateNavbarMode)
// YALNIZ hero.js-də, YALNIZ home üçün yazılmışdı - indi haqqımızda/komanda
// səhifələrində də işlədiyi üçün buraya, ÜMUMİ funksiya kimi çıxarılıb.
// `offsetTop` YOX, hər dəfə TƏZƏDƏN oxunan getBoundingClientRect() işlədilir
// - pin olunan bölmələr səhifəyə pin-spacer hündürlüyü əlavə edir, statik/
// keşlənmiş dəyər həmin əlavədən sonra köhnəlmiş qalardı.
// `heroSelector` İSTƏYƏ BAĞLIDIR - verilsə, `.is-over-hero` da izlənir (hero
// üzərində CTA düyməsinin rəngini TƏRS ETMƏMƏK üçün, bax navbar.css
// `.is-light.is-over-hero .navbar__cta`).
export function initNavbarSectionMode(navbarEl, { lightSelector, heroSelector } = {}) {
  if (!navbarEl || !lightSelector) return
  const lightSections = Array.from(document.querySelectorAll(lightSelector))
  if (!lightSections.length) return
  const heroEl = heroSelector ? document.querySelector(heroSelector) : null
  const update = () => {
    const probeY = navbarEl.getBoundingClientRect().height / 2
    const isLight = lightSections.some((section) => {
      const rect = section.getBoundingClientRect()
      return rect.top <= probeY && rect.bottom >= probeY
    })
    navbarEl.classList.toggle('is-light', isLight)
    if (heroEl) {
      const heroRect = heroEl.getBoundingClientRect()
      navbarEl.classList.toggle('is-over-hero', heroRect.top <= probeY && heroRect.bottom >= probeY)
    }
  }
  window.addEventListener('scroll', update, { passive: true })
  window.addEventListener('load', update)
  update()
}

// Mobil/planşet sağdan açılan drawer (yalnız `[data-nav-menu]` olan
// səhifələrdə, bax MENU_ENABLED_PAGES + navbar.css) - tək, modul-səviyyəli
// delegated listener (navbar.js hər səhifənin main.js-i tərəfindən import
// olunur, ona görə buraya yazılan kod hər yerdə bir dəfə qoşulur;
// `data-nav-menu` olmayan səhifələrdə düymə display:none qaldığı üçün bu kod
// orda effektsizdir). Desktop/burger ayrılığı (B) navbar.css-dəki `max-width:
// 1279px` qaydası ilə EYNİ ədəddir (ölçülüb, Playwright: desktop sırasının
// (loqo+menyu+dil+Sistemi sına+Pilot+[tema]) ən pis halı - EN info səhifələr -
// 1264px, +16=1280 -> B=1280, B-1=1279).
const DESKTOP_BREAKPOINT_MQ = window.matchMedia('(max-width: 1279px)')

const FOCUSABLE_SELECTOR = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'

function focusableIn(el) {
  return [...el.querySelectorAll(FOCUSABLE_SELECTOR)].filter((node) => !node.disabled && node.offsetParent !== null)
}

// Drawer açıq ikən arxa fonu (naviqasiyanın özü xaric, bax BASE-dəki hər
// səhifənin main.js-i) klaviatura/ekran oxuyucudan gizlədir - səhifə adından
// asılı olmayan ÜMUMI üsul. `navbarEl` body-nin BİRBAŞA uşağı DEYİL (hər
// səhifədə `#app` kimi bir sarğının daxilindədir) - ona görə body-nin
// uşaqlarını yox, navbarEl-dən body-yə qədər HƏR səviyyədə bacı elementləri
// inert edir (yol üzərindəki ata elementlər toxunulmaz qalır, navbarEl-in
// özü də həmişə yolun üzərindədir).
function setBackgroundInert(navbarEl, inert) {
  let node = navbarEl
  while (node && node !== document.body) {
    const parent = node.parentElement
    if (!parent) break
    Array.from(parent.children).forEach((sibling) => {
      if (sibling === node) return
      if (inert) sibling.setAttribute('inert', '')
      else sibling.removeAttribute('inert')
    })
    node = parent
  }
}

function closeNavbarMenu(navbarEl, { restoreFocus = true } = {}) {
  if (!navbarEl.classList.contains('is-menu-open')) return
  navbarEl.classList.remove('is-menu-open')
  const toggle = navbarEl.querySelector('.navbar__toggle')
  toggle?.setAttribute('aria-expanded', 'false')
  setBackgroundInert(navbarEl, false)
  unlockScroll()
  if (restoreFocus) toggle?.focus({ preventScroll: true })
}

function openNavbarMenu(navbarEl) {
  if (navbarEl.classList.contains('is-menu-open')) return
  navbarEl.classList.add('is-menu-open')
  navbarEl.querySelector('.navbar__toggle')?.setAttribute('aria-expanded', 'true')
  setBackgroundInert(navbarEl, true)
  lockScroll()
  // Drawer-in sağ kənarı klassik scrollbar-lı pəncərələrdə HƏQİQİ ekran
  // kənarına çatsın deyə (ölçülüb: `right:0` əvəzinə bu düzəliş lazımdır,
  // bax navbar.css `.navbar__links` şərhi). Paylaşılan `--start-modal-
  // scrollbar-w` (scrollLock.js) BURAYA YARAMAZ - o, scrollbar-ın
  // GÖZDƏN İTMƏSİNƏ GÖRƏ body-ni KÖHNƏ (scrollbar-lı) enə kompensasiya edir,
  // mənə isə HƏMİŞƏ CARİ (lockScroll()-dan SONRAKI) boşluq lazımdır - bu
  // boşluq səhifədən asılı olaraq 0 (scrollbar artıq itib) və ya scrollbar
  // eni (scrollbar qalıb) ola bilər (ölçülüb: /danis/-da 0, /tercume/-da
  // 15px - body.overflow:hidden-in html-in öz scrollbar-ına təsiri səhifənin
  // DOM quruluşundan asılıdır).
  const edgeGap = Math.max(0, window.innerWidth - document.documentElement.clientWidth)
  navbarEl.style.setProperty('--navbar-drawer-edge-gap', `${edgeGap}px`)
  const drawer = navbarEl.querySelector('.navbar__links')
  drawer?.querySelector('.navbar__drawer-close')?.focus({ preventScroll: true })
}

document.addEventListener('click', (event) => {
  const toggle = event.target.closest('.navbar__toggle')
  if (toggle) {
    const navbarEl = toggle.closest('[data-navbar]')
    if (!navbarEl) return
    if (navbarEl.classList.contains('is-menu-open')) closeNavbarMenu(navbarEl, { restoreFocus: false })
    else openNavbarMenu(navbarEl)
    return
  }

  const openNavbar = document.querySelector('.navbar.is-menu-open')
  if (!openNavbar) return
  if (event.target.closest('[data-nav-close]') || event.target.closest('[data-nav-scrim]')) {
    closeNavbarMenu(openNavbar)
    return
  }
  // Drawer daxilində keçid seçiləndə bağlanır (lövbər deyil, dropdown
  // trigger-i YOX - o, qrupu açır/bağlayır, keçid deyil).
  if (event.target.closest('.navbar__links a[href]')) {
    closeNavbarMenu(openNavbar, { restoreFocus: false })
  }
})

// Pəncərə B-dən böyüyəndə (desktop) açıq drawer avtomatik bağlanır - CSS/JS
// B-si sinxron olduğu üçün bu hadisə dəqiq CSS-in masaüstü görünüşə keçdiyi
// anda atəşlənir.
DESKTOP_BREAKPOINT_MQ.addEventListener('change', (event) => {
  if (event.matches) return
  const openNavbar = document.querySelector('.navbar.is-menu-open')
  if (openNavbar) closeNavbarMenu(openNavbar, { restoreFocus: false })
})

// Drawer daxilində Tab fokus tələsi.
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Tab') return
  const openNavbar = document.querySelector('.navbar.is-menu-open')
  if (!openNavbar) return
  const drawer = openNavbar.querySelector('.navbar__links')
  if (!drawer || !drawer.contains(document.activeElement)) return
  const items = focusableIn(drawer)
  if (!items.length) return
  const first = items[0]
  const last = items.at(-1)
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
})

// ---------- Naviqasiya dropdown-ları (Haqqımızda/Alətlər/İcma/Növbəti) ----------
// Hover (gecikməli bağlanma) + klik (toggle) + Esc + kənara klik + fokusun
// panel xaricinə çıxması. Hover və klik AYRI vəziyyət kimi izlənir
// (`is-open` = hover VƏ YA klik; `data-pinned` = klikdən açıq saxlanılıb) -
// əks halda siçan ilə trigger-ə klikləmək əvvəlcə HƏMİŞƏ öz mouseover-unu
// atəşləyir (panel artıq `is-open`-dir), klik isə bunu "artıq açıqdır" sayıb
// dərhal BAĞLAYARDI (yoxlanıb: Playwright-ın click()-i də eyni sıra ilə
// işləyir). `pinned` olan dropdown mouseleave-dən TƏSİRLƏNMİR - yalnız Esc/
// kənara klik/fokusun çıxması bağlayır. Mobil enlərdə panel CSS-dən statik/
// həmişə-açıq göstərilir (bax navbar.css) - bu JS məntiqi orda da işləyir,
// sadəcə vizual nəticəsi yoxdur (zərərsiz).
let dropdownCloseTimer = null

function setDropdownOpen(dropdownEl, open) {
  dropdownEl.classList.toggle('is-open', open)
  dropdownEl.querySelector('.navbar__link--trigger')?.setAttribute('aria-expanded', String(open))
}

function closeAllDropdowns() {
  document.querySelectorAll('[data-dropdown]').forEach((el) => {
    el.dataset.pinned = 'false'
    setDropdownOpen(el, false)
  })
}

// Drawer (mobil/planşet) içində hover-ə ehtiyac yoxdur - toxunuşda hover
// konsepti mənasızdır, həm də tullanan/yığılan akkordeon animasiyası
// zamanı sabit qalan kursor altında brauzerin yenidən hit-test etməsi
// (layout dəyişəndə stasionar kursor üçün sintetik mouseover) qrupu
// bağlandıqdan dərhal sonra YENİDƏN açırdı (yoxlanıb, Playwright) - drawer
// açıq olanda hover tamamilə iqnor olunur, yalnız klik/toxunuş işləyir.
function isInsideOpenDrawer(dropdownEl) {
  return !!dropdownEl.closest('.navbar.is-menu-open')
}

document.addEventListener('mouseover', (event) => {
  const dropdownEl = event.target.closest('[data-dropdown]')
  if (!dropdownEl || isInsideOpenDrawer(dropdownEl)) return
  clearTimeout(dropdownCloseTimer)
  document.querySelectorAll('[data-dropdown].is-open').forEach((el) => {
    if (el !== dropdownEl) {
      el.dataset.pinned = 'false'
      setDropdownOpen(el, false)
    }
  })
  setDropdownOpen(dropdownEl, true)
})

document.addEventListener('mouseout', (event) => {
  const dropdownEl = event.target.closest('[data-dropdown]')
  if (!dropdownEl || dropdownEl.contains(event.relatedTarget) || isInsideOpenDrawer(dropdownEl)) return
  if (dropdownEl.dataset.pinned === 'true') return
  dropdownCloseTimer = setTimeout(() => setDropdownOpen(dropdownEl, false), 150)
})

document.addEventListener('click', (event) => {
  const trigger = event.target.closest('.navbar__link--trigger')
  if (trigger) {
    const dropdownEl = trigger.closest('[data-dropdown]')
    if (!dropdownEl) return
    const pin = dropdownEl.dataset.pinned !== 'true'
    document.querySelectorAll('[data-dropdown]').forEach((el) => {
      if (el !== dropdownEl) {
        el.dataset.pinned = 'false'
        setDropdownOpen(el, false)
      }
    })
    dropdownEl.dataset.pinned = String(pin)
    setDropdownOpen(dropdownEl, pin)
    return
  }
  if (!event.target.closest('[data-dropdown]')) closeAllDropdowns()
})

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return
  const openNavbar = document.querySelector('.navbar.is-menu-open')
  const openDd = document.querySelector('[data-dropdown].is-open')
  if (openDd) {
    openDd.dataset.pinned = 'false'
    setDropdownOpen(openDd, false)
    openDd.querySelector('.navbar__link--trigger')?.focus()
    return
  }
  if (!openNavbar) return
  closeNavbarMenu(openNavbar)
  openNavbar.querySelector('.navbar__toggle')?.focus()
})

// Klaviatura ilə Tab edərək panel xaricinə çıxanda (iki tick sonra - əks
// halda yeni fokuslanan element hələ `document.activeElement`-ə çatmamış
// yoxlanıla bilər) dropdown-u bağlayır.
document.addEventListener(
  'focusout',
  (event) => {
    const dropdownEl = event.target.closest('[data-dropdown]')
    if (!dropdownEl) return
    requestAnimationFrame(() => {
      if (!dropdownEl.contains(document.activeElement)) {
        dropdownEl.dataset.pinned = 'false'
        setDropdownOpen(dropdownEl, false)
      }
    })
  },
  true,
)

// EN/RU qarşılığı olmayan səhifədə (bax PAGE_EN_PATH/PAGE_RU_PATH +
// langSwitchMarkup yuxarıda) "coming soon" tooltip - bitişik
// `.navbar__lang-soon` span-ına mətni yazır, 2s sonra özü sönür. Timer
// düymənin üzərindəki DOM node-a bağlıdır (hər nüsxə öz taymerini saxlayır),
// ona görə təkrar klik köhnə taymeri ləğv edib yenisini qurur.
const SOON_VISIBLE_MS = 2000

document.addEventListener('click', (event) => {
  const trigger = event.target.closest('.navbar__lang-link--soon')
  if (!trigger) return
  const tooltip = trigger.nextElementSibling
  if (!tooltip || !tooltip.classList.contains('navbar__lang-soon')) return
  clearTimeout(tooltip._soonHideTimer)
  // aria-live yenidən oxusun deyə hər göstərmədə DOM mutasiyası lazımdır -
  // köhnə mətn eyni olsa belə, textContent təyini uşaq node-u əvəz edir.
  tooltip.textContent = tooltip.dataset.message
  tooltip.classList.add('is-visible')
  tooltip._soonHideTimer = setTimeout(() => {
    tooltip.classList.remove('is-visible')
  }, SOON_VISIBLE_MS)
})

// Mətni YALNIZ fade-out HƏQİQƏTƏN bitəndən sonra silir (bax navbar.css
// `.navbar__lang-soon` keçid/visibility gecikməsi) - əvvəllər klikdəki
// `setTimeout` mətni dərhal silirdi, fon/padding isə 180ms ərzində hələ
// görünən qalırdı ("boş pill" baqı). `transitionend` interrupted fade-in-i
// (təkrar klik) ÖZÜ filtrləyir: əgər gizlənmə yarımçıq kəsilib yenidən
// göstərilirsə, həmin 1→0 keçid LƏĞV OLUNUR və onun `transitionend`-i heç
// vaxt atəşlənmir, ona görə mətn səhvən silinmir.
document.addEventListener('transitionend', (event) => {
  if (event.propertyName !== 'opacity') return
  const tooltip = event.target
  if (!tooltip.classList?.contains('navbar__lang-soon')) return
  if (!tooltip.classList.contains('is-visible')) tooltip.textContent = ''
})
