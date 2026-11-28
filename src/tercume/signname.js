/**
 * Ekranda işarənin adı (çiplər, söz rejiminin təxminləri, söhbətin işarələri): etiketin düzgün yazılışı böyük hərflə.
 * AzSLD-nin bəzi etiketlərində yazı xətası var (GUN, ASHAG, HAVALİMANI); modelin sinif adı dəyişmir (modellər, cümlə
 * siyahısı, dil modeli onu açar kimi işlədir), yalnız göstərilən ad. Xəritə: ml/label_text.csv → tools/build_sign_merge.py
 * → sign_merge.json "display"; recognizer.js yükləyəndə qeyd edir.
 */
let names = {};

export function setSignNames(display) {
  if (display && typeof display === 'object') names = display;
}

export const signName = (label) => names[label] ?? label;
