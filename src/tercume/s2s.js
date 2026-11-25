/**
 * Jest → cümlə: davamlı model (manifest.kind = 'continuous') landmark axınının hər kadrına etiket verir,
 * sözlər işarələnərkən, fasiləsiz çıxır. Uzun fasilə cümləni bağlayır; bir sessiyada istənilən sayda cümlə.
 *
 * Axın: kamera kadrı → landmark-lar → 30 fps-ə gətirmə (model 30 fps-də öyrədilib) → son `window` kadr
 * hər `stride` yeni kadrda modelə → bərkimiş kadrların ehtimalları → SentenceStream → yeni sözlər.
 * İşarə dil modeli (sign_lm.json, E32) hər sözü əvvəlki sözlərə görə seçir; cümlə bağlananda 2–3 alternativ mətn
 * payları ilə gəlir (onSentence alternatives, correct.js onları göstərir və düzəlişi cihazda saxlayır).
 * Üz kanalı (useFace, E31, E40): cümlə bağlananda üzdən və tanınan işarələrdən bəli/xeyr sualı → "?" və -mı
 * (nonmanual.js, gloss2text nonmanual seçimi); üz modeli hər live.js NONMANUAL.faceEvery-ci kadrda işləyir.
 * Hərf düzəlişi (useLetters, E44): cümlə modeli hərf tanıyanda həmin kadrlar 32 hərfi bilən hərf modelinə də verilir
 * (letterfix.js); cümlə modelinin lüğətində olmayan hərflər (Ç, G, Ğ, X, I, Ö, P) belə çıxır.
 * Qaydalar ml/azsl/continuous.py ilə eynidir (tools/verify_continuous.mjs). Video cihazdan çıxmır.
 */
import { createLandmarkers, detectFrame, LandmarkClip } from './landmarks.js';
import { LocalRecognizer } from './recognizer.js';
import { CONT_MODEL_BASE, GLOSS_TEXT_URL, NONMANUAL_URL, SIGN_LM_URL, SIGN_MERGE_URL } from './paths.js';
import { GlossToText } from './gloss2text.js';
import { LetterModel } from './letters.js';
import { fixLetter, isLetterLabel, LETTER_FIX, topLetter } from './letterfix.js';
import { FRAME_GAP_MS, MIN_HANDS, NONMANUAL, PENDING_RULE, SENTENCE_GAP, showPending } from './live.js';
import { marks, NonManualTracker } from './nonmanual.js';
import {
  CONTINUOUS_VERSION, DECODE, LM_DECODE, nearestSentence, Resampler, SentenceStream, shortClasses, SignLM, STREAM,
  WindowStream,
} from './continuous.js';

