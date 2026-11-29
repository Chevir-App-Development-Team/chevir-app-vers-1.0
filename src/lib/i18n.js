import azCommon from '../i18n/az/common.json'
import azHome from '../i18n/az/home.json'
import azHaqqimizda from '../i18n/az/haqqimizda.json'
import azKomanda from '../i18n/az/komanda.json'
import azUgurlar from '../i18n/az/ugurlar.json'
import azMerheleler from '../i18n/az/merheleler.json'
import azIcma from '../i18n/az/icma.json'
import enCommon from '../i18n/en/common.json'
import enHome from '../i18n/en/home.json'
import enHaqqimizda from '../i18n/en/haqqimizda.json'
import enKomanda from '../i18n/en/komanda.json'
import enUgurlar from '../i18n/en/ugurlar.json'
import enMerheleler from '../i18n/en/merheleler.json'
import enIcma from '../i18n/en/icma.json'
import ruCommon from '../i18n/ru/common.json'
import ruHome from '../i18n/ru/home.json'
import ruHaqqimizda from '../i18n/ru/haqqimizda.json'
import ruKomanda from '../i18n/ru/komanda.json'
import ruUgurlar from '../i18n/ru/ugurlar.json'
import ruMerheleler from '../i18n/ru/merheleler.json'
import ruIcma from '../i18n/ru/icma.json'
import { NAMESPACES_BY_PAGE } from '../i18n/pages.config.js'

const NAMESPACE_FILES = {
  az: { common: azCommon, home: azHome, haqqimizda: azHaqqimizda, komanda: azKomanda, ugurlar: azUgurlar, merheleler: azMerheleler, icma: azIcma },
  en: { common: enCommon, home: enHome, haqqimizda: enHaqqimizda, komanda: enKomanda, ugurlar: enUgurlar, merheleler: enMerheleler, icma: enIcma },
  ru: { common: ruCommon, home: ruHome, haqqimizda: ruHaqqimizda, komanda: ruKomanda, ugurlar: ruUgurlar, merheleler: ruMerheleler, icma: ruIcma },
}

function buildDict(lang, namespaces) {
  const dict = {}
  namespaces.forEach((ns) => {
    const file = NAMESPACE_FILES[lang][ns]
    Object.entries(file).forEach(([key, value]) => {
      dict[`${ns}.${key}`] = value
    })
  })
  return dict
}

// `<html lang>` statik HTML-də (index.html / en/index.html / ru/index.html)
// artıq doğru qoyulub - bu modul yüklənəndə element çoxdan parse olunub, ona
// görə burda sinxron oxumaq təhlükəsizdir (DOMContentLoaded gözləmək lazım deyil).
const htmlLang = document.documentElement.lang
export const currentLang = htmlLang === 'en' || htmlLang === 'ru' ? htmlLang : 'az'

// `<html data-page>` statik HTML-də artıq doğru qoyulub (bax pages.config.js
// şərhi) - tercume/nsosyal kimi öz namespace-i olmayan səhifələr yalnız
// "common"u yükləyir (naviqasiya/footer mətni kifayətdir).
const currentPage = document.documentElement.dataset.page || 'home'
const dict = buildDict(currentLang, NAMESPACES_BY_PAGE[currentPage] || ['common'])

export function t(key) {
  if (!(key in dict)) {
    console.warn(`[i18n] missing key: ${key}`)
    return key
  }
  return dict[key]
}

// Ayrıca yüklənən namespace-lər (məsələn `qeyd`/`rey`) üçün - yuxarıdakı statik `dict`-in
// əksinə, bura yalnız LAZIM OLANDA (başqa səhifədən açılan başlanğıc pop-up-ı kimi) dinamik
// import edilir ki, həmin namespace-lərə ehtiyacı olmayan səhifələrin ilkin yükünə girməsin.
// Qaytarılan obyekt xam JSON-dur (açar prefiksi yoxdur) - `t()`-in paylaşılan lüğətindən asılı
// deyil, çağıran özü saxlayır/işlədir.
const namespaceCache = {}

export function loadNamespace(lang, ns) {
  const key = `${lang}/${ns}`
  if (!namespaceCache[key]) {
    namespaceCache[key] = import(`../i18n/${lang}/${ns}.json`).then((mod) => mod.default ?? mod)
  }
  return namespaceCache[key]
}
