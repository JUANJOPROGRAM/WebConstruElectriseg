// Arma la versión pública del sitio con direcciones limpias: / , /servicios , /servicio/...
// Uso: node herramientas/produccion.mjs <carpeta-de-salida>   (la rama produccion la publica Cloudflare)
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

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
  .replace(/(["'=])(?:\.\.\/)?servicios\.html/g, '$1/servicios');
const copiar = (origen, destino, cambio = enlaces) =>
  writeFileSync(join(pub, destino), cambio(readFileSync(origen, 'utf8')));

copiar('Code/html/home.html', 'index.html');
copiar('Code/html/servicios.html', 'servicios.html');
copiar('Code/html/404.html', '404.html');
for (const f of readdirSync('Code/html/servicio')) copiar(`Code/html/servicio/${f}`, `servicio/${f}`);
for (const d of ['css', 'js']) {
  mkdirSync(join(pub, d));
  for (const f of readdirSync(`Code/${d}`)) {
    copiar(`Code/${d}/${f}`, `${d}/${f}`, t => enlaces(t).replace('servicio/${slug}.html', 'servicio/${slug}'));
  }
}
cpSync('Resource/images', join(pub, 'imagenes'), { recursive: true });
cpSync('assets/fonts', join(pub, 'fuentes'), { recursive: true });

// Direcciones antiguas: siguen funcionando, pero llevan a las nuevas
writeFileSync(join(pub, '_redirects'), `/Code/html/home / 301
/Code/html/home.html / 301
/Code/html/servicios /servicios 301
/Code/html/servicios.html /servicios 301
/Code/html/servicio/* /servicio/:splat 301
/Resource/images/* /imagenes/:splat 301
`);
