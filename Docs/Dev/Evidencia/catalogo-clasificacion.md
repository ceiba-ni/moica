<!-- ficha-evidencia: 1 -->
# Catálogo de 11 categorías con una categoría secundaria opcional

Cada servicio tiene una categoría principal con subcategoría y, si quiere, una secundaria sin subcategoría. Aparece al explorar cualquiera de las dos, una sola vez, y el filtro por subcategoría solo mira la principal. Sustituye la taxonomía de demostración de tres categorías y la regla de una sola categoría por servicio.

## Ficha

- **Clave:** catalogo-clasificacion
- **Capacidad:** Clasificación, publicación y descubrimiento de servicios
- **Requisito:** #114, alcance de #64
- **Issue:** #114
- **PR:** pendiente
- **Rama inicial:** feature/catalogo-clasificacion
- **Decisión:** D-CAT-01
- **Base verificada:** b3d7534
- **Sustituye:** ninguna

## Controles

### C1 · Actualizar una base con V90 y anuncios en las nueve subcategorías

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/ActualizacionDeCatalogoIT.java` › `v33YV91ReclasificanSinCambiarIdentificadoresNiReferencias`
- **Origen:** ejecutada
- **Revisión probada:** 837549a
- **Entorno:** Windows, Testcontainers con PostgreSQL, `mvnw verify`
- **Resultado observado:** Aprobada. La suite completa terminó con 215 pruebas unitarias (1 omitida) y 672 de integración, sin fallos ni hallazgos de SpotBugs.
- **Evidencia:** Los nueve anuncios conservan identificador, propietario, subcategoría, precio con centavos, estado, fechas, imágenes, solicitudes y guardados; quedan en la categoría acordada y sin secundaria.

### C2 · Aparecer en ambas categorías una sola vez

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/DescubrimientoIT.java` › `laSecundariaApareceEnAmbasCategoriasUnaSolaVezYNoCuentaComoSubcategoria`
- **Origen:** ejecutada
- **Revisión probada:** 837549a
- **Entorno:** el de C1
- **Resultado observado:** Aprobada.
- **Evidencia:** El servicio aparece una vez al filtrar por la principal y por la secundaria; el filtro por una subcategoría de la secundaria no lo devuelve.

### C3 · Rechazar una secundaria repetida o inexistente

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/ServicioPublicadoIT.java` › `rechazaUnaSecundariaRepetidaOInexistenteSinCambiarElServicio`
- **Origen:** ejecutada
- **Revisión probada:** 837549a
- **Entorno:** el de C1
- **Resultado observado:** Aprobada, junto con la de añadir, cambiar y retirar la secundaria.
- **Evidencia:** La API responde 400 con un código propio y el servicio no cambia.

### C4 · Formulario y filtros

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/servicio/paginas/NuevoServicio.test.tsx` › `ofrece una secundaria distinta de la principal y la retira si pasa a ser principal`
- **Origen:** ejecutada
- **Revisión probada:** 837549a
- **Entorno:** Windows, Vitest; además formato, lint, tipos y build
- **Resultado observado:** 593 de 595 en la corrida completa con la máquina cargada, con dos archivos fallidos por tiempo agotado; en una repetición hubo diez fallos de ese tipo y sus seis archivos pasaron 60 de 60 en serie.
- **Evidencia:** La secundaria no ofrece la principal y se limpia al cambiarla; el filtro por subcategoría consulta la API.

### C5 · Recorrido en navegador, teléfono, tableta y escritorio

- **Tipo:** manual
- **Pasos:**
  1. Publicar fotografía de bodas en Diseño y audiovisual con Eventos como secundaria, editarla y buscarla por ambas.
- **Origen:** pendiente
- **Revisión probada:** pendiente
- **Resultado observado:** pendiente
- **Evidencia:** pendiente
