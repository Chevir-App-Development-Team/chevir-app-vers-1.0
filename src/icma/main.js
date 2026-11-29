/**
 * /icma/ - icma qeydiyyat səhifəsi: üç rol kartı (qeyd/rey/danış), "qoşulanda nə olur" + forma.
 * Forma Supabase-ə insert-only yazır (src/lib/community.js), real say rəqəmləri hələ yoxdur
 * (src/data/community-stats.js - TODO).
 */
import '../styles/base.css'
import '../styles/type-scale.css'
import '../styles/sections/navbar.css'
import '../styles/sections/content.css'
import '../styles/start-modal.css'
import './icma.css'

import { ScrollTrigger } from 'gsap/ScrollTrigger'
import '../lib/gsapSetup.js'
import { createLenis } from '../lib/lenis.js'
import { navbarMarkup, initScrollShadow, initNavbarSectionMode, pageHref } from '../sections/navbar.js'
import { footerMarkup } from '../sections/contentSections.js'
import { setupReveal } from '../lib/sectionEffects.js'
import { t } from '../lib/i18n.js'
import { communityStats } from '../data/community-stats.js'
import { submitCommunitySignup } from '../lib/community.js'
import { initStartModal } from '../lib/startModal.js'

const ICON_CHECK_CIRCLE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 13l4 4L19 7"/></svg>'
const ICON_CLOSE = '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" /></svg>'
const ICON_ALERT = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="6.5"/><path d="M8 5.2v3.3M8 10.8h.01"/></svg>'

const ICON_WRITE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3"/></svg>'
const ICON_CHECK_BADGE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.5 2.5L16 9.5"/></svg>'
const ICON_CHAT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v10H9l-4 4V5z"/></svg>'
const ICON_SMALL_CHECK = '<svg viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 5l2.3 2.3L8.5 2.5"/></svg>'
const ICON_POINT_CHECK = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7"/></svg>'

const CARDS = [
  { icon: ICON_WRITE, statKey: 'qeyd', href: pageHref('qeyd'), modal: 'qeyd' },
  { icon: ICON_CHECK_BADGE, statKey: 'rey', href: pageHref('rey'), modal: 'rey' },
  { icon: ICON_CHAT, statKey: 'test', href: pageHref('danis'), modal: null },
]

function statBlockMarkup(stat, label) {
  if (stat.value == null || stat.target == null) return ''
  const pct = Math.max(0, Math.min(100, (stat.value / stat.target) * 100))
  return `
      <div class="icma-card__stat">
        <span class="icma-card__stat-numbers">${stat.value}</span><span class="icma-card__stat-target"> / ${stat.target}</span>
        <div class="icma-card__stat-bar"><div class="icma-card__stat-bar-fill" style="width:${pct}%"></div></div>
        <p class="icma-card__stat-label">${label}</p>
      </div>`
}

function cardMarkup(card, i) {
  const modalAttr = card.modal ? ` data-start-modal="${card.modal}"` : ''
  return `
    <div class="icma-card">
      <div class="icma-card__head">
        <span class="icma-card__icon">${card.icon}</span>
        <p class="icma-card__kicker">${t(`icma.cards.${i}.kicker`)}</p>
      </div>
      <h3 class="icma-card__title">${t(`icma.cards.${i}.title`)}</h3>
      <p class="icma-card__desc">${t(`icma.cards.${i}.desc`)}</p>
      ${statBlockMarkup(communityStats[card.statKey], t(`icma.cards.${i}.statLabel`))}
      <a class="icma-card__cta" href="${card.href}"${modalAttr}>${t(`icma.cards.${i}.cta`)}</a>
    </div>`
}

const heroMarkup = `
<section class="icma-hero" aria-labelledby="icma-hero-heading">
  <div class="reveal">
    <h1 id="icma-hero-heading" class="icma-hero__title">
      <span class="icma-hero__title-light">${t('icma.hero.title.light')}</span>
      <span class="icma-hero__title-bold">${t('icma.hero.title.bold')}</span>
    </h1>
    <p class="icma-hero__lead">${t('icma.hero.lead')}</p>
  </div>
</section>`

