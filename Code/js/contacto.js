// Inicializa EmailJS con tu Public Key
emailjs.init("vqtdsJc_65DhJw4xD"); 

const form = document.getElementById('contactForm');
const btnEnviar = document.getElementById('btn-enviar');

// Función para crear y mostrar la notificación animada
function mostrarNotificacion(mensaje, tipo) {
    // 1. Creamos el elemento en el HTML
    const toast = document.createElement('div');
    toast.className = `toast-notification ${tipo}`;
    toast.setAttribute('role', tipo === 'success' ? 'status' : 'alert');
    toast.setAttribute('aria-atomic', 'true');
    
    // Agregamos un icono SVG dependiendo del tipo y el mensaje
    const ns = 'http://www.w3.org/2000/svg';
    const icono = document.createElementNS(ns, 'svg');
    icono.setAttribute('viewBox', '0 0 24 24');
    icono.setAttribute('width', '1.2em');
    icono.setAttribute('height', '1.2em');
    icono.setAttribute('fill', 'none');
    icono.setAttribute('stroke', 'currentColor');
    icono.setAttribute('stroke-width', '1.8');
    icono.setAttribute('stroke-linecap', 'round');
    icono.setAttribute('stroke-linejoin', 'round');
    icono.setAttribute('aria-hidden', 'true');
    icono.setAttribute('focusable', 'false');
    const trazo = document.createElementNS(ns, 'path');
    trazo.setAttribute('d', tipo === 'success'
        ? 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12.5l2.7 2.7L16 9.5'
        : 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9 9l6 6M15 9l-6 6');
    icono.appendChild(trazo);

    const spanIcono = document.createElement('span');
    spanIcono.style.display = 'inline-flex';
    spanIcono.appendChild(icono);
    const spanMensaje = document.createElement('span');
    spanMensaje.textContent = mensaje;
    toast.append(spanIcono, ' ', spanMensaje);

    // 2. Lo agregamos al cuerpo de la página
    document.body.appendChild(toast);

    // 3. Pequeño retraso para que CSS ejecute la animación de entrada
    setTimeout(() => {
        toast.classList.add('show');
    }, 10);

    // 4. Ocultar y eliminar después de 4.5 segundos
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => {
            toast.remove(); // Limpiamos el HTML para que no se acumulen
        }, 500); // Esperamos a que termine la animación de salida
    }, 4500);
}

form.addEventListener('submit', function(event) {
    // Previene la recarga de la página
    event.preventDefault();

    // Cambia el estado del botón a "Enviando..."
    const textoOriginal = btnEnviar.textContent;
    btnEnviar.textContent = 'Enviando mensaje...';
    btnEnviar.disabled = true;

    // Ejecuta el envío a EmailJS
    emailjs.sendForm('service_yl8e0b5', 'template_x7i4vpt', this)
        .then(function() {
            // ÉXITO: Llamamos a nuestra nueva notificación
            mostrarNotificacion('¡Mensaje enviado correctamente! Te contactaremos pronto.', 'success');
            form.reset(); // Limpia los campos
        }, function(error) {
            // ERROR: Llamamos a nuestra nueva notificación
            mostrarNotificacion('Lo sentimos, hubo un problema al enviar. Intenta de nuevo.', 'error');
            console.error('Error de EmailJS:', error);
        })
        .finally(function() {
            // Restaura el botón sin importar el resultado
            btnEnviar.textContent = textoOriginal;
            btnEnviar.disabled = false;
        });
});
