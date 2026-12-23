// Visor de «Fotografías de trabajos» (páginas de servicio): la miniatura se levanta de su hueco,
// crece hacia el centro y se voltea como una tarjeta hasta mostrar la foto completa; al cerrar
// hace el camino inverso. Sin dependencias. Sin JavaScript cada miniatura es un enlace a su imagen.
//
// Capas: .sv-visor__vuelo (traslado y escala uniforme) > .sv-visor__hoja (giro 3D) > dos caras con
// la misma foto, recortadas con clip-path desde el encuadre de la miniatura. Nunca se deforma.
(() => {
  'use strict';

  const enlaces = Array.from(document.querySelectorAll('.sv-p-mosaico .sv-p-foto'));
  if (!enlaces.length || !window.HTMLDialogElement || !('animate' in Element.prototype)) return;

  const DUR_ABRIR = 750;
  const DUR_CERRAR = 550;
  const DUR_FUNDIDO = 200;
  const EASE_IN_OUT = 'cubic-bezier(.65,0,.35,1)';
  const EASE_OUT = 'cubic-bezier(.16,1,.3,1)';
  const RADIO = 12;                   // radio de la foto abierta (igual que en el CSS)
  const UMBRAL_ARRASTRE = 40;         // px mínimos para cambiar de foto al deslizar
  const NS_SVG = 'http://www.w3.org/2000/svg';
  const TOTAL = enlaces.length;
  const movimientoReducido = window.matchMedia('(prefers-reduced-motion: reduce)');

  const fotos = enlaces.map(enlace => {
    const img = enlace.querySelector('img');
    return {
      enlace,
      img,
      celda: enlace.closest('li'),
      src: enlace.getAttribute('href'),
      alt: img.alt,
      w: Number(img.getAttribute('width')) || 1600,
      h: Number(img.getAttribute('height')) || 1200,
    };
  });

  // --- Marcado del visor (mismas clases que el lightbox de Servicios) -------------------------
  function crear(tag, clase) {
    const el = document.createElement(tag);
    if (clase) el.className = clase;
    return el;
  }

  function boton(clase, nombre, icono, alPulsar) {
    const b = crear('button', 'sv-flecha ' + clase);
    b.type = 'button';
    b.setAttribute('aria-label', nombre);
    const svg = document.createElementNS(NS_SVG, 'svg');
    svg.setAttribute('class', 'sv-icon');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const uso = document.createElementNS(NS_SVG, 'use');
    uso.setAttribute('href', '#' + icono);
    svg.append(uso);
    b.append(svg);
    b.addEventListener('click', alPulsar);
    return b;
  }

  function cara(clase) {
    const img = crear('img', 'sv-visor__cara ' + clase);
    img.alt = '';
    img.decoding = 'sync';            // ya está en la caché: que el primer fotograma no salga vacío
    img.draggable = false;
    return img;
  }

  const dlg = crear('dialog', 'sv-lightbox sv-visor');
  dlg.setAttribute('aria-label', 'Galería ampliada');
  const contador = crear('p', 'sv-lightbox__contador');
  contador.setAttribute('aria-live', 'polite');
  const cerrarBoton = boton('sv-lightbox__cerrar', 'Cerrar galería', 'sv-i-cerrar', () => cerrar());
  const figura = crear('figure', 'sv-lightbox__figura');
  const vuelo = crear('div', 'sv-visor__vuelo');
  const hoja = crear('div', 'sv-visor__hoja');
  const frente = cara('sv-visor__cara--frente');
  const dorso = cara('sv-visor__cara--dorso');
  dorso.setAttribute('aria-hidden', 'true');
  hoja.append(frente, dorso);
  vuelo.append(hoja);
  figura.append(vuelo);
  dlg.append(cerrarBoton, figura);
  if (TOTAL > 1) {
    dlg.prepend(contador);
    dlg.append(
      boton('sv-lightbox__prev', 'Foto anterior', 'sv-i-izq', () => cambiar(-1)),
      boton('sv-lightbox__next', 'Foto siguiente', 'sv-i-der', () => cambiar(1)),
    );
  }
  document.body.append(dlg);

  // --- Estado ---------------------------------------------------------------------------------
  let actual = 0;
  let fase = null;          // 'abrir' | 'cerrar' mientras hay un vuelo o fundido en marcha
  let animaciones = [];
  let seguro = 0;           // temporizador de seguridad: ningún vuelo se queda a medias
  let bloqueado = false;
  let abiertoEn = 0;

  function ocultar(celda) {
    fotos.forEach(f => f.celda.classList.toggle('is-vuelo', f.celda === celda));
  }

  function soltarAnimaciones() {
    clearTimeout(seguro);
    animaciones.forEach(a => { a.onfinish = null; a.cancel(); });
    animaciones = [];
    fase = null;
  }

  // Deja el visor en reposo: abierto y sin animaciones, o cerrado del todo
  function asentar() {
    const estabaCerrando = fase === 'cerrar';
    soltarAnimaciones();
    if (!estabaCerrando) return;
    ocultar(null);                    // antes de cerrar: una miniatura invisible no recibe el foco
    if (dlg.open) dlg.close();
    limpiar();
  }

  // Limpieza tras el cierre. El evento close puede llegar tarde: por eso también se llama desde asentar()
  function limpiar() {
    if (dlg.open || !bloqueado) return;
    bloqueado = false;
    soltarAnimaciones();
    ocultar(null);
    dlg.classList.remove('is-open');
    document.documentElement.classList.remove('sv-sin-scroll');
    document.documentElement.style.removeProperty('--sv-sbw');
    fotos[actual].enlace.focus({ preventScroll: true });
  }

  function seguir(nuevaFase, duracion, lista) {
    fase = nuevaFase;
    animaciones = lista;
    lista[0].onfinish = asentar;
    seguro = setTimeout(asentar, duracion + 400);
  }

  // --- Tamaño y geometría ---------------------------------------------------------------------
  // La foto cabe en 90vw x 84vh (94vw x 76vh en móvil) y nunca supera su tamaño natural
  function ajustarTamano() {
    const movil = window.matchMedia('(max-width: 760px)').matches;
    const f = fotos[actual];
    const k = Math.min(window.innerWidth * (movil ? 0.94 : 0.9) / f.w, window.innerHeight * (movil ? 0.76 : 0.84) / f.h, 1);
    vuelo.style.width = Math.round(f.w * k) + 'px';
    vuelo.style.height = Math.round(f.h * k) + 'px';
  }

  function mostrar(n) {
    actual = (n + TOTAL) % TOTAL;
    const f = fotos[actual];
    ajustarTamano();
    [frente, dorso].forEach(img => {
      img.width = f.w;
      img.height = f.h;
      img.src = f.src;
    });
    frente.alt = f.alt;
    contador.textContent = `${actual + 1} / ${TOTAL}`;
  }

  // Traslado, escala y recorte que hacen que la foto abierta (F) coincida con la miniatura (cover)
  function geometria(f) {
    const F = vuelo.getBoundingClientRect();
    const C = f.img.getBoundingClientRect();
    const partes = getComputedStyle(f.img).objectPosition.split(' ');
    const [fx, fy] = [0, 1].map(i => (partes[i]?.endsWith('%') ? parseFloat(partes[i]) / 100 : 0.5));
    const s = Math.max(C.width / F.width, C.height / F.height);
    const ox = s * F.width - C.width;
    const oy = s * F.height - C.height;
    // El radio crece con la celda si el cursor la tiene ampliada
    const radio = parseFloat(getComputedStyle(f.celda).borderTopLeftRadius) * C.width / (f.img.offsetWidth || C.width);
    return {
      transform: `translate(${C.left - ox * fx - F.left}px, ${C.top - oy * fy - F.top}px) scale(${s})`,
      clipPath: `inset(${oy * fy / s}px ${ox * (1 - fx) / s}px ${oy * (1 - fy) / s}px ${ox * fx / s}px round ${radio / s}px)`,
    };
  }

  // Vuelo con giro entre la miniatura y el centro
  function volar(nuevaFase, f) {
    const abriendo = nuevaFase === 'abrir';
    const g = geometria(f);
    const duration = abriendo ? DUR_ABRIR : DUR_CERRAR;
    const opciones = { duration, easing: EASE_IN_OUT, fill: 'both' };
    const tramo = (el, mini, grande) => el.animate(abriendo ? [mini, grande] : [grande, mini], opciones);
    const recorte = [{ clipPath: g.clipPath }, { clipPath: `inset(0px 0px 0px 0px round ${RADIO}px)` }];
    ocultar(f.celda);
    seguir(nuevaFase, duration, [
      tramo(vuelo, { transform: g.transform }, { transform: 'none' }),
      tramo(hoja, { transform: 'rotateY(0deg)' }, { transform: 'rotateY(180deg)' }),
      tramo(frente, ...recorte),
      tramo(dorso, ...recorte),
    ]);
  }

  function fundir(nuevaFase) {
    const pasos = [{ opacity: 0 }, { opacity: 1 }];
    if (nuevaFase === 'cerrar') pasos.reverse();
    seguir(nuevaFase, DUR_FUNDIDO, [vuelo.animate(pasos, { duration: DUR_FUNDIDO, easing: 'ease-out', fill: 'both' })]);
  }

  // A la vista: al menos la mitad de la miniatura queda bajo la barra y dentro de la ventana
  function aLaVista(f) {
    const r = f.celda.getBoundingClientRect();
    const barra = document.querySelector('.navbar')?.getBoundingClientRect().bottom || 0;
    const alto = Math.min(r.bottom, window.innerHeight) - Math.max(r.top, barra);
    return alto >= r.height / 2;
  }

  // --- Abrir, cerrar y cambiar ----------------------------------------------------------------
  function abrir(n) {
    if (dlg.open) return;
    soltarAnimaciones();
    mostrar(n);
    const raiz = document.documentElement;
    raiz.style.setProperty('--sv-sbw', (window.innerWidth - raiz.clientWidth) + 'px');
    dlg.showModal();
    raiz.classList.add('sv-sin-scroll');
    bloqueado = true;
    void dlg.offsetWidth;             // fuerza el estado inicial antes de animar
    dlg.classList.add('is-open');
    cerrarBoton.focus({ preventScroll: true });
    abiertoEn = performance.now();
    if (movimientoReducido.matches) {
      ocultar(fotos[actual].celda);
      fundir('abrir');
    } else {
      volar('abrir', fotos[actual]);
    }
  }

  function cerrar() {
    if (!dlg.open || fase === 'cerrar') return;
    dlg.classList.remove('is-open');
    // A media apertura se desanda el mismo camino, sin saltos
    if (fase === 'abrir') {
      clearTimeout(seguro);
      fase = 'cerrar';
      animaciones.forEach(a => a.updatePlaybackRate(-DUR_ABRIR / DUR_CERRAR));
      seguro = setTimeout(asentar, DUR_ABRIR + 400);
      return;
    }
    if (movimientoReducido.matches || !aLaVista(fotos[actual])) fundir('cerrar');
    else volar('cerrar', fotos[actual]);
  }

  // Anterior y siguiente: fundido corto con un leve desplazamiento, sin giro
  function cambiar(dir) {
    if (TOTAL < 2 || fase === 'cerrar') return;
    soltarAnimaciones();
    mostrar(actual + dir);
    ocultar(fotos[actual].celda);
    const desde = movimientoReducido.matches ? 'none' : `translateX(${24 * dir}px)`;
    animaciones = [vuelo.animate(
      [{ opacity: 0, transform: desde }, { opacity: 1, transform: 'none' }],
      { duration: 260, easing: EASE_OUT },
    )];
    [-1, 1].forEach(d => { new Image().src = fotos[(actual + d + TOTAL) % TOTAL].src; });
  }

  // --- Eventos --------------------------------------------------------------------------------
  enlaces.forEach((enlace, i) => {
    enlace.addEventListener('click', e => {
      // Con Ctrl, Cmd, Shift o Alt se respeta lo que haga el navegador con el enlace
      if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      abrir(i);
    });
  });

  let toque = null;
  let deslizado = false;
  dlg.addEventListener('pointerdown', e => {
    deslizado = false;
    toque = e.pointerType === 'mouse' || !e.isPrimary ? null : { x: e.clientX, y: e.clientY };
  });
  dlg.addEventListener('pointerup', e => {
    if (!toque) return;
    const dx = e.clientX - toque.x;
    const dy = e.clientY - toque.y;
    toque = null;
    if (Math.abs(dx) < UMBRAL_ARRASTRE || Math.abs(dx) < Math.abs(dy)) return;
    deslizado = true;
    cambiar(dx < 0 ? 1 : -1);
  });

  // Clic en el fondo. El margen evita que el segundo clic de un doble clic cierre lo recién abierto
  dlg.addEventListener('click', e => {
    if (deslizado || performance.now() - abiertoEn < 400) return;
    if (!e.target.closest('button, img')) cerrar();
  });

  dlg.addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    cambiar(e.key === 'ArrowLeft' ? -1 : 1);
  });

  dlg.addEventListener('cancel', e => {
    e.preventDefault();
    cerrar();
  });

  // Por si el navegador cierra el diálogo por su cuenta
  dlg.addEventListener('close', limpiar);

  window.addEventListener('resize', () => {
    if (!dlg.open) return;
    asentar();
    if (dlg.open) ajustarTamano();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) asentar(); });
})();
