// Təsadüfi açarlar, silmə kodu və heşlər.
import { createHash, randomBytes, randomInt } from 'node:crypto'

// Silmə kodu: 16 simvol, XXXX-XXXX-XXXX-XXXX, bir-birinə oxşayan simvollar yoxdur (0/O, 1/I/L). 31^16 ≈ 2^79:
// təxmin etmək olmur, ona görə sadə SHA-256 heşi kifayətdir (yavaş heş lazım deyil). Serverdə yalnız heş saxlanır.
const DELETE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'

export function newDeleteToken() {
  let s = ''
  for (let i = 0; i < 16; i++) s += DELETE_ALPHABET[randomInt(DELETE_ALPHABET.length)]
  return s.match(/.{4}/g).join('-')
}

/** İstifadəçinin yazdığı kodu normallaşdırır (boşluq, tire, kiçik hərf); düzgün deyilsə null. */
export function normalizeDeleteToken(input) {
  if (typeof input !== 'string') return null
  const s = input.toUpperCase().replace(/[^0-9A-Z]/g, '')
  if (s.length !== 16 || [...s].some((c) => !DELETE_ALPHABET.includes(c))) return null
  return s
}

export const sha256hex = (s) => createHash('sha256').update(s).digest('hex')
export const deleteHash = (normalized) => sha256hex(`chevir-delete:${normalized}`)

/** İştirakçı açarı (contributor): 128 bit təsadüfi. Brauzer saxlayır, heç vaxt göstərilmir. */
export const newContributorId = () => randomBytes(16).toString('base64url')

const B32 = 'abcdefghijklmnopqrstuvwxyz234567'
function base32(buf, n) {
  let bits = 0, value = 0, out = ''
  for (const byte of buf) {
    value = (value << 8) | byte
    bits += 8
    while (bits >= 5 && out.length < n) {
      out += B32[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
    if (out.length >= n) break
  }
  return out
}
const hash32 = (s, n) => base32(createHash('sha256').update(s).digest(), n)

/**
 * Yazının id-si: tapşırıq + iştirakçı, tapşırıq, təkrar və yazılma vaxtından 65 bitlik heş. Eyni yazı təkrar
 * göndəriləndə eyni id alınır (təkrar cəhdlər yeni qeyd yaratmır); eyni kodu seçən iki adamın yazıları qarışmır.
 */
export const clipId = (contributor, promptId, take, recorded) =>
  `${promptId}-${hash32(`${contributor}\n${promptId}\n${take}\n${recorded}`, 13)}`

/** Rəy sətrinin id-si: iştirakçı + buraxılış + bənd. Cavab dəyişib yenidən göndəriləndə köhnəsinin yerinə yazılır. */
export const reviewId = (contributor, release, item) => `rv-${hash32(`${contributor}\n${release}\n${item}`, 20)}`

/** UTC günü, YYYY-MM-DD (obyekt yolu və gündəlik hədlər üçün). */
export const utcDay = (d) => d.toISOString().slice(0, 10)

/** Razılıq qeydləri kimi sənədlərin təsadüfi id-si. */
export const newId = () => randomBytes(15).toString('base64url')
