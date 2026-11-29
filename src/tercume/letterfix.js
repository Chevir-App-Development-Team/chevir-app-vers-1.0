/**
 * Hərf düzəlişi (E44): canlı danışın cümlə modeli 25 hərf bilir — Ç, G, Ğ, X, I, Ö, P AzSLD cümlələrində 10 dəfədən az
 * keçir və onun lüğətinə düşməyib. Cümlə modeli hərf tanıyanda həmin kadrlar ([a − margin, b + margin)) hərf modelinə
 * (letters.js: 32 hərf, hərəkətli hərflər də) verilir; onun ən ehtimallı HƏRFİ ('<none>' yox) fərqlidirsə və payı
 * ≥ minP-dirsə hərf onunla əvəz olunur. Beləcə bilinməyən hərflər də çıxa bilir, qeyd səhifəsinin (/qeyd/) hərf
 * yazıları isə yalnız kiçik hərf modelini yeniləməklə həm hərf rejiminə, həm canlı danışa keçir.
 *
 * AzSLD test yazılarında (ml/eval_letter_refine.py, hər iki model test iştirakçılarını görməyib): bilinən hərflər
 * səviyyədə qalır (F1 0.790 → 0.795 minP 0.7-də), bilinən hərfin yeni hərfə səhv çevrilməsi 594 hərfdən 1. Python-da eyni
 * qayda: ml/eval_letter_refine.py (sentence_letter, min_p).
 */
export const LETTER_FIX = { margin: 6, minP: 0.7 };

/** Cümlə modelinin hərf etiketi: tək hərf (A, Ə, İ…). */
export const isLetterLabel = (l) => typeof l === 'string' && [...l].length === 1 && /\p{L}/u.test(l);

/** Hərf modelinin etiketi (kiçik) → cümlə modelinin yazılışı: i → İ, ı → I (JS-in toUpperCase-i 'i'-ni 'I' edir). */
export const sentenceLetter = (l) => (l === 'i' ? 'İ' : l === 'ı' ? 'I' : l.toUpperCase());

/** Hərf modelinin ehtimalları → ən ehtimallı hərf {label (cümlə yazılışı), p}; '<none>' sayılmır. */
export function topLetter(labels, probs, none = '<none>') {
  let best = -1;
  for (let i = 0; i < labels.length; i++) if (labels[i] !== none && (best < 0 || probs[i] > probs[best])) best = i;
  return best < 0 ? null : { label: sentenceLetter(labels[best]), p: probs[best] };
}

/** Qayda: hərf modelinin hərfi fərqlidirsə və payı ≥ minP-dirsə onun hərfi, yoxsa cümlə modelininki. */
export const fixLetter = (current, top, minP = LETTER_FIX.minP) => (top && top.label !== current && top.p >= minP
  ? top.label : current);
