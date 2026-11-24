import { t } from '../lib/i18n.js'

// /ugurlar səhifəsinin tək adlandırılmış başlığı - /komanda-nın team-head-i
// ilə eyni kompakt naxış (bax ugurlarHead.css şərhi).
export const ugurlarHeadMarkup = `
<section class="ugurlar-head page-head" aria-labelledby="ugurlar-head-heading">
  <div class="reveal">
    <h1 id="ugurlar-head-heading" class="ugurlar-head__title">
      <span class="ugurlar-head__title-light">${t('ugurlar.head.title.line1')}</span>
      <span class="ugurlar-head__title-bold">${t('ugurlar.head.title.line2')}</span>
    </h1>
    <p class="ugurlar-head__lead">${t('ugurlar.head.lead')}</p>
  </div>
</section>
`
