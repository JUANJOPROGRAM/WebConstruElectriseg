/* Halos del hero de Inicio: isolíneas de un campo eléctrico entre el cursor y el botón. */
(function () {
    'use strict';

    // --- Constantes ---------------------------------------------------------
    var K = 55;                     // suavidad del mínimo suave (px)
    var CELDA = 12;                 // paso de la rejilla de marching squares (px)
    var R_MAX = 360;                // alcance máximo de los halos (px)
    var R_MIN = 18;                 // nivel inicial del halo (px)
    var NUM_HALOS = 4;
    var PERIODO = 5.2;              // segundos por ciclo de un halo
    var LARGO_COLA_MAX = 140;       // estela máxima del cursor (px)
    var K_CABEZA = 9, K_COLA = 4;   // inercia de cabeza y cola del cursor
    var K_CARGA = 3;                // suavizado de las cargas
    var DIST_BOTON_CERCA = 160, DIST_BOTON_LEJOS = 380;
    var DT_MAX = 0.05;              // límite del paso de tiempo (s)
    var APARICION = 0.9;            // duración de la aparición (s)
    var VEL_REF = 600;              // px/s que equivalen a velocidad 1
    var DPR_MAX = 1.5, DPR_AUTO = 1.25; // son manchas suaves: más resolución no se nota y cuesta
    // Tiempo mínimo entre fotogramas (ms): ~60 por segundo siguiendo al cursor, ~30 si los halos van solos
    var PASO_CURSOR = 15, PASO_SOLO = 31;
    // Modo automático (táctil o pantalla pequeña): alcance y cercanía al botón menores
    var R_MAX_AUTO = 230;
    var DIST_AUTO_CERCA = 70, DIST_AUTO_LEJOS = 210;
    // Resplandor: pasadas anchas y tenues superpuestas, del borde al núcleo
    var RESPLANDOR = [54, 44, 35, 27, 20, 14, 9, 5];
    // Alfas altos a propósito: el CSS baja la opacidad del canvas. Muy bajos viran a lila por redondeo.
    var ALFA_RESPLANDOR = 0.13;
    var ANCHO_LINEA = 1.2, ALFA_LINEA = 0.8;
    var COLOR_CERCA = [0, 102, 204], COLOR_LEJOS = [99, 170, 240];

    var hero = document.querySelector('.home-hero');
    if (!hero || !window.matchMedia || !window.IntersectionObserver || !window.ResizeObserver) return;
    var boton = hero.querySelector('.btn-primary');

    var mqPuntero = window.matchMedia('(hover: hover) and (pointer: fine)');
    var mqEstrecho = window.matchMedia('(max-width: 760px)');
    var mqReducido = window.matchMedia('(prefers-reduced-motion: reduce)');

    var canvas = null, ctx = null, ro = null, io = null;
    var ancho = 0, alto = 0, dpr = 1;
    var visible = true, rafId = 0, esperaId = 0, ultimo = 0, tiempo = 0, aparicion = 0;
    var auto = false;               // sin cursor: los halos se mueven solos
    var alcance = R_MAX;

    // Cursor: cabeza y cola suavizadas
    var hx = 0, hy = 0, tx = 0, ty = 0, vel = 0;
    var ptrX = 0, ptrY = 0, ptrDentro = false, estabaDentro = false;
    var qC = 0, qB = 1;
    // Botón (píldora) relativo al hero: segmento central y radio
    var btn = { x1: 0, x2: 0, y: 0, rad: 0, ok: false };

    // Campo escalar reutilizado
    var campo = null;

    // Tabla de marching squares: por caso, pares de aristas (0 arriba, 1 derecha, 2 abajo, 3 izquierda)
    var TABLA = [
        [], [3, 0], [0, 1], [3, 1], [1, 2], [3, 0, 1, 2], [0, 2], [3, 2],
        [2, 3], [0, 2], [0, 1, 2, 3], [2, 1], [3, 1], [0, 1], [3, 0], []
    ];

    function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
    function suave(a, b, v) { var t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); }
    function enSalida(t) { t = clamp01(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

    function medirBoton() {
        if (!boton) { btn.ok = false; return; }
        var h = hero.getBoundingClientRect(), b = boton.getBoundingClientRect();
        btn.rad = b.height / 2;
        btn.x1 = b.left - h.left + btn.rad;
        btn.x2 = b.right - h.left - btn.rad;
        btn.y = b.top - h.top + btn.rad;
        btn.ok = true;
    }

    function ajustar() {
        var r = hero.getBoundingClientRect();
        ancho = Math.max(1, Math.round(r.width));
        alto = Math.max(1, Math.round(r.height));
        dpr = Math.min(window.devicePixelRatio || 1, auto ? DPR_AUTO : DPR_MAX);
        canvas.width = Math.round(ancho * dpr);
        canvas.height = Math.round(alto * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        campo = new Float32Array((Math.ceil(ancho / CELDA) + 3) * (Math.ceil(alto / CELDA) + 3));
        medirBoton();
        if (mqReducido.matches) dibujarEstatico();
    }

    // Traza las isolíneas de nivel L sobre el campo en un Path2D
    function isolinea(path, L, cols, filas, ox, oy) {
        for (var j = 0; j < filas - 1; j++) {
            var fila = j * cols;
            for (var i = 0; i < cols - 1; i++) {
                var a = campo[fila + i], b = campo[fila + i + 1];
                var c = campo[fila + cols + i + 1], d = campo[fila + cols + i];
                var caso = (a < L ? 1 : 0) | (b < L ? 2 : 0) | (c < L ? 4 : 0) | (d < L ? 8 : 0);
                if (caso === 0 || caso === 15) continue;
                var seg = TABLA[caso];
                var x0 = ox + i * CELDA, y0 = oy + j * CELDA;
                for (var s = 0; s < seg.length; s += 2) {
                    var p0x, p0y, p1x, p1y, e = seg[s], t;
                    for (var m = 0; m < 2; m++) {
                        var px, py;
                        e = seg[s + m];
                        if (e === 0) { t = (L - a) / (b - a); px = x0 + t * CELDA; py = y0; }
                        else if (e === 1) { t = (L - b) / (c - b); px = x0 + CELDA; py = y0 + t * CELDA; }
                        else if (e === 2) { t = (L - d) / (c - d); px = x0 + t * CELDA; py = y0 + CELDA; }
                        else { t = (L - a) / (d - a); px = x0; py = y0 + t * CELDA; }
                        if (m === 0) { p0x = px; p0y = py; } else { p1x = px; p1y = py; }
                    }
                    path.moveTo(p0x, p0y);
                    path.lineTo(p1x, p1y);
                }
            }
        }
    }

    // Dibuja un fotograma. g: aparición 0..1, sp: velocidad 0..1, fijo: avances fijos (reduced-motion)
    function dibujar(t, g, sp, fijo) {
        ctx.clearRect(0, 0, ancho, alto);
        var usaC = qC > 0.01, usaB = btn.ok && qB > 0.01;
        if ((!usaC && !usaB) || g <= 0.001) return;

        // Caja de influencia
        var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        if (usaC) {
            x0 = Math.min(hx, tx); x1 = Math.max(hx, tx);
            y0 = Math.min(hy, ty); y1 = Math.max(hy, ty);
        }
        if (usaB) {
            x0 = Math.min(x0, btn.x1 - btn.rad); x1 = Math.max(x1, btn.x2 + btn.rad);
            y0 = Math.min(y0, btn.y - btn.rad); y1 = Math.max(y1, btn.y + btn.rad);
        }
        var pad = alcance + CELDA;
        x0 = Math.max(0, Math.floor((x0 - pad) / CELDA) * CELDA); y0 = Math.max(0, Math.floor((y0 - pad) / CELDA) * CELDA);
        x1 = Math.min(ancho + CELDA, x1 + pad); y1 = Math.min(alto + CELDA, y1 + pad);
        var cols = Math.ceil((x1 - x0) / CELDA) + 1, filas = Math.ceil((y1 - y0) / CELDA) + 1;
        if (cols < 2 || filas < 2 || cols * filas > campo.length) return;

        // Campo F = -K ln(Σ q·exp(-r/K))
        var sx = hx - tx, sy = hy - ty, sl2 = sx * sx + sy * sy;
        var n = 0;
        for (var j = 0; j < filas; j++) {
            var y = y0 + j * CELDA;
            for (var i = 0; i < cols; i++) {
                var x = x0 + i * CELDA, suma = 0, r;
                if (usaC) {
                    var u = sl2 > 1e-6 ? clamp01(((x - tx) * sx + (y - ty) * sy) / sl2) : 0;
                    var ddx = x - (tx + u * sx), ddy = y - (ty + u * sy);
                    suma += qC * Math.exp(-Math.sqrt(ddx * ddx + ddy * ddy) / K);
                }
                if (usaB) {
                    var bx = x < btn.x1 ? btn.x1 : x > btn.x2 ? btn.x2 : x;
                    var by = y - btn.y;
                    r = Math.sqrt((x - bx) * (x - bx) + by * by) - btn.rad;
                    if (r < 0) r = 0;
                    suma += qB * Math.exp(-r / K);
                }
                campo[n++] = suma < 1e-9 ? 9999 : -K * Math.log(suma);
            }
        }

        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        var presencia = Math.min(1, qC + (usaB ? qB : 0));
        var ensancha = 1 + 0.6 * sp, nitidez = 1 - 0.65 * sp;

        for (var h = 0; h < NUM_HALOS; h++) {
            var p = fijo ? fijo[h] : ((t / PERIODO + h / NUM_HALOS) % 1);
            var inv = 1 - p;
            var nivel = R_MIN + (alcance - R_MIN) * (1 - inv * inv);
            var alfa = enSalida(p / 0.18) * (1 - enSalida((p - 0.45) / 0.55)) * g * presencia;
            if (alfa < 0.003) continue;

            var path = new Path2D();
            isolinea(path, nivel, cols, filas, x0, y0);

            var f = 1 - inv * inv; // mismo avance que el nivel: cerca -> lejos
            var col = 'rgb(' + Math.round(COLOR_CERCA[0] + (COLOR_LEJOS[0] - COLOR_CERCA[0]) * f) + ',' +
                Math.round(COLOR_CERCA[1] + (COLOR_LEJOS[1] - COLOR_CERCA[1]) * f) + ',' +
                Math.round(COLOR_CERCA[2] + (COLOR_LEJOS[2] - COLOR_CERCA[2]) * f) + ')';
            ctx.strokeStyle = col;
            ctx.globalAlpha = ALFA_RESPLANDOR * alfa;
            for (var w = 0; w < RESPLANDOR.length; w++) {
                ctx.lineWidth = RESPLANDOR[w] * ensancha;
                ctx.stroke(path);
            }
            ctx.lineWidth = ANCHO_LINEA; ctx.globalAlpha = ALFA_LINEA * alfa * nitidez; ctx.stroke(path);
        }
        ctx.globalAlpha = 1;
    }

    // Fotograma fijo: solo el botón, avances 0.2..0.8
    function dibujarEstatico() {
        qC = 0; qB = 1;
        dibujar(0, 1, 0, [0.2, 0.4, 0.6, 0.8]);
    }

    // Entre fotogramas espera con un temporizador: así el navegador descansa de verdad y no solo deja de dibujar
    function programar() {
        esperaId = setTimeout(function () {
            esperaId = 0;
            rafId = requestAnimationFrame(cuadro);
        }, (ptrDentro && !auto ? PASO_CURSOR : PASO_SOLO) - 8);
    }

    function cuadro(ahora) {
        rafId = 0;
        programar();
        var dt = ultimo ? (ahora - ultimo) / 1000 : 0.016;
        ultimo = ahora;
        if (dt > DT_MAX) dt = DT_MAX;
        if (dt <= 0) return;

        var mx, my, dentro;
        if (auto) {
            // Paseo lento por la zona del texto, sobre la foto; pasa cerca del botón y vuelve
            var fondo = btn.ok ? btn.y : alto * 0.45;
            mx = ancho * (0.54 + 0.4 * Math.sin(tiempo * 0.47));
            my = fondo * (0.58 + 0.4 * Math.sin(tiempo * 0.71 + 1));
            dentro = true;
        } else {
            // Una sola lectura de layout por frame
            var r = hero.getBoundingClientRect();
            mx = ptrX - r.left; my = ptrY - r.top;
            dentro = ptrDentro && mx >= 0 && my >= 0 && mx <= r.width && my <= r.height;
        }
        if (dentro && !estabaDentro) { hx = tx = mx; hy = ty = my; qC = 0; }
        estabaDentro = dentro;

        var kc = 1 - Math.exp(-dt * K_CABEZA), kt = 1 - Math.exp(-dt * K_COLA);
        var kq = 1 - Math.exp(-dt * K_CARGA);
        var ohx = hx, ohy = hy;
        if (dentro) {
            hx += (mx - hx) * kc; hy += (my - hy) * kc;
            tx += (hx - tx) * kt; ty += (hy - ty) * kt;
        } else {
            tx += (hx - tx) * kt; ty += (hy - ty) * kt;
        }
        // Limita el largo de la estela
        var ex = hx - tx, ey = hy - ty, el = Math.sqrt(ex * ex + ey * ey);
        if (el > LARGO_COLA_MAX) { tx = hx - ex / el * LARGO_COLA_MAX; ty = hy - ey / el * LARGO_COLA_MAX; }

        var rapidez = Math.sqrt((hx - ohx) * (hx - ohx) + (hy - ohy) * (hy - ohy)) / dt;
        vel += (clamp01(rapidez / VEL_REF) - vel) * (1 - Math.exp(-dt * 8));

        // Cargas: cursor y botón
        qC += ((dentro ? 1 : 0) - qC) * kq;
        var objB = 1;
        if (dentro && btn.ok) {
            var bx = hx < btn.x1 ? btn.x1 : hx > btn.x2 ? btn.x2 : hx, by = hy - btn.y;
            var db = Math.sqrt((hx - bx) * (hx - bx) + by * by) - btn.rad;
            objB = 1 - suave(auto ? DIST_AUTO_CERCA : DIST_BOTON_CERCA, auto ? DIST_AUTO_LEJOS : DIST_BOTON_LEJOS, db);
        }
        qB += (objB - qB) * kq;

        tiempo += dt;
        aparicion += dt;
        var g = aparicion >= APARICION ? 1 : 1 - Math.pow(2, -10 * aparicion / APARICION);
        dibujar(tiempo, g, vel, null);
    }

    function actualizarBucle() {
        var debeCorrer = !!canvas && !mqReducido.matches && visible && !document.hidden;
        if (debeCorrer && !rafId && !esperaId) {
            ultimo = 0; // sin saltos al reanudar
            rafId = requestAnimationFrame(cuadro);
        } else if (!debeCorrer) {
            cancelAnimationFrame(rafId);
            clearTimeout(esperaId);
            rafId = esperaId = 0;
        }
    }

    function alMover(e) {
        if (auto || e.pointerType === 'touch') return;
        ptrX = e.clientX; ptrY = e.clientY; ptrDentro = true;
    }
    function alSalir() { ptrDentro = false; }

    function alCambiarMovimiento() {
        if (!canvas) return;
        if (mqReducido.matches) {
            ptrDentro = false; estabaDentro = false; vel = 0;
            actualizarBucle();
            dibujarEstatico();
        } else {
            aparicion = 0; qC = 0; qB = 1;
            actualizarBucle();
        }
    }

    function esAuto() { return !mqPuntero.matches || mqEstrecho.matches; }

    function fijarModo() {
        auto = esAuto();
        alcance = auto ? R_MAX_AUTO : R_MAX;
    }

    function alCambiarModo() {
        if (!canvas || esAuto() === auto) return;
        fijarModo();
        ptrDentro = false; estabaDentro = false; vel = 0; qC = 0; qB = 1;
        ajustar();
    }

    function activar() {
        fijarModo();
        var c = document.createElement('canvas');
        var cx = c.getContext('2d');
        if (!cx || typeof Path2D === 'undefined') return;
        canvas = c; ctx = cx;
        canvas.className = 'home-hero__field';
        canvas.setAttribute('aria-hidden', 'true');
        hero.insertBefore(canvas, hero.firstChild);
        tiempo = 0; aparicion = 0; vel = 0; qC = 0; qB = 1;
        ptrDentro = false; estabaDentro = false;
        ro = new ResizeObserver(ajustar);
        ro.observe(hero);
        io = new IntersectionObserver(function (en) {
            visible = en[en.length - 1].isIntersecting;
            actualizarBucle();
        });
        io.observe(hero);
        hero.addEventListener('pointermove', alMover, { passive: true });
        hero.addEventListener('pointerleave', alSalir, { passive: true });
        setTimeout(medirBoton, 1200); // tras la animación de entrada
        ajustar();
        actualizarBucle();
    }

    function escuchar(mq, fn) {
        if (mq.addEventListener) mq.addEventListener('change', fn);
        else if (mq.addListener) mq.addListener(fn);
    }

    escuchar(mqPuntero, alCambiarModo);
    escuchar(mqEstrecho, alCambiarModo);
    escuchar(mqReducido, alCambiarMovimiento);
    document.addEventListener('visibilitychange', actualizarBucle);
    activar();
})();
