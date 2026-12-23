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
- **Base verificada:** 25eb4b62f7e96de864205292bdd10f1549eb018f
- **Sustituye:**
  - matriz «Exploración pública de servicios» fila «Precio máximo»
- **Nota en la matriz:** sí: sección «Exploración pública de servicios», fila «Precio máximo»

## Controles

### C1 · Reglas del precio en la API

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/service/ReglasDePrecioTest.java`
- **Origen:** ejecutada
- **Revisión probada:** ccd720116c6ffaca2f560e06e558573a47beb601
- **Entorno:** Windows, JDK 21, `mvnw verify` completo con PostgreSQL 18 en Testcontainers
- **Resultado observado:** 193 pruebas unitarias (1 omitida, ajena al precio) y 643 de integración, 0 fallos. Spotless y SpotBugs sin hallazgos.
- **Evidencia:** Cubre omisiones frente a contradicciones, 0.01, 499.99, el máximo, cero, negativos, más de dos decimales, moneda no admitida, unidad en blanco o de más de 30 caracteres y edición ajena (`ServicioPublicadoIT`). Se ejecutó sobre el árbol previo a los commits; desde entonces, en `backend/` solo cambió un README.

### C2 · Migración con datos previos

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/ActualizacionDePreciosIT.java`
- **Origen:** ejecutada
- **Revisión probada:** ccd720116c6ffaca2f560e06e558573a47beb601
- **Entorno:** El mismo de C1
- **Resultado observado:** `V32` se aplica después de `V90` sin cambiar importes, relaciones ni estados.
- **Evidencia:** Incluida en las 643 pruebas de integración de C1.

### C3 · Actualización real desde develop, demo repetida y vuelta atrás

- **Tipo:** manual
- **Pasos:**
  1. Cargar la demo con una imagen construida desde `25eb4b6`, añadir tres servicios ajenos y editar un precio de demo a C$777.77.
  2. Ejecutar dos veces la carga de esta rama y comparar la huella de servicios (sin su descripción), cuentas, perfiles, solicitudes y calificaciones.
  3. Arrancar el código anterior sobre el esquema nuevo, aplicar «Volver atrás de V32» y volver a arrancarlo.
- **Origen:** ejecutada
- **Revisión probada:** ccd720116c6ffaca2f560e06e558573a47beb601
- **Entorno:** PostgreSQL 18 desechable en Docker
- **Resultado observado:** La huella fue idéntica antes, después de cada carga y tras la vuelta atrás. Se aplicó solo `V32`, fuera de orden. Cinco precios de demo quedaron clasificados; el editado y los tres ajenos, no. El código anterior no arranca con `V32` aplicada y sí después de retirarla.
- **Evidencia:** Versiones tras actualizar, en orden de aplicación: 10, 11, 20 a 23, 30, 31, 40 a 43, 50 a 52, 90 y 32. La descripción de la barbería cambia porque la carga sincroniza los textos.

### C4 · Presentación, formulario y filtro

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/busqueda/paginas/ExplorarServicios.test.tsx` › `el tope compara solo totales y avisa lo que deja fuera`
- **Origen:** ejecutada
- **Revisión probada:** ccd720116c6ffaca2f560e06e558573a47beb601
- **Entorno:** Windows, Node 22
- **Resultado observado:** 513 pruebas en 53 archivos, 0 fallos; formato, lint y build correctos.
- **Evidencia:** El precio se prueba además en `precio.test.ts`, `esquemas.test.ts` y las páginas de alta, edición, detalle y solicitud.

### C5 · Recorrido en navegador

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/precios.spec.ts` › `Precio de un servicio` › `cada modalidad se guarda, se reabre y se lee igual en público`
- **Origen:** ejecutada
- **Revisión probada:** ccd720116c6ffaca2f560e06e558573a47beb601
- **Entorno:** `scripts/e2e-local.mjs`, base nueva
- **Resultado observado:** 21 de 21 recorridos, tres de ellos del precio. El smoke de producción también pasa, con 17 migraciones en base limpia.
- **Evidencia:** Una tarifa de C$150 por hora no aparece bajo un tope de C$500 y vuelve al quitarlo.

### C6 · Lectura en teléfono, tableta y escritorio

- **Tipo:** manual
- **Pasos:**
  1. Publicar precios ficticios de cada modalidad, el importe máximo y una unidad de 30 caracteres sin espacios.
  2. Recorrer once vistas a 375, 768 y 1280 px y comparar `scrollWidth` con `clientWidth`.
- **Origen:** ejecutada
- **Revisión probada:** ccd720116c6ffaca2f560e06e558573a47beb601
- **Entorno:** Chromium de Playwright
- **Resultado observado:** Ninguna de las 33 combinaciones desborda.
- **Evidencia:** Capturas adjuntas en el PR #147.

### C7 · Convivencia con Guardados

- **Tipo:** manual
- **Pasos:**
  1. Mezclar en una copia local `64b4043` (#142) con esta rama y cambiar en Guardados `precioEnFila` por `precioVisible`.
  2. Ejecutar las pruebas de migraciones, guardados, demo y búsqueda.
- **Origen:** ejecutada
- **Revisión probada:** ccd720116c6ffaca2f560e06e558573a47beb601
- **Entorno:** Copia temporal, no publicada
- **Resultado observado:** `V32` y `V60` se aplican juntas. Pasan 41 pruebas de integración y 68 de interfaz, y el tipado.
- **Evidencia:** Hay conflictos de texto por resolver al integrar la segunda rama; el PR los enumera.
