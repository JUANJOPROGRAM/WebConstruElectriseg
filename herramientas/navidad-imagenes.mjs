// Genera los WebP con transparencia de la temporada navideña en Resource/images/navidad/.
// Dibuja SVG propios y los rasteriza con Chrome (a 2x). Uso: node herramientas/navidad-imagenes.mjs
// Otro Chrome: CHROME="ruta/chrome.exe" node herramientas/navidad-imagenes.mjs
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const SALIDA = 'Resource/images/navidad';
const f = n => +n.toFixed(1);

function aleatorio(semilla) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DEFS = `<defs>
<radialGradient id="oro" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#f7dea0"/><stop offset=".5" stop-color="#d9a441"/><stop offset="1" stop-color="#8f6218"/></radialGradient>
<radialGradient id="gra" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#d4646f"/><stop offset=".5" stop-color="#a3212f"/><stop offset="1" stop-color="#5c0e1a"/></radialGradient>
<linearGradient id="nie" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#dce8f3"/></linearGradient>
<radialGradient id="luz"><stop offset=".3" stop-color="#ffc861" stop-opacity=".6"/><stop offset="1" stop-color="#ffc861" stop-opacity="0"/></radialGradient>
<filter id="sombra" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="0" stdDeviation="1.5" flood-color="#5f93c6" flood-opacity=".85"/></filter>
</defs>`;
const COLORES = ['#f4c95d', '#58b583', '#b8303f', '#ffe3a1', '#b8303f', '#58b583'];

