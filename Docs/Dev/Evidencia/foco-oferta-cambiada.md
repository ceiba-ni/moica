<!-- ficha-evidencia: 1 -->
# Foco al cambiar la oferta mientras se contrata

Si la oferta cambia mientras se decide contratarla, la confirmación se descarta y el foco pasa al aviso que lo explica. No se contrata nada. Si entre tanto se volvió a entrar, el aviso de la decisión anterior no toma el foco en la sesión nueva.

## Ficha

- **Clave:** foco-oferta-cambiada
- **Capacidad:** Negociación y contratación de una solicitud
- **Requisito:** issue #157: foco en un aviso visible y accesible tras el 409, sin quitarlo a quien ya está en otro control
- **Issue:** #157
- **PR:** #159
- **Rama inicial:** feature/foco-oferta-409
- **Decisión:** no aplica: corrección de accesibilidad que no cambia reglas, permisos ni contrato
- **Base verificada:** fe6a4d03a12dc9b9ad72974e2340dbfaf65218b8
- **Sustituye:** ninguna

## Qué cambia

Antes, el foco quedaba en `body`. Ahora pasa al aviso solo si la confirmación descartada lo tenía, tanto si el cambio llega con el 409 como con la consulta periódica. Además, lo que se estaba decidiendo en una solicitud ya no aparece al pasar a otra que estaba en caché. La sesión se reconoce por `fechaInicio`, no solo por la cuenta: volver a leer la misma sesión conserva la recuperación.

No cambia el rechazo de una oferta, que sigue dejando el foco en `body` cuando llega otra revisión. Tampoco el cierre de la solicitud por la otra persona, ni el éxito: cuando la aceptación termina bien, el foco va a «Acuerdo» aunque la persona esté en el chat, también si la respuesta es de una aceptación hecha antes de volver a entrar. Es igual en la base `fe6a4d0` (contrastado en Vitest con API, sesión y respuesta simuladas) y queda como residual. Si la pestaña aún no leyó la sesión nueva cuando llega el 409, o dos entradas caen en el mismo segundo, se las trata como una sola.

## Controles

C1 a C5 se ejecutaron sobre `c92e10b`, antes de que el foco dependiera de la sesión. C3, C4 y C5 no se repitieron después; C6 y C7 cubren ese cambio.

### C1 · El foco pasa al aviso, por 409 o por la consulta periódica

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/solicitud/componentes/NegociacionDeSolicitud.test.tsx` › `tras el 409 por oferta cambiada, el foco pasa al aviso y Tab sigue en la oferta nueva`
- **Origen:** ejecutada
- **Revisión probada:** c92e10b3726aac21233c9754f16b84920d35c766
- **Entorno:** Windows, Node 22, API simulada
- **Resultado observado:** 27 de 27 en el archivo. Con el producto de `fe6a4d0` y las cuatro primeras pruebas nuevas fallan tres: las dos de foco y la de cambio de solicitud.
- **Evidencia:** Un solo envío con la revisión vieja, no aparece «Acuerdo», el foco queda en el aviso y Tab sigue en «Aceptar oferta». Otra actualización no lo vuelve a mover. La llegada antes de confirmar la cubre `si la oferta nueva llega antes de confirmar, el foco también pasa al aviso`.

### C2 · No se quita el foco a quien ya está en otro control

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/solicitud/componentes/NegociacionDeSolicitud.test.tsx` › `si ya se pasó a otro control, el rechazo tardío no le quita el foco`
- **Origen:** ejecutada
- **Revisión probada:** c92e10b3726aac21233c9754f16b84920d35c766
- **Entorno:** Windows, Node 22, API simulada
- **Resultado observado:** Pasa. Retirando del producto la condición del foco, el reinicio de la marca, la clave por solicitud o el propio enfoque, cada retirada hace fallar al menos una prueba del archivo.
- **Evidencia:** El foco se queda donde la persona lo puso, también tras un descarte anterior (`tras un descarte anterior, otro posterior no mueve el foco de donde esté`). Cambiar de solicitud no arrastra la confirmación ni el aviso (`al pasar a otra solicitud no arrastra la confirmación ni su aviso`).

