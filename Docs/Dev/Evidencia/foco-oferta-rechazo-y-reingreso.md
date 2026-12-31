<!-- ficha-evidencia: 1 -->
# Foco al rechazar una oferta que cambió y al volver a entrar

Si la oferta cambia mientras se la rechaza, el foco pasa al aviso que lo explica, igual que al contratar (#160). Si se confirmó una acción o un cambio de acuerdo, se salió y se volvió a entrar, el éxito tardío se muestra sin mover el foco (#161, #181). Y el campo donde se escribe sigue a la vista cuando llegan el acuerdo, los cambios o los contactos (#161).

## Ficha

- **Clave:** foco-oferta-rechazo-y-reingreso
- **Capacidad:** Negociación y contratación de una solicitud
- **Requisito:** issue #160: foco en el aviso al rechazar una oferta que cambió; issue #161: el éxito de una sesión anterior no mueve el foco y el campo donde se escribe sigue a la vista; issue #181: el éxito tardío de un cambio de acuerdo no mueve el foco
- **Issue:** #160, #161, #181
- **PR:** #180
- **Rama inicial:** robertofabiot/160-y-161
- **Decisión:** no aplica: corrección de accesibilidad que no cambia reglas, permisos ni contrato
- **Base verificada:** bb79002fd7424987a3f6ef47adfd7cde3d62158d
- **Sustituye:** ninguna

## Qué cambia

La ficha `foco-oferta-cambiada` (#157) no se edita. Dos de sus afirmaciones dejan de valer:

- «No cambia el rechazo de una oferta, que sigue dejando el foco en `body` cuando llega otra revisión». Ahora el foco pasa al aviso, con las mismas condiciones que al contratar.
- «Cuando la aceptación termina bien, el foco va a «Acuerdo» aunque la persona esté en el chat, también si la respuesta es de una aceptación hecha antes de volver a entrar». Sigue siendo así dentro de la misma sesión. Si la pestaña ya leyó otra, el acuerdo se muestra y el foco no se mueve.

Lo segundo vale para aceptar, rechazar y ofertar. Cuenta la sesión en la que se envió, no la que abrió la pregunta. Si el éxito llega mientras se comprueba la sesión, se espera a que el detalle se destape: con la misma sesión el foco va al resultado, salvo que otro control ya lo haya recuperado. «Volver» sigue enfocando la sección «Oferta».

El aviso de que algo cambió también espera a que el detalle se destape. Antes, si la versión nueva llegaba justo cuando se terminaba de comprobar la sesión, el foco podía quedar en `body`. Ya pasaba al contratar antes de esta entrega. El arreglo vale además para completar y para los cambios del acuerdo, que usan el mismo aviso.

Tras la revisión R1 se sumaron tres cambios en esta rama (commits `55926ae` a `ce3dc64`):

- **Cambios del acuerdo (#181, `f77e3e1`, `c5fd87f`, refactors `8c17eda` y `bbeb03b`).** Antes, `CambiosDelAcuerdo.tsx` enfocaba su zona tras cualquier éxito sin mirar la sesión. Ahora solo lo hace dentro de la misma sesión y cuando el detalle ya se destapó. Volver o cancelar sigue enfocando «Cambios del acuerdo». No cambian `useDecision.ts`, sus firmas ni el contrato del componente.
- **Campo donde se escribe a la vista (F1 de #161, `6addc72`, `71ec5c4`, `ce3dc64`, refactors `9468639` y `e62de38`).** El hook nuevo `useCampoALaVista` mantiene a la vista el campo de texto enfocado cuando el contenido lo mueve. No toca el foco y respeta lo que mueve la persona, el `scroll-padding` y el tamaño de `visualViewport`. Con el detalle tapado espera a que el campo recupere el foco. `DetalleDeSolicitud.tsx` lo aplica al detalle entero.
- **Prueba inestable (`55926ae`).** Se corrigió una carrera en `AccionesDeContratada.test.tsx`, introducida por `e7e2304` en este mismo PR (ver C16).

No cambian la API, la autenticación, los permisos ni los textos. La contratación no se oculta ni se deshace.

## Límites

- Dos entradas en el mismo segundo se tratan como la misma sesión: `fechaInicio` llega en segundos (C5).
- Una entrada nueva que la pestaña todavía no leyó también cuenta como la misma, y el foco se mueve (C5).
- Un error de campo tardío (por ejemplo, un 400 con error en `motivo`) mueve el foco dentro del mismo formulario si el foco seguía en su botón de enviar (`FormularioDeCambio.tsx`). Si se está escribiendo en el chat, no lo mueve.
- Si la ventana cambia de tamaño con el detalle tapado, al destaparse la página se mueve para mostrar el campo (`useCampoALaVista.ts`).
- Si la persona se desplaza en el mismo cuadro en que llega un cambio, vale lo que se veía en el cuadro anterior y la página puede volver al campo (`useCampoALaVista.ts`).
- El teclado en pantalla de un teléfono no se probó. Tampoco hay en el repositorio una prueba del zoom de `visualViewport`.
- `scroll-padding` en porcentaje se leería como píxeles (`useCampoALaVista.ts`); hoy el aviso de #176 usa píxeles exactos. Si falta `ResizeObserver` (jsdom), el hook no hace nada. Algo fijo que tape sin reservar `scroll-padding` no se detecta; hoy no hay nada así en el detalle.
- No se probaron Android, Linux físico, HTTPS ni lector de pantalla.

## Con servidor real y con API simulada

Con servidor real se vieron C2, C6, C7, C8, C9, C15 y C19: las cuentas, las cookies, el 409, los 2xx y el estado final son del servidor. El navegador solo demora respuestas ya dadas y, hasta soltarlas, repite al detalle la anterior. C1, C3, C4, C5, C11, C12, C14, C16, C17 y C18 usan API y sesión simuladas (C17 y C18 simulan además `ResizeObserver` y geometría). En C13 la cuenta, la cookie y la sesión son del servidor, pero el 409 y la oferta nueva se simulan en el navegador.

## Posiciones del campo de mensaje (#161)

Borde superior en píxeles (el campo mide `98 px` de alto). Entra entero hasta `y=622` con `720 px` de alto y hasta `y=926` con `1024 px`. «Soltar» es al llegar el resultado; «final», al terminar las consultas siguientes (los contactos se retienen aparte). **Negrita**: queda cortado o fuera.

Datos medidos en una versión anterior del arreglo, que no está en esta rama. Respecto de esa versión, `6addc72` solo suma olvidar el campo desmontado dentro de un `[inert]` y aclarar un comentario, `71ec5c4` solo ajusta la prueba y `ce3dc64` suma rechazar y retirar un cambio.

| Tamaño | Operación | Antes | Sin arreglo: soltar / final | Con arreglo: soltar / final |
|---|---|---|---|---|
| 320×720 | contratar | 311 | **647 / 673** | 622 / 622 |
| 375×720 | contratar | 311 | **637 / 663** | 622 / 622 |
| 768×1024 | contratar | 463 | 825 / 851 | 825 / 851 |
| 1280×720 | contratar | 311 | **673 / 699** | 622 / 622 |
| 320×720 | proponer un cambio | 618 | 618 / **644** | 618 / 622 |
| 768×1024 | aceptar un cambio | 922 | 922 / **948** | 922 / 926 |

Resumen del resto en esa misma versión anterior:

- `rechazar la oferta` sube el campo y nunca lo saca de la vista en los cuatro tamaños (`188`, `185`, `391` y `266` con y sin arreglo): por eso queda como `control:`.
- Los demás cambios de acuerdo a `720 px` de alto siguen el mismo patrón (`618 / 644` sin arreglo y `618 / 622` con arreglo). `proponer un cambio` a `768×1024` partió de `922` y quedó en `619 / 645`.
- En `contratar, tapado`, sin arreglo quedó en `673` (`320`), `663` (`375`), `851` (`768`, `control:`) y `699` (`1280`); con arreglo en `622` (`320`, `375`, `1280`) y `851` (`768`).

En la versión final (medida sobre `71ec5c4` y ampliada en `ce3dc64`), la prueba lleva el campo contra el borde antes de soltar los contactos, porque a `320×720` el navegador a veces anclaba solo al cerrar la confirmación (4 de 17 corridas en la versión anterior). Así, al terminar los contactos:

- `320×720`, `375×720` y `1280×720` (`contratar`, `proponer`, `aceptar`, `rechazar` y `retirar` un cambio): sin arreglo `644`, con arreglo `622` (límite `622`).
- `768×1024` (las mismas): sin arreglo `948`, con arreglo `926` (límite `926`).
- `contratar, tapado`: sin arreglo `673` (`320`), `663` (`375`) y `699` (`1280`); con arreglo `622`, o `194` a `320×720` cuando ancla el navegador (1 de 3 corridas).

`rechazar` y `retirar` un cambio se agregaron en `ce3dc64`, en los cuatro tamaños, y las ocho pruebas nuevas fallan sin el arreglo con las mismas posiciones finales que las demás.

## Convivencia con el PR #176

En una copia local sin publicar se unieron sin conflictos las puntas `ce3dc64` y `6f74b4a` de `feature/pwa-instalada` (árbol `98fe3620785e41cd573c6e52c70245eb6f0b553b`). `typecheck`, `lint`, `format:check` y `build` terminaron sin errores. Pasaron `chat-a-la-vista` y `foco-tras-reingreso` (`51` de `51`, `2.1m`), y `pwa` y `sesion-en-otra-pestana` (`43` de `43`, `1.2m`).

Con el aviso real visible, las `45` mediciones dejaron el campo a la vista (mide `98 px`), con foco, texto y selección `[9, 14]` conservados y sin errores de `ResizeObserver`. Al contratar (tres veces cada fila, arriba / abajo):

| Escenario | Tamaño | Aviso (arriba / alto / reserva) | Antes | Final |
|---|---|---|---|---|
| Sin reintento | 375×667 | 535 / 132 / 140px | 238,4 / 336,4 | 149,8 / 247,8 |
| Sin reintento | 1280×720 | 648 / 72 / 80px | 295 / 393 | 542,4 / 640,4 |
| Sin reintento | 320×568 | 412 / 156 / 164px | 177,9 / 275,9 | 177,8 / 275,8 |
| 503 y «Reintentar» | 375×667 | 535 / 132 / 140px | 238,4 / 336,4 | 149,8 / 247,8 |
| 503 y «Reintentar» | 1280×720 | 648 / 72 / 80px | 295 / 393 | 542,4 / 640,4 |
| 503 y «Reintentar» | 320×568 | 412 / 156 / 164px | 177,9 / 275,9 | 177,8 / 275,8 |
| 503, aviso pospuesto y «Reintentar» | 375×667 | ya no está | 238,4 / 336,4 | 149,8 / 247,8 |
| 503, aviso pospuesto y «Reintentar» | 1280×720 | ya no está | 295 / 393 | 622,4 / 720,4 |
| 503, aviso pospuesto y «Reintentar» | 320×568 | ya no está | 177,9 / 275,9 | 177,8 / 275,8 |

Al proponer y al aceptar un cambio el campo se mueve menos de `1 px` en los tres escenarios (`18` de `18`): al proponer queda en `239,1 / 337,1` (`375×667`), `295,2 / 393,2` (`1280×720`) y `177,6 / 275,6` (`320×568`); al aceptar, en `237,8 / 335,8`, `295,4 / 393,4` y `176,8 / 274,8`.

Después de esa medición, #176 sumó un arreglo que solo cambia el destino del foco al posponer en Explorar; no toca el chat. La prueba en `chat-a-la-vista.spec.ts` simula el aviso porque el PR #176 todavía no está en esta rama.

## Controles

### C1 · El rechazo de una oferta que cambió lleva el foco al aviso (#160)

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/solicitud/componentes/NegociacionDeSolicitud.test.tsx` › `tras el 409 por oferta cambiada al rechazar, el foco pasa al aviso y Tab sigue en la oferta nueva`
- **Resolución:** dinámica: título tomado de `it.each`
- **Origen:** ejecutada
- **Revisión probada:** b54ef4d4c438b4d45aa4cad379f174756e4330a8
- **Entorno:** Linux, Node 26.15.1, jsdom, API y sesión simuladas
- **Resultado observado:** Con el producto de `6baf9f6` y las pruebas de esta revisión fallan 3 de 44: esta, la oferta nueva que llega antes de confirmar el rechazo y confirmar el rechazo ya con la entrada nueva. Con el arreglo pasan las 44.
- **Evidencia:** El fallo es el esperado: el aviso aparece y no tiene el foco. Se envía un solo rechazo, con la revisión vieja.

### C2 · El mismo rechazo con dos sesiones reales (#160)

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/marketplace.spec.ts` › `Recorrido principal del marketplace` › `si la oferta cambia mientras se rechaza, el foco queda en el aviso y la nueva sigue vigente`
- **Origen:** ejecutada
- **Revisión probada:** 2555de31bdc161cfd691fe396990804986f9fc51
- **Entorno:** Compose aislado con backend y PostgreSQL 18 reales sobre Podman, Chromium
- **Resultado observado:** Pasa. Con el producto de `6baf9f6` y la prueba de `b54ef4d` falla en «aviso enfocado a 375px»: el aviso se ve y no tiene el foco.
- **Evidencia:** En la corrida que falla, el servidor respondió 409 `OFERTA_DESACTUALIZADA` al rechazo. Después la solicitud seguía `PENDIENTE` y la oferta `VIGENTE`, en su revisión 2, de C$900. Solo fallaba el foco. Con el arreglo, axe no encuentra infracciones en 320, 375, 768 y 1280 px.

### C3 · El éxito de una sesión anterior no le quita el foco al chat

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/solicitud/componentes/NegociacionDeSolicitud.test.tsx` › `si ya se entró de nuevo y se escribe en el chat, el éxito anterior al %s deja el foco ahí`
- **Resolución:** dinámica: título con `%s` de `it.each`
- **Origen:** ejecutada
- **Revisión probada:** 01a3da80b0131dee018218b1efbff30f43d75282
- **Entorno:** Linux, Node 26.15.1, jsdom, API y sesión simuladas
- **Resultado observado:** 76 de 76 en el archivo. Con el producto de `b54ef4d` fallan 18, todas por el foco.
- **Evidencia:** Para aceptar, rechazar y ofertar: se ve el resultado y el chat no pierde el foco ni un instante. También se comprueban la misma sesión releída con otro desfase, el foco en el paso que se cierra, abrir en una sesión y enviar en otra, otra solicitud, otra cuenta, sesión cerrada y error tardío. Quitar solo el arreglo de «Acuerdo» hace fallar 6 pruebas; solo el de «Oferta», 13; no anotar la sesión al enviar, 6.

### C4 · Con el detalle tapado se espera a que se destape

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/solicitud/componentes/NegociacionDeSolicitud.test.tsx` › `si la sesión y el éxito al %s llegan casi juntos, espera a que el detalle se destape de verdad`
- **Resolución:** dinámica: título con `%s` de `it.each`
- **Origen:** ejecutada
- **Revisión probada:** 01a3da80b0131dee018218b1efbff30f43d75282
- **Entorno:** Linux, Node 26.15.1, jsdom, API y sesión simuladas
- **Resultado observado:** Pasa. Sin mirar si el detalle sigue `inert` fallan las 3 de este caso; sin ninguna espera, 12; sin respetar a quien recuperó el foco, 3.
- **Evidencia:** Mientras sigue tapado el foco está en `body`. Al destaparse va al resultado con la misma sesión, se queda en el chat si ahí se devolvió y no se mueve con otra sesión. Este caso salió de una carrera vista en Chromium: con una versión previa del arreglo, 6 de 30 repeticiones perdían el foco al soltar las dos respuestas seguidas; con la definitiva, 0 de 60. Ese guion de repetición no está en el repositorio.

### C5 · Los dos límites, cada uno con su prueba

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/solicitud/componentes/NegociacionDeSolicitud.test.tsx` › `límite: dos entradas en el mismo segundo cuentan como la misma sesión`
- **Origen:** ejecutada
- **Revisión probada:** 01a3da80b0131dee018218b1efbff30f43d75282
- **Entorno:** Linux, Node 26.15.1, jsdom, API y sesión simuladas
- **Resultado observado:** Pasa, y también `límite: una entrada nueva que la pestaña no leyó cuenta como la misma sesión`.
- **Evidencia:** En los dos casos el foco va a «Acuerdo» aunque se esté en el chat. Es lo que se acepta, no un arreglo.

### C6 · Volver a entrar y seguir escribiendo, contra el servidor

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/foco-tras-reingreso.spec.ts` › `El éxito de una sesión anterior no mueve el foco (#161)` › `al ${accion}, si ya se volvió a entrar, el foco y lo escrito siguen en el chat`
- **Resolución:** dinámica: título armado con la acción
- **Origen:** ejecutada
- **Revisión probada:** 2555de31bdc161cfd691fe396990804986f9fc51
- **Entorno:** Compose aislado con backend y PostgreSQL 18 reales sobre Podman, Chromium
- **Resultado observado:** Pasa al aceptar y al rechazar. Con el producto de `b54ef4d` fallan las dos porque el chat pierde el foco.
- **Evidencia:** Se confirma con teclado, se cierra la sesión y se entra con la misma cuenta y otra `fechaInicio`. El 2xx se suelta antes de los 10 s en que el cliente abandona, y no aparece el error de tiempo agotado. Se ve el resultado, lo escrito sigue y se puede seguir escribiendo. La API dice `ACEPTADA` al aceptar; al rechazar, solicitud `PENDIENTE` y oferta `RECHAZADA`. axe sin infracciones en la sección.

### C7 · Detalle tapado en un navegador, que sí aplica `inert`

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/foco-tras-reingreso.spec.ts` › `El éxito de una sesión anterior no mueve el foco (#161)` › `si el éxito llega con el detalle tapado y la sesión es la misma, al destaparse enfoca el acuerdo`
- **Origen:** ejecutada
- **Revisión probada:** 2555de31bdc161cfd691fe396990804986f9fc51
- **Entorno:** Compose aislado con backend y PostgreSQL 18 reales sobre Podman, Chromium
- **Resultado observado:** Pasa. Con el producto de `b54ef4d` falla: el foco se pierde en `body`.
- **Evidencia:** El acuerdo ya está en la página, oculto, y el foco sigue en `body` hasta que llega la sesión.

### C8 · Orden real con dos pestañas, usando la interfaz

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/foco-tras-reingreso.spec.ts` › `El éxito de una sesión anterior no mueve el foco (#161)` › `con dos pestañas, salir en una lleva la otra a iniciar sesión y el éxito tardío no trae nada`
- **Origen:** ejecutada
- **Revisión probada:** 2555de31bdc161cfd691fe396990804986f9fc51
- **Entorno:** Compose aislado con backend y PostgreSQL 18 reales sobre Podman, Chromium
- **Resultado observado:** Pasa, y también con el producto de `b54ef4d`: describe lo que ya ocurría, no el arreglo.
- **Evidencia:** Al cerrar sesión en la segunda pestaña, el canal `moica-sesion` avisa a la primera, que pregunta, recibe 401 y va a iniciar sesión. En la corrida anotada tardó unos 6 ms, antes de que se volviera a entrar. Al entrar de nuevo en la segunda, la primera se queda en iniciar sesión. El 2xx tardío no trae el acuerdo ni sus datos, y el servidor dice `ACEPTADA`. Por este camino el defecto no llega a verse.

### C9 · Dos pestañas, si la primera recibe tarde quién está

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/foco-tras-reingreso.spec.ts` › `El éxito de una sesión anterior no mueve el foco (#161)` › `con dos pestañas, si la primera recién lee la sesión tras el reingreso, el foco sigue en el chat`
- **Origen:** ejecutada
- **Revisión probada:** 92d691786db0f718e1ca5f326ee29c111e575cfc
- **Entorno:** Compose aislado con backend y PostgreSQL 18 reales sobre Podman, Chromium
- **Resultado observado:** Pasa. El archivo completo da 25 de 25 con cada prueba repetida 5 veces, en serie y también con 5 trabajadores a la vez. Con el producto de `b54ef4d` falla porque el chat pierde el foco.
- **Evidencia:** Mismo recorrido por la interfaz, reteniendo lo que el servidor contesta a la primera pestaña sobre su sesión. La consulta que sale con el cierre trae un 401; al volver a entrar, el segundo aviso del canal la cancela y lanza otra, que trae la entrada nueva. La prueba espera a tener esta última antes de soltar. No pasa por iniciar sesión, y ahí sí aparecía el defecto. La versión anterior de la prueba no esperaba: si se demora 600 ms el aviso del canal, falla 2 de 2 porque entrega el 401, y la actual pasa 2 de 2. Esa demora se hizo en una copia desechable.

### C10 · Suite completa del frontend

- **Tipo:** comando
- **Localizador:** `npm run test` en `frontend`
- **Origen:** ejecutada
- **Revisión probada:** e7e2304c5336aa18bd1ef09d5c1fed62f2e1c93c
- **Entorno:** Linux, Node 26.15.1, jsdom, API y sesión simuladas
- **Resultado observado:** 1100 de 1100 en 74 archivos.
- **Evidencia:** Formato, lint, tipos y build sin errores. En el Compose de C2 pasan 43 de 43 recorridos: `marketplace`, `acuerdos`, `sesion-en-otra-pestana` y `foco-tras-reingreso`.

### C11 · El aviso de la oferta espera a que el detalle se destape

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/solicitud/componentes/NegociacionDeSolicitud.test.tsx` › `si la oferta cambió al %s y el detalle sigue tapado, el aviso toma el foco al destaparse`
- **Resolución:** dinámica: título con `%s` de `it.each`
- **Origen:** ejecutada
- **Revisión probada:** e7e2304c5336aa18bd1ef09d5c1fed62f2e1c93c
- **Entorno:** Linux, Node 26.15.1, jsdom, API y sesión simuladas
- **Resultado observado:** Pasa al aceptar y al rechazar. Sin el arreglo del aviso fallan las dos: el foco se pide con el detalle todavía tapado.
- **Evidencia:** Se demora solo el aviso de React Query a la pantalla que tapa, así que el hueco se da siempre. El foco pasa al aviso una sola vez. Con otra sesión no se mueve, y si otro control lo tomó antes del destape, se lo deja; esos dos casos ya pasaban sin el arreglo.

### C12 · Lo mismo al completar y en los cambios del acuerdo

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/solicitud/componentes/AccionesDeContratada.test.tsx` › `si el cambio llega con la sesión ya leída y el detalle aún tapado, el aviso toma el foco al destaparse`
- **Origen:** ejecutada
- **Revisión probada:** e7e2304c5336aa18bd1ef09d5c1fed62f2e1c93c
- **Entorno:** Linux, Node 26.15.1, jsdom, API y sesión simuladas
- **Resultado observado:** Pasa, y también `si otra propuesta llega con la sesión ya leída y el detalle aún tapado, el aviso toma el foco al destaparse`, en `CambiosDelAcuerdo.test.tsx`. Sin el arreglo del aviso fallan las dos.
- **Evidencia:** Los dos reciben el aviso por `useDecision`. `AccionesDeContratada.tsx` no se editó para ese arreglo. `CambiosDelAcuerdo.tsx` se editó después, en `f77e3e1`, por el éxito tardío de #181.

### C13 · Repetición en Chromium de la versión nueva y la sesión casi juntas

- **Tipo:** manual
- **Pasos:**
  1. Confirmar con teclado, contestar 409 y retener la consulta del detalle que le sigue.
  2. Volver a la ventana y retener la consulta de la sesión.
  3. Soltar las dos seguidas, primero el detalle, y mirar dónde queda el foco. Repetir 60 veces al aceptar y 60 al rechazar.
- **Origen:** ejecutada
- **Revisión probada:** e7e2304c5336aa18bd1ef09d5c1fed62f2e1c93c
- **Entorno:** El Compose de C2, Chromium y un guion que no se guarda en el repositorio. El 409 y la oferta nueva son simulados.
- **Resultado observado:** Ninguna de las 120 pierde el foco. Con el producto anterior al arreglo (`6d303b4`) quedaba en `body` 31 de 60 veces al aceptar y 35 de 60 al rechazar.
- **Evidencia:** Los dos productos se midieron con el mismo guion y a la vez, con el equipo cargado por otras pruebas. La proporción depende de los tiempos de cada equipo: la revisión, con otro guion, vio 3 de 30 y 2 de 30 en `696fe01`, y 1 de 30 al aceptar en `bb79002`.

### C14 · El éxito tardío de un cambio de acuerdo no le quita el foco al chat (#181)

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/solicitud/componentes/CambiosDelAcuerdo.test.tsx` › `si ya se entró de nuevo y se escribe en el chat, el éxito tardío al %s no genera focusin ni mueve el foco`
- **Resolución:** dinámica: título con `%s` de `it.each`
- **Origen:** ejecutada
- **Revisión probada:** ce3dc64b143c91f0db65af4216eb132a2ce13532
- **Entorno:** Linux, Node 26.15.1, jsdom, API y sesión simuladas
- **Resultado observado:** 79 de 79 en el archivo sobre `ce3dc64` (commit de arreglo `f77e3e1`). Contra el `CambiosDelAcuerdo.tsx` de `5ff6aec`, con una versión anterior del archivo de pruebas (66 casos, antes de añadir los 13 casos extra), fallaron 16 de 66: las 4 operaciones en sesión anterior y los 3 casos de detalle tapado × 4.
- **Evidencia:** Cubre `proponer`, `aceptar`, `rechazar` y `retirar`: misma sesión, mismo instante en otro desfase horario, sesión anterior con el foco en el chat (sin `focusin` ni `blur`), sesión anterior con el foco aún en la pregunta, error 500 tardío y 409 tardío de sesión anterior, detalle tapado (3 casos), sesión leída con el detalle aún `inert`, entrada posterior al éxito, dos envíos seguidos, «Volver» de confirmación y cancelar el formulario. En la revisión de este arreglo, sin comparar la sesión en `useFocoDelResultado` fallaron las 8 de sesión anterior y sin respetar a quien recuperó el foco al destaparse fallaron las 4 del chat. Sobre `f77e3e1`, quitar `key={solicitud.idSolicitudServicio}` en `AcuerdoDeSolicitud.tsx` hizo fallar la prueba de otra solicitud con la misma `versionDelAcuerdo`. Las dos pruebas `control: con otra cuenta, el éxito tardío no muestra ni enfoca nada de la solicitud anterior` y `control: con la sesión cerrada, el éxito tardío no muestra ni enfoca nada de la solicitud anterior` pasan también sin el arreglo y se cuentan como controles.

### C15 · Cambios de acuerdo tras volver a entrar, con servidor real (#181)

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/foco-tras-reingreso.spec.ts` › `El éxito tardío de un cambio de acuerdo no mueve el foco (#181)` › `al ${cambio} un cambio, si ya se volvió a entrar, el foco y lo escrito siguen en el chat`
- **Resolución:** dinámica: título armado con el cambio
- **Origen:** ejecutada
- **Revisión probada:** ce3dc64b143c91f0db65af4216eb132a2ce13532
- **Entorno:** Compose aislado con backend y PostgreSQL 18 reales sobre Podman, Chromium
- **Resultado observado:** Pasan 12 de 12 en el archivo sobre `ce3dc64` (5 de #161 y 7 de #181; `4.5m` junto con el resto de la segunda parte de E2E), sin reintentos. En la revisión de este arreglo, contra el `CambiosDelAcuerdo.tsx` de `5ff6aec`, fallaron 6 de 7 recorridos de #181 por `toBeFocused()`.
- **Evidencia:** Para `proponer`, `aceptar`, `rechazar` y `retirar`: se confirma con teclado, se vuelve a entrar con otra `fechaInicio`, se escribe en el chat y se suelta el 200. Foco y texto siguen en el chat, la API refleja el acuerdo y el ajuste esperados y axe no encuentra infracciones en la sección del acuerdo. También pasan el caso con detalle tapado y misma sesión y el de dos pestañas con lectura tardía de la sesión. El recorrido `control: con dos pestañas y un cambio de acuerdo, salir en una desmonta el detalle y el éxito tardío no trae nada` pasa también sin el arreglo y se cuenta como control.

### C16 · Arreglo de la prueba inestable de `AccionesDeContratada`

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/solicitud/componentes/AccionesDeContratada.test.tsx` › `el foco que estaba en la pregunta pasa al aviso cuando se destapa`
- **Origen:** ejecutada
- **Revisión probada:** ce3dc64b143c91f0db65af4216eb132a2ce13532
- **Entorno:** Linux, Node 26.15.1, jsdom, API y sesión simuladas
- **Resultado observado:** 14 de 14 en el archivo sobre `ce3dc64` (arreglo en `55926ae`). Medido sobre `55926ae`, 15 corridas de 5 en 5 a la vez dieron 15 verdes y 0 rojas.
- **Evidencia:** Era una carrera de la prueba introducida por `e7e2304`, dentro de este mismo PR, no un defecto del producto. `volverYQueCambie()` llamaba a `soltar()` fuera de `act` y seguía en cuanto el aviso era visible, antes de que corrieran el `MutationObserver` y el efecto de `useDecision`. Corridas previas en la revisión del arreglo (archivo entero, 5 o 6 procesos a la vez): `origin/develop` (`bb79002`) y `e7e2304^` dieron 15 verdes y 0 rojas; `e7e2304` dio 4 verdes y 11 rojas; `5ff6aec` dio 10 verdes y 5 rojas (y al probar cambios de acuerdo, 2 fallos de 5 tanto antes como después). El arreglo cambia `soltar();` por `await act(async () => soltar());`; también se probó `waitFor` (15/15 verdes), pero `act` detecta un defecto artificial (`nadieLoTiene = true`) 5 de 5 veces frente a 2 de 5.

### C17 · `useCampoALaVista` mantiene a la vista el campo enfocado (#161)

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/solicitud/hooks/useCampoALaVista.test.tsx` › `lo justo para que el campo se vea entero, sin animación y sin tocar el foco`
- **Origen:** ejecutada
- **Revisión probada:** ce3dc64b143c91f0db65af4216eb132a2ce13532
- **Entorno:** Linux, Node 26.15.1, jsdom, `ResizeObserver` y geometría simulados
- **Resultado observado:** 31 de 31 en el archivo sobre `ce3dc64` (implementación en `6addc72`). El hook no existía antes de este cambio; sobre `6addc72`, romper 20 reglas de a una hizo fallar al menos una prueba en cada caso.
- **Evidencia:** Cubre `textarea`, `input` de texto, campo más alto que la ventana, `scroll-padding-top`, `scroll-padding-bottom`, `StrictMode`, no mover cuando el usuario desplazó o cambió de control, espera mientras está tapado y olvido de un campo desmontado junto con su `[inert]`.

### C18 · En el detalle, el acuerdo y los contactos no sacan el chat de la vista (#161)

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/solicitud/paginas/DetalleDeSolicitud.test.tsx` › `no saca el campo de la vista: ni el acuerdo ni los contactos, que llegan después`
- **Origen:** ejecutada
- **Revisión probada:** ce3dc64b143c91f0db65af4216eb132a2ce13532
- **Entorno:** Linux, Node 26.15.1, jsdom, API, `ResizeObserver` y geometría simulados
- **Resultado observado:** 18 de 18 en el archivo sobre `ce3dc64`. También pasa `tampoco si llega mientras se comprueba la sesión`. Sin `useCampoALaVista`, ambas pruebas fallan con `expected 686 to be 600` (medido en una versión anterior del arreglo, antes de `6addc72`).
- **Evidencia:** El foco y el texto `'Llego a las nueve'` se conservan cuando llegan el acuerdo y los contactos, también si llegan mientras se comprueba la sesión.

### C19 · El campo de mensaje sigue a la vista con servidor real (#161)

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/chat-a-la-vista.spec.ts` › `El campo donde se escribe no se va de la vista (#161)` › `${control}${tamano.width}×${tamano.height}: al ${operacion}, el campo sigue a la vista`
- **Resolución:** dinámica: título armado con control, tamaño y operación
- **Origen:** ejecutada
- **Revisión probada:** ce3dc64b143c91f0db65af4216eb132a2ce13532
- **Entorno:** Compose aislado con backend y PostgreSQL 18 reales sobre Podman, Chromium
- **Resultado observado:** 39 de 39 en `ce3dc64` (sin reintentos; `3.2m` junto con el resto de la primera parte de E2E). Con `--repeat-each=2` pasó 78 de 78. Sin el arreglo fallaron 24 de 39.
- **Evidencia:** De las 39 pruebas, 15 pasan también sin el arreglo y se cuentan como controles: las 5 con `control:` en el nombre (`rechazar la oferta` en los cuatro tamaños y `contratar, tapado` a `768×1024`) y las 10 dentro de `Controles a 320×720` y `Controles a 1280×720`. Las 24 regresiones cubren `contratar`, `proponer un cambio`, `aceptar un cambio`, `rechazar un cambio` y `retirar un cambio` en `320×720`, `375×720`, `768×1024` y `1280×720`; `contratar, tapado` en `320×720`, `375×720` y `1280×720`; y el aviso fijo simulado con `scroll-padding-bottom` de `128px` (exigiendo que no haya idas y vueltas ni más de un movimiento en un cuadro). Las ocho pruebas de `rechazar` y `retirar` un cambio se añadieron en `ce3dc64` y todas fallan sin el arreglo. Cero cuadros pintados con el campo fuera de la vista, conservando foco, `'Llevo la llave'` y la selección `'llave'`. Ver la tabla de posiciones arriba.

### C20 · Suites completas en `ce3dc64`

- **Tipo:** comando
- **Localizador:** `npx vitest run --shard=1/2` en `frontend`
- **Origen:** ejecutada
- **Revisión probada:** ce3dc64b143c91f0db65af4216eb132a2ce13532
- **Entorno:** Linux, Node 26.15.1, jsdom (Vitest); dos Compose aislados con backend y PostgreSQL 18 reales sobre Podman, Chromium (E2E)
- **Resultado observado:** Vitest en dos partes: 38 archivos y 579 pruebas, y 37 archivos y 600 pruebas (total: 75 archivos y 1179 pruebas). E2E completos en dos partes simultáneas: 69 (`3.2m`) y 93 (`4.5m`), total 162, sin reintentos.
- **Evidencia:** Pasaron los 162. Entre ellos, `chat-a-la-vista` (`39`), `foco-tras-reingreso` (`12`), `acuerdos` (`8`) y `marketplace` (`4`). `format:check`, `lint`, `typecheck` y `build` terminaron sin errores. Los E2E se ejecutaron contra dos Compose aislados sobre Podman con un envoltorio local; para reproducirlos con `npx playwright test …`, el Compose tiene que estar ya en marcha en la dirección de `playwright.config.ts`. El comando documentado del repositorio es `npm run test:e2e`, que levanta el entorno (no se usó en esta corrida).
