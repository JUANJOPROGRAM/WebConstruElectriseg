// Botón «Cotizar por WhatsApp» viajero (páginas de servicio).
// Tres estados: "portada" (se ve el botón de la portada), "lectura" (una pastilla flotante abajo)
// y "banda" (se ve el botón de «Qué enviarnos para cotizar», o ya quedó atrás). El viaje es solo
// entre el botón de la portada y el de la banda: pasada la banda, la pastilla no vuelve a aparecer.
// Al cambiar de estado, el botón de origen se deshace en granos que viajan y se rearman como el
// de destino (lienzo 2D). Sin lienzo o con poca CPU, el botón vuela entero (FLIP con Web Animations).
(() => {
  'use strict';

  const botonPortada = document.querySelector('.sv-p-hero .sv-p-cta');
  const botonBanda = document.querySelector('.sv-p-acciones .sv-p-cta');
  if (!botonPortada || !botonBanda || !('IntersectionObserver' in window) || !('animate' in Element.prototype)) return;

  const EASE = 'cubic-bezier(.65,0,.35,1)';
  const EASE_LLEGADA = 'cubic-bezier(.16,1,.3,1)';
  const DURACION_FLIP = 500;
  const ZONA_SUPERIOR = 196;    // franja fija (76 px) más el hueco que deja ver el botón entero al deshacerse
  const MARGEN_PASTILLA = 110;  // hueco inferior que ocupa la pastilla en reposo
  const HOLGURA = 24;           // al volver a cruzar un límite se exige este margen, para que el viaje no se repita en el borde
  const DUR = 820;              // viaje de granos completo
  const DUR_GIRO = 640;         // tramo nuevo cuando el viaje se interrumpe
  const BARRIDO = 220;          // los granos se sueltan de izquierda a derecha en este tiempo
  const RETRASO_GIRO = 70;
  const FUNDIDO = 220;          // el destino aparece y los granos se apagan en este tiempo final
  const movimientoReducido = window.matchMedia('(prefers-reduced-motion: reduce)');

  // La pastilla es una copia del botón de la portada: mismo enlace, mismo tamaño, sin datos nuevos
  const pastilla = botonPortada.cloneNode(true);
  pastilla.classList.add('sv-p-flota');
  pastilla.removeAttribute('id');
  const ocultarPastilla = () => {
    pastilla.inert = true;
    pastilla.setAttribute('aria-hidden', 'true');
    pastilla.tabIndex = -1;
  };
  const mostrarPastilla = () => {
    pastilla.inert = false;
    pastilla.removeAttribute('aria-hidden');
    pastilla.removeAttribute('tabindex');
  };
  ocultarPastilla();
  document.body.append(pastilla);

  let estado = null;            // estado hacia el que va (o en el que está) el botón
  let pendiente = 0;
  let seguro = 0;               // temporizador de seguridad: si un viaje no termina, todo se asienta

  // La posición se mide al decidir. El botón de la portada «sale» al subir sobre la zona superior (aún se ve entero);
  // el de la banda «entra» al verse sobre la pastilla y ya no sale por arriba
  function objetivo() {
    const alto = window.innerHeight;
    const portada = botonPortada.getBoundingClientRect();
    const margen = estado === 'lectura' ? HOLGURA : 0;
    if (portada.bottom >= ZONA_SUPERIOR + margen && portada.top <= alto - margen) return 'portada';
    const limite = alto - MARGEN_PASTILLA + (estado === 'banda' ? HOLGURA : 0);
    return botonBanda.getBoundingClientRect().top <= limite ? 'banda' : 'lectura';
  }
  const elDe = e => (e === 'portada' ? botonPortada : e === 'banda' ? botonBanda : pastilla);

  // Solo se ve un botón a la vez: mientras la pastilla acompaña la lectura, los dos de la página se ocultan en su sitio
  function ausentar(...botones) {
    [botonPortada, botonBanda].forEach(b => b.classList.toggle('is-ausente', botones.includes(b)));
  }

  // Quita la pastilla sin fundido: el botón real aparece en el mismo cuadro
  function apagar() {
    pastilla.style.transition = 'none';
    pastilla.classList.remove('is-on');
    ocultarPastilla();
    void pastilla.offsetWidth;
    pastilla.style.transition = '';
  }

  function encender(sinFundido = false) {
    if (sinFundido) pastilla.style.transition = 'none';
    pastilla.classList.add('is-on');
    mostrarPastilla();
    if (sinFundido) {
      void pastilla.offsetWidth;
      pastilla.style.transition = '';
    }
  }

  /* ---------- Respaldo: vuelo del botón entero (FLIP) ---------- */
  const flip = (() => {
    let animacion = null;       // única animación activa
    let reintentos = 0;

    function marcarViaje(...botones) {
      [botonPortada, botonBanda].forEach(b => b.classList.toggle('is-viaje', botones.includes(b)));
    }

    function cancelar() {
      if (animacion) {
        animacion.onfinish = null;
        animacion.oncancel = null;
        animacion.cancel();
        animacion = null;
      }
      marcarViaje();
    }

    const transformaDe = (rect, reposo) =>
      `translate(${rect.left - reposo.left}px, ${rect.top - reposo.top}px) scale(${rect.width / reposo.width}, ${rect.height / reposo.height})`;

    // Si el origen quedó muy lejos de la pantalla (salto con Fin/Inicio), parte justo fuera de ella
    function acotar(rect) {
      const alto = window.innerHeight;
      const y = Math.min(Math.max(rect.top, -rect.height - 60), alto + 60);
      return { left: rect.left, top: y, width: rect.width, height: rect.height };
    }

    // origen: rectángulo de partida; botonDestino: botón real al que llega (null = su sitio de reposo)
    function volar(origen, botonDestino, alTerminar) {
      const reposo = pastilla.getBoundingClientRect();
      const destino = botonDestino ? botonDestino.getBoundingClientRect() : reposo;
      encender(true);
      const inicio = transformaDe(acotar(origen), reposo);
      const fin = transformaDe(destino, reposo);
      animacion = pastilla.animate(
        [{ transform: inicio }, { transform: fin }],
        { duration: DURACION_FLIP, easing: EASE, fill: 'forwards' }
      );
      const esta = animacion;
      esta.onfinish = () => {
        if (animacion !== esta) return;
        if (botonDestino) {
          // Si la página se movió durante el vuelo, un último ajuste corto evita el salto al fundirse
          const real = botonDestino.getBoundingClientRect();
          const actual = pastilla.getBoundingClientRect();
          if (reintentos < 2 && (Math.abs(real.left - actual.left) > 3 || Math.abs(real.top - actual.top) > 3)) {
            reintentos += 1;
            animacion = null;
            esta.cancel();
            volar(actual, botonDestino, alTerminar);
            return;
          }
        }
        reintentos = 0;
        animacion = null;
        alTerminar();
        esta.cancel();
      };
    }

    function ir(desde, nuevo) {
      // Si hay un vuelo en curso, el siguiente parte de donde está la pastilla ahora mismo
      const enVuelo = Boolean(animacion);
      const posicionActual = enVuelo ? pastilla.getBoundingClientRect() : null;
      if (enVuelo) {
        animacion.onfinish = null;
        animacion.cancel();
        animacion = null;
      }
      reintentos = 0;

      if (nuevo === 'lectura') {
        // Sale del botón que se acaba de dejar atrás
        const origenBoton = elDe(desde);
        const origen = posicionActual || origenBoton.getBoundingClientRect();
        marcarViaje(posicionActual ? null : origenBoton);
        volar(origen, null, () => {
          marcarViaje();
          ausentar(botonPortada, botonBanda);
        });
        return;
      }

      // Llega a un botón real y se funde en él; portada y banda no se ven a la vez: sin vuelo entre ellas
      if (!posicionActual && desde !== 'lectura') { asentar(nuevo); return; }
      const destinoBoton = elDe(nuevo);
      marcarViaje(destinoBoton);
      volar(posicionActual || pastilla.getBoundingClientRect(), destinoBoton, () => {
        marcarViaje();
        apagar();
      });
    }

    return { cancelar, ir };
  })();

  /* ---------- Granos: el botón se deshace y se rearma en el destino ---------- */
  const granos = (() => {
    const MAX = 1000;
    const TAU = Math.PI * 2;
    // Verde del botón y variaciones; los dos últimos son la tinta oscura del texto y el icono
    const PALETA = ['#25d366', '#5fe895', '#8df0b4', '#1db954', '#158f40', '#07391d', '#0d4f2a'];
    const PROPORCION = [.31, .14, .07, .15, .06, .18];
    const PRIMERA_TINTA = 5;

    const gu = new Float32Array(MAX);   // posición relativa x en el botón (0-1)
    const gv = new Float32Array(MAX);   // posición relativa y
    const sx = new Float32Array(MAX);   // inicio del tramo si el viaje se interrumpió (px de pantalla)
    const sy = new Float32Array(MAX);
    const ox = new Float32Array(MAX);   // desvío del punto de control de la curva
    const oy = new Float32Array(MAX);
    const dly = new Float32Array(MAX);  // retraso de salida (ms)
    const tam = new Float32Array(MAX);  // diámetro (px)
    const col = new Uint8Array(MAX);    // índice en la paleta; los granos van ordenados por color

    let disponible = null;
    let lienzo = null;
    let ctx = null;
    let ancho = 0;
    let alto = 0;
    let viaje = false;
    let raf = 0;
    let t0 = 0;
    let n = 0;
    let dur = DUR;
    let retrasoMax = BARRIDO + 30;
    let vivo = true;                    // el tramo parte del botón de origen (sigue su posición) o de puntos fijos
    let suave = false;                  // salida sin arranque lento (tramo de giro)
    let origenEl = null;
    let destinoEl = null;
    let revelado = false;
    let animBarrido = null;
    let animLlegada = null;

    function crearLienzo() {
      if (disponible !== null) return disponible;
      disponible = !(navigator.hardwareConcurrency <= 2);
      if (disponible) {
        lienzo = document.createElement('canvas');
        lienzo.className = 'sv-p-granos';
        lienzo.setAttribute('aria-hidden', 'true');
        lienzo.hidden = true;
        ctx = lienzo.getContext('2d');
        if (ctx) document.body.append(lienzo);
        else disponible = false;
      }
      return disponible;
    }

    function ajustar() {
      const de = document.documentElement;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      ancho = de.clientWidth;
      alto = de.clientHeight;
      const w = Math.round(ancho * dpr);
      const h = Math.round(alto * dpr);
      if (lienzo.width !== w || lienzo.height !== h) {
        lienzo.width = w;
        lienzo.height = h;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function sembrar(rect) {
      let total = Math.round((rect.width * rect.height) / 20);
      if (window.innerWidth < 700) total = Math.round(total * .6);
      n = Math.min(MAX, Math.max(400, total));
      let i = 0;
      for (let c = 0; c < PALETA.length; c += 1) {
        const hasta = c === PALETA.length - 1 ? n : Math.min(n, i + Math.round(n * PROPORCION[c]));
        const tinta = c >= PRIMERA_TINTA;
        for (; i < hasta; i += 1) {
          gu[i] = Math.random();
          // La tinta solo va en la franja central, donde están el icono y el texto
          gv[i] = tinta ? .3 + Math.random() * .4 : Math.random();
          tam[i] = tinta ? 2 + Math.random() : 2 + Math.random() * 1.5;
          col[i] = c;
          dly[i] = BARRIDO * gu[i] + Math.random() * 30;
        }
      }
    }

    // Punto de control de cada trayectoria: un arco común y algo de ruido para que se dispersen
    function curvar() {
      const ro = vivo ? origenEl.getBoundingClientRect() : null;
      const rd = destinoEl.getBoundingClientRect();
      for (let i = 0; i < n; i += 1) {
        const ax = vivo ? ro.left + gu[i] * ro.width : sx[i];
        const ay = vivo ? ro.top + gv[i] * ro.height : sy[i];
        const dx = rd.left + gu[i] * rd.width - ax;
        const dy = rd.top + gv[i] * rd.height - ay;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const arco = dist * (.05 + Math.random() * .08);
        const ruido = 5 + dist * .02;
        ox[i] = (-dy / dist) * arco + (Math.random() - .5) * ruido;
        oy[i] = (dx / dist) * arco + (Math.random() - .5) * ruido;
      }
    }

    // Calcula dónde está cada grano en el instante t y lo dibuja (o lo guarda como inicio de un tramo nuevo)
    function recorrer(t, capturar) {
      const ro = vivo ? origenEl.getBoundingClientRect() : null;
      const rd = destinoEl.getBoundingClientRect();
      const oL = ro ? ro.left : 0;
      const oW = ro ? ro.width : 0;
      const oH = ro ? ro.height : 0;
      const oT = ro ? Math.min(Math.max(ro.top, -oH - 60), alto + 60) : 0;
      const dL = rd.left;
      const dT = rd.top;
      const dW = rd.width;
      const dH = rd.height;
      const tramo = dur - retrasoMax;
      const f = (t - (dur - FUNDIDO)) / FUNDIDO;
      const alfa = f <= 0 ? 1 : f >= 1 ? 0 : 1 - f * f * (3 - 2 * f);
      let actual = -1;
      if (!capturar) {
        ctx.clearRect(0, 0, ancho, alto);
        ctx.globalAlpha = alfa * .95;
      }
      for (let i = 0; i < n; i += 1) {
        let p = (t - dly[i]) / tramo;
        p = p < 0 ? 0 : p > 1 ? 1 : p;
        let e;
        if (suave) e = 1 - (1 - p) * (1 - p) * (1 - p);
        else if (p < .5) e = 4 * p * p * p;
        else { const q = 2 - 2 * p; e = 1 - (q * q * q) / 2; }
        const ax = vivo ? oL + gu[i] * oW : sx[i];
        const ay = vivo ? oT + gv[i] * oH : sy[i];
        const bx = dL + gu[i] * dW;
        const by = dT + gv[i] * dH;
        const cx = (ax + bx) / 2 + ox[i];
        const cy = (ay + by) / 2 + oy[i];
        const o = 1 - e;
        const x = o * o * ax + 2 * o * e * cx + e * e * bx;
        const y = o * o * ay + 2 * o * e * cy + e * e * by;
        if (capturar) { sx[i] = x; sy[i] = y; continue; }
        if (col[i] !== actual) {
          if (actual >= 0) ctx.fill();
          actual = col[i];
          ctx.fillStyle = PALETA[actual];
          ctx.beginPath();
        }
        const r = tam[i] / 2;
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, TAU);
      }
      if (!capturar && actual >= 0) ctx.fill();
    }

    // El origen se borra de izquierda a derecha, al ritmo en que se sueltan los granos
    function barrer(el) {
      el.classList.add('is-deshace');
      const a = el.animate(
        [
          { maskPosition: '81.25% 0', webkitMaskPosition: '81.25% 0' },
          { maskPosition: '18.75% 0', webkitMaskPosition: '18.75% 0' }
        ],
        { duration: BARRIDO, easing: 'linear', fill: 'forwards' }
      );
      animBarrido = a;
      a.onfinish = () => { if (viaje && animBarrido === a) el.classList.add('is-viaje'); };
    }

    // Los granos se apagan sobre el destino mientras este aparece (fundido, escala y desenfoque)
    function revelar() {
      revelado = true;
      const el = destinoEl;
      if (el === origenEl && animBarrido) { animBarrido.cancel(); animBarrido = null; }
      el.classList.remove('is-viaje', 'is-deshace');
      if (el === pastilla) encender(true);
      animLlegada = el.animate(
        [
          { opacity: 0, transform: 'scale(.96)', filter: 'blur(6px)' },
          { opacity: 1, transform: 'scale(1)', filter: 'blur(0)' }
        ],
        { duration: FUNDIDO, easing: EASE_LLEGADA }
      );
    }

    function cuadro(ahora) {
      raf = 0;
      const t = Math.max(0, ahora - t0);
      if (!revelado && t >= dur - FUNDIDO) revelar();
      if (t >= dur + 16) { asentar(estado); return; }
      recorrer(t, false);
      raf = requestAnimationFrame(cuadro);
    }

    function cancelar() {
      viaje = false;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      if (animBarrido) { animBarrido.cancel(); animBarrido = null; }
      if (animLlegada) { animLlegada.cancel(); animLlegada = null; }
      [botonPortada, botonBanda, pastilla].forEach(b => b.classList.remove('is-viaje', 'is-deshace'));
      if (lienzo && !lienzo.hidden) {
        ctx.clearRect(0, 0, ancho, alto);
        lienzo.hidden = true;
      }
    }

    function iniciar(desde, nuevo) {
      origenEl = elDe(desde);
      destinoEl = elDe(nuevo);
      ajustar();
      sembrar(origenEl.getBoundingClientRect());
      vivo = true;
      suave = false;
      dur = DUR;
      retrasoMax = BARRIDO + 30;
      revelado = false;
      viaje = true;
      destinoEl.classList.add('is-viaje');
      curvar();
      lienzo.hidden = false;
      t0 = performance.now();
      barrer(origenEl);
      recorrer(0, false);
      raf = requestAnimationFrame(cuadro);
    }

    // El estado cambió en pleno viaje: los granos viran hacia el nuevo destino desde donde están
    function virar(nuevo) {
      const t = Math.max(0, performance.now() - t0);
      recorrer(t, true);
      if (animLlegada) { animLlegada.cancel(); animLlegada = null; }
      if (revelado) destinoEl.classList.add('is-viaje');
      destinoEl = elDe(nuevo);
      destinoEl.classList.add('is-viaje');
      revelado = false;
      vivo = false;
      suave = true;
      dur = DUR_GIRO;
      retrasoMax = RETRASO_GIRO;
      for (let i = 0; i < n; i += 1) dly[i] = Math.random() * RETRASO_GIRO;
      curvar();
      t0 = performance.now();
    }

    function ir(desde, nuevo) {
      if (viaje) virar(nuevo);
      else iniciar(desde, nuevo);
    }

    return { crearLienzo, cancelar, ir };
  })();

  // Estado de reposo, sin vuelo
  function asentar(nuevo) {
    clearTimeout(seguro);
    granos.cancelar();
    flip.cancelar();
    estado = nuevo;
    if (nuevo === 'lectura') {
      ausentar(botonPortada, botonBanda);
      encender();
    } else {
      ausentar();
      apagar();
    }
  }

  function ir(nuevo) {
    const desde = estado;
    estado = nuevo;
    const hayViaje = (desde === 'lectura') !== (nuevo === 'lectura');
    if (movimientoReducido.matches || !hayViaje) { asentar(nuevo); return; }
    // El botón que no participa en el viaje sigue oculto; el que sí, lo gestiona la animación
    const enViaje = elDe(nuevo === 'lectura' ? desde : nuevo);
    ausentar(enViaje === botonPortada ? botonBanda : botonPortada);
    (granos.crearLienzo() ? granos : flip).ir(desde, nuevo);
    clearTimeout(seguro);
    seguro = setTimeout(() => asentar(estado), DUR + 400);
  }

  // Se evalúa como mucho una vez por cuadro
  function evaluar() {
    if (pendiente) return;
    pendiente = requestAnimationFrame(() => {
      pendiente = 0;
      const nuevo = objetivo();
      if (estado === null) asentar(nuevo);
      else if (nuevo !== estado) ir(nuevo);
    });
  }

  // Los observadores avisan si un botón entra o sale sin que haya desplazamiento (y al cargar)
  const observador = new IntersectionObserver(evaluar);
  observador.observe(botonPortada);
  observador.observe(botonBanda);
  window.addEventListener('scroll', evaluar, { passive: true });

  // Al cambiar el ancho de la ventana las medidas del viaje dejan de valer: se asienta sin vuelo
  // (la altura cambia sola en móvil al mostrarse u ocultarse la barra del navegador)
  let anchoVentana = window.innerWidth;
  window.addEventListener('resize', () => {
    if (window.innerWidth === anchoVentana) return;
    anchoVentana = window.innerWidth;
    if (estado !== null) asentar(objetivo());
  });
  // Con la pestaña oculta los cuadros se detienen: al ocultarse, todo queda asentado
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && estado !== null) asentar(estado);
  });
  movimientoReducido.addEventListener('change', () => {
    if (estado !== null) asentar(objetivo());
  });
})();
