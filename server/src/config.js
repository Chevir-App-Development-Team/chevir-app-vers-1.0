// Servisin ayarları: hamısı mühit dəyişənlərindən gəlir (açar və sirr koda yazılmır). Siyahı və izah: docs/UPLOAD.md.
// Səhv və ya çatışmayan ayarda servis başlamır: istehsalda yanlışlıqla bot yoxlamasız və ya yaddaşda işləməsin.

const int = (v, d) => (v === undefined || v === '' ? d : Number.parseInt(v, 10))
const list = (v, d) => (v === undefined || v === '' ? d : v.split(',').map((s) => s.trim()).filter(Boolean))

// Brauzerdən sorğuya icazə verilən ünvanlar. Vercel önbaxışları layihənin adı və komandanın slug-ı ilə məhdudlaşır:
// *.vercel.app-in hamısına icazə versək, istənilən adamın Vercel saytı bu API-ni çağıra bilərdi.
export const DEFAULT_ORIGINS = ['https://chevirapp.com', 'https://www.chevirapp.com']
export const DEFAULT_ORIGIN_PATTERNS = [
  '^http://localhost:\\d+$',
  '^http://127\\.0\\.0\\.1:\\d+$',
  '^https://chevir-site-[a-z0-9-]+-guen\\.vercel\\.app$',
]

// Hədlər /qeyd/-in real ölçülərindən (docs/UPLOAD.md §5): 30 kadr/s-də nöqtələr kadr başına ≈ 4–5 KB JSON-dur,
// 40 s-lik ən uzun cümlə ≈ 6 MB (deflate ilə ≈ 1.7 MB); video 2.5 Mbit/s-dir, 40 s ≈ 12.5 MB.
export const DEFAULT_LIMITS = {
  maxZipBytes: 12 * 1024 * 1024,      // deflate-siz (köhnə brauzer) 60 kadr/s-lik 40 s-lik cümlə də sığır
  maxVideoBytes: 20 * 1024 * 1024,    // 45 s × 2.5 Mbit/s + VBR ehtiyatı
  maxDurationMs: 45_000,              // səhifə 40 s-də dayandırır; yavaş cihazda bir neçə yüz ms artıq ola bilər
  dailyClips: 1000,                   // bir iştirakçı (contributor) üçün UTC günü ərzində
  dailyBytes: 2 * 1024 * 1024 * 1024,
  dailyReviewRows: 2000,
  maxReviewRows: 200,                 // bir sorğuda
  newContributorsPerCode: 20,         // bir kod altında gündə yeni iştirakçı açarı
  // IP başına saatlıq sorğu sayı (hər instansiyanın öz yaddaşında, bax ratelimit.js)
  ipConsent: 20,
  ipUploads: 1200,
  ipReviews: 240,
  ipDelete: 20,
}

export function loadConfig(env = process.env) {
  const errors = []
  const cfg = {
    port: int(env.PORT, 8080),
    projectId: env.GOOGLE_CLOUD_PROJECT || env.GCLOUD_PROJECT || undefined,
    db: env.DB || 'firestore',
    firestoreDatabase: env.FIRESTORE_DATABASE || '(default)',
    store: env.STORE || 'gcs',
    bucket: env.BUCKET || '',
    localStoreDir: env.LOCAL_STORE_DIR || '.local-bucket',
    publicUrl: (env.PUBLIC_URL || `http://localhost:${int(env.PORT, 8080)}`).replace(/\/$/, ''),
    signedUrlTtlS: int(env.SIGNED_URL_TTL_S, 600),
    origins: list(env.ALLOWED_ORIGINS, DEFAULT_ORIGINS),
    originPatterns: list(env.ALLOWED_ORIGIN_PATTERNS, DEFAULT_ORIGIN_PATTERNS).map((p) => new RegExp(p)),
    consentVersions: list(env.CONSENT_VERSIONS, ['qeyd-2', 'rey-1']),
    botCheck: env.BOT_CHECK || '',
    recaptchaSiteKey: env.RECAPTCHA_SITE_KEY || '',
    recaptchaProject: env.RECAPTCHA_PROJECT || env.GOOGLE_CLOUD_PROJECT || '',
    recaptchaMinScore: Number(env.RECAPTCHA_MIN_SCORE || 0.5),
    trustProxy: env.TRUST_PROXY === '1',
    version: env.K_REVISION || env.APP_VERSION || 'dev',
    limits: { ...DEFAULT_LIMITS },
  }
  for (const k of Object.keys(DEFAULT_LIMITS)) {
    const envKey = `LIMIT_${k.replace(/[A-Z]/g, (c) => `_${c}`).toUpperCase()}`
    if (env[envKey] !== undefined) cfg.limits[k] = int(env[envKey], DEFAULT_LIMITS[k])
  }

  if (!['firestore', 'memory'].includes(cfg.db)) errors.push(`DB=${cfg.db}: firestore və ya memory olmalıdır`)
  if (!['gcs', 'local'].includes(cfg.store)) errors.push(`STORE=${cfg.store}: gcs və ya local olmalıdır`)
  if (cfg.store === 'gcs' && !cfg.bucket) errors.push('STORE=gcs üçün BUCKET lazımdır')
  if (!['recaptcha', 'off'].includes(cfg.botCheck)) errors.push('BOT_CHECK açıq yazılmalıdır: recaptcha və ya off (yalnız yerli sınaq)')
  if (cfg.botCheck === 'recaptcha' && !(cfg.recaptchaSiteKey && cfg.recaptchaProject)) {
    errors.push('BOT_CHECK=recaptcha üçün RECAPTCHA_SITE_KEY və GOOGLE_CLOUD_PROJECT (və ya RECAPTCHA_PROJECT) lazımdır')
  }
  for (const v of cfg.consentVersions) if (!/^(qeyd|rey|corr)-\d+$/.test(v)) errors.push(`CONSENT_VERSIONS: "${v}" tanınmır`)
  if (errors.length) throw new Error(`Ayarlar səhvdir:\n- ${errors.join('\n- ')}`)
  return cfg
}