const cardsMarkup = `
<section class="icma-cards" aria-label="${t('icma.hero.title.light')} ${t('icma.hero.title.bold')}">
  <div class="reveal icma-cards__grid">
    ${CARDS.map(cardMarkup).join('\n    ')}
  </div>
</section>`

const joinMarkup = `
<section class="icma-join" id="qosul" aria-labelledby="icma-join-heading">
  <div class="reveal icma-join__panel">
    <div class="icma-join__intro">
      <h2 id="icma-join-heading" class="icma-join__heading">${t('icma.qosul.heading')}</h2>
      <ul class="icma-join__points">
        <li><span class="icma-join__point-icon">${ICON_POINT_CHECK}</span><span>${t('icma.qosul.points.0')}</span></li>
        <li><span class="icma-join__point-icon">${ICON_POINT_CHECK}</span><span>${t('icma.qosul.points.1')}</span></li>
        <li><span class="icma-join__point-icon">${ICON_POINT_CHECK}</span><span>${t('icma.qosul.points.2')}</span></li>
      </ul>
    </div>
    <div class="icma-form-card">
      <form id="icma-form" novalidate>
        <h2 class="icma-form-card__heading">${t('icma.form.heading')}</h2>
        <p class="icma-form-card__lead">${t('icma.form.lead')}</p>

        <div class="icma-form__roles" role="group" aria-label="${t('icma.form.heading')}">
          <label class="icma-chip is-checked" data-role="qeyd">
            <input type="checkbox" name="roles" value="qeyd" checked />
            <span class="icma-chip__check">${ICON_SMALL_CHECK}</span>
            <span>${t('icma.form.roles.qeyd')}</span>
          </label>
          <label class="icma-chip" data-role="rey">
            <input type="checkbox" name="roles" value="rey" />
            <span class="icma-chip__check">${ICON_SMALL_CHECK}</span>
            <span>${t('icma.form.roles.rey')}</span>
          </label>
          <label class="icma-chip" data-role="danis">
            <input type="checkbox" name="roles" value="danis" />
            <span class="icma-chip__check">${ICON_SMALL_CHECK}</span>
            <span>${t('icma.form.roles.danis')}</span>
          </label>
        </div>
        <p class="icma-field__error" id="err-roles"></p>

        <div class="icma-form__row icma-form__row--2col">
          <div class="icma-field">
            <label for="firstName">${t('icma.form.firstName')}</label>
            <input id="firstName" name="firstName" type="text" maxlength="80" autocomplete="given-name" placeholder="${t('icma.form.firstNamePlaceholder')}" aria-describedby="err-firstName" />
            <p class="icma-field__error" id="err-firstName"></p>
          </div>
          <div class="icma-field">
            <label for="lastName">${t('icma.form.lastName')}</label>
            <input id="lastName" name="lastName" type="text" maxlength="80" autocomplete="family-name" placeholder="${t('icma.form.lastNamePlaceholder')}" aria-describedby="err-lastName" />
            <p class="icma-field__error" id="err-lastName"></p>
          </div>
        </div>

        <div class="icma-form__row">
          <div class="icma-field">
            <label for="email">${t('icma.form.email')}</label>
            <input id="email" name="email" type="email" maxlength="160" autocomplete="email" placeholder="${t('icma.form.emailPlaceholder')}" aria-describedby="err-email" />
            <p class="icma-field__error" id="err-email" role="alert"></p>
          </div>
        </div>

        <div class="icma-form__row">
          <div class="icma-field">
            <label for="phone">${t('icma.form.phone')} <span class="icma-field__optional">${t('icma.form.phoneOptional')}</span></label>
            <input id="phone" name="phone" type="tel" maxlength="30" autocomplete="tel" placeholder="${t('icma.form.phonePlaceholder')}" />
          </div>
        </div>

        <div class="icma-honeypot" aria-hidden="true">
          <label for="website">Website</label>
          <input type="text" id="website" name="website" tabindex="-1" autocomplete="off" />
        </div>

        <label class="icma-form__consent">
          <input type="checkbox" id="consent" name="consent" aria-describedby="err-consent" />
          <span class="icma-checkbox-box">${ICON_SMALL_CHECK}</span>
          <span>${t('icma.form.consent')}</span>
        </label>
        <p class="icma-field__error" id="err-consent"></p>

        <button type="submit" class="icma-form__submit" id="icma-submit">${t('icma.form.submit')}</button>
        <p class="icma-form__generic-error" id="icma-generic-error" hidden></p>
        <p class="icma-form__contact">${t('icma.form.contact.pre')}<a href="mailto:devteam@chevirapp.com">devteam@chevirapp.com</a>${t('icma.form.contact.post')}</p>
      </form>
    </div>
  </div>
</section>`

