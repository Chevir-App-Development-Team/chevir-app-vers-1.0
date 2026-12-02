// Yaddaşda sənəd bazası: firestore.js ilə eyni kiçik interfeys. Sınaqlar və yerli işləmə üçün; servis dayananda
// hər şey itir. Bütün əməliyyatlar bir növbədən keçir ki, tranzaksiyalar Firestore-dakı kimi ardıcıl olsun.

const clone = (v) => (v === undefined ? undefined : structuredClone(v))

// Firestore update() kimi: "a.b" açarı iç-içə sahəni dəyişir, qalan sahələr qalır
function applyPatch(doc, patch) {
  const out = clone(doc)
  for (const [k, v] of Object.entries(patch)) {
    const parts = k.split('.')
    let o = out
    for (const p of parts.slice(0, -1)) o = o[p] = o[p] && typeof o[p] === 'object' ? o[p] : {}
    o[parts.at(-1)] = clone(v)
  }
  return out
}

export function createMemoryDb() {
  const cols = new Map()
  const col = (name) => {
    if (!cols.has(name)) cols.set(name, new Map())
    return cols.get(name)
  }
  let queue = Promise.resolve()
  const serial = (fn) => {
    const run = queue.then(fn)
    queue = run.catch(() => {})
    return run
  }
  let seq = 0

  const ops = {
    get: (c, id) => clone(col(c).get(id)) ?? null,
    set: (c, id, data) => { col(c).set(id, clone(data)) },
    update: (c, id, patch) => {
      const cur = col(c).get(id)
      if (!cur) throw new Error(`update: ${c}/${id} yoxdur`)
      col(c).set(id, applyPatch(cur, patch))
    },
  }

  return {
    kind: 'memory',
    get: (c, id) => serial(() => ops.get(c, id)),
    set: (c, id, data) => serial(() => ops.set(c, id, data)),
    update: (c, id, patch) => serial(() => ops.update(c, id, patch)),
    add: (c, data) => serial(() => {
      const id = `m${String(++seq).padStart(8, '0')}`
      ops.set(c, id, data)
      return id
    }),
    where: (c, field, value) => serial(() => [...col(c)]
      .filter(([, d]) => d[field] === value)
      .map(([id, d]) => ({ id, data: clone(d) }))),
    // fn({get, set, update}) — oxumalar yazılardan əvvəl; yazılar sonda birlikdə tətbiq olunur
    tx: (fn) => serial(async () => {
      const writes = []
      const out = await fn({
        get: async (c, id) => ops.get(c, id),
        set: (c, id, data) => { writes.push(() => ops.set(c, id, data)) },
        update: (c, id, patch) => { writes.push(() => ops.update(c, id, patch)) },
      })
      for (const w of writes) w()
      return out
    }),
    // sınaqlar üçün
    _dump: () => Object.fromEntries([...cols].map(([k, m]) => [k, Object.fromEntries(m)])),
  }
}
