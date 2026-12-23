// Lógica para el Menú Hamburguesa Responsive
const hamburger = document.getElementById('hamburger');
const navLinks = document.getElementById('nav-links');
const mobileMenu = window.matchMedia('(max-width: 760px)');

function setMenuOpen(isOpen) {
    hamburger.classList.toggle('active', isOpen);
    navLinks.classList.toggle('active', isOpen);
    hamburger.setAttribute('aria-expanded', String(isOpen));
    hamburger.setAttribute('aria-label', isOpen ? 'Cerrar menú' : 'Abrir menú');
    navLinks.inert = mobileMenu.matches && !isOpen;
}

setMenuOpen(false);

// Alternar estados al hacer click en la hamburguesa
hamburger.addEventListener('click', () => {
    setMenuOpen(hamburger.getAttribute('aria-expanded') !== 'true');
});

// Cerrar el menú automáticamente al hacer click en cualquier enlace 
// (Especialmente útil para el ancla smoothly dirigido a #contacto)
document.querySelectorAll('.nav-links a').forEach(link => {
    link.addEventListener('click', () => {
        setMenuOpen(false);
    });
});

mobileMenu.addEventListener('change', () => {
    setMenuOpen(false);
});

document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && mobileMenu.matches && hamburger.getAttribute('aria-expanded') === 'true') {
        setMenuOpen(false);
        hamburger.focus();
    }
});

// La barra solo lleva nombre de transición mientras se cambia de página: con él puesto, el navegador
// aísla su contenido y los vidrios (el de la barra y el del menú móvil) dejan de desenfocar lo de detrás.
const barraLista = () => document.documentElement.classList.add('barra-lista');
window.addEventListener('pageswap', () => document.documentElement.classList.remove('barra-lista'));
window.addEventListener('pagereveal', event => {
    if (event.viewTransition) event.viewTransition.finished.finally(barraLista);
    else barraLista();
});
// Por si la página se mostró antes de cargar este archivo, o el navegador no tiene estos avisos
setTimeout(barraLista, 900);
