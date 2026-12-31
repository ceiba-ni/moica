<!-- ficha-evidencia: 1 -->
# PWA instalada en Android y Linux

Moica se instala en un teléfono Android y en un escritorio Linux con su icono y su nombre, abre en su propia ventana y explica la falta de conexión. Las versiones nuevas llegaban tarde: la primera reapertura tras publicar todavía mostraba la anterior. Ahora un aviso las ofrece al volver a la app y la persona elige cuándo cargarlas.

## Ficha

- **Clave:** pwa-instalada
- **Capacidad:** Instalación de Moica como aplicación
- **Requisito:** issue #83: instalada en Android y Linux, icono y nombre, ventana propia, sin conexión y actualizaciones
- **Issue:** #83
- **PR:** #176
- **Rama inicial:** feature/pwa-instalada
- **Decisión:** no aplica: corrige cuándo se carga una versión nueva, sin cambiar reglas, permisos ni contrato
- **Base verificada:** bb79002fd7424987a3f6ef47adfd7cde3d62158d
- **Sustituye:** ninguna

## Entorno común

Imágenes de producción de `compose.smoke.yml` (Nginx, backend y PostgreSQL 18) con el perfil `local-e2e`, levantadas con Podman y base vacía. El chequeo de salud de PostgreSQL se desactivó fuera del repositorio porque `podman exec` no funcionaba en esa máquina. Ambos dispositivos usaron `http://localhost:18083`; el teléfono, mediante `adb reverse`. No se probó sobre HTTPS ni sobre el dominio público.

La «versión dos» es el mismo código construido con otro `VITE_MOICA_CORREO_DE_AYUDA`, que cambia el nombre del JavaScript y permite saber cuál está en uso.

## Qué cambia

El service worker nuevo ya no se activa solo: queda en espera hasta que se acepta el aviso o se cierra Moica del todo. Se busca una versión al volver a Moica, por visibilidad o por foco, y cada hora. «Actualizar» recarga solo la pestaña donde se pulsó, y el aviso advierte que se pierde lo no enviado. «Ahora no» lo quita, devuelve el foco a donde estaba (o, si ya no se puede, a la parte de la página que se ve; la zona principal va antes que el pie y las barras fijas no compiten) y calla solo esa versión: si llega otra, se vuelve a ofrecer. La pospuesta entra en la siguiente apertura.

Si el control anterior solo estaba tapado mientras se comprueba la sesión, recupera el foco al destaparse. Tras «Reintentar» (o si la sesión se comprueba sola con «Reintentar» enfocado), el foco espera en el aviso y vuelve al campo, a lo destapado o a la pantalla nueva si cambió la cuenta, sin quitarle el foco a otro control ni a otro aviso.

El aviso reserva su altura al desplazar la página, así que no tapa el control que tiene el foco.

Quien ya tenga instalada una versión anterior a este cambio todavía necesita abrirla dos veces para recibirlo, porque su código no conoce el aviso.

## Hallazgos

