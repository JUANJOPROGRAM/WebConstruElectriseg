// Arma la versión pública del sitio con direcciones limpias: / , /servicios , /servicio/...
// Uso: node herramientas/produccion.mjs <carpeta-de-salida>   (la rama produccion la publica Cloudflare)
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

const urls = [`${DOMINIO}/`, `${DOMINIO}/servicios`, ...readdirSync('Code/html/servicio')
  .filter(f => f.endsWith('.html')).sort().map(f => `${DOMINIO}/servicio/${f.replace(/\.html$/, '')}`)];
writeFileSync(join(pub, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url><loc>${u}</loc></url>`).join('\n')}
</urlset>
`);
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
