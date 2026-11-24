// Sistemin statik faylları public/tercume/-dadır. Yollar Vite-in base-inə görə
// mütləq qurulur ki, səhifə həm /tercume, həm /tercume/ ünvanında işləsin.
// `import.meta.env` yalnız Vite-dədir; Node-dakı sınaq skriptləri üçün ehtiyat dəyər
const BASE = `${import.meta.env?.BASE_URL ?? '/'}tercume/`

export const ASSET_BASE = `${BASE}assets/`
export const WASM_BASE = `${BASE}wasm`
export const WORDS_BASE = `${BASE}words/`
// Söz modeli (model.onnx + manifest.json)
export const WORD_MODEL_BASE = `${BASE}assets/word_model/`
export const CONT_MODEL_BASE = `${BASE}assets/cont_model/`
export const LETTER_MODEL_BASE = `${BASE}assets/letter_model/`
// Eyni işarənin etiketləri (söz formaları) → bir sinif (tools/build_sign_merge.py)
export const SIGN_MERGE_URL = `${BASE}assets/sign_merge.json`
// İşarələr → Azərbaycan mətni (tools/build_gloss_text.mjs, src/tercume/gloss2text.js)
export const GLOSS_TEXT_URL = `${BASE}assets/gloss_text.json`
// İşarə ardıcıllıqlarının dil modeli: cümlə rejiminin deşifrəsi və alternativləri (tools/build_sign_lm.mjs, E32)
export const SIGN_LM_URL = `${BASE}assets/sign_lm.json`
// Üz kanalı: cümlə bəli/xeyr sualıdırmı — üzdən və tanınan işarələrdən (ml/nonmanual.py, E31, E40)
export const NONMANUAL_URL = `${BASE}assets/nonmanual.json`