- **Actualización tardía, corregida aquí.** Nada comprobaba versiones con la app abierta ni avisaba al llegar una (C4). Hasta aceptar el aviso se sigue usando el frontend anterior contra la API nueva.
- **Versión siguiente sin aviso, corregida aquí.** Tras posponer una, la que llegaba después quedaba en espera en silencio (C6). Workbox deja de escuchar tras la primera que encuentra con la app abierta, y «Ahora no» no recordaba cuál se había pospuesto. El registro ya no pasa por el módulo del plugin.
- **Dos ventanas a la vista, corregida aquí.** Volver a una con el foco no buscaba versiones, porque la visibilidad no cambia (C8). Se reproduce igual en `9bdf492`, sin `develop`: no viene de la privacidad de las reseñas (#174).
- **Foco tapado, corregido aquí.** A 320×568 y 375×667 el aviso cubría el control enfocado con Tab (C9).
- **Foco perdido al posponer, corregido aquí.** Si el control anterior ya no estaba, quedó deshabilitado u oculto, o nadie tenía el foco, «Ahora no» lo dejaba en `BODY` (C10).
- **Escritura perdida al posponer mientras se comprueba la sesión, corregida aquí.** La introdujo el primer arreglo de C10: el foco pasaba a la zona principal, y el contenido, al destaparse, ya no lo reclamaba (C12).
- **Foco perdido al reintentar la comprobación de la sesión, corregido aquí.** Si la comprobación fallaba y se reintentaba (o se comprobaba sola con «Reintentar» enfocado), el foco quedaba en `body` (C15 y C16). Tampoco le quita el foco a otro control ni a otro aviso (C17 y C18).
- **Título tapado por la barra de arriba y pie sobre el contenido, corregidos aquí.** El foco podía ir a un título detrás de la barra o al pie cuando este se veía más alto que la zona principal (C13 y C19).
- **Campo alto casi tapado, corregido aquí.** A 320×300, de un campo que no cabe sobre el aviso quedaban a la vista 14 px (C14).
- **Desplazamiento al recorrer el aviso, corregido aquí.** La altura reservada en C9 movía la página con cada Tab dentro del aviso (C11).
- **Sesión cerrada (`401`) al reintentar, límite conocido.** Si al reintentar la sesión responde `401`, la app lleva a `/iniciar-sesion` y el foco queda en `body`, porque `InicioSesion.tsx` no enfoca nada al montar.
- **Llegar a «Ahora no» con Tab, límite conocido.** Quien llega al aviso con Tab pasa por otros controles; al posponer, el foco vuelve al último control por el que pasó, no al campo anterior.
- **Vitest en Windows.** `virtual:pwa-register/react` se evalúa como `file:///@vite-plugin-pwa/…`, que Node rechaza en Windows por no llevar unidad. Ya no se importa. Falta repetir la suite en Windows.
- **Inicio sin conexión, pendiente.** «Categorías populares» desaparece sin aviso; Explorar sí lo explica.
- **Buscador del inicio en el teléfono, pendiente.** A 1080 px físicos (densidad 420) se cortan los textos: «¿Qué ser» y «Todo e».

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

### C4 · Llegada de una versión nueva antes del cambio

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

### C5 · Reglas del aviso

- **Tipo:** vitest
- **Localizador:** `frontend/src/comun/versionNueva/AvisoDeVersionNueva.test.tsx` › `posponer una versión no silencia las siguientes, por muchas que lleguen`
- **Origen:** ejecutada
- **Revisión probada:** 27a10062880d20c921c89392cf4f3ec7dde3ecf5
- **Entorno:** Linux, Node 22, service worker simulado
- **Resultado observado:** 37 de 37 en el archivo y 1087 de 1087 en la suite completa del frontend.
- **Evidencia:** También cubre que se recarga solo tras activarse la versión, que otra pestaña no fuerza la recarga, que la primera instalación no avisa, la búsqueda al volver y cada hora, y que fallar sin conexión no rompe nada.

### C6 · Posponer una versión y recibir otra, con un service worker real

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/pwa.spec.ts` › `posponer una versión no silencia la siguiente`
- **Origen:** ejecutada
- **Revisión probada:** 27a10062880d20c921c89392cf4f3ec7dde3ecf5
- **Entorno:** Imagen de Nginx con la compilación de producción, backend y PostgreSQL 18; Chromium 153 sin interfaz. Un servidor intermedio cambia los bytes de `sw.js`.
- **Resultado observado:** 10 de 10 en el archivo y 119 de 119 en todos los recorridos E2E, sin reintentos.
- **Evidencia:** Contra el código anterior, el mismo recorrido falla al esperar el segundo aviso, 3 de 3 veces; con el arreglo pasa 12 de 12.

### C7 · Aviso en la app instalada y en tres tamaños

- **Tipo:** manual
- **Pasos:**
  1. En Android, publicar otra versión con la app abierta, salir al inicio y volver.
  2. Pulsar «Actualizar». Repetir con otra versión y «Ahora no», y después cerrar y abrir.
  3. En Linux, repetir con «Actualizar» en la app instalada, simulando la vuelta a primer plano.
  4. Revisar el aviso a 375, 768 y 1280 px con axe.
- **Origen:** ejecutada
- **Revisión probada:** fede9b92d334b0b0ca72f6466cc6df4df746e7d4
- **Entorno:** Los de C1 y C2, y Chromium 156 sin interfaz para los tamaños
- **Resultado observado:** En Android el aviso aparece al volver, «Actualizar» carga la versión nueva en la misma pantalla y, tras «Ahora no», la primera reapertura ya la trae. En Linux «Actualizar» también la carga. Sin desborde ni hallazgos de axe en el aviso, que no tapa el final de la página. No se repitió en el teléfono tras los arreglos de C6 y de C8 a C14.
- **Evidencia:** Capturas del aviso en el teléfono y en los tres tamaños preparadas para adjuntar al PR, todavía sin publicar.

### C8 · Dos ventanas a la vista

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/pwa.spec.ts` › `con dos ventanas a la vista basta el foco para enterarse, y cada una acepta por su cuenta`
- **Origen:** ejecutada
- **Revisión probada:** 27a10062880d20c921c89392cf4f3ec7dde3ecf5
- **Entorno:** El de C6. El cambio de foco se simula.
- **Resultado observado:** Las dos ventanas ofrecen la versión. Aceptarla en una no recarga la otra, que conserva lo escrito.
- **Evidencia:** Antes, en `9bdf492` y también con `develop` incorporado, el foco no producía ninguna petición de `sw.js` en 6 segundos.

### C9 · El foco no queda detrás del aviso

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/pwa.spec.ts` › `el aviso no tapa el control que tiene el foco`
- **Origen:** ejecutada
- **Revisión probada:** 27a10062880d20c921c89392cf4f3ec7dde3ecf5
- **Entorno:** El de C6, a 320×568, 375×667, 320×300 y 768×1024
- **Resultado observado:** Con los errores del formulario a la vista, ningún control enfocado con Tab o Shift+Tab queda detrás del aviso, ni su contorno lo toca.
- **Evidencia:** A 320×568, «Iniciar sesión» terminaba en 483 px con el aviso desde 412; ahora termina en 226. A 375×667, «Regístrate» terminaba en 642 con el aviso desde 535; ahora en 476. No se probó con el teclado de un teléfono.

### C10 · Destino del foco al pulsar «Ahora no»

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/pwa.spec.ts` › `posponer tras volver con Atrás deja el foco en la página que se ve`
- **Origen:** ejecutada
- **Revisión probada:** 27a10062880d20c921c89392cf4f3ec7dde3ecf5
- **Entorno:** El de C6
- **Resultado observado:** Al volver a Inicio con Atrás y posponer, el foco queda en el título, a la vista.
- **Evidencia:** El código anterior falla en ese recorrido. Las pruebas de C5 cubren además que nadie tuviera el foco y el control deshabilitado. Al final de la página, quitar el aviso sí la desplaza, porque desaparece la altura que reservaba; ya pasaba antes. Cuando el destino es la zona principal, no se ve un contorno. No se escuchó con un lector de pantalla.

### C11 · Recorrer el aviso con el teclado

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/pwa.spec.ts` › `recorrer el aviso con Tab no desplaza la página`
- **Origen:** ejecutada
- **Revisión probada:** 27a10062880d20c921c89392cf4f3ec7dde3ecf5
- **Entorno:** El de C6, a 375×667
- **Resultado observado:** La página sigue en 100 px al pasar por los dos botones.
- **Evidencia:** Antes pasaba de 100 a 469 px y luego a 838.

### C12 · Posponer mientras se comprueba la sesión

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/pwa.spec.ts` › `posponer mientras se comprueba la sesión no hace perder lo que se estaba escribiendo`
- **Origen:** ejecutada
- **Revisión probada:** 27a10062880d20c921c89392cf4f3ec7dde3ecf5
- **Entorno:** El de C6, en el chat de una solicitud contratada, con sesión real y su respuesta retenida
- **Resultado observado:** Mientras está tapado, el mensaje no se ve ni recibe el foco, que espera en un lugar visible. Al confirmarse la sesión vuelve al mensaje y se sigue escribiendo donde se había quedado. Pasa igual con el ratón, con el teclado y si la sesión se confirma entre apretar y soltar el botón.
- **Evidencia:** El código anterior falla porque el mensaje no recupera el foco. También se midió por CDP con la ventana minimizada, donde el navegador quita el foco sin avisar: vuelve en los cinco casos probados, y antes de `27a1006` fallaba en dos. No se midió en Chrome con interfaz ni en Android. El caso de «Reintentar» quedó resuelto en C15.

### C13 · Título detrás de la barra de arriba y zona principal antes que el pie

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/pwa.spec.ts` › `posponer no lleva el foco a un título que tapa la barra de arriba (${nombre})`
- **Resolución:** dinámica: el título sale de un bucle sobre «con resultados» y «con el catálogo vacío»
- **Origen:** ejecutada
- **Revisión probada:** 551272542f9b9d7ccf3eca81aec7e0bd12000fb6
- **Entorno:** Imagen de Nginx con la compilación de producción, backend y PostgreSQL 18; Chromium 153 sin interfaz. En Explorar a 1280×600, el servidor intermedio cambia los bytes de `sw.js` y la prueba fija las respuestas de `/api/servicios/busqueda*` (6 servicios o vacío) y, en la variante vacía, de `/api/catalogos/categorias` (`[]`) con `page.route`.
- **Resultado observado:** Con el título detrás de la barra de arriba, el foco va a la zona principal en las dos variantes: «con resultados» (551 ms) y «con el catálogo vacío» (511 ms). En la misma corrida, 13 de 13 en `pwa.spec.ts` (15 de 15 junto con `privacidad-resenas.spec.ts`) y 26 de 26 en `sesion-en-otra-pestana.spec.ts`.
- **Evidencia:** Antes de `5512725`, la variante vacía (con categorías también en `[]`) enfocaba `FOOTER` y fallaba esperando `MAIN`; la de resultados ya enfocaba `MAIN`. La regla unitaria está en C19. En `369eb9d` se recorrieron además 733 combinaciones de ruta, tamaño y posición: ningún título tapado recibió el foco y nunca quedó en `BODY`. No se repitió en Android, Linux físico, HTTPS ni con lector de pantalla.

### C14 · Campo alto en una pantalla baja

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/pwa.spec.ts` › `en una pantalla baja, el aviso no deja a la vista solo el borde de un campo alto`
- **Origen:** ejecutada
- **Revisión probada:** 27a10062880d20c921c89392cf4f3ec7dde3ecf5
- **Entorno:** El de C6, en el formulario de solicitud a 320×300
- **Resultado observado:** Al aparecer el aviso, el campo enfocado sube al borde superior de la ventana.
- **Evidencia:** El código anterior lo dejaba en 130 px, con 14 px a la vista.

### C15 · Posponer y reintentar la sesión con el teclado, con la misma y con otra cuenta

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/pwa.spec.ts` › `si la sesión no se pudo comprobar, posponer y reintentar con el teclado no pierde el foco: es ${cuenta} cuenta`
- **Resolución:** dinámica: el título sale de un bucle sobre «la misma» y «otra»
- **Origen:** ejecutada
- **Revisión probada:** 551272542f9b9d7ccf3eca81aec7e0bd12000fb6
- **Entorno:** Imagen de Nginx con la compilación de producción, backend y PostgreSQL 18; Chromium 153 sin interfaz, en el chat de una solicitud contratada a 375×667. El servidor intermedio cambia los bytes de `sw.js`. El primer fallo `503` de `/api/auth/sesion` se simula con `page.route` y la respuesta del reintento se retiene con `retenerSesion` antes de llegar al servidor real.
- **Resultado observado:** Tras posponer y pulsar «Reintentar» con Enter, el foco espera en «Comprobando tu sesión…», a la vista. Con la misma cuenta (1,6 s) vuelve al mensaje con su borrador y selección («un gran ador»). Con otra cuenta (1,8 s) va a la pantalla nueva, sin mostrar la solicitud anterior ni el campo. En la misma corrida, 15 de 15 en `pwa` y `privacidad-resenas` (53,3 s) y 26 de 26 en `sesion-en-otra-pestana` (48,4 s).
- **Evidencia:** Contra el código anterior a `fe0a452`, ambos casos fallaban en `pwa.spec.ts:313` buscando `:focus` (`element(s) not found`) porque el foco quedaba en `body`. Límites: la prueba enfoca «Ahora no» con `focus()` (quien llega con Tab vuelve al último control por el que pasó); si la sesión responde `401`, lleva a `/iniciar-sesion` y el foco queda en `body`. No se probó en Android, Linux físico, HTTPS ni con lector de pantalla.

### C16 · Sesión que se comprueba sola con «Reintentar» enfocado

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/auth/componentes/ConSesionConfirmada.test.tsx` › `si se comprueba sola %s con el foco en «Reintentar», sin pulsarlo`
- **Resolución:** dinámica: se genera con `describe.each` para «al volver a la ventana» y «por el aviso de otra pestaña», con cuatro casos cada uno
- **Origen:** ejecutada
- **Revisión probada:** 551272542f9b9d7ccf3eca81aec7e0bd12000fb6
- **Entorno:** Linux, Node 26, Vitest con jsdom, API y foco simulados (sin navegador ni servidor real)
- **Resultado observado:** 48 de 48 en el archivo (5701 ms); 562 de 562 en la parte 1 (38 archivos) y 571 de 571 en la parte 2 (37 archivos), 1133 de 1133 en total con `--maxWorkers=5`. Los 8 casos comprueban que espera en el aviso y vuelve al campo, va a lo destapado, no vuelve al campo con otra cuenta y no le quita el foco a quien pasó a otro control.
- **Evidencia:** Contra `fe0a452`, los 8 casos fallaban con `expected <body> not to be <body>` mientras se comprobaba la sesión. No se probó en navegador, Android, Linux físico, HTTPS ni con lector de pantalla.

### C17 · No quitarle el foco a otro control que lo tomó mientras se esperaba

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/auth/componentes/ConSesionConfirmada.test.tsx` › `no se lo quita a la lista de comentarios, que lo tomó al reintentarla mientras se esperaba`
- **Origen:** ejecutada
- **Revisión probada:** 551272542f9b9d7ccf3eca81aec7e0bd12000fb6
- **Entorno:** El de C16 (simulado, sin navegador ni servidor real)
- **Resultado observado:** Pasa dentro de los 48 de 48 del archivo y 1133 de 1133 de la suite completa. Al reintentar la lista de comentarios mientras se comprueba la sesión, el foco se queda en el marco de comentarios cuando la sesión se destapa.
- **Evidencia:** Contra `f8f7788`, esta prueba fallaba: el foco quedaba en «Motivo». El mismo archivo cubre además que no se lo quita a quien pasó a otro control ni a donde esperaba antes, si la persona se fue y volvió por otra cosa. Tras un segundo fallo, tampoco mueve el foco si la persona dejó el aviso o fue a algo que solo se enfoca por código. Y no vuelve al campo si se pospuso otra versión desde otro control. Salvo la de pasar a otro control, esas pruebas también fallaban contra `f8f7788`.

### C18 · Varios avisos de sesión a la vez

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/auth/componentes/ConSesionConfirmada.test.tsx` › `con dos a la vez, el campo en «%s» y reintentando en «%s», va a lo destapado en este último`
- **Resolución:** dinámica: se genera con `it.each` en los dos órdenes de «Primero» y «Segundo»
- **Origen:** ejecutada
- **Revisión probada:** 551272542f9b9d7ccf3eca81aec7e0bd12000fb6
- **Entorno:** El de C16 (simulado, sin navegador ni servidor real)
- **Resultado observado:** Pasa dentro de los 48 de 48 del archivo y 1133 de 1133 de la suite completa. En ambos órdenes, el foco espera en el aviso donde se pulsó «Reintentar» y termina en lo destapado de esa misma zona.
- **Evidencia:** Estas dos pruebas fijan el comportamiento esperado (no fallaban contra `fe0a452`; fallan si se quita el destino alternativo) y se ajustaron en `b23281c` para comprobar la zona exacta. En el mismo archivo, `no se lo quita al aviso de otro que todavía espera su lectura` sí fallaba contra `f8f7788`, dejando el foco en «Campo A».

### C19 · Prioridad de la zona principal sobre el pie y las barras fijas

- **Tipo:** vitest
- **Localizador:** `frontend/src/comun/versionNueva/AvisoDeVersionNueva.test.tsx` › `va a la zona principal aunque se vea menos que el pie o que una barra fija`
- **Origen:** ejecutada
- **Revisión probada:** 551272542f9b9d7ccf3eca81aec7e0bd12000fb6
- **Entorno:** El de C16, con tamaños y `elementFromPoint` simulados (barra fija de 89 px, `main` de 60 px y pie de 172 px)
- **Resultado observado:** 40 de 40 en el archivo (768 ms), dentro de los 1133 de 1133 de la suite completa. Con la zona principal más corta que el pie y que la barra fija, el foco va a la zona principal.
- **Evidencia:** Contra el `devolverElFoco.ts` anterior a `5512725`, esta prueba enfocaba `footer` y la vecina `si de la zona principal solo queda lo que tapa la barra fija, va al pie` enfocaba `header`. El mismo archivo comprueba también que un encabezado no fijo más alto que la zona principal gana el foco. Es la versión unitaria de C13.
