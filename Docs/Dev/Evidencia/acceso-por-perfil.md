<!-- ficha-evidencia: 1 -->
# El acceso principal sigue a la sesión y al perfil de prestador

«Ir a mi panel» y «Panel principal» llevaban a `/explorar`, pasando antes por `/panel`, a quien no tenía perfil de prestador. Ahora cada quien ve su destino directo:

| Estado | Acceso | Destino |
|---|---|---|
| Sin sesión | «Creá tu cuenta» | `/registro` |
| Sesión sin perfil de prestador | «Explorar servicios» | `/explorar` |
| Con perfil de prestador | «Ir a mi panel» | `/panel` |
| Segundo factor pendiente | «Verificar segundo factor» | `/verificar-segundo-factor` |

Aplica al cierre de «Para empresas», al banner y menú del encabezado, al menú de «Explorar» (solo muestra el panel a prestadores) y a «Inicio» de la barra lateral. La decisión vive en `frontend/src/capacidades/accesoPrincipal.ts`. No cambian permisos, rutas ni API.

Solo deciden una sesión y un perfil confirmados: mientras se consultan, se revalidan o tras un fallo, lo que queda en caché no ofrece ningún enlace. En la primera consulta y tras un fallo, «Para empresas» muestra la carga o el aviso con «Reintentar», el encabezado omite el acceso e «Inicio» de la barra lateral queda sin destino.

Al revalidar (por ejemplo, al volver a la ventana) el control no se desmonta: queda en su sitio sin `href`, como botón con «Cargando…», y recuerda el clic primario o Enter/espacio, sin modificadores. Ctrl, Shift, Meta, Alt y el botón central no se recuerdan; con el enlace confirmado hacen lo que haga el navegador. Navega solo si se confirman la misma cuenta y su perfil, con el destino vigente. Lo descarta otra cuenta, la sesión perdida o con segundo factor nuevo, un fallo, otra ruta, otra pulsación o tecla y el desmontaje. El cuarto estado no estaba en la decisión del issue: con el segundo factor pendiente el perfil no se puede consultar, y se reutiliza la acción que ya ofrecía el menú.

