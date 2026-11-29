// Başqa səhifədən açılan başlanğıc pop-up-ının seçimlərini /qeyd/ və /rey/-ə ötürür.
// sessionStorage (tab-a bağlı, server-ə getmir) - "Başla" basılanda yazılır, alət səhifəsi
// açılanda bir dəfə oxunub silinir. `consentAt` 2 saatdan köhnədirsə etibarsız sayılır ki,
// köhnə/unudulmuş tab-dan yanlışlıqla "razılıq verilmiş" kimi keçməsin.
const HANDOFF_KEY = 'chevir-start-v1'
const MAX_AGE_MS = 2 * 60 * 60 * 1000

export function writeStartHandoff(data) {
  try {
    sessionStorage.setItem(HANDOFF_KEY, JSON.stringify({ ...data, v: 1 }))
  } catch {
    // sessionStorage yoxdursa (məxfilik rejimi və s.) handoff sadəcə işləmir,
    // istifadəçi alət səhifəsində öz pop-up-ını normal doldurur
  }
}

export function readStartHandoff(kind) {
  let raw
  try {
    raw = sessionStorage.getItem(HANDOFF_KEY)
  } catch {
    return null
  }
  if (!raw) return null
  let data
  try {
    data = JSON.parse(raw)
  } catch {
    return null
  }
  if (data.v !== 1 || data.kind !== kind || !data.code) return null
  const age = Date.now() - Date.parse(data.consentAt ?? '')
  if (!Number.isFinite(age) || age < 0 || age > MAX_AGE_MS) return null
  return data
}

export function clearStartHandoff() {
  try {
    sessionStorage.removeItem(HANDOFF_KEY)
  } catch {
    // boş saxla
  }
}
