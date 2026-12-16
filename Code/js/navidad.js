// Temporada navideña: del 1 de diciembre al 7 de enero (hora de Lima).
// Fuera de temporada este archivo no carga ni crea nada. Dentro, añade `es-navidad` a <html>,
// carga ../css/navidad.css y, cuando la hoja está lista, dibuja los adornos (todo en SVG y canvas propios).
// Vista previa: ?navidad=1 la fuerza y ?navidad=0 la quita.
(function () {
    'use strict';

    var ZONA = 'America/Lima';
    var NS = 'http://www.w3.org/2000/svg';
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
    hoja.onload = iniciar;
    hoja.onerror = function () { raiz.classList.remove('es-navidad'); hoja.remove(); };
    document.head.appendChild(hoja);

    // ---- Utilidades -------------------------------------------------------------------------
    function svg(tag, attrs, padre) {
        var e = document.createElementNS(NS, tag);
        for (var k in attrs) e.setAttribute(k, attrs[k]);
        if (padre) padre.appendChild(e);
        return e;
    }
    function aleatorio(semilla) {
        var a = semilla >>> 0;
        return function () {
            a = (a + 0x6D2B79F5) >>> 0;
            var t = a;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    function lienzoSvg(clase, ancho, alto, vista) {
        return svg('svg', { 'class': clase, width: ancho, height: alto, viewBox: vista, 'aria-hidden': 'true', focusable: 'false' });
    }

    // Degradados compartidos por todos los adornos
    function definiciones() {
        var s = lienzoSvg('nv-defs', 0, 0, '0 0 1 1');
        var d = svg('defs', {}, s);
        function radial(id, paradas) {
            var g = svg('radialGradient', { id: id, cx: '.35', cy: '.3', r: '.8' }, d);
            paradas.forEach(function (p) { svg('stop', { offset: p[0], 'stop-color': p[1] }, g); });
        }
        radial('nv-oro', [['0', '#f7dea0'], ['.5', '#d9a441'], ['1', '#8f6218']]);
        radial('nv-granate', [['0', '#d4646f'], ['.5', '#a3212f'], ['1', '#5c0e1a']]);
        var n = svg('linearGradient', { id: 'nv-nieve', x1: '0', y1: '0', x2: '0', y2: '1' }, d);
        svg('stop', { offset: '0', 'stop-color': '#ffffff' }, n);
        svg('stop', { offset: '1', 'stop-color': '#d3e3f1' }, n);
        document.body.appendChild(s);
    }

    // ---- Esferas colgantes ------------------------------------------------------------------
    // (x, y) es el punto de donde cuelga el hilo; devuelve el grupo que se balancea
    function esfera(padre, x, y, tallo, r, oro, clase) {
        var g = svg('g', { 'class': 'nv-esfera ' + clase }, padre);
        g.style.transformOrigin = x + 'px ' + y + 'px';
        svg('line', { x1: x, y1: y, x2: x, y2: y + tallo, stroke: oro ? '#a47a28' : '#7a5a24', 'stroke-width': '.9' }, g);
        svg('rect', { x: x - 2, y: y + tallo - 1, width: 4, height: 3.4, rx: .8, fill: '#d9a441' }, g);
        var cy = y + tallo + 2.4 + r;
        svg('circle', { cx: x, cy: cy, r: r, fill: oro ? 'url(#nv-oro)' : 'url(#nv-granate)' }, g);
        svg('ellipse', { cx: x - r * .35, cy: cy - r * .4, rx: r * .28, ry: r * .18, fill: '#fff', opacity: '.55', transform: 'rotate(-30 ' + (x - r * .35) + ' ' + (cy - r * .4) + ')' }, g);
        return g;
    }

    // ---- Guirnalda bajo la barra superior ---------------------------------------------------
    var PERIODO = 120, ALTO = 38;
    var COLOR_LUZ = ['#f4c95d', '#58b583', '#b8303f', '#ffe3a1', '#b8303f', '#58b583'];
    var guirnalda = null, medidaGuirnalda = '';

    function construirGuirnalda() {
        var barra = document.querySelector('.navbar');
        if (!barra) return;
        var escala = innerWidth < 760 ? .68 : 1;
        var tramos = Math.ceil(innerWidth / (PERIODO * escala)) + 1;
        var medida = escala + ':' + tramos;
        if (medida === medidaGuirnalda) return;
        medidaGuirnalda = medida;
        if (guirnalda) guirnalda.remove();
        guirnalda = document.createElement('div');
        guirnalda.className = 'nv-guirnalda';
        guirnalda.setAttribute('aria-hidden', 'true');
        var ancho = tramos * PERIODO;
        var s = lienzoSvg('nv-guirnalda__svg', ancho * escala, ALTO * escala, '0 0 ' + ancho + ' ' + ALTO);
        guirnalda.appendChild(s);
        var rnd = aleatorio(2026);
        // Ondas: se cuelga de la barra cada PERIODO y se hunde entre un punto y otro
        function y(x) { return 1.5 + 12 * Math.sin(Math.PI * ((x % PERIODO) / PERIODO)); }
        var d = '';
        for (var x = 0; x <= ancho; x += 4) d += (x ? 'L' : 'M') + x + ' ' + y(x).toFixed(1);
        svg('path', { d: d, fill: 'none', stroke: '#0f3a25', 'stroke-width': 4.6, 'stroke-linecap': 'round' }, s);
        svg('path', { d: d, fill: 'none', stroke: '#1f6b45', 'stroke-width': 2.8, 'stroke-linecap': 'round' }, s);
        // Agujas de pino: pares en V que cuelgan de la rama, en dos tonos
        var oscuras = '', claras = '';
        for (x = 1; x < ancho; x += 3.2) {
            var yy = y(x), pend = (y(x + 2) - y(x - 2)) / 4;
            var largo = 6 + rnd() * 5;
            for (var lado = -1; lado <= 1; lado += 2) {
                var dx = lado * (2.2 + rnd() * 2.8);
                var dy = largo * (.8 + rnd() * .35) + pend * dx * .4;
                var trazo = 'M' + x.toFixed(1) + ' ' + yy.toFixed(1) + 'l' + dx.toFixed(1) + ' ' + dy.toFixed(1);
                if (rnd() < .5) oscuras += trazo; else claras += trazo;
            }
            if (rnd() < .45) claras += 'M' + x.toFixed(1) + ' ' + yy.toFixed(1) + 'l' + ((rnd() - .5) * 3).toFixed(1) + ' ' + (-2.2 - rnd() * 1.5).toFixed(1);
        }
        svg('path', { d: oscuras, fill: 'none', stroke: '#14472e', 'stroke-width': 1.5, 'stroke-linecap': 'round' }, s);
        svg('path', { d: claras, fill: 'none', stroke: '#2a8458', 'stroke-width': 1.3, 'stroke-linecap': 'round' }, s);
        // Bombillas que se encienden y apagan sin coincidir
        var k = 0;
        for (var t = 0; t < tramos; t++) {
            [.2, .5, .8].forEach(function (u) {
                var bx = t * PERIODO + u * PERIODO, by = y(bx);
                var color = COLOR_LUZ[k % COLOR_LUZ.length];
                var g = svg('g', { 'class': 'nv-luz nv-l' + (k % 5 + 1) }, s);
                svg('circle', { 'class': 'nv-halo', cx: bx, cy: by + 10, r: 7.6, fill: color, opacity: '.3' }, g);
                svg('line', { x1: bx, y1: by, x2: bx, y2: by + 3.4, stroke: '#0f3a25', 'stroke-width': 1 }, g);
                svg('rect', { x: bx - 1.7, y: by + 2.6, width: 3.4, height: 3, rx: .6, fill: '#3a3f44' }, g);
                svg('ellipse', { cx: bx, cy: by + 9.4, rx: 3.3, ry: 4.4, fill: color }, g);
                svg('ellipse', { cx: bx - 1.1, cy: by + 7.8, rx: .9, ry: 1.4, fill: '#fff', opacity: '.65' }, g);
                k++;
            });
        }
        // Esferas: entre dos y cuatro, según el ancho
        var cuantas = innerWidth < 560 ? 2 : innerWidth < 1100 ? 3 : 4;
        var fracciones = cuantas === 2 ? [.4, .8] : cuantas === 3 ? [.3, .56, .84] : [.3, .5, .7, .88];
        var visibles = innerWidth / escala;
        fracciones.forEach(function (f, i) {
            var tramo = Math.min(tramos - 1, Math.floor(f * visibles / PERIODO));
            var ex = tramo * PERIODO + PERIODO / 2;
            esfera(s, ex, y(ex) + 1, 4 + (i % 2) * 2, 6.8, i % 2 === 0, 'nv-b' + (i % 3 + 1));
        });
        barra.appendChild(guirnalda);
    }

    // ---- Pie de página: nieve acumulada y pinos ---------------------------------------------
    // Perfil continuo de lomas suaves (dos senos lentos), cerrado por abajo
    function perfilNieve(ancho, alto, base, a1, a2, fase, abierto) {
        var d = '';
        for (var x = 0; x <= ancho; x += 6) d += (x ? 'L' : 'M') + x + ' ' + (base - a1 * Math.sin(x / 110 + fase) - a2 * Math.sin(x / 47 + fase * 2.3)).toFixed(1);
        return abierto ? d : d + 'L' + ancho + ' ' + alto + 'L0 ' + alto + 'Z';
    }
    function pino(padre, cx, base, alto, ancho, adornado) {
        var g = svg('g', {}, padre);
        var util = alto - 4, desde = [0, .27, .5];
        svg('rect', { x: cx - 2.5, y: base - 6, width: 5, height: 7, fill: '#4a3426' }, g);
        for (var i = 0; i < 3; i++) {
            var yb = base - 4 - util * desde[i], yt = yb - util * .5 - 1;
            var w = ancho * (1 - i * .28) / 2;
            svg('path', { d: 'M' + cx + ' ' + yt + 'L' + (cx + w) + ' ' + yb + 'L' + (cx - w) + ' ' + yb + 'Z', fill: '#1f6b45' }, g);
            svg('path', { d: 'M' + cx + ' ' + yt + 'L' + (cx + w) + ' ' + yb + 'L' + cx + ' ' + yb + 'Z', fill: '#14472e' }, g);
            // nieve sobre cada piso: gorro arriba y montoncitos en las puntas de las ramas
            var cap = (yb - yt) * .42, cw = w * .44;
            svg('path', { d: 'M' + cx + ' ' + yt + 'L' + (cx + cw) + ' ' + (yt + cap) + 'Q' + cx + ' ' + (yt + cap * .7) + ' ' + (cx - cw) + ' ' + (yt + cap) + 'Z', fill: 'url(#nv-nieve)' }, g);
            svg('ellipse', { cx: cx - w * .82, cy: yb - .6, rx: w * .2, ry: 1.5, fill: '#fff', opacity: '.92' }, g);
            svg('ellipse', { cx: cx + w * .82, cy: yb - .6, rx: w * .2, ry: 1.5, fill: '#fff', opacity: '.92' }, g);
            if (adornado) {
                [[-.45, .66], [.38, .5], [-.05, .9]].forEach(function (p, j) {
                    var lx = cx + p[0] * w, ly = yt + (yb - yt) * p[1], color = COLOR_LUZ[(i + j * 2) % COLOR_LUZ.length];
                    var l = svg('g', { 'class': 'nv-luz nv-l' + ((i * 3 + j) % 5 + 1) }, g);
                    svg('circle', { 'class': 'nv-halo', cx: lx, cy: ly, r: 4.4, fill: color, opacity: '.3' }, l);
                    svg('circle', { cx: lx, cy: ly, r: 1.8, fill: color }, l);
                });
            }
        }
        if (adornado) {
            var ey = base - alto - 1, estrella = '';
            for (var p = 0; p < 10; p++) {
                var ang = -Math.PI / 2 + p * Math.PI / 5, rr = p % 2 ? 3 : 6.6;
                estrella += (p ? 'L' : 'M') + (cx + Math.cos(ang) * rr).toFixed(1) + ' ' + (ey + Math.sin(ang) * rr).toFixed(1);
            }
            var lg = svg('g', { 'class': 'nv-luz nv-l3' }, g);
            svg('circle', { 'class': 'nv-halo', cx: cx, cy: ey, r: 10, fill: '#f4c95d', opacity: '.3' }, lg);
            svg('path', { d: estrella + 'Z', fill: '#d9a441', stroke: '#f7dea0', 'stroke-width': .7, 'stroke-linejoin': 'round' }, g);
        }
    }
    function construirPie() {
        var pie = document.querySelector('.footer');
        if (!pie) return;
        var cont = document.createElement('div');
        cont.className = 'nv-pie';
        cont.setAttribute('aria-hidden', 'true');
        var fondo = lienzoSvg('nv-pie__nieve', 1200, 34, '0 0 1200 34');
        fondo.setAttribute('preserveAspectRatio', 'none');
        svg('path', { d: perfilNieve(1200, 34, 18, 6, 2.5, 1.3), fill: '#d3e3f1' }, fondo);
        cont.appendChild(fondo);
        var pinos = lienzoSvg('nv-pie__pinos', 240, 75, '0 0 240 75');
        pino(pinos, 30, 73, 39, 32, false);
        pino(pinos, 81, 73, 66, 44, true);
        pino(pinos, 138, 73, 50, 35, false);
        pino(pinos, 186, 73, 36, 29, false);
        pino(pinos, 219, 73, 44, 30, false);
        cont.appendChild(pinos);
        var frente = lienzoSvg('nv-pie__frente', 1200, 26, '0 0 1200 26');
        frente.setAttribute('preserveAspectRatio', 'none');
        svg('path', { d: perfilNieve(1200, 26, 12, 3.6, 1.6, 4.1), fill: 'url(#nv-nieve)' }, frente);
        svg('path', { d: perfilNieve(1200, 26, 12, 3.6, 1.6, 4.1, true), fill: 'none', stroke: '#a9c8e4', 'stroke-width': 1.4, 'vector-effect': 'non-scaling-stroke', opacity: '.9' }, frente);
        cont.appendChild(frente);
        pie.insertBefore(cont, pie.firstChild);
    }

    // ---- Inicio: ramita de pino en la esquina de la foto, con tres esferas ------------------
    var ramaFoto = null;
    function construirHeroe() {
        var foto = document.querySelector('.home-hero__media');
        if (!foto) return;
        var movil = innerWidth < 760;
        if (ramaFoto && ramaFoto.movil === movil) return;
        if (ramaFoto) ramaFoto.el.remove();
        var R = movil ? 37 : 32;                      // radio de la esquina de la foto, en unidades del dibujo
        var W = 200, H = 120, ex = 188, ey = 12;      // la esquina superior derecha de la foto cae en (ex, ey)
        var s = lienzoSvg('nv-rama', movil ? 140 : W, movil ? 84 : H, '0 0 ' + W + ' ' + H);
        var cx = ex - R, cy = ey + R, pts = [];
        for (var x = 52; x < cx; x += 3) pts.push([x, ey + .5, 0, 1]);
        for (var a = -90; a <= 0; a += 6) {
            var r = a * Math.PI / 180;
            pts.push([cx + (R + .5) * Math.cos(r), cy + (R + .5) * Math.sin(r), 1, 0]);
        }
        for (var yy = cy + 3; yy < cy + 30; yy += 3) pts.push([ex + .5, yy, 0, 1]);
        var d = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('');
        svg('path', { d: d, fill: 'none', stroke: '#0f3a25', 'stroke-width': 5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, s);
        svg('path', { d: d, fill: 'none', stroke: '#1f6b45', 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, s);
        // agujas a ambos lados de la rama (hacia fuera de la foto y hacia dentro)
        var rnd = aleatorio(77), oscuras = '', claras = '';
        pts.forEach(function (p, i) {
            var t = pts[Math.min(pts.length - 1, i + 1)], u = pts[Math.max(0, i - 1)];
            var tx = t[0] - u[0], ty = t[1] - u[1], l = Math.sqrt(tx * tx + ty * ty) || 1;
            tx /= l; ty /= l;
            [-1, 1].forEach(function (lado) {
                var largo = 6 + rnd() * 6, nx = -ty * lado, ny = tx * lado;
                var trazo = 'M' + p[0].toFixed(1) + ' ' + p[1].toFixed(1) + 'l' + (nx * largo + tx * 3).toFixed(1) + ' ' + (ny * largo + ty * 3).toFixed(1);
                if (rnd() < .5) oscuras += trazo; else claras += trazo;
            });
        });
        svg('path', { d: oscuras, fill: 'none', stroke: '#14472e', 'stroke-width': 1.6, 'stroke-linecap': 'round' }, s);
        svg('path', { d: claras, fill: 'none', stroke: '#2a8458', 'stroke-width': 1.4, 'stroke-linecap': 'round' }, s);
        // esferas: cuelgan de la rama a distintas alturas
        esfera(s, 80, ey - 1, 14, 13, false, 'nv-b2');
        esfera(s, 120, ey - 1, 32, 17, true, 'nv-b1');
        esfera(s, 157, ey + 1, 17, 15, false, 'nv-b3');
        // lazo granate en la esquina
        var lx = cx + (R + .5) * Math.cos(-Math.PI / 4), ly = cy + (R + .5) * Math.sin(-Math.PI / 4);
        var lazo = svg('g', { 'class': 'nv-lazo' }, s);
        svg('path', { d: 'M' + lx + ' ' + ly + 'l-4 11l3-2.5l1.5 5Z', fill: '#7a1420' }, lazo);
        svg('path', { d: 'M' + lx + ' ' + ly + 'l5 10l-3-2l-3 4.5Z', fill: '#a3212f' }, lazo);
        svg('ellipse', { cx: lx - 7, cy: ly - 1.5, rx: 7.5, ry: 3.8, fill: '#a3212f', transform: 'rotate(-28 ' + (lx - 7) + ' ' + (ly - 1.5) + ')' }, lazo);
        svg('ellipse', { cx: lx + 7, cy: ly - 1.5, rx: 7.5, ry: 3.8, fill: '#8c1a28', transform: 'rotate(28 ' + (lx + 7) + ' ' + (ly - 1.5) + ')' }, lazo);
        svg('circle', { cx: lx, cy: ly, r: 3, fill: '#c23846' }, lazo);
        foto.appendChild(s);
        ramaFoto = { el: s, movil: movil };
    }

    // ---- Nieve (canvas) ---------------------------------------------------------------------
    var nieve = null;
    function crearNieve() {
        var cv = document.createElement('canvas');
        cv.className = 'nv-nieve';
        cv.setAttribute('aria-hidden', 'true');
        document.body.appendChild(cv);
        var ctx = cv.getContext('2d');
        if (!ctx) { cv.remove(); return null; }
        var MAX = 60;
        var X = new Float32Array(MAX), Y = new Float32Array(MAX), VY = new Float32Array(MAX), AMP = new Float32Array(MAX);
        var FASE = new Float32Array(MAX), FREC = new Float32Array(MAX), ROT = new Float32Array(MAX), VROT = new Float32Array(MAX);
        var ALFA = new Float32Array(MAX), TIPO = new Uint8Array(MAX);
        var DIAM = [2.6, 3.6, 4.8, 9, 12, 16];
        var dpr = Math.min(window.devicePixelRatio || 1, 2);
        var ancho = 0, alto = 0, cuantos = 0, raf = 0, ultimo = 0, corriendo = false;
        var sprites = [];

        // Disco azul hielo difuminado, sin contorno ni centro blanco
        function punto(d) {
            var px = Math.ceil(d * dpr) + 2, c = document.createElement('canvas');
            c.width = c.height = px;
            var x = c.getContext('2d'), m = px / 2;
            var g = x.createRadialGradient(m, m, 0, m, m, m);
            g.addColorStop(0, 'rgba(150,188,222,1)');
            g.addColorStop(.7, 'rgba(150,188,222,.95)');
            g.addColorStop(1, 'rgba(150,188,222,0)');
            x.fillStyle = g;
            x.beginPath(); x.arc(m, m, m, 0, 6.2832); x.fill();
            return c;
        }
        // Cristal de seis puntas: trazo fino y nítido, con un halo claro para leerse sobre fotos y carbón
        function cristal(d) {
            var px = Math.ceil(d * dpr) + 4, c = document.createElement('canvas');
            c.width = c.height = px;
            var x = c.getContext('2d'), m = px / 2, r = d * dpr / 2;
            x.lineCap = 'round';
            [['rgba(255,255,255,.55)', 2.6], ['#7aa6d0', 1.1]].forEach(function (e) {
                x.strokeStyle = e[0]; x.lineWidth = e[1] * dpr;
                x.beginPath();
                for (var i = 0; i < 6; i++) {
                    var a = i * Math.PI / 3, ca = Math.cos(a), sa = Math.sin(a);
                    x.moveTo(m, m); x.lineTo(m + ca * r, m + sa * r);
                    var bx = m + ca * r * .6, by = m + sa * r * .6;
                    [-1, 1].forEach(function (lado) {
                        var b = a + lado * Math.PI / 4.2;
                        x.moveTo(bx, by); x.lineTo(bx + Math.cos(b) * r * .36, by + Math.sin(b) * r * .36);
                    });
                }
                x.stroke();
            });
            return c;
        }
                DIAM.forEach(function (d, i) { sprites.push(i < 3 ? punto(d) : cristal(d)); });

        // Tres profundidades por forma: lejos (pequeño, lento, tenue), medio y cerca (grande, rápido, nítido)
        function reiniciar(i, inicial) {
            var r = Math.random(), prof = Math.random() < .3 ? 0 : Math.random() < .6 ? 1 : 2;
            var cris = r < .4, tipo = cris ? 3 + prof : prof;
            TIPO[i] = tipo;
            X[i] = Math.random() * ancho;
            Y[i] = inicial ? Math.random() * alto : -20 - Math.random() * 40;
            VY[i] = (cris ? 12 + prof * 8 : 16 + prof * 11) + Math.random() * 8;
            AMP[i] = 8 + Math.random() * 14;
            FASE[i] = Math.random() * 6.28;
            FREC[i] = .45 + Math.random() * .6;
            ROT[i] = Math.random() * 6.28;
            VROT[i] = (Math.random() < .5 ? -1 : 1) * (.15 + Math.random() * .25);
            ALFA[i] = (cris ? .75 : .68) + prof * (cris ? .12 : .15);
        }
        function medir() {
            var w = innerWidth, h = innerHeight;
            if (w === ancho && h <= alto) return;
            ancho = w; alto = h;
            cv.width = Math.round(ancho * dpr); cv.height = Math.round(alto * dpr);
            var n = ancho < 760 ? 23 : 54;
            for (var i = cuantos; i < n; i++) reiniciar(i, true);
            cuantos = n;
        }
        function fotograma(t) {
            raf = requestAnimationFrame(fotograma);
            if (t - ultimo < 27) return;
            var dt = Math.min(t - ultimo, 50) / 1000;
            ultimo = t;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.clearRect(0, 0, ancho, alto);
            for (var i = 0; i < cuantos; i++) {
                Y[i] += VY[i] * dt;
                FASE[i] += FREC[i] * dt;
                if (Y[i] > alto + 14) reiniciar(i, false);
                var x = X[i] + Math.sin(FASE[i]) * AMP[i];
                // más tenue en la franja central, donde está la lectura
                var c = Math.abs(x / ancho - .5) * 2;
                ctx.globalAlpha = ALFA[i] * (c > .55 ? 1 : .55 + .45 * c / .55);
                var d = DIAM[TIPO[i]], sp = sprites[TIPO[i]];
                if (TIPO[i] >= 3) {
                    ROT[i] += VROT[i] * dt;
                    var co = Math.cos(ROT[i]) * dpr, si = Math.sin(ROT[i]) * dpr;
                    ctx.setTransform(co, si, -si, co, x * dpr, Y[i] * dpr);
                    ctx.drawImage(sp, -d / 2 - 2 / dpr, -d / 2 - 2 / dpr, sp.width / dpr, sp.height / dpr);
                    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
                } else {
                    ctx.drawImage(sp, x - sp.width / dpr / 2, Y[i] - sp.height / dpr / 2, sp.width / dpr, sp.height / dpr);
                }
            }
            ctx.globalAlpha = 1;
        }
        medir();
        return {
            iniciar: function () {
                if (corriendo) return;
                corriendo = true; cv.hidden = false; ultimo = performance.now();
                raf = requestAnimationFrame(fotograma);
            },
            parar: function () {
                corriendo = false; cancelAnimationFrame(raf);
                ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); cv.hidden = true;
            },
            medir: medir
        };
    }

    // ---- Pausa, movimiento reducido y arranque ----------------------------------------------
    var boton = null, pausado = false;
    var reducido = window.matchMedia('(prefers-reduced-motion: reduce)');
    try { pausado = localStorage.getItem(CLAVE) === '1'; } catch (e) { /* almacenamiento bloqueado */ }

    function aplicar() {
        var quieto = pausado || reducido.matches;
        raiz.classList.toggle('nv-quieto', quieto);
        if (boton) {
            boton.hidden = reducido.matches;
            boton.textContent = pausado ? 'Activar nieve y luces' : 'Pausar nieve y luces';
        }
        if (quieto || document.hidden) { if (nieve) nieve.parar(); return; }
        if (!nieve) nieve = crearNieve();
        if (nieve) nieve.iniciar();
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
    function iniciar() {
        definiciones();
        construirGuirnalda();
        construirPie();
        construirHeroe();
        construirBoton();
        aplicar();
        var espera = 0;
        addEventListener('resize', function () {
            clearTimeout(espera);
            espera = setTimeout(function () { construirGuirnalda(); construirHeroe(); if (nieve) nieve.medir(); }, 150);
        });
        document.addEventListener('visibilitychange', aplicar);
        if (reducido.addEventListener) reducido.addEventListener('change', aplicar);
        else if (reducido.addListener) reducido.addListener(aplicar);
    }
})();
