// Bot yoxlaması: reCAPTCHA Enterprise (bal əsaslı, görünməz). Yalnız YENİ iştirakçı açarı yaradılanda (ilk
// POST /v1/consent) yoxlanır; sonrakı yükləmələr həmin açarla gəlir və iştirakçı başına gündəlik hədlərlə
// məhdudlaşır. Silmə heç vaxt bot yoxlamasından asılı deyil: Google skripti bloklanıbsa da insan silə bilsin.
// Niyə App Check yox: docs/UPLOAD.md §6.

export function botCheckOff() {
  return { kind: 'off', verify: async () => ({ ok: true }) }
}

export async function createRecaptchaCheck({ projectId, siteKey, minScore }) {
  const { GoogleAuth } = await import('google-auth-library')
  const auth = new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/cloud-platform'] })
  const endpoint = `https://recaptchaenterprise.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/assessments`

  return {
    kind: 'recaptcha',
    async verify(token, action) {
      if (typeof token !== 'string' || token.length < 20 || token.length > 4096) return { ok: false, reason: 'missing' }
      const client = await auth.getClient()
      const res = await client.request({
        url: endpoint, method: 'POST', data: { event: { token, siteKey, expectedAction: action } },
      })
      const a = res.data
      if (!a.tokenProperties?.valid) return { ok: false, reason: a.tokenProperties?.invalidReason ?? 'invalid' }
      if (a.tokenProperties.action !== action) return { ok: false, reason: 'action' }
      const score = a.riskAnalysis?.score ?? 0
      return score >= minScore ? { ok: true, score } : { ok: false, reason: 'score', score }
    },
  }
}
