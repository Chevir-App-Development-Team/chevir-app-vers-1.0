// Gizli Cloud Storage bucket-i. Fayllar Cloud Run-dan keçmir: servis yalnız qısa ömürlü V4 imzalı PUT URL verir,
// brauzer faylı birbaşa bucket-ə yükləyir. Cloud Run-da açar faylı yoxdur: imzanı servis hesabı IAM signBlob ilə
// qoyur (hesabın özünə roles/iam.serviceAccountTokenCreator lazımdır, bax docs/UPLOAD.md §8).

export async function createGcsStore({ bucket, projectId }) {
  const { Storage } = await import('@google-cloud/storage')
  const b = new Storage({ projectId }).bucket(bucket)

  return {
    kind: 'gcs',
    async signPut(objectPath, { contentType, bytes, ttlS }) {
      // Ölçü imzaya daxildir: brauzer elan etdiyindən böyük (və ya kiçik) fayl yükləyə bilmir
      const extensionHeaders = { 'x-goog-content-length-range': `${bytes},${bytes}` }
      const [url] = await b.file(objectPath).getSignedUrl({
        version: 'v4', action: 'write', expires: Date.now() + ttlS * 1000, contentType, extensionHeaders,
      })
      return { url, method: 'PUT', headers: { 'Content-Type': contentType, ...extensionHeaders } }
    },
    async exists(objectPath) {
      try {
        const [meta] = await b.file(objectPath).getMetadata()
        return { size: Number(meta.size) }
      } catch (err) {
        if (err.code === 404) return null
        throw err
      }
    },
    async delete(objectPath) {
      await b.file(objectPath).delete({ ignoreNotFound: true })
    },
  }
}
