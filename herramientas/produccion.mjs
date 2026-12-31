// Arma la versión pública del sitio con direcciones limpias: / , /servicios , /servicio/...
// Uso: node herramientas/produccion.mjs <carpeta-de-salida>   (la rama produccion la publica Cloudflare)
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const DOMINIO = 'https://construelectriseg.pages.dev';

const salida = process.argv[2];
if (!salida) throw new Error('Falta la carpeta de salida');
const pub = join(salida, 'public');
rmSync(pub, { recursive: true, force: true });
mkdirSync(join(pub, 'servicio'), { recursive: true });

// Rutas de trabajo (Code/html/...) -> direcciones públicas
const enlaces = texto => texto
  .replace(/(?:\.\.\/)+Resource\/images\//g, '/imagenes/')
  .replace(/(?:\.\.\/)+assets\/fonts\//g, '/fuentes/')
  .replace(/(?:\.\.\/)+(css|js)\//g, '/$1/')
  .replace(/(["'=])(?:\.\.\/)?home\.html/g, '$1/')
  .replace(/(["'=])(?:\.\.\/)?servicios\.html/g, '$1/servicios')
  .replace(/(["'=])servicio\/([a-z0-9-]+)\.html/g, '$1/servicio/$2');
// Enlaces entre páginas hermanas dentro de servicio/: href="otro-servicio.html" -> /servicio/otro-servicio
const hermanas = texto => enlaces(texto).replace(/(["'=])([a-z0-9-]+)\.html(?=["'#?])/g, '$1/servicio/$2');
const copiar = (origen, destino, cambio = enlaces) =>
  writeFileSync(join(pub, destino), cambio(readFileSync(origen, 'utf8')));

copiar('Code/html/home.html', 'index.html');
copiar('Code/html/servicios.html', 'servicios.html');
copiar('Code/html/404.html', '404.html');
for (const f of readdirSync('Code/html/servicio')) copiar(`Code/html/servicio/${f}`, `servicio/${f}`, hermanas);
for (const d of ['css', 'js']) {
  mkdirSync(join(pub, d));
  for (const f of readdirSync(`Code/${d}`)) {
    copiar(`Code/${d}/${f}`, `${d}/${f}`, t => enlaces(t).replace('servicio/${tarjeta.id}.html', 'servicio/${tarjeta.id}'));
  }
}
// Los JPEG que ya tienen un .webp hermano (o «-completa.webp», «-limpia.webp») se quedan en el repositorio y no se publican
cpSync('Resource/images', join(pub, 'imagenes'), {
  recursive: true,
  filter: origen => !/\.jpe?g$/i.test(origen) || !['.webp', '-completa.webp', '-limpia.webp'].some(fin => existsSync(origen.replace(/\.jpe?g$/i, fin))),
});
cpSync('assets/fonts', join(pub, 'fuentes'), { recursive: true });

// Direcciones antiguas: siguen funcionando, pero llevan a las nuevas
writeFileSync(join(pub, '_redirects'), `/Code/html/home / 301
/Code/html/home.html / 301
/Code/html/servicios /servicios 301
/Code/html/servicios.html /servicios 301
/Code/html/servicio/* /servicio/:splat 301
/Resource/images/* /imagenes/:splat 301
`);

// Fecha del último cambio de cada página, según el historial de git
const pagina = (ruta, archivo) => {
  const fecha = execFileSync('git', ['log', '-1', '--format=%cs', '--', archivo], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  return `  <url><loc>${DOMINIO}${ruta}</loc>${fecha && `<lastmod>${fecha}</lastmod>`}</url>`;
};
const mapa = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[
    pagina('/', 'Code/html/home.html'),
    pagina('/servicios', 'Code/html/servicios.html'),
    ...readdirSync('Code/html/servicio').filter(f => f.endsWith('.html')).sort()
      .map(f => pagina(`/servicio/${f.replace(/\.html$/, '')}`, `Code/html/servicio/${f}`)),
  ].join('\n')}
</urlset>
`;
// La copia con otro nombre sirve para reenviarlo a Search Console si sitemap.xml se queda en «No se ha podido obtener»
for (const nombre of ['sitemap.xml', 'mapa-del-sitio.xml']) writeFileSync(join(pub, nombre), mapa);
writeFileSync(join(pub, 'robots.txt'), `User-agent: *
Allow: /

Sitemap: ${DOMINIO}/sitemap.xml
`);

writeFileSync(join(pub, '_headers'), `/*
  Content-Security-Policy: frame-ancestors 'self'
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()

/imagenes/*
  Cache-Control: public, max-age=604800

/fuentes/*
  Cache-Control: public, max-age=604800
`);
