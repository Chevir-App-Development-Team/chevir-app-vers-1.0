// /qeyd/ ("Razılıq") və /rey/ ("Başlamaq") başlanğıc modalının markup-u - TƏK yerdə yazılıb,
// özlərinin səhifəsində (src/qeyd/main.js, src/rey/main.js) VƏ başqa səhifədən açılanda
// (src/lib/startModalLauncher.js) EYNİ funksiya çağırılır ki, mətn/struktur iki yerdə
// təkrarlanmasın (tək mənbə: src/i18n/<lang>/qeyd.json və rey.json). `d` - həmin JSON-un
// obyekti (loadNamespace()-dən və ya statik import-dan gələ bilər, fərq etmir).
export const CLOSE_ICON_SVG = '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" /></svg>'

export function renderQeydModal(d) {
  return `
    <div class="tool-modal__backdrop"></div>
    <div class="tool-modal__panel tool-modal__panel--wide" id="consent-panel" role="dialog" aria-modal="true"
      aria-labelledby="consent-title" tabindex="-1">
      <div class="tool-modal__head">
        <h2 id="consent-title">${d.title}</h2>
        <button type="button" class="tool-modal__close" id="consent-close" aria-label="${d.closeLabel}">${CLOSE_ICON_SVG}</button>
      </div>
      <div class="tool-modal__body tool-modal__body--2col">
        <div class="tool-modal__col">
          <div class="consent-text" id="consent-text">
            <p>${d.consentP1}</p>
            <ul>
              <li>${d.consentLi1}</li>
              <li>${d.consentLi2}</li>
            </ul>
            <p>${d.consentP2}</p>
          </div>
        </div>
        <div class="tool-modal__col tool-modal__col--divider">
          <label class="field">
            <span>${d.codeLabel}</span>
            <input type="text" id="code" maxlength="12" autocomplete="off" placeholder="${d.codePlaceholder}" />
          </label>
          <div class="tool-modal__row-2">
            <label class="field">
              <span>${d.handLabel}</span>
              <select id="hand">
                <option value="right">${d.handRight}</option>
                <option value="left">${d.handLeft}</option>
              </select>
            </label>
            <label class="field">
              <span>${d.cameraLabel}</span>
              <select id="facing">
                <option value="user">${d.cameraUser}</option>
                <option value="environment">${d.cameraEnvironment}</option>
              </select>
            </label>
          </div>
          <label class="check"><input type="checkbox" id="keep-video" checked /> ${d.keepVideoLabel}</label>
          <label class="check"><input type="checkbox" id="agree" /> ${d.agreeLabel}</label>
          <div class="row"><button class="btn btn-primary" id="btn-consent" disabled>${d.submitLabel}</button></div>
        </div>
      </div>
    </div>`
}

export function renderReyModal(d) {
  return `
    <div class="tool-modal__backdrop"></div>
    <div class="tool-modal__panel tool-modal__panel--narrow" id="start-panel" role="dialog" aria-modal="true"
      aria-labelledby="start-title" tabindex="-1">
      <div class="tool-modal__head">
        <h2 id="start-title">${d.title}</h2>
        <button type="button" class="tool-modal__close" id="start-close" aria-label="${d.closeLabel}">${CLOSE_ICON_SVG}</button>
      </div>
      <div class="tool-modal__body">
        <p>${d.introPre}<b>${d.introBold1}</b>${d.introMid}<b>${d.introBold2}</b>${d.introPost}</p>
        <label class="field">
          <span>${d.codeLabel}</span>
          <input type="text" id="code" maxlength="12" autocomplete="off" placeholder="${d.codePlaceholder}" />
        </label>
        <p class="hint">${d.hintPre}<b>${d.hintBold}</b>${d.hintPost}</p>
        <div class="row"><button class="btn btn-primary tool-modal__full" id="btn-begin" disabled>${d.submitLabel}</button></div>
      </div>
    </div>`
}
