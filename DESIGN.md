---
name: ConstruElectriseg
description: Sistema visual para presentar servicios, evidencia de obra y contacto de forma clara y contemporánea.
---

# Sistema visual: ConstruElectriseg

## Dirección

**Precisión en obra.** La web conecta la presentación de la empresa con evidencia fotográfica, un catálogo completo y una ruta clara de contacto. La voz es técnica, profesional y contemporánea; la fotografía real da contexto sin convertir la interfaz en un catálogo genérico.

## Color y tipografía

- Azul técnico `#0066cc` para acciones, enlaces activos y foco; azul profundo `#004f9f` para interacción sobre fondos claros.
- Rojo señal `#ff0015` se reserva para el nombre de marca. WhatsApp conserva su verde `#25d366`.
- Papel neutro `#f5f6f4`, blanco `#ffffff`, tinta `#181b1f` y gris carbón `#2d2d2d` para la sección de Quiénes somos, Misión y Visión.
- La franja fija usa carbón `rgba(37,39,41,.86)` con blur. El menú móvil usa carbón translúcido con blur más intenso para desenfocar el contenido que queda detrás.
- Onest es la tipografía principal, con Barlow local como respaldo. Titulares amplios y compactos; cuerpo legible con interlineado generoso.

## Retícula y composición

- Escritorio: retícula de 12 columnas, gutters de 24px y márgenes laterales de 80px; el contenido se limita a 1600px.
- Móvil: retícula de 4 columnas y márgenes laterales de 24px; se mantienen gutters de 24px para proteger el ancho de lectura.
- La barra de navegación es una franja fija de ancho completo. Inicio abre con titular y fotografía a dos columnas; después alterna bloques de lectura, propósito, ubicación y formulario.
- Servicios abre con una cabecera oscura compacta, sigue con un carrusel automático de trabajos y un catálogo filtrable de tarjetas en tres columnas; cada tarjeta abre un panel lateral con fotos, alcances y cotización por WhatsApp.
- En contacto, el título centrado se sitúa encima del formulario para mantener una sola columna visual y evitar un vacío lateral; el formulario ocupa diez columnas en escritorio y el ancho completo en móvil.
- Radios amplios se reservan para fotos, tarjetas y acciones. El footer mantiene bordes rectos a todo lo ancho.

## Interacción y movimiento

- En Inicio, titular, descripción y CTA se revelan al cargar con un único stagger vertical; la foto principal entra con un wipe horizontal. Entre páginas hay un fundido (la regla `@view-transition` va en el `<head>` de cada página, porque el navegador la consulta antes de que llegue la hoja de estilos): la nueva aparece sobre la vieja (~520 ms, con un desenfoque de 6px que se disipa) sin destello ni desplazamiento, y la barra superior queda quieta con su propio `view-transition-name`. Sin View Transitions entre documentos, el contenido entra con un fundido corto de solo CSS. Con `prefers-reduced-motion` no hay transición.
- El menú hamburguesa anuncia su estado, cierra al elegir un enlace o pulsar Escape, y conserva el foco visible.
- Los carruseles de Servicios avanzan solos y se detienen con hover, foco, pestaña oculta o movimiento reducido; el principal tiene además botón de pausa. Los controles conservan nombres accesibles y contador.
- El contenido entra al desplazarse con un movimiento corto; `prefers-reduced-motion` elimina el desplazamiento y deja todo visible.
- La portada de cada servicio llena la banda si la foto es horizontal; si es vertical se muestra completa, centrada sobre la misma foto desenfocada.
- En las páginas de servicio, cada foto de «Fotografías de trabajos» abre un visor: la miniatura se levanta, crece al centro y se voltea (750 ms; 550 ms al volver a su hueco) hasta mostrar la foto completa, sin recorte ni deformación. Dentro se pasa con flechas, teclado o el dedo; con `prefers-reduced-motion` solo hay un fundido.
- Los filtros del catálogo muestran solo la categoría elegida y anuncian cuántos servicios quedan. No se publican fichas pendientes.

## Temporada navideña

- Del 1 de diciembre al 7 de enero, ambos incluidos y todos los años, según la fecha en America/Lima. `?navidad=1` la fuerza y `?navidad=0` la quita, para previsualizar.
- `js/navidad.js` va con `defer` en todas las páginas; fuera de temporada no carga ni crea nada. En temporada añade `es-navidad` a `<html>`, carga `css/navidad.css` y, tras `load`, crea unos pocos contenedores. Nada recibe clics ni empuja el contenido.
- Los adornos son imágenes WebP estáticas de `Resource/images/navidad/` (se generan con `node herramientas/navidad-imagenes.mjs`) y solo se piden en temporada: guirnalda de pino bajo la barra (4 arcos con bombillas fijas y lazo con esfera en cada unión; un arco distinto por tramo de ancho para no deformarlo), pinos asentados en el borde superior del footer y una ramita con tres esferas en la esquina de la foto de Inicio. No hay luces parpadeantes ni balanceos.
- Lo único que se mueve es la nieve: 16 copos sueltos en escritorio y 8 en móvil (casi blancos con sombra azul hielo) que caen despacio con vaivén, con animaciones CSS de transform y por debajo de la barra, del botón de WhatsApp y de los paneles. El botón «Pausar nieve» del footer la detiene y se recuerda en `localStorage`; con movimiento reducido no hay nieve; al imprimir se ocultan los adornos.
- Colores: verde pino `#1f6b45`, dorado `#d9a441`, granate `#a3212f` y azul hielo `#9fc0de`. El rojo `#ff0015` sigue siendo solo de la marca.

## Contenido que se conserva

Se mantienen el logotipo, textos publicados, rutas, mapa, dirección, correo, teléfono, formulario y conexión EmailJS, enlaces de contacto, fotos de `Resource/images`, ocho especialidades completas y la información legal del footer. No se inventan servicios ni datos comerciales.