export class SignToSentence {
  /**
   * @param {object} o
   * @param {HTMLVideoElement} o.video
   * @param {(e: {frame, aspect, fileProgress?}) => void} [o.onFrame] hər emal olunmuş kamera kadrı
   * @param {(e: {words, added, sentence, text, ms}) => void} [o.onWords] yeni yekun sözlər (cari cümlə)
   * @param {(e: {words, match, text, alternatives}) => void} [o.onSentence] cümlə bağlandı; match — işarələri çox yaxın
   *   olan AzSLD cümləsi (textOf), text — cümlənin mətni: match-in mətni, yoxsa işarələrdən qurulmuş mətn (gloss2text.js);
   *   alternatives (dil modeli ilə) — [{labels, text, match, conf}], birincisi cümlənin özüdür, conf — variantlar
   *   arasında payı (eyni mətnli variantlar birləşir)
   * @param {(e: {words, pending, text, match}) => void} [o.onLive] hər pəncərədə (~0.27 s), dəyişəndə: yekun sözlər,
   *   hələ yekun olmayan sözlər (işarə göstərilən anda, sonra dəyişə bilər; live.js PENDING_RULE-a görə) və
   *   hamısından qurulan mətn
   * @param {(e: {progress}) => void} [o.onPause] hər pəncərədə: cümlədə yekun söz var və yeni işarə yoxdursa, cümlənin
   *   bağlanmasına qədər keçən hissə (0…1), yoxsa 0
   * @param {(e: object) => void} [o.onTrace] ölçmə (/danis/?debug=1): hər sözün boz/ağ anı, yalançı boz sözlər
   * @param {(e: {stage, message}) => void} [o.onStatus]
   * @param {boolean} [o.useLM] işarə dil modeli (E32); false — əvvəlki deşifrə (decode), alternativ yoxdur
   * @param {boolean} [o.useFace] üz kanalı (E40): bəli/xeyr sualı üzdən → "?" və -mı; false — üz modeli yüklənmir
   *   (cümlə modeli üzsüz işləyirsə), mətn yalnız işarələrdən
   * @param {boolean} [o.useLetters] hərf düzəlişi (E44): tanınan hərfi hərf modeli də oxuyur; false — yalnız cümlə modeli
   */
  constructor({ video, onFrame, onWords, onSentence, onLive, onPause, onStatus, onTrace, base = CONT_MODEL_BASE,
    pendingRule = PENDING_RULE, sentenceGap = SENTENCE_GAP, minHands = MIN_HANDS, useLM = true, useFace = true,
    useLetters = true } = {}) {
    Object.assign(this, { video, onFrame, onWords, onSentence, onLive, onPause, onStatus, onTrace, base, pendingRule,
      sentenceGap, minHands, useLM, useFace, useLetters });
    this.words = [];
    this.sentences = [];
    this.known = [];
    this.lastTs = 0;
    // ölçmə (onTrace verilibsə): kamera kadrları, MediaPipe və model vaxtı, hər sözün boz/ağ anı
    this.stats = { camFrames: 0, lmMs: 0, modelMs: 0, lagMs: 0 };
    this.frameTs = new Float64Array(4096);   // 30 fps kadrının (mütləq nömrə % 4096) gəldiyi an
    this.frameHands = new Uint8Array(4096);  // o kadrda neçə əl var
  }

  async init() {
    this.onStatus?.({ stage: 'loading', message: 'Cümlə modeli yüklənir…' });
    this.rec = await LocalRecognizer.load(this.base, { merge: SIGN_MERGE_URL });   // eyni işarənin formaları bir söz
    const m = this.rec.manifest;
    if (m.kind !== 'continuous') throw new Error('bu model davamlı tanıma üçün deyil');
    if ((m.continuous_version ?? 1) > CONTINUOUS_VERSION) {
      throw new Error(`model continuous_version ${m.continuous_version} istəyir, brauzer ${CONTINUOUS_VERSION}-dir`);
    }
    this.p = { ...STREAM, ...m.stream };
    this.dp = { ...DECODE, ...m.decode };
    this.face = !m.works_without_face;
    const unk = m.unknown_label ? this.rec.labels.indexOf(m.unknown_label) : -1;
    this.unk = unk >= 0 ? unk : null;
    try {                                     // AzSLD cümlələri: tanınan ardıcıllığa ən yaxın mətn
      const r = await fetch(`${this.base}sentences.json`);
      // cümlələrin glosları da modelin birləşmiş siniflərinə gətirilir
      if (r.ok) this.known = (await r.json()).map((x) => ({ ...x, glosses: x.glosses.map(this.rec.group) }));
    } catch { /* cümlə siyahısı olmasa da işləyir */ }
    try {                                     // siyahıda olmayan cümlə: işarələrdən Azərbaycan mətni
      const r = await fetch(GLOSS_TEXT_URL);
      if (r.ok) this.g2t = new GlossToText(await r.json());
    } catch { /* model olmasa işarələrin adları göstərilir */ }
    this.lm = null;
    if (this.useLM) {
      try {                                   // işarə dil modeli: sözlər qonşularına görə, cümlənin alternativləri (E32)
        const r = await fetch(SIGN_LM_URL);
        if (r.ok) {
          const d = await r.json();
          this.lm = new SignLM(d, this.rec.labels);
          this.lp = { ...LM_DECODE, ...d.decode };
        }
      } catch { /* dil modeli olmasa decode() */ }
    }
    this.nm = null;
    if (this.useFace) {
      try {                                   // üz kanalı: bəli/xeyr sualı üzdən və işarələrdən (E31, E40)
        const r = await fetch(NONMANUAL_URL);
        if (r.ok) {
          this.nmModel = await r.json();
          this.nm = new NonManualTracker(this.nmModel);
        }
      } catch { /* üz modeli olmasa mətn "?"-siz */ }
    }
    this.letters = null;
    if (this.useLetters) {
      try {                                   // hərf modeli: cümlə modelinin tanıdığı hərfləri yenidən oxuyur (E44)
        this.letters = await LetterModel.load();
      } catch { /* hərf modeli olmasa cümlə modelinin hərfləri qalır */ }
    }
    const face = this.face || !!this.nm;
    this.onStatus?.({ stage: 'landmarker', message: `MediaPipe yüklənir (əllər, bədən${face ? ', üz' : ''})…` });
    this.lms = await createLandmarkers({ face });
    this.#reset();
    const n = this.rec.labels.length - 1 - (this.unk === null ? 0 : 1);
    this.onStatus?.({ stage: 'ready', message: `Hazır · ${n} söz, davamlı` });
  }

