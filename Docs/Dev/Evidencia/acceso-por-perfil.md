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

Mientras se resuelve la sesión o el perfil no se ofrece ningún enlace; si la consulta falla, «Para empresas» avisa y deja reintentar, y el encabezado omite el enlace. La barra lateral conserva `/panel` hasta saber que la cuenta no es prestadora. El cuarto estado no estaba en la decisión del issue: con el segundo factor pendiente el perfil no se puede consultar, y se reutiliza la acción que ya ofrecía el menú.

## Ficha

- **Clave:** acceso-por-perfil
- **Capacidad:** Navegación: acceso principal según sesión y perfil de prestador
- **Requisito:** Criterios de aceptación de #153
- **Issue:** #153
- **PR:** pendiente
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
