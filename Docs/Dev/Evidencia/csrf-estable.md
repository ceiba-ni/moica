<!-- ficha-evidencia: 1 -->
# Token CSRF estable entre peticiones ordinarias

Una mutación ya no responde 403 porque otra petición autenticada terminó en medio. El token cambia solo cuando cambia la autenticación.

Causa: con sesiones sin estado, `SessionManagementFilter` no encuentra un contexto guardado y trata cada petición autenticada como un inicio de sesión, así que la estrategia de CSRF borraba `XSRF-TOKEN` y emitía otro. El 403 observado en el run de CI 51237678942 es compatible con esa causa, pero su traza no se conservó: no se afirma que fuera la de ese caso.

## Ficha

- **Clave:** csrf-estable
- **Capacidad:** Seguridad transversal: protección CSRF de la sesión
- **Requisito:** `Docs/Dev/ContratoDeApi.md`, «Proteccion CSRF»
- **Issue:** no aplica: defecto transversal sin issue propio, detectado al integrar #142
- **PR:** #148
- **Rama inicial:** fix/estabilizacion-csrf
- **Decisión:** no aplica: sin decisión técnica con identificador
- **Base verificada:** 4e6a0f5
- **Sustituye:** ninguna

## Controles

### C1 · La causa se reproduce en la base y la corrige el cambio

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/auth/TokenCsrfIT.java` › `unaMutacionConElTokenLeidoAntesDeOtraRespuestaSigueValiendo`
- **Origen:** ejecutada
- **Revisión probada:** f8d0cc1
- **Entorno:** Windows, Java 21, Testcontainers con PostgreSQL 18
- **Resultado observado:** Con `src/main` de 4e6a0f5 y estas mismas pruebas, 9 de 11 fallan; las 2 que pasan son los controles de protección (token ausente o incorrecto, sesión expirada). Con la corrección pasan las 11.
- **Evidencia:** Cubre lecturas y mutaciones simultáneas, rotación en inicio de sesión (también al cambiar de cuenta), segundo factor, desactivación, cambio de contraseña y cierre, intentos fallidos que no rotan, y cierre con lecturas en vuelo.

### C2 · Suite completa del backend

- **Tipo:** comando
- **Localizador:** `./mvnw clean verify` en `backend`
- **Origen:** ejecutada
- **Revisión probada:** f8d0cc1
- **Entorno:** el de C1
- **Resultado observado:** 178 unitarias (1 omitida) y 648 de integración, sin fallos ni hallazgos de SpotBugs; Spotless conforme.
- **Evidencia:** Incluye las pruebas de 401 y 403, TOTP administrativo, Guardados con cambio de cuenta y revocación de sesiones.

### C3 · El reintento del recorrido administrativo no choca con sus propios datos

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/administracion.spec.ts` › `revisa verificación, asigna moderación, resuelve y deja visible la medida`
- **Origen:** ejecutada
- **Revisión probada:** 8389c55
- **Entorno:** Windows, Node 22, proyecto Compose desechable
- **Resultado observado:** Suite completa 22 de 22 sin reintentos. Con un fallo inyectado, el fixture de la base muere en el reintento con `duplicate key` de `uq_documento_verificacion_clave`; el nuevo se recupera tanto con fallo temprano como al final del recorrido (dos repeticiones de cada uno). Cinco repeticiones seguidas sin fallos.
- **Evidencia:** El fallo inyectado fue temporal y no se versionó.

### C4 · Token rotado y atributos en la imagen de producción

- **Tipo:** manual
- **Pasos:**
  1. Desde la raíz del repositorio, con Docker en marcha, ejecutar `node scripts/smoke-produccion.mjs`.
  2. Comprobar que termina sin errores; crea y retira su propio proyecto Compose.
- **Origen:** ejecutada
- **Revisión probada:** f8d0cc1
- **Entorno:** Windows, Docker, perfil `prod`, base desechable
- **Resultado observado:** PASS. El inicio de sesión entrega un `XSRF-TOKEN` nuevo con `Secure` y `SameSite=Lax`, sin `HttpOnly`; registro, cierre y revocación siguen exigiendo CSRF.
- **Evidencia:** Recorrido por Nginx con registro, sesión, reinicio y revocación.
