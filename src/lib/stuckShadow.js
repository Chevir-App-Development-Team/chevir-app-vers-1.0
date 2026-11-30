// Sticky "stage" elementlərinə (/qeyd, /rey, /danis, /tercume) yalnız HƏQİQƏTƏN
// yapışanda (stuck) görünən kölgə üçün paylaşılan helper. Scroll listener YOXDUR -
// stage-in dərhal üstündə 1px hündürlüklü görünməz sentinel qoyulur,
// IntersectionObserver sentinel-in ekrandan çıxmasını (yəni stage artıq öz sticky
// mövqeyinə çatıb) izləyir və `.is-stuck` sinfini idarə edir. Kölgənin özü CSS-dədir
// (tercume.css/tool.css/danis.css `.is-stuck::before`), bu fayl yalnız sinfi qoyur.
export function initStuckShadow(stageEl) {
  if (!stageEl || typeof IntersectionObserver === 'undefined') return null;
  const parent = stageEl.parentElement;
  if (!parent) return null;

  const sentinel = document.createElement('div');
  sentinel.setAttribute('aria-hidden', 'true');
  sentinel.style.cssText = 'height:1px;pointer-events:none;';
  parent.insertBefore(sentinel, stageEl);

  let observer = null;

  const topOffset = () => {
    const top = parseFloat(getComputedStyle(stageEl).top);
    return Number.isFinite(top) ? top : 0;
  };

  const connect = () => {
    if (observer) observer.disconnect();
    observer = new IntersectionObserver(
      ([entry]) => {
        stageEl.classList.toggle('is-stuck', !entry.isIntersecting);
      },
      { threshold: 0, rootMargin: `-${topOffset()}px 0px 0px 0px` }
    );
    observer.observe(sentinel);
  };

  connect();

  // Sticky offset breakpoin dəyişəndə (planşet <-> mobil, naviqasiya
  // hündürlüyü dəyişəndə) yenidən qurulur - rootMargin immutable olduğu üçün
  // observer-i əvəz etmək lazımdır.
  let resizeFrame = null;
  window.addEventListener('resize', () => {
    if (resizeFrame) return;
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = null;
      connect();
    });
  });

  return observer;
}
