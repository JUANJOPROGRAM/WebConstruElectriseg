// Genera Code/html/servicio/{slug}.html a partir de herramientas/servicios.json.
// Las fotos (portada, galería), el resumen y el título del mensaje de WhatsApp salen de las
// tarjetas de Code/html/servicios.html, para no duplicarlos. Uso: node herramientas/paginas-servicio.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const DOMINIO = 'https://construelectriseg.pages.dev';
const TEL = '51951710212';
const servicios = JSON.parse(readFileSync('herramientas/servicios.json', 'utf8'));
const catalogo = readFileSync('Code/html/servicios.html', 'utf8');

const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const desescapar = t => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const attr = (etiqueta, nombre) => {
  const m = etiqueta.match(new RegExp(`\\s${nombre}="([^"]*)"`));
  return m ? desescapar(m[1]) : '';
};
// Las rutas de servicios.html parten de Code/html/; las páginas de servicio están una carpeta más adentro
const ruta = r => (r.startsWith('../') ? `../${r}` : r);

// ---- Datos de las tarjetas ------------------------------------------------------------------
function tarjeta(slug) {
  const m = catalogo.match(new RegExp(`<article class="sv-card" id="${slug}"[\\s\\S]*?</article>`));
  if (!m) throw new Error(`No hay tarjeta para ${slug} en servicios.html`);
  const bloque = m[0];
  const img = bloque.match(/<div class="sv-card__media">\s*(<img[^>]*>)/)?.[1];
  const resumen = bloque.match(/<p class="sv-card__text">([\s\S]*?)<\/p>/)?.[1];
  if (!img || !resumen) throw new Error(`Tarjeta incompleta: ${slug}`);
  const foco = v => (v.match(/--foco:([^;"]+)/)?.[1] || '').trim();
  const fotos = [...bloque.matchAll(/<li data-src="[^"]*"[^>]*><\/li>/g)].map(([li]) => ({
    src: ruta(attr(li, 'data-src')), w: attr(li, 'data-w'), h: attr(li, 'data-h'), foco: attr(li, 'data-foco'),
  }));
  const et = bloque.match(/<span class="sv-badge"><svg[^>]*><use href="#([^"]+)"\/><\/svg>([^<]+)<\/span>/);
  if (!et) throw new Error(`Tarjeta sin etiqueta: ${slug}`);
  return {
    servicio: attr(bloque.match(/<article[^>]*>/)[0], 'data-servicio'),
    etiqueta: { icono: et[1], texto: desescapar(et[2].trim()) },
    resumen: desescapar(resumen.trim()),
    portada: { src: ruta(attr(img, 'src')), w: attr(img, 'width'), h: attr(img, 'height'), foco: foco(attr(img, 'style')) },
    fotos,
  };
}

// ---- Piezas ---------------------------------------------------------------------------------
// Mismo mensaje que mensajeCotizacion() en Code/js/servicios.js
const enlaceWhatsApp = (s, t) => `https://wa.me/${TEL}?text=` + encodeURIComponent([
  'Hola, ConstruElectriseg. Quisiera cotizar este servicio:', '', `*${t.servicio}*`, t.resumen, '',
  `${DOMINIO}/servicio/${s.slug}`, '', 'Nombre:', 'Ciudad o distrito:', 'Detalle de lo que necesito:',
].join('\n'));

const iconoWsp = '<svg class="sv-icon sv-icon--lleno" width="20" height="20" viewBox="0 0 448 512" aria-hidden="true" focusable="false"><use href="#sv-i-wsp"/></svg>';
const iconoFlecha = '<svg class="sv-icon" aria-hidden="true" focusable="false"><use href="#sv-i-flecha"/></svg>';
const botonWsp = (href, verde = false) => `<a class="btn-primary sv-p-cta${verde ? ' sv-p-cta--wsp' : ''}" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${iconoWsp}<span>Cotizar por WhatsApp</span></a>`;
const etiqueta = e => `<span class="sv-badge"><svg class="sv-icon" aria-hidden="true" focusable="false"><use href="#${e.icono}"/></svg>${esc(e.texto)}</span>`;

const jsonLd = datos => JSON.stringify(datos, null, 2).replace(/</g, '\\u003c').split('\n').map(l => `    ${l}`).join('\n');

const lista = (clase, items) =>
  `<ul class="${clase}">\n${items.map(i => `                    <li>${clase === 'sv-p-check' ? '<svg class="sv-icon" aria-hidden="true" focusable="false"><use href="#sv-i-check"/></svg>' : ''}<span>${esc(i)}</span></li>`).join('\n')}\n                </ul>`;

const pie = `    <footer class="footer">
        <div class="footer-content container">
            <div class="footer-col footer-brand">
                <h3>CONSTRU<span class="text-red">ELECTRISEG</span></h3>
                <p>Soluciones integrales de ingeniería, electricidad y construcción con los más altos estándares de calidad y seguridad.</p>
            </div>
            <div class="footer-col">
                <h4>Empresa</h4>
                <a href="../home.html">Home</a>
                <a href="../home.html#Quienes">Quiénes Somos</a>
            </div>
            <div class="footer-col">
                <h4>Servicios</h4>
                <a href="redes-electricas.html">Redes eléctricas</a>
                <a href="mantenimiento-tableros.html">Mantenimiento de tableros</a>
                <a href="tableros-automatizacion.html">Automatización industrial</a>
                <a href="cableado-estructurado.html">Cableado estructurado</a>
                <a href="camaras-videovigilancia.html">Cámaras de videovigilancia</a>
                <a href="observaciones-indeci.html">Observaciones de INDECI</a>
                <a href="acondicionamiento-oficinas.html">Acondicionamiento de oficinas</a>
                <a href="mantenimiento-pintura.html">Mantenimiento y pintura</a>
            </div>
            <div class="footer-col">
                <h4>Contacto</h4>
                <p>Psj Bellavista # 105 lot. Los incas cajamarca</p>
                <p>construelectriseg.eirl01@gmail.com</p>
                <p>+51 951 710 212</p>
            </div>
        </div>
        <div class="footer-bottom">
            <p>© 2026 ConstruElectriseg E.I.R.L. Todos los derechos reservados.</p>
        </div>
    </footer>`;

// Sprite: los trazos de los iconos son los mismos que usa servicios.html
// El icono de aviso (sv-i-info) no existe en servicios.html: se dibuja aquí con el mismo trazo.
const simboloInfo = '<symbol id="sv-i-info" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.01"/></symbol>';
const sprite = ids => {
  const simbolos = [...new Set(['sv-i-flecha', 'sv-i-check', 'sv-i-wsp', 'sv-i-izq', 'sv-i-der', 'sv-i-cerrar', ...ids])]
    .map(id => catalogo.match(new RegExp(`<symbol id="${id}"[\\s\\S]*?</symbol>`))[0]);
  simbolos.push(simboloInfo);
  return `        <svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">
            <defs>
${simbolos.map(s => `                ${s}`).join('\n')}
            </defs>
        </svg>`;
};

// ---- Página ---------------------------------------------------------------------------------
function pagina(s, indice) {
  const t = tarjeta(s.slug);
  const url = `${DOMINIO}/servicio/${s.slug}`;
  const imagen = `${DOMINIO}/imagenes/compartir/${s.slug}.jpg`;
  const wa = enlaceWhatsApp(s, t);
  const otros = s.relacionados.map(r => {
    const o = servicios.find(x => x.slug === r);
    if (!o) throw new Error(`Relacionado desconocido: ${r}`);
    return o;
  });
  const empresa = { '@type': 'Electrician', '@id': `${DOMINIO}/#empresa`, name: 'ConstruElectriseg', telephone: '+51951710212', url: `${DOMINIO}/` };
  const datos = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        '@id': `${url}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Inicio', item: `${DOMINIO}/` },
          { '@type': 'ListItem', position: 2, name: 'Servicios', item: `${DOMINIO}/servicios` },
          { '@type': 'ListItem', position: 3, name: s.corto, item: url },
        ],
      },
      { '@type': 'Service', '@id': `${url}#servicio`, name: s.corto, description: s.descripcion, url, image: imagen, areaServed: 'Cajamarca', provider: empresa },
    ],
  };

  const seccion = (id, h2, cuerpo, { oscura = false } = {}) => `        <section class="sv-p-seccion${oscura ? ' sv-p-seccion--oscura' : ''}" aria-labelledby="${id}">
            <div class="container sv-p-fila" data-reveal="sube">
                <h2 class="sv-p-h2" id="${id}">${esc(h2)}</h2>
                <div class="sv-p-texto">
                ${cuerpo}
                </div>
            </div>
        </section>`;

  const incluye = `        <section class="sv-p-seccion sv-p-seccion--incluye" aria-labelledby="sv-p-incluye">
            <div class="container" data-reveal="sube">
                <div class="sv-p-bloque">
                    <h2 class="sv-p-h2" id="sv-p-incluye">Qué incluye</h2>
                    ${lista('sv-p-check', s.alcances)}
                </div>
            </div>
        </section>`;
  const bloques = s.secciones.map((sec, i) => {
    let cuerpo = (sec.parrafos || []).map(p => `<p>${esc(p)}</p>`).join('\n                ');
    if (sec.lista) cuerpo += `\n                ${lista('sv-p-puntos', sec.lista)}`;
    if (sec.nota) cuerpo += `\n                <p class="sv-p-nota"><svg class="sv-icon" aria-hidden="true" focusable="false"><use href="#sv-i-info"/></svg><span>${esc(sec.nota)}</span></p>`;
    return seccion(`sv-p-s${i + 1}`, sec.h2, cuerpo.trim());
  });

  const galeria = `        <section class="sv-p-seccion sv-p-seccion--galeria" id="fotos" aria-labelledby="sv-p-galeria">
            <div class="container" data-reveal="sube">
                <h2 class="sv-p-h2" id="sv-p-galeria">Fotografías de trabajos</h2>
                <ul class="sv-p-mosaico sv-p-mosaico--n${t.fotos.length}">
${t.fotos.map((f, i) => `                    <li><a class="sv-p-foto" href="${esc(f.src)}" aria-haspopup="dialog" aria-label="Ampliar fotografía ${i + 1} de ${t.fotos.length}"><img src="${esc(f.src)}" alt="${esc(`${s.corto}: fotografía ${i + 1} de trabajos de ConstruElectriseg`)}" width="${f.w}" height="${f.h}" loading="lazy" decoding="async"${f.foco ? ` style="--foco:${esc(f.foco)}"` : ''}></a></li>`).join('\n')}
                </ul>
            </div>
        </section>`;

  const cotizar = seccion('sv-p-cotizar', 'Qué enviarnos para cotizar', `${lista('sv-p-puntos', s.cotizar)}
                <div class="sv-p-acciones">
                    ${botonWsp(wa, true)}
                    <a class="sv-p-enlace" href="../home.html#contacto">O escríbenos por el formulario</a>
                </div>`, { oscura: true });

  const tarjetasOtros = otros.map(o => {
    const to = tarjeta(o.slug);
    return `                    <li>
                        <article class="sv-card sv-p-card">
                            <div class="sv-card__media">
                                <img src="${esc(to.portada.src)}" alt="" width="${to.portada.w}" height="${to.portada.h}" loading="lazy" decoding="async"${to.portada.foco ? ` style="--foco:${esc(to.portada.foco)}"` : ''}>
                            </div>
                            <div class="sv-card__body">
                                ${etiqueta(to.etiqueta)}
                                <h3 class="sv-card__title"><a class="sv-card__enlace" href="${o.slug}.html">${esc(to.servicio)}</a></h3>
                            </div>
                        </article>
                    </li>`;
  }).join('\n');
  const otrosServicios = `        <section class="sv-p-seccion" aria-labelledby="sv-p-otros">
            <div class="container" data-reveal="sube">
                <h2 class="sv-p-h2" id="sv-p-otros">Otros servicios</h2>
                <ul class="sv-p-otros">
${tarjetasOtros}
                    <li>
                        <a class="sv-p-todos" href="../servicios.html"><span>Ver todos los servicios</span>${iconoFlecha}</a>
                    </li>
                </ul>
            </div>
        </section>`;

  // Miniaturas de la portada: otras fotos del mismo servicio (no la de portada), como máximo tres
  const extras = t.fotos.filter(f => f.src !== t.portada.src).slice(0, 3);
  const hoja = extras.length ? `
                    <ul class="sv-p-hero__hoja" aria-label="Más fotografías del servicio">
${extras.map((f, i) => `                        <li><a href="#fotos" aria-label="Ver la fotografía ${i + 1} de ${extras.length} en la galería de trabajos"><img src="${esc(f.src)}" alt="" width="${f.w}" height="${f.h}" loading="lazy" decoding="async"${f.foco ? ` style="--foco:${esc(f.foco)}"` : ''}></a></li>`).join('\n')}
                    </ul>` : '';
  // La banda es muy ancha: una foto vertical (o casi cuadrada) perdería más de la mitad. Esas se muestran
  // completas, con la misma imagen desenfocada rellenando los costados.
  const vertical = t.portada.w / t.portada.h < 1.2;
  const fondo = vertical ? `<img class="sv-p-hero__fondo" src="${esc(t.portada.src)}" alt="" aria-hidden="true" width="${t.portada.w}" height="${t.portada.h}" decoding="async">
                        ` : '';
  const hero = `        <section class="sv-p-hero" aria-labelledby="sv-p-titulo">
            <div class="container">
                <div class="sv-p-hero__top">
                    <nav class="sv-breadcrumb" aria-label="Ruta de navegación">
                        <ol>
                            <li><a href="../home.html">Inicio</a></li>
                            <li><a href="../servicios.html">Servicios</a></li>
                            <li><span aria-current="page">${esc(s.corto)}</span></li>
                        </ol>
                    </nav>
                    ${etiqueta(t.etiqueta)}
                </div>
                <div class="sv-p-hero__grid">
                    <h1 id="sv-p-titulo">${esc(s.titulo)}</h1>
                    <div class="sv-p-hero__lado">
                        <p>${esc(s.entrada)}</p>
                        ${botonWsp(wa, true)}
                    </div>
                </div>
                <div class="sv-p-hero__foto">
                    <figure class="sv-p-hero__banda${vertical ? ' sv-p-hero__banda--vertical' : ''}">
                        ${fondo}<img src="${esc(t.portada.src)}" alt="${esc(`${s.corto}: trabajo de ConstruElectriseg`)}" width="${t.portada.w}" height="${t.portada.h}" fetchpriority="high" decoding="async"${t.portada.foco ? ` style="--foco:${esc(t.portada.foco)}"` : ''}>
                    </figure>${hoja}
                </div>
            </div>
        </section>`;
  const iconos = [t.etiqueta.icono, ...otros.map(o => tarjeta(o.slug).etiqueta.icono)];

  return `<!DOCTYPE html>
<!-- Página generada por herramientas/paginas-servicio.mjs a partir de herramientas/servicios.json y de las tarjetas de servicios.html. No editar a mano: cambia el origen y vuelve a ejecutar el generador. -->
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <!-- Fundido entre páginas: va aquí y no en la hoja de estilos porque el navegador lo decide antes de que esta llegue -->
    <style>@view-transition{navigation:auto}@media(prefers-reduced-motion:reduce){@view-transition{navigation:none}}</style>
    <title>${esc(s.titulo)}</title>
    <link rel="canonical" href="${url}">
    <link rel="icon" href="../../../Resource/images/logo/icono.svg" type="image/svg+xml">
    <link rel="icon" href="../../../Resource/images/logo/icono-96.png" type="image/png" sizes="96x96">
    <link rel="apple-touch-icon" href="../../../Resource/images/logo/icono-180.png">
    <meta name="description" content="${esc(s.descripcion)}">
    <meta property="og:type" content="website">
    <meta property="og:locale" content="es_PE">
    <meta property="og:site_name" content="ConstruElectriseg E.I.R.L.">
    <meta property="og:title" content="${esc(s.titulo)}">
    <meta property="og:description" content="${esc(s.descripcion)}">
    <meta property="og:url" content="${url}">
    <meta property="og:image" content="${imagen}">
    <meta property="og:image:type" content="image/jpeg">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="${esc(s.titulo)}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${esc(s.titulo)}">
    <meta name="twitter:description" content="${esc(s.descripcion)}">
    <meta name="twitter:image" content="${imagen}">
    <script type="application/ld+json">
${jsonLd(datos)}
    </script>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Onest:wght@400;500;600;700&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="../../css/registro.css">
    <link rel="stylesheet" href="../../css/servicios.css">
</head>
<body class="sv-p">

    <header class="navbar">
        <div class="nav-container container">
            <a href="../home.html" class="logo" aria-label="ConstruElectriseg, inicio">CONSTRU<span>ELECTRISEG</span></a>

            <button class="hamburger" id="hamburger" aria-label="Abrir menú" aria-controls="nav-links" aria-expanded="false">
                <span></span>
                <span></span>
                <span></span>
            </button>

            <nav class="nav-links" id="nav-links">
                <a href="../home.html">Home</a>
                <a href="../servicios.html" class="active" aria-current="true">Servicios</a>
                <a href="../home.html#contacto" class="btn-contacto">Contáctanos</a>
            </nav>
        </div>
    </header>

    <main>
${sprite(iconos)}

${[hero, incluye, ...bloques, galeria, cotizar, otrosServicios].join('\n\n')}
    </main>

${pie}

    <script src="../../js/navbar.js"></script>
    <script src="../../js/scroll-reveal.js"></script>
    <script src="../../js/cotizar-flotante.js" defer></script>
    <script src="../../js/galeria.js" defer></script>
    <script src="../../js/navidad.js" defer></script>
</body>
</html>
`;
}

servicios.forEach((s, i) => writeFileSync(`Code/html/servicio/${s.slug}.html`, pagina(s, i)));
console.log(`${servicios.length} páginas escritas en Code/html/servicio/`);
