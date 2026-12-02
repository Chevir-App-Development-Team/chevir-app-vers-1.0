// IP başına sorğu həddi: hər Cloud Run instansiyasının öz yaddaşında, saatlıq sürüşən pəncərə. IP heç yerə yazılmır
// (nə Firestore-a, nə loqlara). Instansiya sayı --max-instances ilə məhdudlaşır, ona görə real hədd ən çoxu
// hədd × instansiya sayıdır. Davamlı hədlər (iştirakçı və kod başına) Firestore-dadır, bax app.js.

export function createRateLimiter({ windowMs = 60 * 60 * 1000, now = () => Date.now() } = {}) {
  const buckets = new Map()    // `${route}|${ip}` → vaxt damğaları (artan sıra)
  let lastSweep = now()

  function sweep(t) {
    if (t - lastSweep < windowMs / 4) return
    lastSweep = t
    for (const [k, arr] of buckets) {
      while (arr.length && arr[0] <= t - windowMs) arr.shift()
      if (!arr.length) buckets.delete(k)
    }
  }

  /** true: sorğu qəbul olunur; false: hədd keçilib. */
  return function hit(route, ip, limit) {
    const t = now()
    sweep(t)
    const k = `${route}|${ip}`
    const arr = buckets.get(k) ?? []
    while (arr.length && arr[0] <= t - windowMs) arr.shift()
    if (arr.length >= limit) {
      buckets.set(k, arr)
      return false
    }
    arr.push(t)
    buckets.set(k, arr)
    return true
  }
}
