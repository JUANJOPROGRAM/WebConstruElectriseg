// Temporada navideña: del 1 de diciembre al 7 de enero (hora de Lima).
// Fuera de temporada este archivo no carga ni crea nada. Dentro, añade `es-navidad` a <html>, carga
// ../css/navidad.css y, con la hoja y la página listas, crea unos pocos contenedores: los adornos son
// imágenes estáticas (Resource/images/navidad/, ver herramientas/navidad-imagenes.mjs) y solo la nieve se mueve.
// Vista previa: ?navidad=1 la fuerza y ?navidad=0 la quita.
(function () {
    'use strict';

    var ZONA = 'America/Lima';
    var CLAVE = 'navidad-pausa';
    var actual = document.currentScript;
    var raiz = document.documentElement;

    // ---- Fecha (pura, sin tocar el documento) -----------------------------------------------
    var formato = null;
    function diaMesLima(fecha) {
        try {
            formato = formato || new Intl.DateTimeFormat('en-US', { timeZone: ZONA, month: 'numeric', day: 'numeric' });
            var mes = 0, dia = 0;
            formato.formatToParts(fecha).forEach(function (p) {
                if (p.type === 'month') mes = +p.value;
                if (p.type === 'day') dia = +p.value;
            });
            if (mes && dia) return { mes: mes, dia: dia };
        } catch (e) { /* sin Intl con zona horaria: Lima es UTC-5 todo el año */ }
        var l = new Date(fecha.getTime() - 5 * 3600000);
        return { mes: l.getUTCMonth() + 1, dia: l.getUTCDate() };
    }
    function enTemporada(fecha) {
        var f = diaMesLima(fecha || new Date());
        return f.mes === 12 || (f.mes === 1 && f.dia <= 7);
    }
    window.navidad = { enTemporada: enTemporada };

    var forzar = new URLSearchParams(location.search).get('navidad');
    var activa = forzar === '1' ? true : forzar === '0' ? false : enTemporada(new Date());
    if (!activa || !actual || !actual.src) return;

    raiz.classList.add('es-navidad');
    var hoja = document.createElement('link');
    hoja.rel = 'stylesheet';
    hoja.href = new URL('../css/navidad.css', actual.src).href;
    hoja.onload = function () { intento(); };
    hoja.onerror = function () { raiz.classList.remove('es-navidad'); hoja.remove(); };
    document.head.appendChild(hoja);

    // ---- Contenedores de los adornos (la imagen la pone el CSS) -----------------------------
    function caja(clase, padre, alPrincipio) {
        var d = document.createElement('div');
        d.className = clase;
        d.setAttribute('aria-hidden', 'true');
        if (alPrincipio) padre.insertBefore(d, padre.firstChild); else padre.appendChild(d);
        return d;
    }
    function montarAdornos() {
        var barra = document.querySelector('.navbar'), pie = document.querySelector('.footer'), foto = document.querySelector('.home-hero__media');
        if (barra) caja('nv-guirnalda', barra);
        if (pie) caja('nv-pie', pie, true);
        if (foto) caja('nv-rama', foto);
        construirBoton();
    }

    // ---- Nieve: unos pocos copos con imagen; la caída es una animación CSS de transform ----------
    var nieve = null;
    function crearNieve() {
        nieve = caja('nv-nieve', document.body);
        var cuantos = innerWidth < 760 ? 8 : 16;
        for (var i = 0; i < cuantos; i++) {
            var copo = document.createElement('i'), cristal = i % 2 === 0, dura = 15 + Math.random() * 11;
            var lado = cristal ? 20 + Math.random() * 14 : 12 + Math.random() * 7;
            copo.className = cristal ? 'nv-copo' : 'nv-copo nv-copo--suave';
            copo.style.width = copo.style.height = lado.toFixed(0) + 'px';
            copo.style.left = ((i + Math.random()) / cuantos * 96 + 1).toFixed(1) + '%';
            copo.style.animationDuration = dura.toFixed(1) + 's';
            copo.style.animationDelay = (-Math.random() * dura).toFixed(1) + 's';
            copo.style.setProperty('--a', ((Math.random() < .5 ? -1 : 1) * (14 + Math.random() * 18)).toFixed(0) + 'px');
            nieve.appendChild(copo);
        }
    }

    // ---- Pausa, movimiento reducido y pestaña oculta ----------------------------------------
    var boton = null, pausado = false;
    var reducido = window.matchMedia('(prefers-reduced-motion: reduce)');
    try { pausado = localStorage.getItem(CLAVE) === '1'; } catch (e) { /* almacenamiento bloqueado */ }

    function aplicar() {
        var sinNieve = pausado || reducido.matches;
        if (boton) {
            boton.hidden = reducido.matches;
            boton.textContent = pausado ? 'Activar nieve' : 'Pausar nieve';
        }
        if (!sinNieve && !nieve) crearNieve();
        if (nieve) nieve.hidden = sinNieve;
        raiz.classList.toggle('nv-oculta', document.hidden);
    }
    function construirBoton() {
        boton = document.createElement('button');
        boton.type = 'button';
        boton.className = 'nv-pausa';
        boton.addEventListener('click', function () {
            pausado = !pausado;
            try { localStorage.setItem(CLAVE, pausado ? '1' : '0'); } catch (e) { /* sin almacenamiento */ }
            aplicar();
        });
        var franja = document.querySelector('.footer-bottom');
        if (franja) franja.appendChild(boton);
        else { boton.classList.add('nv-pausa--flota'); document.body.appendChild(boton); }
    }

    // ---- Arranque: hoja cargada y página lista, en tareas separadas y en reposo --------------
    function programar(f) {
        if (window.requestIdleCallback) requestIdleCallback(f, { timeout: 1500 });
        else setTimeout(f, 1);
    }
    var listos = 0;
    function intento() {
        if (++listos < 2) return;
        programar(function () {
            montarAdornos();
            programar(function () {
                aplicar();
                document.addEventListener('visibilitychange', aplicar);
                if (reducido.addEventListener) reducido.addEventListener('change', aplicar);
                else if (reducido.addListener) reducido.addListener(aplicar);
            });
        });
    }
    if (document.readyState === 'complete') intento(); else addEventListener('load', intento);
})();
