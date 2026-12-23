<!-- ficha-evidencia: 1 -->
# Precio de un servicio: modalidad, unidad, moneda y negociación

Un importe publicado dice si es un total, un mínimo o una tarifa, y se lee igual en todas las vistas.

## Ficha

- **Clave:** precios-servicios
- **Capacidad:** Precio de los servicios publicados
- **Requisito:** `DefinicionProducto.md` §6 y regla 21; decisiones 61, 68, 69, 70 y 71 del equipo para #116
- **Issue:** #116
- **PR:** #147
- **Rama inicial:** feature/precios-servicios
- **Decisión:** D-PRE-01
- **Base verificada:** 4e6a0f5b9d62bb0d6da7166a066d4be57528a4c3
- **Sustituye:**
  - matriz «Exploración pública de servicios» fila «Precio máximo»
- **Nota en la matriz:** sí: sección «Exploración pública de servicios», fila «Precio máximo»

## Controles

### C1 · Reglas del precio en la API

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/service/ReglasDePrecioTest.java`
- **Origen:** ejecutada
- **Revisión probada:** 749dd5ee9d18dadc0c740c284baba62865378d3e
- **Entorno:** Windows, JDK 21, `mvnw verify` completo con PostgreSQL 18 en Testcontainers
- **Resultado observado:** 215 pruebas unitarias (1 omitida, ajena al precio) y 657 de integración, 0 fallos. Spotless y SpotBugs sin hallazgos.
- **Evidencia:** Cubre omisiones frente a contradicciones, 0.01, 499.99, el máximo, cero, negativos, más de dos decimales, moneda no admitida, unidad en blanco o de más de 30 caracteres y edición ajena. Por HTTP, `ServicioPublicadoIT` envía 42 valores de tipo contradictorio (ordinales, números por booleanos, cadenas, listas y objetos) al crear y al editar: todos responden 400 y la fila queda idéntica. También rechaza `OTRA` con el nombre de una unidad de la lista y conserva la fila anterior que ya lo tuviera.

### C2 · Migración con datos previos

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/ActualizacionDePreciosIT.java`
- **Origen:** ejecutada
- **Revisión probada:** 749dd5ee9d18dadc0c740c284baba62865378d3e
- **Entorno:** El mismo de C1
- **Resultado observado:** `V32` se aplica después de `V60` y `V90` sin cambiar importes, relaciones, estados ni guardados.
- **Evidencia:** Incluida en las 657 pruebas de integración de C1, junto con `ActualizacionConDatosPreviosIT`, que llega a `V43` y `V60` desde una base anterior.

### C3 · Actualización, demo repetida y recuperación con la demo desactivada

- **Tipo:** manual
- **Pasos:**
  1. Cargar la demo con una imagen de `4e6a0f5` (con `V60` y `V90`, sin `V32`), añadir servicios ajenos y guardados, y editar un precio de demo a C$777.77.
  2. Arrancar esta rama con la demo desactivada y después cargar su demo dos veces.
  3. Editar un texto y una modalidad, respaldar con `pg_dump`, retirar `V32` como indica «Volver atrás de V32» y arrancar `4e6a0f5` con la demo desactivada.
  4. Contrastar en una copia la carga de la demo anterior, y restaurar el respaldo en una base nueva con esta rama.
- **Origen:** ejecutada
- **Revisión probada:** 749dd5ee9d18dadc0c740c284baba62865378d3e
- **Entorno:** PostgreSQL 18 desechable en Docker, datos ficticios
- **Resultado observado:** La huella de todas las columnas y filas de todas las tablas, salvo las cinco columnas de `V32`, es la misma al actualizar. También lo es antes y después de retirar `V32`, tras arrancar la versión anterior y al restaurar. El esquema retirado es idéntico al de `4e6a0f5` y conserva `V60`. La segunda carga de la demo no cambia nada y el C$777.77 se conserva.
- **Evidencia:** La carga de la demo anterior sí devuelve C$777.77 a C$400 y el texto editado al de la semilla; por eso la recuperación exige mantenerla desactivada. `DatosDemostracion.md` enumera los campos que reescribe cada versión.

### C4 · Presentación, formulario y filtro

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/busqueda/paginas/ExplorarServicios.test.tsx` › `el tope compara solo totales y avisa lo que deja fuera`
- **Origen:** ejecutada
- **Revisión probada:** 749dd5ee9d18dadc0c740c284baba62865378d3e
- **Entorno:** Windows, Node 22
- **Resultado observado:** 590 pruebas en 55 archivos, 0 fallos; formato, lint y build correctos.
- **Evidencia:** Los enlaces con `499.999`, `0.001`, `0x100`, `1e3`, cero, negativos o sobre el máximo no filtran, salen de la dirección, conservan los demás filtros y lo avisan; los válidos comparan el importe que muestran. El precio se prueba además en `precio.test.ts`, `esquemas.test.ts` y las páginas de alta, edición, detalle y solicitud.

### C5 · Recorrido en navegador

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/precios.spec.ts` › `Precio de un servicio` › `cada modalidad se guarda, se reabre y se lee igual en público`
- **Origen:** ejecutada
- **Revisión probada:** 749dd5ee9d18dadc0c740c284baba62865378d3e
- **Entorno:** `scripts/e2e-local.mjs`, base nueva
- **Resultado observado:** 27 de 27 recorridos, cinco de ellos del precio. El smoke de producción también pasa, con 18 migraciones en base limpia.
- **Evidencia:** Una tarifa de C$150 por hora no aparece bajo un tope de C$500 y vuelve al quitarlo.

### C6 · Lectura en teléfono, tableta y escritorio

- **Tipo:** manual
- **Pasos:**
  1. Publicar precios ficticios de cada modalidad, el importe máximo y una unidad de 30 caracteres sin espacios.
  2. Recorrer once vistas a 375, 768 y 1280 px y comparar `scrollWidth` con `clientWidth`.
- **Origen:** ejecutada
- **Revisión probada:** 749dd5ee9d18dadc0c740c284baba62865378d3e
- **Entorno:** Chromium de Playwright
- **Resultado observado:** Ninguna de las 33 combinaciones desborda. Los dos avisos nuevos, de unidad repetida y de tope inválido, tampoco en los tres anchos.
- **Evidencia:** Capturas adjuntas en el PR #147. Las 33 combinaciones se midieron en `ccd7201`; las vistas no cambiaron desde entonces, salvo los avisos.

### C7 · Convivencia con Guardados

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/precios.spec.ts` › `Precio de un servicio` › `Guardados lee el mismo precio en cada modalidad al guardar, recargar y quitar`
- **Origen:** ejecutada
- **Revisión probada:** 749dd5ee9d18dadc0c740c284baba62865378d3e
- **Entorno:** El de C5, con #142 ya integrado desde develop
- **Resultado observado:** Detalle y Guardados leen igual C$499.99 por trabajo, Desde C$450 por trabajo, C$150 por hora, C$900 por persona, A convenir y C$500 de referencia. Quitar, recargar y volver a guardar conserva el precio.
- **Evidencia:** Los cuatro recorridos de `guardados.spec.ts`, con el 409 y el cambio de cuenta entre pestañas, pasan en el mismo árbol, igual que `GuardadoIT` y `Guardados.test.tsx`. Se consolidó en 18 el conteo de migraciones del README, la guía de despliegue y el smoke, que atiende la observación menor de la revisión de #142.
