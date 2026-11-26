// Tək mənbə: hansı səhifə hansı JSON namespace-lərini işlədir, və hansı HTML
// giriş nöqtəsi hansı dilə/yola aiddir. Həm build-time HTML plugin-i
// (vite.config.js, Node tərəfi), həm client-side yükləyici (lib/i18n.js,
// browser tərəfi) bu faylı import edir - dəyərlər İKİ YERDƏ YAZILMIR.
// Yeni səhifəni dil üçün qoşmaq: NAMESPACES_BY_PAGE-ə bölmələrini,
// HTML_ENTRIES-ə hər dil üçün bir sətir əlavə et.

export const SITE_URL = 'https://chevirapp.com'

export const DEFAULT_LOCALE = 'az'

// page-açarı → həmin səhifənin istifadə etdiyi i18n JSON fayllarının adları
// (src/i18n/<lang>/<namespace>.json). "common" bütün səhifələrdə lazımdır
// (navbar/footer mətni) - ona görə hər sətirdə var. Hansı page açarının
// işlədiləcəyini <html data-page> atributu müəyyən edir (bax lib/i18n.js).
export const NAMESPACES_BY_PAGE = {
  home: ['common', 'home'],
  tercume: ['common'],
  nsosyal: ['common'],
  haqqimizda: ['common', 'home', 'haqqimizda'],
  komanda: ['common', 'home', 'komanda'],
  ugurlar: ['common', 'home', 'ugurlar'],
  merheleler: ['common', 'home', 'merheleler'],
  // "home" lazımdır - footerMarkup (contentSections.js) home.contact.* açarlarını işlədir,
  // digər alt-səhifələr (haqqimizda/komanda/...) eyni səbəbdən "home"-u artıq daşıyır.
  icma: ['common', 'home', 'icma'],
}

// HTML giriş nöqtəsi (layihə kökündən nisbi yol, vite.config.js-dəki
// rollupOptions.input ilə uyğun) → hansı səhifə/dil/kanonik yol.
export const HTML_ENTRIES = {
  'index.html': { page: 'home', lang: 'az', path: '/' },
  'en/index.html': { page: 'home', lang: 'en', path: '/en/' },
  'ru/index.html': { page: 'home', lang: 'ru', path: '/ru/' },
  'haqqimizda/index.html': { page: 'haqqimizda', lang: 'az', path: '/haqqimizda/' },
  'en/haqqimizda/index.html': { page: 'haqqimizda', lang: 'en', path: '/en/haqqimizda/' },
  'ru/haqqimizda/index.html': { page: 'haqqimizda', lang: 'ru', path: '/ru/haqqimizda/' },
  'komanda/index.html': { page: 'komanda', lang: 'az', path: '/komanda/' },
  'en/komanda/index.html': { page: 'komanda', lang: 'en', path: '/en/komanda/' },
  'ru/komanda/index.html': { page: 'komanda', lang: 'ru', path: '/ru/komanda/' },
  'ugurlar/index.html': { page: 'ugurlar', lang: 'az', path: '/ugurlar/' },
  'en/ugurlar/index.html': { page: 'ugurlar', lang: 'en', path: '/en/ugurlar/' },
  'ru/ugurlar/index.html': { page: 'ugurlar', lang: 'ru', path: '/ru/ugurlar/' },
  'merheleler/index.html': { page: 'merheleler', lang: 'az', path: '/merheleler/' },
  'en/merheleler/index.html': { page: 'merheleler', lang: 'en', path: '/en/merheleler/' },
  'ru/merheleler/index.html': { page: 'merheleler', lang: 'ru', path: '/ru/merheleler/' },
  // AZ-only (EN/RU hələ yoxdur, bax qeyd/rey) - tək sibling olduğu üçün canonical/hreflang
  // avtomatik yalnız az + x-default kimi yaranır (html-plugin.js).
  'icma/index.html': { page: 'icma', lang: 'az', path: '/icma/' },
}
