// Giriş nöqtəsi: ayarlar → baza, bucket, bot yoxlaması → HTTP server. Cloud Run PORT verir və SIGTERM ilə dayandırır.
import http from 'node:http'
import { loadConfig } from './config.js'
import { createApp, defaultLog } from './app.js'
import { createMemoryDb } from './db/memory.js'
import { createLocalStore } from './store/local.js'
import { botCheckOff } from './botcheck.js'

const config = loadConfig()

const db = config.db === 'memory'
  ? createMemoryDb()
  : await (await import('./db/firestore.js')).createFirestoreDb({ projectId: config.projectId, databaseId: config.firestoreDatabase })

const store = config.store === 'local'
  ? createLocalStore({ dir: config.localStoreDir, publicUrl: config.publicUrl })
  : await (await import('./store/gcs.js')).createGcsStore({ bucket: config.bucket, projectId: config.projectId })

const bot = config.botCheck === 'off'
  ? botCheckOff()
  : await (await import('./botcheck.js')).createRecaptchaCheck({
    projectId: config.recaptchaProject, siteKey: config.recaptchaSiteKey, minScore: config.recaptchaMinScore,
  })

const server = http.createServer(createApp({ config, db, store, bot }))
server.requestTimeout = 30_000
server.headersTimeout = 15_000
server.listen(config.port, () => {
  defaultLog({
    msg: 'listening', port: config.port, db: db.kind, store: store.kind, bot: bot.kind,
    emulator: process.env.FIRESTORE_EMULATOR_HOST || undefined,
  })
  if (bot.kind === 'off') defaultLog({ severity: 'WARNING', msg: 'BOT_CHECK=off: only for local testing' })
})

process.on('SIGTERM', () => {
  server.close(async () => {
    await db.close?.()
    process.exit(0)
  })
})