document.querySelector('#app').innerHTML = `
${navbarMarkup({ page: 'icma' })}
${heroMarkup}
${cardsMarkup}
${joinMarkup}
${footerMarkup}
`

createLenis()

const navbarEl = document.querySelector('[data-navbar]')
initScrollShadow(navbarEl)
initNavbarSectionMode(navbarEl, { lightSelector: '.icma-hero, .icma-cards, .icma-join' })

setupReveal()

/* ---------- forma ---------- */
const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => [...r.querySelectorAll(s)]

const MIN_FILL_MS = 3000
const formLoadedAt = Date.now()

// Uğurdan sonra forma səhifədə qalır (başqa kartla əvəzlənmir) - yalnız popup açılır və
// forma öz ilkin (boş) vəziyyətinə qaytarılır. localStorage-də "artıq qoşulub" vəziyyəti
// saxlanmır - səhifə yenilənəndə forma həmişə boş və açıq gəlir.
function openSuccessModal() {
  const root = document.createElement('div')
  root.className = 'start-modal-root'
  root.dataset.modalTheme = 'light'
  root.innerHTML = `
    <div class="tool-modal" id="icma-success">
      <div class="tool-modal__backdrop"></div>
      <div class="tool-modal__panel icma-success-panel" id="icma-success-panel" role="dialog" aria-modal="true" aria-labelledby="icma-success-title" tabindex="-1">
        <button type="button" class="tool-modal__close" id="icma-success-close" aria-label="${t('icma.form.success.close')}">${ICON_CLOSE}</button>
        <span class="icma-success-panel__icon">${ICON_CHECK_CIRCLE}</span>
        <h2 id="icma-success-title" class="icma-success-panel__title">${t('icma.form.success.title')}</h2>
        <p class="icma-success-panel__text">${t('icma.form.success.text')}</p>
        <button type="button" class="icma-success-panel__btn" id="icma-success-btn">${t('icma.form.success.close')}</button>
      </div>
    </div>`
  document.body.appendChild(root)

  const closeBtn = root.querySelector('#icma-success-close')
  initStartModal({
    modal: root.querySelector('.tool-modal'),
    panel: root.querySelector('.tool-modal__panel'),
    closeBtn,
    onClose: () => root.remove(),
  })

  root.querySelector('#icma-success-btn').addEventListener('click', () => closeBtn.click())
  root.querySelector('.tool-modal__backdrop').addEventListener('click', () => closeBtn.click())
}

function resetForm(form) {
  form.reset()
  $$('.icma-chip').forEach((chip) => chip.classList.toggle('is-checked', $('input', chip).checked))
  setFieldError('firstName')
  setFieldError('lastName')
  setFieldError('email')
  $('#err-roles').textContent = ''
  $('#err-consent').textContent = ''
}

function setFieldError(id, message = '') {
  const input = $(`#${id}`)
  const err = $(`#err-${id}`)
  if (err) {
    err.innerHTML = message && id === 'email'
      ? `<span class="icma-field__error-icon">${ICON_ALERT}</span><span>${message}</span>`
      : message
  }
  if (input) input.setAttribute('aria-invalid', message ? 'true' : 'false')
}

