// Sorğu sahələrinin yoxlanması. Səhvdə HttpError atılır, app.js onu JSON cavaba çevirir.

export class HttpError extends Error {
  constructor(status, code, message, extra) {
    super(message ?? code)
    this.status = status
    this.code = code
    this.extra = extra
  }
}

export const bad = (field, why = 'invalid') => new HttpError(400, 'invalid', `${field}: ${why}`, { field })

// Kod səhifələrin özündəki qaydadır (src/qeyd/main.js, src/rey/main.js): 1–12 hərf, rəqəm, _ və ya -
const CODE_RE = /^[\p{L}\d_-]{1,12}$/u
const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/

export function code(v, field = 'code') {
  if (typeof v !== 'string' || !CODE_RE.test(v)) throw bad(field)
  return v
}

export function str(v, field, { max = 200, re, optional = false } = {}) {
  if ((v === undefined || v === null || v === '') && optional) return ''
  if (typeof v !== 'string' || v.length > max || (re && !re.test(v))) throw bad(field)
  return v
}

export function int(v, field, { min = 0, max = Number.MAX_SAFE_INTEGER, optional = false } = {}) {
  if ((v === undefined || v === null || v === '') && optional) return null
  if (!Number.isInteger(v) || v < min || v > max) throw bad(field)
  return v
}

export function bool(v, field) {
  if (typeof v !== 'boolean') throw bad(field)
  return v
}

export function iso(v, field, { optional = false } = {}) {
  if ((v === undefined || v === null || v === '') && optional) return ''
  if (typeof v !== 'string' || !ISO_RE.test(v) || Number.isNaN(Date.parse(v))) throw bad(field)
  return v
}

export function sha256(v, field) {
  if (typeof v !== 'string' || !/^[0-9a-f]{64}$/.test(v)) throw bad(field)
  return v
}

export function obj(v, field) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw bad(field)
  return v
}
