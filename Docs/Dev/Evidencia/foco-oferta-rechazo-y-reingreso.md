<!-- ficha-evidencia: 1 -->
# Foco al rechazar una oferta que cambió y al volver a entrar

Si la oferta cambia mientras se la rechaza, el foco pasa al aviso que lo explica, igual que al contratar (#160). Y si se confirmó una acción, se salió y se volvió a entrar, el éxito que llega tarde se muestra sin mover el foco (#161).

## Ficha

- **Clave:** foco-oferta-rechazo-y-reingreso
- **Capacidad:** Negociación y contratación de una solicitud
- **Requisito:** issue #160: foco en el aviso al rechazar una oferta que cambió; issue #161: el éxito de una sesión anterior no mueve el foco
- **Issue:** #160, #161
- **PR:** pendiente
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

No cambian la API, la autenticación, los permisos ni los textos. La contratación no se oculta ni se deshace.

## Límites

- Dos entradas en el mismo segundo se tratan como la misma sesión: `fechaInicio` llega en segundos (C5).
- Una entrada nueva que la pestaña todavía no leyó también cuenta como la misma, y el foco se mueve (C5).

## Pendiente

`CambiosDelAcuerdo.tsx` enfoca su zona tras un 2xx sin mirar la sesión. No se toca en esta entrega. Se sabe por lectura del código, no por una prueba.

## Con servidor real y con API simulada

Con servidor real se vieron C2, C6, C7, C8 y C9: las cuentas, las cookies, el 409, los 2xx y el estado final son del servidor. El navegador solo demora respuestas ya dadas y, hasta soltarlas, repite al detalle la anterior. C1, C3, C4, C5, C11 y C12 usan API y sesión simuladas. En C13 la cuenta, la cookie y la sesión son del servidor, pero el 409 y la oferta nueva se simulan en el navegador.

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
- **Evidencia:** Los dos componentes reciben el arreglo por `useDecision`, sin editarse.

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
