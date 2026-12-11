/* Página Servicios: carrusel automático, lightbox, filtros del catálogo y panel lateral.
   Sin dependencias. Cada módulo falla con gracia si falta su marcado. */
(() => {
  'use strict';

  // --- Constantes ---------------------------------------------------------
  const INTERVALO_CARRUSEL = 3800;   // ms por foto (igual que sv-progreso en el CSS)
  const INTERVALO_MINI = 3500;       // ms por foto en el panel lateral
  const UMBRAL_ARRASTRE = 40;        // px mínimos para cambiar de foto al arrastrar
  const CLONES = 4;                  // slides clonados a cada lado para el bucle
  const EASE_IN = 'cubic-bezier(.7,0,.84,0)';
  const EASE_OUT = 'cubic-bezier(.16,1,.3,1)';
  const EASE_IN_OUT = 'cubic-bezier(.65,0,.35,1)';
  const EASE_VUELO = 'cubic-bezier(.5,0,.1,1)'; // la foto arranca suave y frena al llegar
  const TEL_WSP = '51951710212';
  const NS_SVG = 'http://www.w3.org/2000/svg';

  const movimientoReducido = window.matchMedia('(prefers-reduced-motion: reduce)');

  // --- Utilidades ---------------------------------------------------------
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const mod = (n, m) => ((n % m) + m) % m;

  function crear(tag, clase, texto) {
    const el = document.createElement(tag);
    if (clase) el.className = clase;
    if (texto != null) el.textContent = texto;
    return el;
  }

  function icono(id, clase) {
    const svg = document.createElementNS(NS_SVG, 'svg');
    svg.setAttribute('class', 'sv-icon' + (clase ? ' ' + clase : ''));
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const uso = document.createElementNS(NS_SVG, 'use');
    uso.setAttribute('href', '#' + id);
    svg.appendChild(uso);
    return svg;
  }

  function cambiarIcono(boton, id) {
    const uso = boton.querySelector('use');
    if (uso) uso.setAttribute('href', '#' + id);
  }

  // --- Diálogos: apertura/cierre con animación y bloqueo de scroll --------
  let bloqueos = 0;

  function bloquearScroll() {
    if (bloqueos++ > 0) return;
    const raiz = document.documentElement;
    const barra = window.innerWidth - raiz.clientWidth;   // ancho de la barra de scroll
    raiz.style.setProperty('--sv-sbw', barra + 'px');
    raiz.classList.add('sv-sin-scroll');
  }

  function liberarScroll() {
    bloqueos = Math.max(0, bloqueos - 1);
    if (bloqueos > 0) return;
    const raiz = document.documentElement;
    raiz.classList.remove('sv-sin-scroll');
    raiz.style.removeProperty('--sv-sbw');
  }

  function duracionMs(el) {
    const tiempos = getComputedStyle(el).transitionDuration.split(',');
    return Math.max(0, ...tiempos.map(t => parseFloat(t) * (t.includes('ms') ? 1 : 1000) || 0));
  }

  function avisarDialogos() {
    document.dispatchEvent(new CustomEvent('sv:dialogo'));
  }

  function abrirDialogo(dlg) {
    if (dlg.open || dlg._cierre) return false;
    bloquearScroll();
    dlg._bloqueado = true;
    dlg.showModal();
    void dlg.offsetWidth;                // fuerza el estado inicial antes de animar
    dlg.classList.add('is-open');
    avisarDialogos();
    return true;
  }

  function cerrarDialogo(dlg) {
    if (!dlg.open) return Promise.resolve();
    if (dlg._cierre) return dlg._cierre;
    dlg.classList.remove('is-open');
    // Un diálogo puede animar algo propio (p. ej. la foto que vuela) y devolver su duración
    const extra = typeof dlg._iniciarSalida === 'function' ? dlg._iniciarSalida() : 0;
    const ms = Math.max(movimientoReducido.matches ? 0 : duracionMs(dlg), extra || 0);
    dlg._cierre = new Promise(resolver => {
      setTimeout(() => {
        dlg._cierre = null;
        if (dlg.open) dlg.close();
        resolver();
      }, ms);
    });
    return dlg._cierre;
  }

  // Cierre real (también si el navegador cierra sin animación): libera el scroll
  function alCerrar(dlg, callback) {
    dlg.addEventListener('close', () => {
      dlg.classList.remove('is-open');
      if (dlg._bloqueado) {
        dlg._bloqueado = false;
        liberarScroll();
      }
      avisarDialogos();
      if (callback) callback();
    });
    dlg.addEventListener('cancel', e => {
      e.preventDefault();
      cerrarDialogo(dlg);
    });
  }

  const fueraDelRecuadro = (e, el) => {
    const r = el.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  // --- Skeleton: marca el contenedor mientras la foto carga ----------------
  // Si la foto ya está cargada no hace nada (sin parpadeo). Sin JS las fotos se ven normales.
  function prepararImagen(img, contenedor, alTerminar) {
    if (!img) return;
    const ficha = (img._svFicha = {});
    if (img.complete) {
      if (contenedor) contenedor.classList.remove('sv-skeleton');
      img.classList.remove('sv-img-cargando');
      return;
    }
    const terminar = fallo => {
      if (img._svFicha !== ficha) return;
      if (contenedor) contenedor.classList.remove('sv-skeleton');
      img.classList.remove('sv-img-cargando');
      if (fallo) img.classList.add('sv-img-fallo');   // fondo gris, sin brillo
      if (alTerminar) alTerminar(fallo);
    };
    img.classList.remove('sv-img-fallo');
    img.classList.add('sv-img-fade', 'sv-img-cargando');
    if (contenedor) contenedor.classList.add('sv-skeleton');
    img.addEventListener('load', () => terminar(false), { once: true });
    img.addEventListener('error', () => terminar(true), { once: true });
  }

  // --- Datos de las fotos del carrusel -----------------------------------
  const pista = $('.sv-carrusel__track');
  const fotos = pista
    ? $$(':scope > .sv-slide', pista).map(li => {
        const boton = $('.sv-photo', li);
        const img = $('img', li);
        return {
          boton,
          src: img.getAttribute('src'),
          w: img.getAttribute('width'),
          h: img.getAttribute('height'),
          titulo: ($('.sv-photo__title', li).textContent || '').replace(/^Ampliar foto:\s*/, '').trim(),
          categoria: ($('.sv-pill', li).textContent || '').trim()
        };
      })
    : [];

  let carrusel = null;
  let lightbox = null;

  // =========================================================================
  // 1. Carrusel automático infinito
  // =========================================================================
  function iniciarCarrusel() {
    const raiz = $('#sv-carrusel');
    const viewport = raiz && $('.sv-carrusel__viewport', raiz);
    if (!raiz || !viewport || !pista || fotos.length < 2) return null;

    const originales = $$(':scope > .sv-slide', pista);
    const N = originales.length;
    const K = Math.min(CLONES, N);
    const dots = $('.sv-dots', raiz);
    const btnPausa = $('.sv-pausa', raiz);
    const razones = new Set();   // motivos de pausa activos
    let i = 0;                   // índice real actual (puede salir de 0..N-1 sobre clones)
    let paso = 0;                // ancho de slide + gap
    let respaldo = 0;
    let arrastre = null;
    let suprimirClic = false;

    // Clones: aria-hidden y fuera del orden de tabulación, pero clicables
    function clonar(li) {
      const c = li.cloneNode(true);
      c.setAttribute('aria-hidden', 'true');
      $$('button', c).forEach(b => b.setAttribute('tabindex', '-1'));
      return c;
    }
    originales.slice(-K).reverse().forEach(li => pista.insertBefore(clonar(li), pista.firstChild));
    originales.slice(0, K).forEach(li => pista.appendChild(clonar(li)));
    $$('.sv-photo', pista).forEach(b => prepararImagen($('img', b), b));

    // Puntos de progreso
    const puntos = originales.map((_, idx) => {
      const b = crear('button', 'sv-dot');
      b.type = 'button';
      b.setAttribute('aria-label', 'Ir a la foto ' + (idx + 1));
      const barra = crear('span', 'sv-dot__bar');
      barra.appendChild(crear('span', 'sv-dot__fill'));
      b.appendChild(barra);
      b.addEventListener('click', () => ir(idx));
      if (dots) dots.appendChild(b);
      return b;
    });

    function medir() {
      const slides = $$(':scope > .sv-slide', pista);
      if (slides.length > K + 1) paso = slides[K + 1].getBoundingClientRect().left - slides[K].getBoundingClientRect().left; // con decimales: offsetLeft redondea y el error se acumula
    }

    // Cuántas tarjetas caben a la vez (con holgura para decimales)
    function visiblesCount() {
      return Math.max(1, Math.floor((viewport.clientWidth + 20) / (paso || 1) + 0.01));
    }

    // es-primera / es-ultima: la tarjeta crece hacia el lado libre al hacer hover (clones incluidos)
    function marcarExtremos() {
      const slides = $$(':scope > .sv-slide', pista);
      slides.forEach(s => s.classList.remove('es-primera', 'es-ultima'));
      if (!paso) return;
      const a = slides[K + i];
      const b = slides[K + i + visiblesCount() - 1];
      if (a) a.classList.add('es-primera');
      if (b) b.classList.add('es-ultima');
    }

    function posicion(n) {
      return -(K + n) * paso;
    }

    function colocar(animar) {
      if (!animar || movimientoReducido.matches) {
        pista.style.transition = 'none';
        pista.style.transform = `translate3d(${posicion(i)}px,0,0)`;
        void pista.offsetWidth;
        pista.style.transition = '';
      } else {
        pista.style.transform = `translate3d(${posicion(i)}px,0,0)`;
      }
    }

    // Al terminar la transición sobre un clon, salta sin transición al slide real equivalente
    function normalizar() {
      clearTimeout(respaldo);
      if (i < 0 || i >= N) {
        i = mod(i, N);
        colocar(false);
        marcarExtremos();
      }
    }

    function marcarPunto() {
      const activo = mod(i, N);
      puntos.forEach((p, idx) => {
        if (idx === activo) p.setAttribute('aria-current', 'true');
        else p.removeAttribute('aria-current');
      });
    }

    function ir(n, instantaneo) {
      if (i < 0 || i >= N) normalizar();
      if (n === i) return;
      i = n;
      colocar(!instantaneo);
      marcarPunto();
      marcarExtremos();
      if (instantaneo) return;
      clearTimeout(respaldo);
      respaldo = setTimeout(normalizar, 1100);
      if (movimientoReducido.matches) normalizar();
    }

    const siguiente = () => ir(i + 1);
    const anterior = () => ir(i - 1);

    pista.addEventListener('transitionend', e => {
      if (e.target === pista && e.propertyName === 'transform') normalizar();
    });

    // --- Pausas ------------------------------------------------------------
    function pausar(razon, activa) {
      if (activa) razones.add(razon);
      else razones.delete(razon);
      raiz.classList.toggle('is-paused', razones.size > 0);
      actualizarBotonPausa();
    }

    function actualizarBotonPausa() {
      if (!btnPausa) return;
      const detenido = razones.has('usuario');
      btnPausa.setAttribute('aria-label', detenido ? 'Reproducir carrusel' : 'Pausar carrusel');
      cambiarIcono(btnPausa, detenido ? 'sv-i-play' : 'sv-i-pausa');
    }

    // El avance lo marca la animación del punto activo: pausar la animación = pausar el carrusel
    if (dots) {
      dots.addEventListener('animationend', e => {
        if (e.animationName === 'sv-progreso') siguiente();
      });
    }

    if (btnPausa) {
      btnPausa.addEventListener('click', () => {
        const parar = !razones.has('usuario');
        pausar('usuario', parar);
        if (!parar) pausar('foco', false);
      });
    }

    raiz.addEventListener('pointerenter', e => {
      if (e.pointerType === 'mouse') pausar('hover', true);
    });
    raiz.addEventListener('pointerleave', () => pausar('hover', false));

    raiz.addEventListener('focusin', e => {
      if (btnPausa && e.target === btnPausa) return;
      if (!e.target.matches(':focus-visible')) return;
      pausar('foco', true);
      const slide = e.target.closest('.sv-slide');
      if (slide) asegurarVisible(Number(slide.dataset.indice));
    });
    raiz.addEventListener('focusout', e => {
      if (!raiz.contains(e.relatedTarget)) pausar('foco', false);
    });

    document.addEventListener('visibilitychange', () => pausar('oculta', document.hidden));
    document.addEventListener('sv:dialogo', () => {
      pausar('dialogo', !!$('dialog.sv-lightbox[open], dialog.sv-drawer[open]'));
    });

    movimientoReducido.addEventListener('change', e => {
      if (e.matches) pausar('usuario', true);
      colocar(false);
    });

    // Fuera de pantalla: pausa y, la primera vez, carga todas las fotos
    let cargadas = false;
    if ('IntersectionObserver' in window) {
      pausar('fuera', true);
      new IntersectionObserver(([entrada]) => {
        pausar('fuera', !entrada.isIntersecting);
        if (entrada.isIntersecting && !cargadas) {
          cargadas = true;
          $$('img[loading="lazy"]', pista).forEach(img => { img.loading = 'eager'; });
        }
      }, { threshold: 0.25 }).observe(raiz);
    }

    // Foco por teclado sobre una foto fuera de vista: llevarla a la vista
    function asegurarVisible(idx, instantaneo) {
      if (!Number.isFinite(idx)) return;
      if (mod(idx - mod(i, N), N) >= visiblesCount()) ir(idx, instantaneo);
    }

    // --- Flechas ------------------------------------------------------------
    $$('.sv-flecha', raiz).forEach(b => {
      b.addEventListener('click', () => (Number(b.dataset.dir) > 0 ? siguiente() : anterior()));
    });

    // --- Arrastre / swipe ---------------------------------------------------
    viewport.addEventListener('pointerdown', e => {
      if (arrastre || (e.pointerType === 'mouse' && e.button !== 0)) return;
      arrastre = { id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, activo: false, base: 0 };
    });

    viewport.addEventListener('pointermove', e => {
      if (!arrastre || e.pointerId !== arrastre.id) return;
      const dx = e.clientX - arrastre.x0;
      const dy = e.clientY - arrastre.y0;
      if (!arrastre.activo) {
        if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(dy)) return;
        arrastre.activo = true;
        arrastre.base = new DOMMatrix(getComputedStyle(pista).transform).m41;
        pista.style.transition = 'none';
        pausar('arrastre', true);
        try { viewport.setPointerCapture(e.pointerId); } catch (_) { /* sin captura */ }
      }
      arrastre.dx = dx;
      pista.style.transform = `translate3d(${arrastre.base + dx}px,0,0)`;
    });

    function terminarArrastre(e, cancelado) {
      if (!arrastre || e.pointerId !== arrastre.id) return;
      const a = arrastre;
      arrastre = null;
      if (!a.activo) return;
      suprimirClic = true;
      setTimeout(() => { suprimirClic = false; }, 60);
      pausar('arrastre', false);
      pista.style.transition = '';
      if (!cancelado && Math.abs(a.dx) > UMBRAL_ARRASTRE) {
        // Parte del índice más cercano a la posición soltada
        if (i < 0 || i >= N) normalizar();
        a.dx < 0 ? siguiente() : anterior();
      } else {
        colocar(true);
      }
    }
    viewport.addEventListener('pointerup', e => terminarArrastre(e, false));
    viewport.addEventListener('pointercancel', e => terminarArrastre(e, true));

    // Un arrastre no debe disparar el clic de la foto
    viewport.addEventListener('click', e => {
      if (suprimirClic) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);

    // Abrir lightbox (también desde clones)
    pista.addEventListener('click', e => {
      const boton = e.target.closest('.sv-photo');
      if (boton && lightbox) lightbox.abrir(Number(boton.dataset.indice), boton);
    });

    // --- Arranque -----------------------------------------------------------
    raiz.classList.add('is-ready');
    medir();
    marcarPunto();
    colocar(false);
    marcarExtremos();
    if (movimientoReducido.matches) pausar('usuario', true);
    actualizarBotonPausa();

    if ('ResizeObserver' in window) {
      new ResizeObserver(() => {
        medir();
        colocar(false);
        marcarExtremos();
      }).observe(viewport);
    } else {
      window.addEventListener('resize', () => { medir(); colocar(false); marcarExtremos(); });
    }
    window.addEventListener('load', () => { medir(); colocar(false); marcarExtremos(); });

    return { asegurarVisible };
  }

  // =========================================================================
  // 2. Lightbox del carrusel (la foto vuela desde/hacia la tarjeta)
  // =========================================================================
  function iniciarLightbox() {
    const dlg = $('.sv-lightbox');
    if (!dlg || !fotos.length) return null;
    const img = $('.sv-lightbox__img', dlg);
    const marco = $('.sv-lightbox__marco', dlg) || img.parentElement;
    const cat = $('.sv-lightbox__cat', dlg);
    const tit = $('.sv-lightbox__titulo', dlg);
    const cont = $('.sv-lightbox__contador', dlg);
    const N = fotos.length;
    const RADIO = 12;                   // radio de la foto en el lightbox
    const RADIO_TARJETA = 16;           // radio de la tarjeta del carrusel
    const ocultas = new Set();          // tarjetas invisibles mientras la foto vuela
    let actual = 0;
    let vuelo = null;                   // animación de apertura/cierre
    let fundido = null;                 // animación al cambiar de foto

    function ocultar(boton) {
      if (!boton) return;
      boton.classList.add('is-vuelo');
      ocultas.add(boton);
    }

    function restaurar() {
      ocultas.forEach(b => b.classList.remove('is-vuelo'));
      ocultas.clear();
    }

    function detener() {
      [vuelo, fundido].forEach(a => { if (a) a.cancel(); });
      vuelo = null;
      fundido = null;
      img.style.transformOrigin = '';
    }

    // Tamaño exacto de la foto (cabe en 86vw x 80vh; 94vw x 72vh en móvil) sin esperar a la carga
    function ajustarTamano(f) {
      const movil = window.matchMedia('(max-width: 760px)').matches;
      const w = Number(f.w) || 1600;
      const h = Number(f.h) || 1200;
      const k = Math.min(window.innerWidth * (movil ? 0.94 : 0.86) / w, window.innerHeight * (movil ? 0.72 : 0.8) / h, 1);
      img.style.width = Math.round(w * k) + 'px';
      img.style.height = Math.round(h * k) + 'px';
    }

    function mostrar(n) {
      actual = mod(n, N);
      const f = fotos[actual];
      img.width = Number(f.w) || 1600;
      img.height = Number(f.h) || 1200;
      ajustarTamano(f);
      img.src = f.src;
      img.alt = f.titulo;
      prepararImagen(img, marco);
      cat.textContent = f.categoria;
      tit.textContent = f.titulo;
      cont.textContent = `${actual + 1} / ${N}`;
    }

    // object-position de la miniatura en 0..1
    function posicionObjeto(boton) {
      const mini = boton && $('img', boton);
      const partes = (mini ? getComputedStyle(mini).objectPosition : '50% 50%').split(' ');
      const num = t => (t && t.endsWith('%') ? parseFloat(t) / 100 : 0.5);
      return [num(partes[0]), num(partes[1])];
    }

    // Transformación + recorte que hacen que la foto (F) ocupe exactamente la tarjeta (C) con cover
    function geometria(F, C, pos) {
      const [fx, fy] = pos;
      const s = Math.max(C.width / F.width, C.height / F.height);
      const ox = s * F.width - C.width;
      const oy = s * F.height - C.height;
      const tx = C.left - ox * fx - F.left;
      const ty = C.top - oy * fy - F.top;
      return {
        transform: `translate(${tx}px, ${ty}px) scale(${s})`,
        clipPath: `inset(${oy * fy / s}px ${ox * (1 - fx) / s}px ${oy * (1 - fy) / s}px ${ox * fx / s}px round ${RADIO_TARJETA / s}px)`
      };
    }

    const recorteFinal = `inset(0px round ${RADIO}px)`;

    // Tarjeta (original o clon) del índice dado que está de verdad a la vista
    function tarjetaVisible(idx) {
      const vp = $('.sv-carrusel__viewport');
      if (!vp) return null;
      const lim = vp.getBoundingClientRect();
      const izq = Math.max(lim.left, 0);
      const der = Math.min(lim.right, window.innerWidth);
      let mejor = null;
      let mejorArea = 0;
      $$(`.sv-photo[data-indice="${Number(idx)}"]`, pista).forEach(b => {
        const r = b.getBoundingClientRect();
        const ancho = Math.min(r.right, der) - Math.max(r.left, izq);
        const alto = Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0);
        if (ancho <= 0 || alto <= 0) return;
        const area = ancho * alto;
        if (area >= 0.6 * r.width * r.height && area > mejorArea) {
          mejor = b;
          mejorArea = area;
        }
      });
      return mejor;
    }

    function desvanecer(ms) {
      img.style.transformOrigin = 'center';
      vuelo = img.animate(
        [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: movimientoReducido.matches ? 'none' : 'scale(.97)' }],
        { duration: ms, easing: EASE_IN, fill: 'forwards' }
      );
      return ms;
    }

    function abrir(n, boton) {
      if (dlg.open || dlg._cierre) return;
      detener();
      restaurar();
      mostrar(n);
      if (!abrirDialogo(dlg)) return;
      const cerrar = $('.sv-lightbox__cerrar', dlg);
      if (cerrar) cerrar.focus({ preventScroll: true });

      if (movimientoReducido.matches || !boton) {
        vuelo = img.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });
        return;
      }
      img.style.transformOrigin = '0 0';
      const F = img.getBoundingClientRect();
      const C = boton.getBoundingClientRect();
      if (!F.width || !C.width) return;
      const g = geometria(F, C, posicionObjeto(boton));
      ocultar(boton);
      const mia = img.animate(
        [{ transform: g.transform, clipPath: g.clipPath }, { transform: 'none', clipPath: recorteFinal }],
        { duration: 680, easing: EASE_VUELO, fill: 'backwards' }
      );
      vuelo = mia;
      mia.finished.then(() => {
        if (vuelo !== mia) return;
        vuelo = null;
        img.style.transformOrigin = '';
        restaurar();
      }).catch(() => {});
    }

    // Salida: la foto vuelve a la tarjeta visible de su índice; si no hay, fundido + escala .97
    dlg._iniciarSalida = () => {
      let desdeT = 'none';
      let desdeC = recorteFinal;
      if (vuelo && vuelo.playState === 'running') {
        const cs = getComputedStyle(img);
        desdeT = cs.transform;
        if (cs.clipPath && cs.clipPath !== 'none') desdeC = cs.clipPath;
      }
      detener();
      restaurar();
      if (movimientoReducido.matches) return desvanecer(160);
      if (carrusel) carrusel.asegurarVisible(actual, true);
      const destino = tarjetaVisible(actual);
      if (!destino) return desvanecer(200);
      img.style.transformOrigin = '0 0';
      const F = img.getBoundingClientRect();
      const C = destino.getBoundingClientRect();
      const g = geometria(F, C, posicionObjeto(destino));
      ocultar(destino);
      vuelo = img.animate(
        [{ transform: desdeT, clipPath: desdeC }, { transform: g.transform, clipPath: g.clipPath }],
        { duration: 460, easing: EASE_IN_OUT, fill: 'forwards' }
      );
      return 460;
    };

    // Cambio de foto: fundido breve con desplazamiento de 24px en la dirección
    function cambiar(dir) {
      if (dlg._cierre) return;
      detener();
      restaurar();
      mostrar(actual + dir);
      if (movimientoReducido.matches) return;
      fundido = img.animate(
        [{ opacity: 0, transform: `translateX(${24 * dir}px)` }, { opacity: 1, transform: 'none' }],
        { duration: 260, easing: EASE_OUT }
      );
    }

    $('.sv-lightbox__prev', dlg)?.addEventListener('click', () => cambiar(-1));
    $('.sv-lightbox__next', dlg)?.addEventListener('click', () => cambiar(1));
    $('.sv-lightbox__cerrar', dlg)?.addEventListener('click', () => cerrarDialogo(dlg));

    dlg.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); cambiar(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); cambiar(1); }
    });

    // Clic en el fondo (fuera de imagen, pie y botones)
    dlg.addEventListener('click', e => {
      if (!e.target.closest('button, img, figcaption')) cerrarDialogo(dlg);
    });

    window.addEventListener('resize', () => {
      if (dlg.open && !vuelo) ajustarTamano(fotos[actual]);
    });

    // Limpia el vuelo y devuelve el foco a la tarjeta original (no al clon)
    alCerrar(dlg, () => {
      detener();
      restaurar();
      if (carrusel) carrusel.asegurarVisible(actual, true);
      fotos[actual].boton.focus({ preventScroll: true });
    });

    return { abrir };
  }

  // =========================================================================
  // 3. Catálogo: filtros con transición (FLIP)
  // =========================================================================
  function iniciarCatalogo() {
    const grilla = $('#sv-grid');
    const botones = $$('.sv-filtro');
    if (!grilla || !botones.length) return null;
    const tarjetas = $$('.sv-card', grilla);
    const estado = $('#sv-estado');
    $$('.sv-card__media', grilla).forEach(m => prepararImagen($('img', m), m));
    let filtroActual = 'todos';
    let fase = null;          // transición en curso: { salen, entran, aplicado }
    let ficha = 0;            // identifica la transición vigente
    let propias = [];         // animaciones creadas aquí (no se tocan las del reveal)

    const coincide = (t, clave) => clave === 'todos' || t.dataset.categorias.split(/\s+/).includes(clave);

    // Contadores de cada píldora
    botones.forEach(b => {
      const clave = b.dataset.filtro;
      const n = tarjetas.filter(t => coincide(t, clave)).length;
      const marca = $('.sv-filtro__n', b);
      if (marca) marca.textContent = String(n);
    });

    function aplicarDom(f) {
      f.salen.forEach(t => { t.hidden = true; });
      f.entran.forEach(t => { t.hidden = false; });
      f.aplicado = true;
    }

    function cancelarPropias() {
      propias.forEach(a => a.cancel());
      propias = [];
    }

    // Una tarjeta aún sin revelar por el scroll tiene opacity 0 por CSS: no se anima
    const yaRevelada = t =>
      !document.documentElement.classList.contains('has-scroll-reveal') ||
      !t.hasAttribute('data-reveal') || t.classList.contains('is-revealed');

    function animar(t, fotogramas, opciones) {
      const a = t.animate(fotogramas, opciones);
      propias.push(a);
      return a;
    }

    function filtrar(clave, inmediato) {
      if (clave === filtroActual) return;
      // Cierra limpiamente la transición anterior si seguía a medias
      if (fase && !fase.aplicado) aplicarDom(fase);
      cancelarPropias();
      fase = null;
      const mia = ++ficha;
      filtroActual = clave;

      botones.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filtro === clave)));

      const visibles = tarjetas.filter(t => !t.hidden);
      const primeras = new Map(visibles.map(t => [t, t.getBoundingClientRect()]));
      const salen = visibles.filter(t => !coincide(t, clave));
      const entran = tarjetas.filter(t => t.hidden && coincide(t, clave));
      const quedan = visibles.filter(t => coincide(t, clave));
      const total = tarjetas.filter(t => coincide(t, clave)).length;
      if (estado) estado.textContent = `${total} ${total === 1 ? 'servicio' : 'servicios'}`;

      fase = { salen, entran, aplicado: false };

      if (movimientoReducido.matches || inmediato || typeof grilla.animate !== 'function') {
        aplicarDom(fase);
        fase = null;
        return;
      }

      // Salida: opacity + escala, luego se ocultan
      const salidas = salen.map(t => animar(t,
        [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.96)' }],
        { duration: 180, easing: EASE_IN, fill: 'forwards' }
      ).finished.catch(() => {}));

      Promise.all(salidas).then(() => {
        if (mia !== ficha) return;
        aplicarDom(fase);
        cancelarPropias();

        // FLIP: las que quedan se reacomodan desde su posición anterior
        quedan.forEach(t => {
          const antes = primeras.get(t);
          const ahora = t.getBoundingClientRect();
          const dx = antes.left - ahora.left;
          const dy = antes.top - ahora.top;
          if (dx || dy) {
            animar(t, [{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }],
              { duration: 420, easing: EASE_IN_OUT });
          }
        });

        // Las que entran suben y se muestran
        entran.filter(yaRevelada).forEach((t, k) => {
          animar(t, [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }],
            { duration: 360, delay: k * 40, easing: EASE_OUT, fill: 'backwards' });
        });
        fase = null;
      });
    }

    botones.forEach(b => b.addEventListener('click', () => filtrar(b.dataset.filtro)));
    if (estado) estado.textContent = `${tarjetas.length} servicios`;
    return { filtrar };
  }

  // Mensaje de WhatsApp: incluye el enlace a la página para compartir (solo con https)
  function mensajeCotizacion(titulo, resumen, slug) {
    const lineas = ['Hola, ConstruElectriseg. Quisiera cotizar este servicio:', '', `*${titulo}*`, resumen, ''];
    if (slug && location.protocol === 'https:') {
      const url = new URL(`servicio/${slug}.html`, location.href);
      url.hash = '';
      url.search = '';
      lineas.push(url.href, '');
    }
    lineas.push('Nombre:', 'Ciudad o distrito:', 'Detalle de lo que necesito:');
    return lineas.join('\n');
  }

  // =========================================================================
  // 4. Panel lateral con alcances y mini carrusel
  // =========================================================================
  function iniciarPanel() {
    const dlg = $('.sv-drawer');
    const acciones = $$('.sv-card__accion');
    if (!dlg || !acciones.length) return null;
    const elCat = $('.sv-drawer__cat', dlg);
    const elTitulo = $('.sv-drawer__titulo', dlg);
    const lista = $('.sv-drawer__lista', dlg);
    const cuerpo = $('.sv-drawer__cuerpo', dlg);
    const cta = $('.sv-drawer__cta', dlg);
    const enlacePagina = $('.sv-drawer__pagina', dlg);
    const mini = $('.sv-mini', dlg);
    const contenedorFotos = mini && $('.sv-mini__fotos', mini);
    const contador = mini && $('.sv-mini__contador', mini);
    const flechas = mini ? $$('.sv-mini__flecha', mini) : [];
    let disparador = null;
    let porEnlace = false;   // abierto desde un enlace directo (#slug)
    let limpiarMini = () => {};

    // Mini carrusel: fundido cruzado; solo se crean la foto actual y la siguiente
    function montarMini(datos, titulo) {
      limpiarMini();
      if (!mini || !contenedorFotos) return;
      contenedorFotos.textContent = '';
      const N = datos.length;
      const imgs = [];
      let idx = 0;
      let temporizador = 0;
      let detenido = false;     // se detiene para siempre al usar las flechas
      let enPausa = false;      // hover o foco

      mini.classList.toggle('es-unica', N < 2);

      function foto(k) {
        k = mod(k, N);
        if (!imgs[k]) {
          const d = datos[k];
          const im = crear('img', 'sv-mini__img');
          im.src = d.src;
          im.alt = d.alt;
          if (d.w) im.width = Number(d.w);
          if (d.h) im.height = Number(d.h);
          im.decoding = 'async';
          if (d.foco) im.style.setProperty('--foco', d.foco);
          im.setAttribute('aria-hidden', 'true');
          contenedorFotos.appendChild(im);
          imgs[k] = im;
          prepararImagen(im, null, () => {
            if (imgs[idx] !== im) return;
            actualizarEsqueleto();
            programar();
          });
        }
        return imgs[k];
      }

      // El esqueleto se ve mientras la foto activa no ha cargado
      function actualizarEsqueleto() {
        const act = imgs[idx];
        mini.classList.toggle('sv-skeleton', !!act && !act.complete);
      }

      function mostrar(k) {
        idx = mod(k, N);
        const actual = foto(idx);
        if (N > 1) foto(idx + 1);
        imgs.forEach((im, n) => {
          if (!im) return;
          const activa = n === idx;
          im.classList.toggle('is-active', activa);
          if (activa) im.removeAttribute('aria-hidden');
          else im.setAttribute('aria-hidden', 'true');
        });
        if (contador) contador.textContent = `${idx + 1}/${N}`;
        actualizarEsqueleto();
        return actual;
      }

      function programar() {
        clearTimeout(temporizador);
        if (detenido || enPausa || N < 2 || movimientoReducido.matches) return;
        if (imgs[idx] && !imgs[idx].complete) return;   // espera a que cargue la foto activa
        temporizador = setTimeout(() => {
          mostrar(idx + 1);
          programar();
        }, INTERVALO_MINI);
      }

      const alEntrar = e => { if (e.pointerType === 'mouse') { enPausa = true; clearTimeout(temporizador); } };
      const alSalir = () => { enPausa = false; programar(); };
      const alEnfocar = e => { if (e.target.matches(':focus-visible')) { enPausa = true; clearTimeout(temporizador); } };
      const alDesenfocar = () => { enPausa = false; programar(); };
      mini.addEventListener('pointerenter', alEntrar);
      mini.addEventListener('pointerleave', alSalir);
      mini.addEventListener('focusin', alEnfocar);
      mini.addEventListener('focusout', alDesenfocar);

      const manejadores = flechas.map(b => {
        const salto = b.classList.contains('sv-mini__flecha--prev') ? -1 : 1;
        const fn = () => {
          detenido = true;
          clearTimeout(temporizador);
          mostrar(idx + salto);
        };
        b.addEventListener('click', fn);
        return [b, fn];
      });

      limpiarMini = () => {
        clearTimeout(temporizador);
        mini.removeEventListener('pointerenter', alEntrar);
        mini.removeEventListener('pointerleave', alSalir);
        mini.removeEventListener('focusin', alEnfocar);
        mini.removeEventListener('focusout', alDesenfocar);
        manejadores.forEach(([b, fn]) => b.removeEventListener('click', fn));
        contenedorFotos.textContent = '';
        mini.classList.remove('sv-skeleton');
        limpiarMini = () => {};
      };

      mini.setAttribute('aria-label', 'Fotos de ' + titulo);
      mostrar(0);
      programar();
    }

    function abrir(tarjeta, boton, desdeEnlace) {
      if (dlg.open || dlg._cierre) return;
      disparador = boton;
      porEnlace = !!desdeEnlace;
      const titulo = tarjeta.dataset.servicio || ($('.sv-card__title', tarjeta) || {}).textContent || '';
      const categoria = ($('.sv-badge', tarjeta) || {}).textContent || '';
      const detalle = $('.sv-card__detalle', tarjeta);

      if (elCat) elCat.textContent = categoria.trim();
      if (elTitulo) elTitulo.textContent = titulo;

      if (lista) {
        lista.textContent = '';
        $$('.sv-alcances li', detalle || tarjeta).forEach(li => {
          const item = crear('li');
          item.appendChild(icono('sv-i-check'));
          item.appendChild(crear('span', '', li.textContent.trim()));
          lista.appendChild(item);
        });
      }

      const datos = $$('.sv-fotos li', detalle || tarjeta).map(li => ({
        src: li.dataset.src, alt: li.dataset.alt || titulo, w: li.dataset.w, h: li.dataset.h, foco: li.dataset.foco
      }));
      montarMini(datos.length ? datos : [{
        src: ($('.sv-card__media img', tarjeta) || {}).src, alt: titulo
      }], titulo);

      if (cta) {
        const resumen = (($('.sv-card__text', tarjeta) || {}).textContent || '').trim();
        cta.href = `https://wa.me/${TEL_WSP}?text=` +
          encodeURIComponent(mensajeCotizacion(titulo, resumen, tarjeta.id));
      }

      if (enlacePagina && tarjeta.id) enlacePagina.href = `servicio/${tarjeta.id}.html`;

      if (cuerpo) cuerpo.scrollTop = 0;
      abrirDialogo(dlg);
      const cerrar = $('.sv-drawer__cerrar', dlg);
      if (cerrar) cerrar.focus({ preventScroll: true });
    }

    acciones.forEach(b => {
      b.addEventListener('click', () => abrir(b.closest('.sv-card'), b));
    });

    $('.sv-drawer__cerrar', dlg)?.addEventListener('click', () => cerrarDialogo(dlg));

    // Clic en el fondo (fuera del panel)
    dlg.addEventListener('click', e => {
      if (e.target === dlg && fueraDelRecuadro(e, dlg)) cerrarDialogo(dlg);
    });

    // Un clic en el ::backdrop llega con el propio diálogo como destino
    alCerrar(dlg, () => {
      limpiarMini();
      if (disparador) disparador.focus({ preventScroll: true });
      // Evita que recargar vuelva a abrir el panel
      if (porEnlace) {
        porEnlace = false;
        history.replaceState(null, '', location.pathname + location.search);
      }
    });

    return { abrir };
  }

  // --- Arranque -----------------------------------------------------------
  lightbox = iniciarLightbox();
  carrusel = iniciarCarrusel();
  const catalogo = iniciarCatalogo();
  const panel = iniciarPanel();

  // =========================================================================
  // 5. Enlace directo: servicios.html#slug abre el panel de esa tarjeta
  // =========================================================================
  function abrirDesdeHash() {
    if (!panel) return;
    let id = '';
    try { id = decodeURIComponent(location.hash.slice(1)); } catch (_) { return; }
    if (!id) return;
    const tarjeta = document.getElementById(id);
    if (!tarjeta || !tarjeta.classList.contains('sv-card')) return;
    if (tarjeta.hidden && catalogo) catalogo.filtrar('todos', true);
    tarjeta.scrollIntoView({ block: 'center', behavior: 'instant' });
    const boton = $('.sv-card__accion', tarjeta);
    if (boton) panel.abrir(tarjeta, boton, true);
  }
  window.addEventListener('hashchange', abrirDesdeHash);
  abrirDesdeHash();
})();