La primera versión (`2afb697`) decidía con datos en caché y dejaba «Inicio» en `/panel` sin perfil conocido; la auditoría del PR lo marcó como bloqueo y C6 a C9 cubren la corrección. En `ec7bdcd` el control desaparecía al revalidar y se perdía el primer clic al volver a la ventana ([revisión del PR](https://github.com/ceiba-ni/moica/pull/154#issuecomment-8019009439)); C10 a C13 cubren ese arreglo. En `c0a463c` un Ctrl+clic o Shift+clic pendiente terminaba navegando en la pestaña actual; C14 cubre la corrección.

## Ficha

- **Clave:** acceso-por-perfil
- **Capacidad:** Navegación: acceso principal según sesión y perfil de prestador
- **Requisito:** Criterios de aceptación de #153
- **Issue:** #153
- **PR:** #154
- **Rama inicial:** fix/acceso-panel-perfil
- **Decisión:** no aplica: decisión de producto registrada en el issue #153 (23/12/2026)
- **Base verificada:** b3d7534
- **Sustituye:**
  - ficha `navegacion-e2e` (controles C2, C3)

## Controles

### C1 · El comportamiento anterior se reproduce en la base

- **Tipo:** comando
- **Localizador:** `npx vitest run src/capacidades/accesoPrincipal.test.tsx` en `frontend`
- **Origen:** ejecutada
- **Revisión probada:** b3d7534
- **Resultado observado:** 10 de 12 fallan con el código de la base; pasan «sin sesión» y el cierre de sesión.
- **Evidencia:** La prueba se escribió antes del cambio y se corrió sobre la base sin modificar.

### C2 · Estados, carga, error, segundo factor y cambio de cuenta

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/accesoPrincipal.test.tsx`
- **Origen:** ejecutada
- **Revisión probada:** 833fbe1
- **Resultado observado:** La suite completa del frontend pasa 604 de 604. Formato, lint, typecheck y build en verde.
- **Evidencia:** El caso «al cambiar de cuenta» deja sin responder el perfil de la segunda cuenta y comprueba que no queda el acceso de la primera.

### C3 · Destino directo y contenido definitivo con backend real

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/paginas-institucionales.spec.ts` › `con sesión sin perfil de prestador llevan a crearlo y directo a explorar`
- **Origen:** ejecutada
- **Revisión probada:** 833fbe1
- **Entorno:** Windows, Chromium, proyecto Compose `moica-e2e-153` en el puerto 18153, PostgreSQL 18 con volumen recién creado
- **Resultado observado:** Suite E2E completa 33 de 33 sin reintentos. El historial de direcciones tras el clic solo contiene `/explorar`.
- **Evidencia:** Los casos vecinos cubren sin sesión, prestador y las transiciones crear perfil, salir y cambiar de cuenta.

### C4 · Repetición de los recorridos afectados

- **Tipo:** comando
- **Localizador:** `npx playwright test paginas-institucionales -g "con sesión|sin sesión|sigue a la sesión" --repeat-each=20 --retries=0` en `frontend`
- **Origen:** ejecutada
- **Revisión probada:** 833fbe1
- **Entorno:** el de C3
- **Resultado observado:** 100 de 100 (5 recorridos, 20 veces cada uno), sin reintentos.
- **Evidencia:** No se añadieron esperas fijas ni se subieron tiempos de espera.

### C5 · Revisión visual y de accesibilidad en tres anchos

- **Tipo:** manual
- **Pasos:**
  1. Capturar portada con menú abierto y cierre de «Para empresas» a 375, 768 y 1280 px, sin sesión, como cliente y como prestador, en la base y con el cambio.
  2. Medir desborde horizontal y ejecutar axe en cada captura.
- **Origen:** ejecutada
- **Revisión probada:** 833fbe1
- **Entorno:** el de C3, cuentas sintéticas
- **Resultado observado:** Sin desborde. Sin sesión, axe no reporta nada; con sesión reporta `region` por el banner de bienvenida fuera de un landmark, igual en la base.
- **Evidencia:** Comparativas adjuntas al PR.

### C6 · Los bloqueos de la primera versión se reproducen

- **Tipo:** comando
- **Localizador:** `npx vitest run src/capacidades/accesoPrincipal.transitorios.test.tsx` en `frontend`
- **Origen:** ejecutada
- **Revisión probada:** 2afb697
- **Resultado observado:** 6 de 8 fallan: «Inicio» en tres rutas, cambio de identidad retenido y error de sesión y de perfil con caché. Pasan segundo factor y sesión perdida.
- **Evidencia:** Los 3 recorridos E2E transitorios también fallan contra el frontend de esa revisión.

### C7 · Estados transitorios con backend real

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/paginas-institucionales.spec.ts` › `otra cuenta en otra pestaña: al volver no se ofrece el panel anterior`
- **Origen:** ejecutada
- **Revisión probada:** dbaacde
- **Entorno:** el de C3, volumen recién creado
- **Resultado observado:** Suite E2E completa 36 de 36 sin reintentos. Los 3 recorridos transitorios, 20 veces cada uno, 60 de 60.
- **Evidencia:** Solo se repitieron los recorridos transitorios, que son los sensibles a carreras; los de estados finales ya constan en C4 y los cubre la suite completa. La respuesta se retiene o se sustituye en el navegador, sin esperas fijas en las pruebas.

### C8 · Suite unitaria tras la corrección

- **Tipo:** comando
- **Localizador:** `npx vitest run` en `frontend`
- **Origen:** ejecutada
- **Revisión probada:** dbaacde
- **Entorno:** equipo local compartido, con la CPU ocupada por otros procesos
- **Resultado observado:** 612 pruebas. En local ninguna corrida completa quedó en verde: entre 2 y 9 fallos distintos cada vez, por espera agotada. La misma suite en 2afb697 dio 604 de 604 y 599 de 604 en dos corridas seguidas. Los archivos afectados de acceso, 72 de 72 en una corrida, y `accesoPrincipal.test.tsx` 12 de 12 en cinco. Formato, lint, typecheck y build en verde.
- **Evidencia:** No se subieron tiempos de espera. El resultado de la suite completa que vale para esta revisión es el del CI, anotado en el PR.

### C9 · Estados transitorios a la vista

- **Tipo:** manual
- **Pasos:**
  1. Con una cuenta prestadora sintética en «Para empresas», retener la sesión y después responderla con 500, al recuperar el foco.
  2. Capturar a 375, 768 y 1280 px en 2afb697 y con la corrección, midiendo desborde y axe en el cierre.
- **Origen:** ejecutada
- **Revisión probada:** dbaacde
- **Resultado observado:** Antes seguía «Ir a mi panel»; ahora se ve la carga o el aviso con «Reintentar». Sin desborde y sin hallazgos de axe en el cierre.
- **Evidencia:** Comparativa adjunta al PR.

### C10 · La pérdida del clic se reproduce en el navegador

- **Tipo:** comando
- **Localizador:** `npx playwright test paginas-institucionales -g "clic al recuperar"` en `frontend`
- **Origen:** ejecutada
- **Revisión probada:** ec7bdcd
- **Entorno:** Windows, Chromium, backend real, proyecto Compose `moica-e2e-153` en el puerto 18153
- **Resultado observado:** Los 6 recorridos con 40, 200 y 800 ms fallan: tras el foco y el clic en el mismo punto, la dirección sigue en `/para-empresas`. Las 16 unitarias nuevas de entonces también fallan. Las pruebas se escribieron antes del arreglo y se corrieron contra el frontend sin modificar.
- **Evidencia:** El clic usa las coordenadas previas al foco, sin esperar a que el localizador reaparezca. El foco se simula con un evento; no es un cambio de ventana real.

### C11 · Clic y teclado durante la revalidación

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/accesoPrincipal.gesto.test.tsx`
- **Origen:** ejecutada
- **Revisión probada:** b89f877
- **Resultado observado:** 17 de 17 en la suite completa, que pasa 629 de 629. Formato, lint, typecheck y build en verde. Las pruebas de C2 y C6 pasan sin cambiar sus aserciones.
- **Evidencia:** Cubre CTA, banner e «Inicio» (con Guardados), Enter y espacio, gesto repetido, cambio de cuenta, segundo factor, 401, 500, perfil perdido o fallido y otra navegación.

### C12 · Recorridos de foco con backend real y repetidos

- **Tipo:** comando
- **Localizador:** `npx playwright test paginas-institucionales -g "clic al recuperar|estados transitorios" --repeat-each=20 --retries=0` en `frontend`
- **Origen:** ejecutada
- **Revisión probada:** 8a56e33
- **Entorno:** el de C10, volumen recién creado
- **Resultado observado:** 200 de 200 (10 recorridos, 20 veces cada uno). Antes, la suite E2E completa 43 de 43 sin reintentos.
- **Evidencia:** La latencia de 40, 200 y 800 ms es la condición probada. El commit posterior solo añade una prueba unitaria.

### C13 · El control pendiente no se mueve

- **Tipo:** manual
- **Pasos:**
  1. Con una cuenta prestadora sintética, retener la sesión y recuperar el foco en el cierre de «Para empresas» y en el banner.
  2. A 375, 768 y 1280 px, comparar la caja del control antes y durante, medir desborde y ejecutar axe sobre cada zona.
- **Origen:** ejecutada
- **Revisión probada:** 8a56e33
- **Resultado observado:** La caja es idéntica en los seis casos, sin desborde y sin hallazgos de axe en la zona medida.
- **Evidencia:** Comparativa capturada en local; se adjunta al PR al publicar.

### C14 · Los gestos modificados no se convierten en navegación diferida

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/accesoPrincipal.gesto.test.tsx`
- **Origen:** ejecutada
- **Revisión probada:** 79b1f1d
- **Resultado observado:** Antes del arreglo fallan 9 (Ctrl, Shift, Meta, Alt y botón central pendientes; Enter/espacio con modificador). Después, 32 de 32; los archivos afectados, 400 de 400. Formato, lint, typecheck, build y `git diff --check` en verde. En Chromium con API simulada, confirmado: Ctrl, Shift y botón central abren otra pestaña sin mover la original; pendiente: ningún gesto modificado navega ni abre nada, y el clic ordinario llega a `/panel`.
- **Evidencia:** Las comprobaciones de «no navega» ahora vacían la cola antes de afirmar; sin eso las negativas pasaban también sin el arreglo. La suite completa y el E2E de C11 y C12 son de revisiones anteriores y no se repitieron; queda el CI al publicar. El aspecto no cambia, así que C13 sigue valiendo.

## Residuales fuera de esta entrega

- axe marca `region` en el banner de bienvenida con sesión (previo).
- «Convertite en prestador» ofrece «Creá tu cuenta» mientras carga la sesión (previo).
- Si falla la consulta de sesión, el encabezado ofrece «Regístrate» (previo).
- `obtenerPerfil` trata cualquier 404 como «sin perfil», también uno de otra causa (previo).
- Si la revalidación no responde, el clic queda en espera hasta que haya respuesta, otra acción o se salga de la pantalla (no hay límite de tiempo propio).
- En `/guardados` la barra ya no se reemplaza al confirmar la sesión; el contenido privado se sigue desmontando.
