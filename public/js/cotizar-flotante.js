// Botón «Cotizar por WhatsApp» viajero (páginas de servicio).
// Tres estados: "portada" (se ve el botón de la portada), "lectura" (una pastilla flotante abajo)
// y "banda" (se ve el botón de «Qué enviarnos para cotizar»). Al cambiar de estado, la pastilla
// vuela entre su sitio y el botón real (FLIP con Web Animations API) y se funde en él.
(() => {
  'use strict';

  const botonPortada = document.querySelector('.sv-p-hero .sv-p-cta');
  const botonBanda = document.querySelector('.sv-p-acciones .sv-p-cta');
  if (!botonPortada || !botonBanda || !('IntersectionObserver' in window) || !('animate' in Element.prototype)) return;

  const EASE = 'cubic-bezier(.65,0,.35,1)';
  const DURACION = 500;
  const NAV_ALTO = 76;          // franja fija superior
  const MARGEN_PASTILLA = 96;   // hueco inferior que ocupa la pastilla en reposo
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
  document.body.classList.add('tiene-flota');

  let portadaVisible = true;
  let bandaVisible = false;
  let informados = 0;
  let estado = null;            // estado hacia el que va (o en el que está) la pastilla
  let animacion = null;         // única animación activa
  let reintentos = 0;

  const objetivo = () => (portadaVisible ? 'portada' : bandaVisible ? 'banda' : 'lectura');
  const botonDe = e => (e === 'portada' ? botonPortada : e === 'banda' ? botonBanda : null);

  // Quita la pastilla sin fundido: el botón real aparece en el mismo cuadro
  function apagar() {
    pastilla.style.transition = 'none';
    pastilla.classList.remove('is-on');
    ocultarPastilla();
    void pastilla.offsetWidth;
    pastilla.style.transition = '';
  }

  // En un vuelo la pastilla aparece de golpe, justo cuando el botón real se oculta
  function encender(sinFundido = false) {
    if (sinFundido) pastilla.style.transition = 'none';
    pastilla.classList.add('is-on');
    mostrarPastilla();
    if (sinFundido) {
      void pastilla.offsetWidth;
      pastilla.style.transition = '';
    }
  }

  function marcarViaje(...botones) {
    [botonPortada, botonBanda].forEach(b => b.classList.toggle('is-viaje', botones.includes(b)));
  }

  function cancelar() {
    if (!animacion) return;
    animacion.onfinish = null;
    animacion.oncancel = null;
    animacion.cancel();
    animacion = null;
  }

  // Estado de reposo, sin vuelo
  function asentar(nuevo) {
    cancelar();
    estado = nuevo;
    marcarViaje();
    if (nuevo === 'lectura') encender();
    else apagar();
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
      { duration: DURACION, easing: EASE, fill: 'forwards' }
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

  function ir(nuevo) {
    const desde = estado;
    // Si hay un vuelo en curso, el siguiente parte de donde está la pastilla ahora mismo
    const enVuelo = Boolean(animacion);
    const posicionActual = enVuelo ? pastilla.getBoundingClientRect() : null;
    if (enVuelo) {
      animacion.onfinish = null;
      animacion.cancel();
      animacion = null;
    }
    reintentos = 0;
    estado = nuevo;

    if (movimientoReducido.matches) {
      asentar(nuevo);
      return;
    }

    if (nuevo === 'lectura') {
      // Sale del botón que se acaba de dejar atrás
      const origenBoton = botonDe(desde);
      const origen = posicionActual || (origenBoton ? origenBoton.getBoundingClientRect() : null);
      if (!origen) { asentar('lectura'); return; }
      marcarViaje(posicionActual ? null : origenBoton);
      volar(origen, null, () => marcarViaje());
      return;
    }

    // Llega a un botón real y se funde en él
    const destinoBoton = botonDe(nuevo);
    let origen = posicionActual;
    if (!origen) {
      if (desde === 'lectura') {
        origen = pastilla.getBoundingClientRect();
      } else {
        // Portada y banda no se ven a la vez: no hay nada que volar
        asentar(nuevo);
        return;
      }
    }
    marcarViaje(destinoBoton);
    volar(origen, destinoBoton, () => {
      marcarViaje();
      apagar();
    });
  }

  function evaluar() {
    if (informados < 2) return;
    const nuevo = objetivo();
    if (estado === null) { asentar(nuevo); return; }
    if (nuevo !== estado) ir(nuevo);
  }

  const observar = (el, margen, alCambiar) => {
    let primero = true;
    new IntersectionObserver(entradas => {
      alCambiar(entradas[entradas.length - 1].isIntersecting);
      if (primero) { primero = false; informados += 1; }
      evaluar();
    }, { rootMargin: margen }).observe(el);
  };

  // El botón de la portada «sale» al quedar bajo la franja fija; el de la banda «entra» al verse sobre la pastilla
  observar(botonPortada, `-${NAV_ALTO}px 0px 0px 0px`, v => { portadaVisible = v; });
  observar(botonBanda, `0px 0px -${MARGEN_PASTILLA}px 0px`, v => { bandaVisible = v; });

  // Al cambiar el tamaño de la ventana las medidas del vuelo dejan de valer: se asienta sin vuelo
  window.addEventListener('resize', () => {
    if (animacion) asentar(objetivo());
  });
  movimientoReducido.addEventListener('change', () => {
    if (estado !== null) asentar(objetivo());
  });
})();