function cleanPhone(value) {
  return value.replace(/[^\d+\-\s]/g, '')
}

function validate(data) {
  let firstInvalid = null
  const markInvalid = (id) => { if (!firstInvalid) firstInvalid = id }

  let ok = true
  if (!data.firstName) { setFieldError('firstName', t('icma.form.errors.required')); markInvalid('firstName'); ok = false }
  else setFieldError('firstName')

  if (!data.lastName) { setFieldError('lastName', t('icma.form.errors.required')); markInvalid('lastName'); ok = false }
  else setFieldError('lastName')

  const emailLooksValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)
  if (!data.email) { setFieldError('email', t('icma.form.errors.required')); markInvalid('email'); ok = false }
  else if (!emailLooksValid) { setFieldError('email', t('icma.form.errors.email')); markInvalid('email'); ok = false }
  else setFieldError('email')

  const rolesErr = $('#err-roles')
  if (!data.roles.length) {
    markInvalid('roles')
    if (rolesErr) rolesErr.textContent = t('icma.form.errors.roles')
    ok = false
  } else if (rolesErr) rolesErr.textContent = ''

  const consentErr = $('#err-consent')
  if (!data.consent) {
    markInvalid('consent')
    if (consentErr) consentErr.textContent = t('icma.form.errors.consent')
    ok = false
  } else if (consentErr) consentErr.textContent = ''

  return { ok, firstInvalid }
}

function focusInvalid(id) {
  if (id === 'roles') { $('input[name="roles"]')?.focus(); return }
  if (id === 'consent') { $('#consent')?.focus(); return }
  $(`#${id}`)?.focus()
}

$$('.icma-chip').forEach((chip) => {
  const input = $('input', chip)
  input.addEventListener('change', () => chip.classList.toggle('is-checked', input.checked))
})

const form = $('#icma-form')
const submitBtn = $('#icma-submit')
const genericError = $('#icma-generic-error')

$('#email').addEventListener('input', () => {
  if ($('#err-email').textContent) setFieldError('email')
})

form.addEventListener('submit', async (e) => {
  e.preventDefault()

  // honeypot: botlar adətən görünən/görünməyən bütün sahələri doldurur - doluysa
  // uğur göstərilir, amma heç nə göndərilmir.
  if ($('#website').value.trim()) {
    resetForm(form)
    openSuccessModal()
    return
  }

  const data = {
    firstName: $('#firstName').value.trim().slice(0, 80),
    lastName: $('#lastName').value.trim().slice(0, 80),
    email: $('#email').value.trim().slice(0, 160),
    phone: cleanPhone($('#phone').value.trim()).slice(0, 30),
    roles: $$('input[name="roles"]:checked').map((el) => el.value),
    consent: $('#consent').checked,
  }

  // çox tez göndərmə (bot) - sakitcə uğur göstərilir, göndərilmir.
  if (Date.now() - formLoadedAt < MIN_FILL_MS) {
    resetForm(form)
    openSuccessModal()
    return
  }

  const { ok, firstInvalid } = validate(data)
  if (!ok) {
    focusInvalid(firstInvalid)
    return
  }

  genericError.hidden = true
  submitBtn.disabled = true
  submitBtn.textContent = t('icma.form.submitting')

  const result = await submitCommunitySignup({
    first_name: data.firstName,
    last_name: data.lastName,
    email: data.email,
    phone: data.phone || null,
    roles: data.roles,
    consent: true,
    lang: 'az',
  })

  submitBtn.disabled = false
  submitBtn.textContent = t('icma.form.submit')

  if (result.duplicate) {
    setFieldError('email', t('icma.form.errors.duplicateEmail'))
    focusInvalid('email')
  } else if (result.ok) {
    resetForm(form)
    openSuccessModal()
  } else {
    genericError.textContent = t('icma.form.errors.generic')
    genericError.hidden = false
  }
})

window.addEventListener('load', () => ScrollTrigger.refresh())