  async start() {
    if (!this.lms) await this.init();
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
      audio: false,
    });
    this.video.srcObject = stream;
    await this.video.play();
    this.#reset();
    this.running = true;
    if (!this._visBound) {                   // səhifə gizlənəndə (başqa pəncərə, nişan) kadr gəlmir: açıq cümlə bağlanır
      document.addEventListener('visibilitychange', () => { if (document.hidden) this.#closeSentence(); });
      this._visBound = true;
    }
    this.onStatus?.({ stage: 'running', message: 'Kamera işləyir · cümləni fasiləsiz göstər, sonda əlləri endir' });
    this.#tick();
  }

  /** Yüklənmiş video kadr-kadr, 30 fps-də (kadr buraxılmır, 30 fps-ə gətirmə lazım deyil). */
  async startFile(url, { fps = 30 } = {}) {
    if (!this.lms) await this.init();
    const v = this.video;
    v.srcObject = null;
    v.muted = true;
    v.src = url;
    await new Promise((resolve, reject) => {
      v.onloadeddata = resolve;
      v.onerror = () => reject(new Error('video oxunmadı (format dəstəklənmir?)'));
    });
    const token = {};
    this._file = token;
    this.#reset();
    this.running = true;
    this.onStatus?.({ stage: 'running', message: 'Video emal olunur' });
    const n = Math.round(v.duration * fps);
    const t0 = this.lastTs + 1;
    for (let i = 0; i < n; i++) {
      v.currentTime = (i + 0.5) / fps;
      await new Promise((resolve) => v.addEventListener('seeked', resolve, { once: true }));
      if (this._file !== token) return;
      this.#process(v, t0 + Math.round((i * 1000) / fps), { fileProgress: (i + 1) / n, resample: false });
    }
    await this.#end();
    this._file = null;
    this.running = false;
    this.onStatus?.({ stage: 'ended', message: 'Video bitdi' });
  }

  stop() {
    const wasRunning = this.running;
    this.running = false;
    this._file = null;
    cancelAnimationFrame(this._raf);
    const s = this.video.srcObject;
    if (s) s.getTracks().forEach((t) => t.stop());
    this.video.srcObject = null;
    if (this.video.src) {
      this.video.pause();
      this.video.removeAttribute('src');
      this.video.load();
    }
    if (wasRunning) this.#end();
    this.onStatus?.({ stage: 'stopped', message: 'Dayandırıldı' });
  }

  clear() {
    this.words = [];
    this.sentences = [];
    this.#reset();
    this._liveKey = null;
    this._grey = [];
    this._seen = null;
    this.onWords?.({ words: [], added: [], sentence: null, ms: 0 });
    this.onLive?.({ words: [], pending: [], text: '', match: null });
  }

  #reset() {
    // hərf düzəlişi yekun hərfin kadrlarını bufferdən götürür: hərf ~1 s gec yekun olur, ona görə bufer daha uzundur
    this.clip = new LandmarkClip(this.p.window + 32 + (this.letters ? 128 : 0));
    this._letterFix = new Map();
    this.ws = new WindowStream(this.p);
    this.ss = new SentenceStream({ C: this.rec.labels.length, decode: this.dp, unknown: this.unk,
      short: shortClasses(this.rec.labels), sentenceGap: this.sentenceGap, lm: this.lm, lp: this.lp });
    this.resampler = new Resampler(30);
    this.nm?.reset();                         // kadr nömrələri təzədən başlayır; adamın əvvəlki cümlələri qalır
    this._lastFace = null;
    this.busy = Promise.resolve();
    this._lastVideoTime = -1;
    this._gen = (this._gen ?? 0) + 1;         // Təmizlə-dən əvvəl növbəyə düşmüş pəncərə yeni axına qarışmasın
  }

  #tick = () => {
    if (!this.running || this._file) return;
    this._raf = requestAnimationFrame(this.#tick);
    const v = this.video;
    if (this._closing || v.readyState < 2 || v.currentTime === this._lastVideoTime) return;
    this._lastVideoTime = v.currentTime;
    const now = performance.now();
    // FRAME_GAP_MS-dən uzun kadr gəlmədi (pəncərə örtülüb, kamera dayanıb): əvvəlki cümlə yenisinə qarışmasın
    if (this._lastFrameAt && now - this._lastFrameAt > FRAME_GAP_MS) {
      this.#closeSentence();
      return;
    }
    this._lastFrameAt = now;
    this.#process(v, now, { resample: true });
  };

  /** Açıq cümlə indi bağlanır (axının sonu kimi: gözləyən sözlər yekun olur), axın təzədən başlayır. */
  #closeSentence() {
    if (!this.running || this._file || this._closing) return;
    this._closing = true;
    this.#end().then(() => {
      this.#reset();
      this._lastFrameAt = 0;
    }).finally(() => { this._closing = false; });
  }

  #process(v, ts, { resample, ...extra }) {
    this.aspect = v.videoWidth / v.videoHeight;
    ts = Math.max(Math.round(ts), this.lastTs + 1);
    this.lastTs = ts;
    const t0 = performance.now();
    const st = this.stats;
    // üz yalnız üz kanalı üçündürsə hər NONMANUAL.faceEvery-ci kadrda; arada son nəticə saxlanır (E40)
    const runFace = this.face || st.camFrames % NONMANUAL.faceEvery === 0;
    const frame = detectFrame(this.lms, v, ts, { face: runFace });
    if (this.nm) {
      if (runFace) this._lastFace = { face: frame.face, blend: frame.blend };
      else if (this._lastFace) { frame.face.set(this._lastFace.face); frame.blend.set(this._lastFace.blend); }
    }
    st.camFrames++;
    st.lmMs += ((performance.now() - t0) - st.lmMs) * 0.1;          // hərəkətli orta
    for (const f of resample ? this.resampler.push(frame, ts) : [frame]) {
      this.clip.push(f);
      const w = this.ws.push();
      this.nm?.push(f, this.aspect, this.ws.n - 1);
      this.frameTs[(this.ws.n - 1) & 4095] = t0;
      this.frameHands[(this.ws.n - 1) & 4095] = Number.isFinite(f.hand[0]) + Number.isFinite(f.hand[63]);
      if (w) this.#run(w);
    }
    this.onFrame?.({ frame, aspect: this.aspect, ...extra });
  }

  /** Pəncərənin kadrları indi köçürülür (bufer dəyişməyə davam edir), model növbə ilə işləyir. */
  #run(w, flush = false) {
    const first = this.ws.n - this.clip.length;         // buferin ilk kadrının mütləq nömrəsi
    const raw = this.clip.toRaw(w.a - first, w.b - first);
    const aspect = this.aspect, C = this.rec.labels.length, gen = this._gen;
    this.busy = this.busy.then(async () => {
      if (gen !== this._gen) return;
      const t0 = performance.now();
      const { probs } = await this.rec.frameProbs(raw, aspect, { face: this.face });
      if (gen !== this._gen) return;
      const st = this.stats, now = performance.now();
      st.modelMs += ((now - t0) - st.modelMs) * 0.1;
      st.lagMs += ((now - this.frameTs[(w.b - 1) & 4095]) - st.lagMs) * 0.1;   // pəncərənin son kadrından nəticəyə
      const k = w.to - w.from;
      const base = w.from - this.ss.rows.length;            // seqment kadrları (cümlənin sətirləri) → mütləq nömrə
      const res = this.ss.add(probs.subarray((w.from - w.a) * C, (w.to - w.a) * C), k);
      await this.#fixLetters(res.added, base);
      if (gen !== this._gen) return;
      this.#emit(res, now - t0, base);
      if (flush) {
        const fb = w.to - this.ss.rows.length, fin = this.ss.flush();
        await this.#fixLetters(fin.added, fb);
        this.#emit(fin, 0, fb);
      }
      if (this.onLive || this.onPause) {       // hələ bərkiməmiş kadrlardakı sözlər: dərhal, boz
        const pending = flush ? [] : this.ss.peek(probs.subarray((w.to - w.a) * C, (w.b - w.a) * C), w.b - w.to);
        const pb = w.to - this.ss.rows.length, n = this.words.length;
        if (this.onLive) {
          this.#live(this.#shown(pending.map((s, i) => ({ label: this.rec.labels[s.c], p: s.p, pending: true,
            pos: n + i, fa: s.a + pb, fb: s.b + pb, hands: this.#handsIn(s.a + pb, s.b + pb) }))));
        }
        // cümlə bağlanmağa nə qədər qalıb: son yekun sözdən (quietFrom) bəri bərkimiş kadrlar / sentenceGap (SentenceStream ilə eyni)
        const quiet = n && !pending.length ? (this.ss.rows.length - this.ss.quietFrom) / this.sentenceGap : 0;
        this.onPause?.({ progress: Math.min(1, Math.max(0, quiet)) });
      }
    }).catch((err) => {
      console.error(err);
      this.onStatus?.({ stage: 'error', message: 'Tanıma xətası: ' + err.message });
    });
    return this.busy;
  }

  /**
   * Boz göstərilən sözlər (live.js showPending): eyni yerdə (pos, cümlədəki sıra) eyni söz neçə ardıcıl pəncərədə
   * gəlib. Bir pəncərəlik yalançı sözlər (~0.27 s görünüb yox olan) belə süzülür (E35, tools/sim_danis.mjs).
   */
  #shown(pending) {
    const prev = this._seen ?? new Map(), seen = new Map();
    const out = pending.filter((w) => {
      const key = `${w.pos}:${w.label}`, count = (prev.get(key) ?? 0) + 1;
      seen.set(key, count);
      return w.hands >= this.minHands && showPending({ p: w.p, len: w.fb - w.fa }, count, this.pendingRule);
    });
    this._seen = seen;
    return out;
  }

  /** base: cümlə sətirlərinin mütləq kadr nömrəsi (fa/fb — kadrın mütləq nömrəsi, ölçmə üçün) */
  #emit({ added, sentenceEnded, alternatives }, ms, base = 0) {
    const labels = this.rec.labels;
    const all = added.map((s) => ({ label: s.label ?? labels[s.c], p: s.p, a: s.a, b: s.b, fa: s.a + base, fb: s.b + base,
      hands: this.#handsIn(s.a + base, s.b + base) }));
    // kadrlarında demək olar əl olmayan söz (əllər kadrdan kənarda, yalnız qollar tərpənir): göstərilmir (live.js)
    const fresh = all.filter((w) => w.hands >= this.minHands);
    if (this.onTrace) {
      for (const w of all) if (w.hands < this.minHands) this.onTrace({ kind: 'nohands', label: w.label, p: w.p, hands: w.hands });
      this.#traceFinal(fresh);
    }
    this.words.push(...fresh);
    const { text, match } = this.textOf(this.words.map((x) => x.label));
    if (fresh.length) this.onWords?.({ words: this.words, added: fresh, sentence: match, text, ms });
    if (sentenceEnded && this.words.length) {
      // üz: cümlənin kadrları son sözdən NONMANUAL.tail kadr sonraya qədər; mətn "?" / -mı ilə yenidən qurulur
      const face = this.nm ? this.nm.sentence(this.words[this.words.length - 1].fb + NONMANUAL.tail) : null;
      const fin = face ? this.textOf(this.words.map((x) => x.label), face) : { text, match };
      const alts = alternatives ? this.#alternatives(alternatives, base, face) : null;
      if (face && this.onTrace) {
        this.onTrace({ kind: 'face', ...face, ...marks(this.nmModel, this.words.map((x) => x.label), face, face.offset),
          sentence: this.sentences.length });
      }
      this.sentences.push({ words: this.words, match: fin.match, text: fin.text, alternatives: alts, face });
      this.onSentence?.({ words: this.words, match: fin.match, text: fin.text, alternatives: alts });
      if (this.onTrace) this.#traceSentence(fin.text);
      this.words = [];
      this._letterFix.clear();
    }
  }

  /**
   * SentenceStream-in alternativləri → mətnlər: hər variantın sözləri yekun sözlər kimi süzülür (əl az olan söz
   * göstərilmir), mətn textOf ilə; eyni mətnli variantların payı birləşir. Birincisi cümlənin özüdür.
   */
  #alternatives(list, base, face = null) {
    const out = [];
    for (const x of list) {
      const labels = x.words.filter((w) => this.#handsIn(w.a + base, w.b + base) >= this.minHands)
        .map((w) => {                         // eyni kadrlardakı hərf, hərf düzəlişindən sonra (E44)
          const l = this.rec.labels[w.c];
          return isLetterLabel(l) ? this._letterFix.get(`${w.a + base}:${w.b + base}`) ?? l : l;
        });
      if (!labels.length) continue;
      const { text, match } = this.textOf(labels, face);
      const same = out.find((o) => o.text === text);
      if (same) same.conf += x.conf;
      else out.push({ labels, text, match, conf: x.conf });
    }
    return out;
  }

  /**
   * Hərf düzəlişi (E44, letterfix.js): yekun sözlərdən hərf olanların kadrları [fa − margin, fb + margin) bufferdən
   * hərf modelinə verilir; qayda fixLetter. Nəticə s.label-ə yazılır (yeni hərflərin cümlə modelində indeksi yoxdur)
   * və kadr aralığına görə saxlanır ki, cümlənin alternativləri də eyni hərfi göstərsin.
   */
  async #fixLetters(added, base) {
    if (!this.letters || !added?.length) return;
    const labels = this.rec.labels, m = LETTER_FIX.margin;
    for (const s of added) {
      const cur = labels[s.c];
      if (!isLetterLabel(cur)) continue;
      const first = this.ws.n - this.clip.length;          // buferin ilk kadrının mütləq nömrəsi
      const lo = Math.max(first, s.a + base - m), hi = Math.min(this.ws.n, s.b + base + m);
      if (hi - lo < 2) continue;                            // kadrlar artıq bufferdə deyil
      const raw = this.clip.toRaw(lo - first, hi - first);
      const top = topLetter(this.letters.labels, await this.letters.predictRaw(raw, this.aspect), this.letters.none);
      const label = fixLetter(cur, top);
      this._letterFix.set(`${s.a + base}:${s.b + base}`, label);
      if (label !== cur) s.label = label;
      this.onTrace?.({ kind: 'letter', from: cur, top: top?.label, p: top?.p, to: label, fa: s.a + base, fb: s.b + base });
    }
  }

  /** [fa, fb) kadrlarının neçə hissəsində ən azı bir əl var (frameHands, son 4096 kadr). */
  #handsIn(fa, fb) {
    let h = 0;
    for (let f = fa; f < fb; f++) h += this.frameHands[f & 4095] > 0;
    return h / Math.max(1, fb - fa);
  }

  /**
   * Ölçmə: hər söz üçün işarənin kadrlarının gəldiyi an (fa, fb), boz göründüyü və ağ olduğu an; boz görünüb
   * yekun olmayan sözlər (dropped). Vaxtlar performance.now() ilə, ms.
   */
  #traceFinal(fresh) {
    const now = performance.now(), t = (f) => this.frameTs[f & 4095];
    fresh.forEach((w, i) => {
      const idx = this.words.length + i, g = this._grey?.[idx];
      const grey = g && g.label === w.label ? g.t : null;
      this.onTrace({ kind: 'word', label: w.label, p: w.p, fa: w.fa, fb: w.fb, len: w.fb - w.fa,
        hands: w.hands, tStart: t(w.fa), tEnd: t(w.fb - 1), grey, white: now,
        sentence: this.sentences.length });
    });
  }

  #traceGrey(pending) {
    const now = performance.now(), n = this.words.length;
    this._grey ??= [];
    // əvvəl boz görünüb indi nə yekun, nə boz olan sözlər: yalançı göstəriş
    for (const [idx, g] of this._grey.entries()) {
      if (!g || g.done) continue;
      const fin = idx < n ? this.words[idx] : null, pen = pending.find((p) => p.pos === idx);
      if (fin?.label === g.label) { g.done = true; continue; }     // yekun oldu
      if (pen?.label === g.label) continue;                        // hələ boz
      g.done = true;
      this.onTrace({ kind: 'dropped', label: g.label, grey: g.t, gone: now, fa: g.fa, fb: g.fb, sentence: this.sentences.length });
    }
    for (const p of pending) {
      const g = this._grey[p.pos];
      if (!g || g.label !== p.label || g.done) this._grey[p.pos] = { label: p.label, t: now, fa: p.fa, fb: p.fb };
    }
  }

  #traceSentence(text) {
    this.onTrace({ kind: 'sentence', text, words: this.words.map((w) => w.label), t: performance.now(),
      sentence: this.sentences.length - 1 });
    this._grey = [];
  }

  /**
   * Mətn: tanınan ardıcıllıq AzSLD cümləsinə çox yaxındırsa (normallaşdırılmış məsafə ≤ 0.2) onun mətni, yoxsa
   * işarələrdən qurulmuş mətn. 0.34 yeni cümlələrdə başqa cümləni göstərirdi; tanınan test yazılarında (E28,
   * eval_gloss_text --sweep) 0.2-də yeni cümlənin WER-i 0-dakı kimidir (48.8 %), məlum cümlənin 14.5 % (0-da 21.5 %).
   * face (NonManualTracker.sentence(), bağlanmış cümlə): işarələrdən qurulan mətnə "?" və -mı (marks(); AzSLD
   * cümləsinin mətni olduğu kimi qalır).
   */
  textOf(seq, face = null) {
    if (!seq.length) return { text: '', match: null };
    const match = nearestSentence(seq, this.known, 0.2);
    if (match) return { text: match.text, match };
    let opts = {};
    if (face && this.nmModel) {
      const m = marks(this.nmModel, seq, face, face.offset);
      opts = { nonmanual: { question: m.question, mi: NONMANUAL.mi, neg: NONMANUAL.neg && m.neg } };
    }
    return { text: this.g2t?.generate(seq, opts).text ?? seq.join(' '), match };
  }

  #live(pending) {
    const all = [...this.words, ...pending];
    const key = all.map((w) => w.label + (w.pending ? '?' : '')).join(' ');
    if (key === this._liveKey) return;       // dəyişməyibsə yenidən çəkmə
    this._liveKey = key;
    if (this.onTrace) this.#traceGrey(pending);
    this.onLive?.({ words: this.words, pending, ...this.textOf(all.map((w) => w.label)) });
  }

  async #end() {
    const w = this.ws.flush();
    if (w) await this.#run(w, true);
    else {
      const base = this.ws.n - this.ss.rows.length;      // bütün kadrlar bərkiyib
      const fin = this.ss.flush();
      await this.#fixLetters(fin.added, base);
      this.#emit(fin, 0, base);
    }
    await this.busy;
  }
}
