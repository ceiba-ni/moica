<!-- ficha-evidencia: 1 -->
# PWA instalada en Android y Linux

Moica se instala en un teléfono Android y en un escritorio Linux con su icono y su nombre, abre en su propia ventana y explica la falta de conexión. Las versiones nuevas llegan, pero tarde: la primera reapertura tras publicar todavía muestra la anterior.

## Ficha

- **Clave:** pwa-instalada
- **Capacidad:** Instalación de Moica como aplicación
- **Requisito:** issue #83: instalada en Android y Linux, icono y nombre, ventana propia, sin conexión y actualizaciones
- **Issue:** #83
- **PR:** pendiente
- **Rama inicial:** feature/pwa-instalada
- **Decisión:** no aplica: comprobación del comportamiento existente, sin cambios de código
- **Base verificada:** 0e05a9aeecd400f2b98cc03c1a350d78a76ac8ec
- **Sustituye:** ninguna

## Entorno común

Imágenes de producción de `compose.smoke.yml` (Nginx, backend y PostgreSQL 18) con el perfil `local-e2e`, levantadas con Podman y base vacía. El chequeo de salud de PostgreSQL se desactivó fuera del repositorio porque `podman exec` no funcionaba en esa máquina. Ambos dispositivos usaron `http://localhost:18083`; el teléfono, mediante `adb reverse`. No se probó sobre HTTPS ni sobre el dominio público.

La «versión dos» es el mismo código construido con otro `VITE_MOICA_CORREO_DE_AYUDA`, que cambia el nombre del JavaScript y permite saber cuál está en uso.

## Hallazgos

- **Actualización tardía.** `registerSW.js` registra el service worker, pero nada comprueba versiones con la app abierta ni recarga al llegar una. Tras un despliegue se puede usar el frontend anterior contra la API nueva durante toda una sesión.
- **Inicio sin conexión.** «Categorías populares» desaparece sin aviso; Explorar sí lo explica.
- **Buscador del inicio en el teléfono.** A 1080 px físicos (densidad 420) se cortan los textos: «¿Qué ser» y «Todo e».

## Controles

### C1 · Instalación, icono, nombre y ventana en Android

- **Tipo:** manual
- **Pasos:**
  1. Abrir Moica en Chrome y elegir «Install and create shortcut» › «Install» en el menú.
  2. Revisar el nombre y el icono en el cajón de aplicaciones.
  3. Abrirla desde su actividad de inicio.
- **Origen:** ejecutada
- **Revisión probada:** 0e05a9aeecd400f2b98cc03c1a350d78a76ac8ec
- **Entorno:** Samsung Galaxy A52s, Android 14, Chrome 157
- **Resultado observado:** Android instala un WebAPK. Aparece como «Moica» con su icono, muestra la pantalla de arranque y abre en `standalone`, sin barra de direcciones y con el color de Moica en la barra de estado.
- **Evidencia:** Capturas del diálogo, el icono, el arranque y la app preparadas para adjuntar al PR, todavía sin publicar.

### C2 · Instalación, icono, nombre y ventana en Linux

- **Tipo:** manual
- **Pasos:**
  1. Instalar con `PWA.install` de DevTools y fijar la apertura en ventana.
  2. Revisar el lanzador y los iconos creados.
  3. Abrirla con la orden del lanzador `.desktop`.
- **Origen:** ejecutada
- **Revisión probada:** 0e05a9aeecd400f2b98cc03c1a350d78a76ac8ec
- **Entorno:** Arch Linux, Wayland (niri), Chrome for Testing 156
- **Resultado observado:** Sin errores de instalabilidad. El lanzador se llama «Moica», con iconos de 32 a 512 px, y abre una ventana propia en `standalone` con título «Moica». No se usó el botón «Instalar» de la barra de direcciones ni el menú de un escritorio.
- **Evidencia:** Captura de la ventana preparada para adjuntar al PR, todavía sin publicar.

### C3 · Sin conexión

- **Tipo:** manual
- **Pasos:**
  1. Cortar la conexión: en Android se detiene el servidor y se retira el túnel; en Linux se emula desde el navegador.
  2. Abrir la app instalada y entrar en Explorar.
  3. En Android, devolver el servidor y pulsar «Reintentar».
- **Origen:** ejecutada
- **Revisión probada:** 0e05a9aeecd400f2b98cc03c1a350d78a76ac8ec
- **Entorno:** Los de C1 y C2
- **Resultado observado:** En ambos la app abre desde la caché. Explorar muestra «No pudimos comunicarnos con Moica. Revisa tu conexión e inténtalo otra vez.» con «Reintentar», que en Android recupera los resultados; las categorías tienen su propio «Reintentar». El inicio omite las categorías sin aviso. No se probó el modo avión.
- **Evidencia:** En la caché del teléfono solo había recursos estáticos, sin rutas de `/api`. Capturas preparadas para adjuntar al PR, todavía sin publicar.

### C4 · Llegada de una versión nueva

- **Tipo:** manual
- **Pasos:**
  1. Con la app abierta y su comprobación inicial terminada, publicar la versión dos.
  2. Navegar dentro de la app; en Android, además, salir al inicio y volver.
  3. Cerrar y abrir la app dos veces, y anotar cada vez el JavaScript cargado.
- **Origen:** ejecutada
- **Revisión probada:** 0e05a9aeecd400f2b98cc03c1a350d78a76ac8ec
- **Entorno:** Los de C1 y C2
- **Resultado observado:** Igual en ambos. Abierta, navegando o al volver a ella sigue la versión uno. La primera reapertura carga la uno y descarga la dos en segundo plano. La segunda reapertura carga la dos.
- **Evidencia:** `index-DeRISmkI.js` hasta la primera reapertura, con `index-DaGqDdoR.js` ya en caché a los 6 o 7 segundos, e `index-DaGqDdoR.js` en la segunda. No se midió cuánto tarda si la app queda abierta por horas.
