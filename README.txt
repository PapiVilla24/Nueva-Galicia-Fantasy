NUEVA GALICIA FANTASY — PROTOTIPO PWA 0.1

CONTENIDO
- index.html: estructura de la aplicación
- styles.css: diseño adaptable a móvil y escritorio
- app.js: cartas, rankings, registro de partidos y datos locales
- manifest.webmanifest: configuración PWA
- sw.js: caché básica para uso offline después de la primera carga

CÓMO PROBAR
1. Descomprime la carpeta.
2. Sube su contenido a un hosting estático con HTTPS (por ejemplo, GitHub Pages, Netlify o Vercel).
3. Abre la URL en Safari o Chrome.
4. En iPhone: botón Compartir > Añadir a pantalla de inicio.
5. En Android: menú del navegador > Instalar aplicación.

ACCESO INICIAL DE ADMINISTRADOR
Código: NGADMIN

IMPORTANTE — ALCANCE DE ESTA PRIMERA VERSIÓN
Este es un prototipo funcional local. Los datos se guardan en el navegador/dispositivo mediante localStorage. No sincroniza entre los teléfonos de los 12 jugadores. Los códigos de acceso no son seguridad real y el administrador inicial debe cambiarse antes de cualquier uso compartido. Para una liga real multiusuario se necesita desplegar un backend con base de datos, autenticación y permisos; no introduzcas datos privados ni contraseñas reales en este prototipo.

NOTAS DEL MOTOR
La plantilla empieza con GRL 70 y seis atributos en 70. Los puntos Fantasy y la evolución de atributos se calculan por separado. El cálculo de nota y evolución incluido en esta versión es provisional y debe validarse antes de usarlo como resultado oficial. Las estadísticas se registran por partido; la participación se infiere de estadísticas distintas de cero en esta versión, por lo que el administrador debe completar el registro correctamente.
