// /komanda səhifəsindəki şəkil yolları - mətn (ad/vəzifə/bio) komanda.json-dadır,
// BURADA yalnız avatar yolu saxlanılır (TƏK mənbə, sıra komanda.json-dakı
// leads.N/members.N indeksi ilə eynidir). Heç bir real şəkil hələ yoxdur -
// `null` saxlanılır ki, team.js <img> render ETMƏSİN (404 yerinə "no profile"
// SVG yer tutucusu görünür) - həqiqi şəkil əlavə olunanda yalnız bu sətri
// path-la doldurmaq kifayətdir (kök "/"-siz, məs. "team/nigar-alishzade.jpg" -
// public/ altından, team.js BASE_URL ilə birləşdirir).
export const TEAM_LEADS = [
  { avatar: null }, // Nigar Alışzadə
  { avatar: null }, // Sitarə Ağayeva
  { avatar: null }, // Lalə İbadullayeva
]

export const TEAM_MEMBERS = [
  { avatar: null }, // Məhəmməd Ələkbərli
  { avatar: null }, // Elnur Məmmədov
  { avatar: null }, // Məhərrəm Qarayev
  { avatar: null }, // Gülşən Xəlilova
  { avatar: null }, // Aytac Mirzəyeva
  { avatar: null }, // Sevinc Abdullayeva
]