### C3 · Recorrido real con dos sesiones

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/marketplace.spec.ts` › `Recorrido principal del marketplace` › `si la oferta cambia mientras se confirma, el foco queda en el aviso y no se contrata`
- **Origen:** ejecutada
- **Revisión probada:** c92e10b3726aac21233c9754f16b84920d35c766
- **Entorno:** Compose aislado con backend y PostgreSQL 18 reales, Chromium. La imagen se construyó antes del commit con el mismo producto; `c92e10b` solo añade una prueba de Vitest a lo ejecutado.
- **Resultado observado:** 48 de 48 recorridos sobre base vacía. Con el producto de `fe6a4d0` este caso falla porque el aviso no tiene el foco.
- **Evidencia:** El servidor responde 409 `OFERTA_DESACTUALIZADA`; solo las consultas del detalle del cliente se retienen con la respuesta anterior hasta que contesta. axe sin hallazgos en la sección, y después se acepta la oferta nueva solo con teclado, con el foco en «Acuerdo».

### C4 · Teléfono, tableta, escritorio y controles de foco

- **Tipo:** manual
- **Pasos:**
  1. Con datos ficticios, confirmar la oferta con teclado a 375, 768 y 1280 px mientras el prestador la cambia.
  2. Repetir con error 500, sin red, éxito con dos Enter, foco en otro control, navegación, cambio de cuenta, cierre de sesión y dos pestañas.
- **Origen:** ejecutada
- **Revisión probada:** c92e10b3726aac21233c9754f16b84920d35c766
- **Entorno:** El mismo Compose que C3, mismo producto, guion de Playwright externo al repositorio. El 500 y la falta de red se interceptan en el navegador.
- **Resultado observado:** En los tres tamaños el foco queda en el aviso, visible y con contorno, sin desborde; en la base quedaba en `body`. El error conserva el botón, el éxito enfoca «Acuerdo» y los demás controles no mueven el foco.
- **Evidencia:** Capturas comparativas sintéticas preparadas para adjuntar al PR, todavía sin publicar.

### C5 · Suite completa del frontend

- **Tipo:** comando
- **Localizador:** `npm run test` en `frontend`
- **Origen:** ejecutada
- **Revisión probada:** c92e10b3726aac21233c9754f16b84920d35c766
- **Entorno:** Windows, Node 22, equipo cargado por otro trabajo, sin cambiar tiempos límite
- **Resultado observado:** Sin pasada verde completa en este SHA: 733 de 744, con 11 fallos por tiempo de espera en 9 archivos. Al reejecutar esos archivos, pasan 107 de 109 en la tanda de ocho, 27 de 27 en el de negociación y los dos restantes pasan solos, 20 de 20 y 32 de 32.
- **Evidencia:** Los 11 fallos son 7 pruebas que superan 5 s y 4 esperas de 1 s de `findBy`. Cinco de los 9 archivos no montan el detalle de solicitud. Antes, sin la última prueba añadida y con el mismo producto, la suite dio 743 de 743. Formato, lint, tipos y build correctos en este SHA.

### C6 · La decisión de una sesión anterior no mueve el foco

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/solicitud/componentes/NegociacionDeSolicitud.test.tsx` › `si ya se entró de nuevo con la misma cuenta, el 409 anterior no mueve el foco al aviso`
- **Origen:** ejecutada
- **Revisión probada:** 22c7605dad707f2135c027d5ddc18c0f51c7c9a2
- **Entorno:** Windows, Node 22, API simulada
- **Resultado observado:** 34 de 34 en el archivo. Con el producto de `4bbc0bc` fallan dos: esta y `una pregunta de la entrada anterior no gobierna el foco, y la siguiente sí`.
- **Evidencia:** Pasan además el foco en el chat, la relectura de la misma sesión, confirmar ya con la sesión nueva, otra cuenta y la sesión cerrada. Quitar la comparación de sesión, la anotación al abrir, la anotación al confirmar o la comparación por instante hace fallar al menos una prueba.

### C7 · Dos pestañas y rutas ordinarias en navegador

- **Tipo:** manual
- **Pasos:**
  1. En una pestaña, confirmar la oferta con teclado y retener la respuesta. En otra del mismo contexto, cerrar sesión y entrar con la misma cuenta.
  2. Volver a la primera, soltar el 409 y comprobar el foco. Repetir con el foco en el chat y releyendo la misma sesión.
  3. Repetir a 375, 768 y 1280 px sin reingreso, con dos descartes, reintento, cambio de solicitud, cambio de cuenta y la consulta periódica.
- **Origen:** ejecutada
- **Revisión probada:** 22c7605dad707f2135c027d5ddc18c0f51c7c9a2
- **Entorno:** Chromium sin interfaz y Vite en loopback, con copia del guion de la auditoría Astra, externa al repositorio. La API, la sesión y el 409 son interceptados: no hubo backend, base de datos ni cookies reales.
- **Resultado observado:** Tras el reingreso el foco no pasa al aviso y la oferta nueva se muestra; con el producto de `4bbc0bc` el mismo guion falla porque el aviso toma el foco. Releer la misma sesión y las rutas sin reingreso siguen llevando el foco al aviso o dejándolo donde estaba.
- **Evidencia:** Registros y capturas sintéticas guardados fuera del repositorio, sin publicar.
