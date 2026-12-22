<!-- ficha-evidencia: 1 -->
# Contador de trabajos completados en el perfil público

El perfil público muestra cuántas solicitudes completó una persona como prestador, separado de sus calificaciones y de su portafolio. No hay cambios de esquema.

## Ficha

- **Clave:** trabajos-completados
- **Capacidad:** Perfil público del prestador
- **Requisito:** #121, E08 · F2 del alcance congelado en #64
- **Issue:** #121
- **PR:** #141
- **Rama inicial:** feature/trabajos-completados
- **Decisión:** no aplica: sin decisión técnica con identificador
- **Base verificada:** 7952ddbc55db3c2afcdfa6709803753a6d6f0f16
- **Sustituye:** ninguna

## Controles

### C1 · Caso de aceptación, estados excluidos y rol de cliente

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/calificacion/TrabajosCompletadosIT.java` › `cuentaSoloLoCompletadoComoPrestadorConOSinCalificacion`
- **Origen:** ejecutada
- **Revisión probada:** 453e88a
- **Entorno:** Windows, Java 21, Testcontainers con PostgreSQL real, `mvnw verify`
- **Resultado observado:** Aprobada. La suite completa terminó con 176 pruebas unitarias y 627 de integración, sin fallos.
- **Evidencia:** Cero al inicio; dos completadas y una calificada dan 2 y 1 aunque la cuenta haya contratado y terminado otro trabajo como cliente; pendiente, rechazada, cancelada y aceptada no suman; al completar la aceptada da 3 y 1, y se mantiene al volver a leer.

### C2 · Independencia de los servicios visibles y privacidad del agregado

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/calificacion/TrabajosCompletadosIT.java` › `elTotalNoDependeDeLosServiciosVisiblesYNoExponeDeDondeSale`
- **Origen:** ejecutada
- **Revisión probada:** 453e88a
- **Entorno:** el de C1
- **Resultado observado:** Aprobada.
- **Evidencia:** Con el servicio inactivo y el prestador no disponible el total sigue en 1, y la respuesta pública no trae identificadores de solicitud, cliente, descripción, ubicación ni correo.

### C3 · Presentación de cero, uno y varios

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/busqueda/paginas/PrestadorPublico.test.tsx` › `contador propio, aun sin calificaciones ni portafolio`
- **Resolución:** dinámica: nombre generado con `it.each`
- **Origen:** ejecutada
- **Revisión probada:** 453e88a
- **Entorno:** Windows, Vitest
- **Resultado observado:** Aprobados los tres casos; la suite completa terminó con 472 pruebas en 51 archivos. También pasaron formato, lint, tipos y build.
- **Evidencia:** El contador usa singular y plural y aparece aunque no haya calificaciones, portafolio ni servicios.

### C4 · Perfil real en teléfono, tableta y escritorio

- **Tipo:** manual
- **Pasos:**
  1. Levantar backend y frontend sobre un PostgreSQL desechable y crear cuentas ficticias por la API; la verificación básica se proyecta con SQL.
  2. Completar dos solicitudes como prestador, calificar una, y contratar y completar una como cliente.
  3. Abrir el perfil a 375, 768 y 1280 píxeles, y uno sin trabajos.
  4. Completar otra solicitud sin calificarla, recargar dos veces.
- **Origen:** ejecutada
- **Revisión probada:** 453e88a
- **Entorno:** Windows, Java 21, PostgreSQL 18 y Chrome headless
- **Resultado observado:** 2 trabajos y 1 calificación; el perfil nuevo muestra 0; después 3 y 1, estable al recargar. Sin desborde horizontal en los tres anchos.
- **Evidencia:** Capturas tomadas fuera del árbol; falta adjuntarlas al PR porque el perfil de navegador previsto no tenía sesión de GitHub.