// Esfera con hilo: (x, y) es el punto de donde cuelga
function esfera(x, y, tallo, r, oro) {
  const cy = y + tallo + 2.4 + r;
  return `<line x1="${x}" y1="${y}" x2="${x}" y2="${y + tallo}" stroke="${oro ? '#a47a28' : '#7a5a24'}" stroke-width=".9"/>`
    + `<rect x="${x - 2}" y="${y + tallo - 1}" width="4" height="3.4" rx=".8" fill="#d9a441"/>`
    + `<circle cx="${x}" cy="${cy}" r="${r}" fill="url(#${oro ? 'oro' : 'gra'})"/>`
    + `<ellipse cx="${f(x - r * .35)}" cy="${f(cy - r * .4)}" rx="${f(r * .28)}" ry="${f(r * .18)}" fill="#fff" opacity=".55" transform="rotate(-30 ${f(x - r * .35)} ${f(cy - r * .4)})"/>`;
}
function lazo(x, y, k = 1) {
  const l = (dx, ang, col) => `<ellipse cx="${f(x + dx * k)}" cy="${f(y - 1.5 * k)}" rx="${f(7.5 * k)}" ry="${f(3.8 * k)}" fill="${col}" transform="rotate(${ang} ${f(x + dx * k)} ${f(y - 1.5 * k)})"/>`;
  return `<path d="M${x} ${y}l${-4 * k} ${11 * k}l${3 * k}${-2.5 * k}l${1.5 * k} ${5 * k}Z" fill="#7a1420"/><path d="M${x} ${y}l${5 * k} ${10 * k}l${-3 * k}${-2 * k}l${-3 * k} ${4.5 * k}Z" fill="#a3212f"/>`
    + l(-7, -28, '#a3212f') + l(7, 28, '#8c1a28') + `<circle cx="${x}" cy="${y}" r="${f(3 * k)}" fill="#c23846"/>`;
}
// Agujas de pino a lo largo de una polilinea [[x, y], ...]; lado: -1, 1 o ambos
function agujas(pts, rnd, { largo, grueso, paso = 1 }) {
  const t = [['', '#14472e'], ['', '#1f6b45'], ['', '#2a8458']];
  pts.forEach((p, i) => {
    if (i % paso) return;
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let tx = b[0] - a[0], ty = b[1] - a[1];
    const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
    for (const lado of [-1, 1]) for (let j = 0; j < 2; j++) {
      const L = largo * (.55 + rnd() * .6), ang = (.25 + rnd() * .75) * lado;
      const nx = -ty * lado, ny = tx * lado;
      const dx = nx * Math.cos(ang) * L + tx * Math.sin(ang) * L * .9, dy = ny * Math.cos(ang) * L + ty * Math.sin(ang) * L * .9;
      t[Math.floor(rnd() * 3)][0] += `M${f(p[0])} ${f(p[1])}l${f(dx)} ${f(dy)}`;
    }
  });
  return t.map(([d, c]) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${grueso}" stroke-linecap="round"/>`).join('');
}
function ramaTrazo(d, g) {
  return `<path d="${d}" fill="none" stroke="#0f3a25" stroke-width="${f(g * 1.3)}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#1f6b45" stroke-width="${g}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

// ---- Guirnalda: un arco entre dos uniones; el CSS lo repite 4 veces a lo ancho --------------
function arco(W, H, { bombillas }) {
  const s = H / 52, y0 = 3 * s, sag = 25 * s, g = 6.5 * s, rnd = aleatorio(W * 7 + H);
  const y = x => y0 + sag * Math.pow(Math.sin(Math.PI * x / W), .85);
  const pts = [];
  for (let x = 0; x <= W; x += 2 * s) pts.push([x, y(x)]);
  let out = ramaTrazo(pts.map((p, i) => (i ? 'L' : 'M') + f(p[0]) + ' ' + f(p[1])).join(''), g);
  out += agujas(pts, rnd, { largo: 13 * s, grueso: f(2.3 * s), paso: 1 });
  for (let i = 0; i < bombillas; i++) {
    const u = (i + 1) / (bombillas + 1), bx = u * W, by = y(bx) + g * .3, c = COLORES[(i * 2) % COLORES.length];
    out += `<circle cx="${f(bx)}" cy="${f(by + 11 * s)}" r="${f(10.5 * s)}" fill="url(#luz)"/>`
      + `<line x1="${f(bx)}" y1="${f(by)}" x2="${f(bx)}" y2="${f(by + 3.5 * s)}" stroke="#0f3a25" stroke-width="${f(1.4 * s)}"/>`
      + `<rect x="${f(bx - 2.2 * s)}" y="${f(by + 3 * s)}" width="${f(4.4 * s)}" height="${f(3.6 * s)}" rx="${f(s)}" fill="#3a3f44"/>`
      + `<ellipse cx="${f(bx)}" cy="${f(by + 11 * s)}" rx="${f(4.4 * s)}" ry="${f(6 * s)}" fill="${c}"/>`
      + `<ellipse cx="${f(bx - 1.5 * s)}" cy="${f(by + 8.8 * s)}" rx="${f(1.3 * s)}" ry="${f(2.1 * s)}" fill="#fff" opacity=".7"/>`;
  }
  // En cada unión (los dos bordes del arco; juntos forman una sola) hay un lazo con una esfera colgando
  for (const x of [0, W]) out += lazo(x, y0 + 1 * s, s * .95) + esfera(x, y0 + 8 * s, 3 * s, 8 * s, true);
  return { w: W, h: H, svg: out };
}

// ---- Pinos del pie, asentados en el borde del footer ---------------------------------------
function pino(cx, base, alto, ancho, adornado) {
  const util = alto - 4, desde = [0, .27, .5];
  let o = `<rect x="${cx - 2.5}" y="${base - 6}" width="5" height="7" fill="#4a3426"/>`, luces = '', estrella = '';
  for (let i = 0; i < 3; i++) {
    const yb = base - 4 - util * desde[i], yt = yb - util * .5 - 1, w = ancho * (1 - i * .28) / 2;
    o += `<path d="M${cx} ${f(yt)}L${f(cx + w)} ${f(yb)}L${f(cx - w)} ${f(yb)}Z" fill="#1f6b45"/><path d="M${cx} ${f(yt)}L${f(cx + w)} ${f(yb)}L${cx} ${f(yb)}Z" fill="#14472e"/>`;
    const cap = (yb - yt) * .42, cw = w * .44;
    o += `<path d="M${cx} ${f(yt)}L${f(cx + cw)} ${f(yt + cap)}Q${cx} ${f(yt + cap * .7)} ${f(cx - cw)} ${f(yt + cap)}Z" fill="url(#nie)"/>`
      + `<ellipse cx="${f(cx - w * .82)}" cy="${f(yb - .6)}" rx="${f(w * .2)}" ry="1.5" fill="#fff" opacity=".92"/><ellipse cx="${f(cx + w * .82)}" cy="${f(yb - .6)}" rx="${f(w * .2)}" ry="1.5" fill="#fff" opacity=".92"/>`;
    if (adornado) [[-.45, .66], [.38, .5], [-.05, .9]].forEach((p, j) => {
      const lx = cx + p[0] * w, ly = yt + (yb - yt) * p[1], c = COLORES[(i + j * 2) % COLORES.length];
      luces += `<circle cx="${f(lx)}" cy="${f(ly)}" r="4.4" fill="${c}" opacity=".3"/><circle cx="${f(lx)}" cy="${f(ly)}" r="1.8" fill="${c}"/>`;
    });
  }
  if (adornado) {
    const ey = base - alto - 1;
    let d = '';
    for (let p = 0; p < 10; p++) {
      const ang = -Math.PI / 2 + p * Math.PI / 5, rr = p % 2 ? 3 : 6.6;
      d += (p ? 'L' : 'M') + f(cx + Math.cos(ang) * rr) + ' ' + f(ey + Math.sin(ang) * rr);
    }
    estrella = `<circle cx="${cx}" cy="${f(ey)}" r="10" fill="#f4c95d" opacity=".3"/><path d="${d}Z" fill="#d9a441" stroke="#f7dea0" stroke-width=".7" stroke-linejoin="round"/>`;
  }
  return o + luces + estrella;
}
function pinos() {
  return { w: 240, h: 75, svg: pino(30, 74, 39, 32) + pino(81, 74, 66, 44, true) + pino(138, 74, 50, 35) + pino(186, 74, 36, 29) + pino(219, 74, 44, 30) };
}

// ---- Rama de pino en la esquina superior derecha de la foto de Inicio ----------------------
function rama(R) {
  const W = 200, H = 120, ex = 188, ey = 12, cx = ex - R, cy = ey + R, rnd = aleatorio(77), pts = [];
  for (let x = 52; x < cx; x += 2) pts.push([x, ey + .5]);
  for (let a = -90; a <= 0; a += 4) { const r = a * Math.PI / 180; pts.push([cx + (R + .5) * Math.cos(r), cy + (R + .5) * Math.sin(r)]); }
  for (let yy = cy + 3; yy < cy + 30; yy += 2) pts.push([ex + .5, yy]);
  let o = ramaTrazo(pts.map((p, i) => (i ? 'L' : 'M') + f(p[0]) + ' ' + f(p[1])).join(''), 3.4);
  o += agujas(pts, rnd, { largo: 9, grueso: 1.6 });
  o += esfera(80, ey - 1, 14, 13, false) + esfera(120, ey - 1, 32, 17, true) + esfera(157, ey + 1, 17, 15, false);
  o += lazo(f(cx + (R + .5) * Math.cos(-Math.PI / 4)), f(cy + (R + .5) * Math.sin(-Math.PI / 4)));
  return { w: W, h: H, svg: o };
}

// ---- Nieve: un copo suelto de cada tipo; el JS coloca unos pocos y el CSS los hace caer --------
const sombraCopo = 'filter="url(#sombra)"';
function disco(x, y, r) { return `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" ${sombraCopo}/>`; }
function cristal(x, y, L) {
  let d = '';
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3, c = Math.cos(a), s = Math.sin(a);
    d += `M${f(x)} ${f(y)}l${f(c * L)} ${f(s * L)}`;
    for (const l of [-1, 1]) { const b = a + l * Math.PI / 4.2; d += `M${f(x + c * L * .6)} ${f(y + s * L * .6)}l${f(Math.cos(b) * L * .34)} ${f(Math.sin(b) * L * .34)}`; }
  }
  return `<path d="${d}" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" ${sombraCopo}/>`;
}
// escala: píxeles por unidad del dibujo
const ARCHIVOS = {
  'guirnalda-movil': [arco(110, 34, { bombillas: 3 }), 3],
  'guirnalda-tablet': [arco(230, 42, { bombillas: 4 }), 2.5],
  'guirnalda-escritorio': [arco(400, 52, { bombillas: 5 }), 2],
  'guirnalda-ancho': [arco(580, 52, { bombillas: 6 }), 2],
  'pinos': [pinos(), 2],
  'rama-foto': [rama(32), 2],
  'rama-foto-movil': [rama(37), 1.4],
  'copo-cristal': [{ w: 36, h: 36, svg: cristal(18, 18, 12) }, 2],
  'copo-suave': [{ w: 20, h: 20, svg: disco(10, 10, 4.5) }, 2],
};

async function rasterizar() {
  const dir = mkdtempSync(join(tmpdir(), 'nv-'));
  const puerto = 9400 + Math.floor(Math.random() * 400);
  const ch = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${puerto}`, `--user-data-dir=${dir}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
  const esperar = ms => new Promise(r => setTimeout(r, ms));
  try {
    let pagina;
    for (let i = 0; i < 60 && !pagina; i++) {
      await esperar(250);
      try { pagina = (await (await fetch(`http://127.0.0.1:${puerto}/json`)).json()).find(x => x.type === 'page'); } catch { /* arrancando */ }
    }
    const ws = new WebSocket(pagina.webSocketDebuggerUrl);
    await new Promise(r => (ws.onopen = r));
    let id = 0; const esp = {};
    ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) esp[d.id]?.(d); };
    const evaluar = expression => new Promise(r => { esp[++id] = r; ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } })); });
    const res = {};
    for (const [nombre, [{ w, h, svg }, escala]] of Object.entries(ARCHIVOS)) {
      const doc = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${DEFS}${svg}</svg>`;
      const r = await evaluar(`new Promise(ok=>{const i=new Image();i.onload=()=>{const c=document.createElement('canvas');c.width=Math.round(${w * escala});c.height=Math.round(${h * escala});c.getContext('2d').drawImage(i,0,0,c.width,c.height);ok(c.toDataURL('image/webp',.86))};i.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(${JSON.stringify(doc)})})`);
      res[nombre] = Buffer.from(r.result.result.value.split(',')[1], 'base64');
    }
    ws.close();
    return res;
  } finally { ch.kill(); await esperar(300); try { rmSync(dir, { recursive: true, force: true }); } catch { /* perfil en uso */ } }
}

if (!existsSync(CHROME)) throw new Error(`No encuentro Chrome en ${CHROME}; indica la ruta con CHROME=...`);
mkdirSync(SALIDA, { recursive: true });
for (const [nombre, datos] of Object.entries(await rasterizar())) {
  writeFileSync(join(SALIDA, `${nombre}.webp`), datos);
  console.log(`${nombre}.webp ${(datos.length / 1024).toFixed(1)} KB`);
}
