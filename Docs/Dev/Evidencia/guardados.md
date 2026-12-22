<!-- ficha-evidencia: 1 -->
# Guardados privados de servicios y prestadores

Cada cuenta guarda y quita servicios y prestadores en dos listas independientes y las consulta en «Guardados». Sustituye las acciones «Guardar» y «Seguir», que solo existían en el estado local de la pantalla.

## Ficha

- **Clave:** guardados
- **Capacidad:** Guardados de la cuenta
- **Requisito:** #119, E06 · F5 del alcance congelado en #64; visibilidad del descubrimiento público y 33B de `post-mvp.md`
- **Issue:** #119
- **PR:** #142
- **Rama inicial:** feature/guardados
- **Decisión:** no aplica: sin decisión técnica con identificador
- **Base verificada:** 25eb4b6
- **Sustituye:** ninguna

## Controles

### C1 · Aislamiento entre cuentas y persistencia desde otra sesión

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/guardado/GuardadoIT.java` › `cadaCuentaVeYCambiaSoloSuListaTambienDesdeOtraSesion`
- **Origen:** ejecutada
- **Revisión probada:** fe8598b
- **Entorno:** Windows, Java 21, Testcontainers con PostgreSQL 18, `mvnw verify`
- **Resultado observado:** Aprobada junto a las otras ocho de `GuardadoIT` (independencia en los dos sentidos, repetición simultánea, sin sesión ni CSRF, `no-store`, elementos retirados, cuenta restringida, cuenta declarada distinta de la sesión y sin declarar). La suite completa terminó con 178 pruebas unitarias (1 omitida) y 637 de integración, sin fallos ni hallazgos de SpotBugs.
- **Evidencia:** Ana recupera lo guardado desde otra sesión; Bruno ve sus listas vacías y sus bajas sobre los mismos identificadores no tocan las de Ana.

### C2 · Actualización de una base con datos previos

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/ActualizacionConDatosPreviosIT.java` › `v43YV60SeAplicanSinTocarLosDatosExistentes`
- **Origen:** ejecutada
- **Revisión probada:** fe8598b
- **Entorno:** el de C1
- **Resultado observado:** Aprobada.
- **Evidencia:** Desde un esquema sin `V43` ni `V60` (el publicado en `main`) con datos, se aplican exactamente esas dos; se conservan las filas y la cancelación previa queda con `por_revocacion_basica` falso. La base limpia la cubre el resto de la suite.

### C3 · Estados de la interfaz, fallo de red y cambio de cuenta

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/guardados/paginas/Guardados.test.tsx` › `al cambiar de cuenta no queda nada de la lista anterior`
- **Origen:** ejecutada
- **Revisión probada:** f3d33c9
- **Entorno:** Windows, Vitest
- **Resultado observado:** 491 pruebas en 52 archivos, sobre fe8598b (f3d33c9 solo agrega una línea de CSS), todas aprobadas; también formato, lint, tipos y build.
- **Evidencia:** Cubre guardar y quitar con confirmación, repetición rápida, fallo de red con reintento, acceso sin sesión, pestañas con teclado, listas vacías, elemento retirado, limpieza de lista y avisos al cambiar de cuenta, revalidación al foco, rechazo y respuesta en vuelo de la cuenta anterior, y fallo de la relectura tras guardar o quitar en ambos tipos.

### C4 · Recorrido real en teléfono, tableta y escritorio

- **Tipo:** manual
- **Pasos:**
  1. Levantar backend y frontend sobre un PostgreSQL desechable y crear cuentas ficticias por la API; la verificación básica se proyecta con SQL.
  2. Sin sesión abrir un servicio; entrar como Ana, guardar el servicio y al prestador, recargar y volver a entrar.
  3. Quitar el servicio; cortar la red, intentar guardarlo y reintentar.
  4. Entrar como Bruno en el mismo navegador, volver atrás y regresar como Ana.
  5. Dejar al prestador no disponible y abrir las dos pestañas; moverse entre ellas con las flechas.
- **Origen:** ejecutada
- **Revisión probada:** e531e9d
- **Entorno:** Windows, Java 21, PostgreSQL 18 y navegador integrado de Orca a 375, 768 y 1280 píxeles
- **Resultado observado:** El recorrido se cumplió y no hubo desborde horizontal. Encontró tres defectos, corregidos y vueltos a comprobar: el fallo de relectura ocultaba el error sin red, el icono del acceso sin sesión salía sobredimensionado y «Contactar» se estiraba en pantallas anchas.
- **Evidencia:** Capturas con datos ficticios adjuntas en la descripción del PR #142.

### C5 · Una pestaña con la cuenta anterior no lee ni cambia la nueva

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/guardado/GuardadoIT.java` › `unaPestanaConLaCuentaAnteriorNoLeeNiCambiaLaQueEntroDespues`
- **Origen:** ejecutada
- **Revisión probada:** fe8598b
- **Entorno:** el de C1
- **Resultado observado:** Aprobada.
- **Evidencia:** Con la cookie de Bruno y la cabecera de Ana, las cinco operaciones responden 409 `CUENTA_CAMBIADA` sin datos, y las dos listas de Bruno quedan como estaban.

### C6 · Cambio de cuenta entre dos pestañas reales

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/guardados.spec.ts` › `dos pestañas: la que quedó con la cuenta anterior no lee ni cambia la nueva`
- **Origen:** ejecutada
- **Revisión probada:** fe8598b
- **Entorno:** Windows, `scripts/e2e-local.mjs` con proyecto Compose propio y PostgreSQL 18
- **Resultado observado:** Aprobada.
- **Evidencia:** Sin evento de foco y con sesión de menos de 60 s, pulsar «Quitar» responde 409 y la pantalla pasa a la cuenta nueva sin avisos ajenos; al volver Ana su selección sigue intacta; una respuesta en vuelo y «atrás» no recuperan la lista anterior.
