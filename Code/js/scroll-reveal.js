/* Coreografía de scroll: cada elemento marcado con data-reveal entra una sola vez.
   Tipos: foco, sube, telon, desliza-izq, desliza-der, showcase (solo marca la sección). */
(() => {
  'use strict';

  // --- Constantes ---------------------------------------------------------
  const EASE_OUT = 'cubic-bezier(.16,1,.3,1)';
  const EASE_IN_OUT = 'cubic-bezier(.65,0,.35,1)';
  const DESLIZ_PX = 90;          // recorrido horizontal de desliza-*
  const BLUR_MAX = 8;            // desenfoque direccional máximo (px)
  const DELAY_MAX = 180;
  const CLIP_ON = 'inset(0 0 100% 0 round 24px)';
  const CLIP_OFF = 'inset(0 round 24px)';

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (reducedMotion.matches || !('IntersectionObserver' in window)) return;

  const items = Array.from(document.querySelectorAll('[data-reveal]'));
  if (!items.length) return;

  const desktop = window.matchMedia('(min-width: 761px)');
  const hechos = new WeakSet();       // elementos ya revelados
  const corriendo = new Map();        // elemento -> animación WAAPI
  const activos = [];                 // animaciones con desenfoque (bucle rAF)
  let rafId = 0;
  let svg = null;
  let idFiltro = 0;

  const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
  // Equivale a cubic-bezier(.65,0,.35,1)
  const easeInOutCubic = p => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);

  // --- Desenfoque direccional (SVG feGaussianBlur con desviación solo en X) ---
  function crearFiltro() {
    if (!svg) {
      svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('width', '0');
      svg.setAttribute('height', '0');
      svg.style.position = 'absolute';
      document.body.appendChild(svg);
    }
    const ns = 'http://www.w3.org/2000/svg';
    const filtro = document.createElementNS(ns, 'filter');
    const blur = document.createElementNS(ns, 'feGaussianBlur');
    filtro.id = 'sr-blur-' + (++idFiltro);
    filtro.setAttribute('x', '-20%');
    filtro.setAttribute('width', '140%');
    filtro.setAttribute('color-interpolation-filters', 'sRGB'); // sin cambio de tono
    blur.setAttribute('stdDeviation', '0 0');
    filtro.appendChild(blur);
    svg.appendChild(filtro);
    return { filtro, blur };
  }

  function terminar(a) {
    const el = a.el;
    el.classList.add('is-revealed');
    el.style.removeProperty('transform');
    el.style.removeProperty('opacity');
    el.style.removeProperty('filter');
    el.style.removeProperty('will-change');
    a.filtro.remove();
  }

  function bucle(ahora) {
    for (let i = activos.length - 1; i >= 0; i--) {
      const a = activos[i];
      const t = ahora - a.inicio - a.delay;
      if (t < 0) continue;
      const p = clamp01(t / a.dur);
      if (p >= 1) {
        terminar(a);
        activos.splice(i, 1);
        continue;
      }
      const e = easeInOutCubic(p);
      // Velocidad real de la curva (derivada numérica), normalizada: máx. 3 a medio recorrido
      const h = 0.01;
      const v = (easeInOutCubic(clamp01(p + h)) - easeInOutCubic(clamp01(p - h))) / (2 * h);
      const sx = BLUR_MAX * v / 3;
      a.blur.setAttribute('stdDeviation', sx.toFixed(2) + ' 0');
      a.el.style.transform = 'translate3d(' + (a.dir * DESLIZ_PX * (1 - e)).toFixed(2) + 'px,0,0)';
      a.el.style.opacity = e.toFixed(3);
    }
    rafId = activos.length ? requestAnimationFrame(bucle) : 0;
  }

  function desliza(el, dir, delay) {
    const { filtro, blur } = crearFiltro();
    const a = { el, dir, delay, dur: 550, inicio: performance.now(), filtro, blur };
    el.style.willChange = 'transform, opacity';
    el.style.filter = 'url(#' + filtro.id + ')';
    activos.push(a);
    if (!rafId) rafId = requestAnimationFrame(bucle);
  }

  // --- Animaciones WAAPI (no pisan las transiciones propias del elemento) ---
  function animar(el, frames, dur, easing, delay) {
    const anim = el.animate(frames, { duration: dur, delay, easing, fill: 'both' });
    corriendo.set(el, anim);
    anim.onfinish = () => {
      el.classList.add('is-revealed');
      anim.cancel();
      corriendo.delete(el);
    };
  }

  function revelar(el, instantaneo) {
    if (hechos.has(el)) return;
    hechos.add(el);
    let tipo = el.dataset.reveal;
    if (instantaneo || tipo === 'showcase') {
      el.classList.add('is-revealed');
      return;
    }
    if (tipo.startsWith('desliza') && !desktop.matches) tipo = 'sube';
    const delay = Math.min(Number(el.dataset.revealDelay) || 0, DELAY_MAX);

    if (tipo === 'foco') {
      animar(el, [
        { opacity: 0, transform: 'translateY(22px)', filter: 'blur(4px)' },
        { opacity: 1, transform: 'translateY(0)', filter: 'blur(0)' }
      ], 450, EASE_OUT, delay);
    } else if (tipo === 'sube') {
      animar(el, [
        { opacity: 0, transform: 'translateY(32px)' },
        { opacity: 1, transform: 'translateY(0)' }
      ], 650, EASE_OUT, delay);
    } else if (tipo === 'telon') {
      animar(el, [
        { opacity: 1, clipPath: CLIP_ON },
        { opacity: 1, clipPath: CLIP_OFF }
      ], 900, EASE_IN_OUT, delay);
    } else if (tipo === 'desliza-izq' || tipo === 'desliza-der') {
      desliza(el, tipo === 'desliza-izq' ? -1 : 1, delay);
    } else {
      el.classList.add('is-revealed');
    }
  }

  // Muestra de inmediato (foco con teclado o contenido ya superado)
  function revelarYa(el) {
    const anim = corriendo.get(el);
    const idx = activos.findIndex(a => a.el === el);
    if (idx >= 0) {
      terminar(activos[idx]);
      activos.splice(idx, 1);
    }
    hechos.add(el);
    el.classList.add('is-revealed');
    if (anim) { anim.cancel(); corriendo.delete(el); }
  }

  // --- Observación ----------------------------------------------------------
  // telon y desliza-* observan al padre: el propio elemento está recortado o desplazado
  const objetivos = new Map();
  items.forEach(el => {
    const tipo = el.dataset.reveal;
    const objetivo = (tipo === 'telon' || tipo.startsWith('desliza')) && el.parentElement ? el.parentElement : el;
    if (!objetivos.has(objetivo)) objetivos.set(objetivo, []);
    objetivos.get(objetivo).push(el);
  });

  const alCruzar = (entries, obs) => {
    entries.forEach(entry => {
      const lista = objetivos.get(entry.target);
      if (!lista) return;
      if (entry.isIntersecting) {
        lista.forEach(el => revelar(el, false));
      } else if (entry.boundingClientRect.bottom <= 0) {
        // Quedó por encima del viewport (ancla, recarga a media página): sin animar
        lista.forEach(el => revelar(el, true));
      } else {
        return;
      }
      obs.unobserve(entry.target);
    });
  };
  const observer = new IntersectionObserver(alCruzar, { rootMargin: '0px 0px -12% 0px', threshold: 0 });
  // Fotos y mapa esperan a estar bien a la vista para que su recorrido se aprecie
  const observerPadre = new IntersectionObserver(alCruzar, { rootMargin: '0px 0px -35% 0px', threshold: 0 });

  document.documentElement.classList.add('has-scroll-reveal');
  objetivos.forEach((lista, objetivo) => {
    (lista[0] === objetivo ? observer : observerPadre).observe(objetivo);
  });

  // Un elemento oculto que recibe foco se muestra al instante
  document.addEventListener('focusin', e => {
    let el = e.target instanceof Element ? e.target.closest('[data-reveal]') : null;
    while (el) {
      if (!el.classList.contains('is-revealed')) revelarYa(el);
      el = el.parentElement ? el.parentElement.closest('[data-reveal]') : null;
    }
  });
})();
