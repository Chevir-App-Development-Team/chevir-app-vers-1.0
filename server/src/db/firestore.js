// Firestore (və ya FIRESTORE_EMULATOR_HOST verilibsə, emulyator) üzərində memory.js ilə eyni interfeys.
// Paket yalnız DB=firestore seçiləndə yüklənir: sınaqlar və CI kökdəki asılılıqlarla işləyir.

// Firestore Timestamp → Date (iç-içə sahələrdə də), ki tətbiq kodu hər iki bazada eyni tipləri görsün
function plain(v) {
  if (v && typeof v.toDate === 'function') return v.toDate()
  if (Array.isArray(v)) return v.map(plain)
  if (v && typeof v === 'object' && !(v instanceof Date)) {
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plain(x)]))
  }
  return v
}

export async function createFirestoreDb({ projectId, databaseId }) {
  const { Firestore } = await import('@google-cloud/firestore')
  const fs = new Firestore({ projectId, databaseId, ignoreUndefinedProperties: true })
  const ref = (c, id) => fs.collection(c).doc(id)

  return {
    kind: 'firestore',
    get: async (c, id) => {
      const snap = await ref(c, id).get()
      return snap.exists ? plain(snap.data()) : null
    },
    set: async (c, id, data) => { await ref(c, id).set(data) },
    update: async (c, id, patch) => { await ref(c, id).update(patch) },
    add: async (c, data) => (await fs.collection(c).add(data)).id,
    where: async (c, field, value) => {
      const snap = await fs.collection(c).where(field, '==', value).get()
      return snap.docs.map((d) => ({ id: d.id, data: plain(d.data()) }))
    },
    tx: (fn) => fs.runTransaction((t) => fn({
      get: async (c, id) => {
        const snap = await t.get(ref(c, id))
        return snap.exists ? plain(snap.data()) : null
      },
      set: (c, id, data) => { t.set(ref(c, id), data) },
      update: (c, id, patch) => { t.update(ref(c, id), patch) },
    })),
    close: () => fs.terminate(),
  }
}
