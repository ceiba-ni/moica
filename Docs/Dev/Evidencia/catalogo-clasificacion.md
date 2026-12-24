<!-- ficha-evidencia: 1 -->
# Catálogo de 11 categorías con una categoría secundaria opcional

Cada servicio tiene una categoría principal con subcategoría y, si quiere, una secundaria sin subcategoría. Aparece al explorar cualquiera de las dos, una sola vez, y el filtro por subcategoría solo mira la principal. Sustituye la taxonomía de demostración de tres categorías y la regla de una sola categoría por servicio.

## Ficha

- **Clave:** catalogo-clasificacion
- **Capacidad:** Clasificación, publicación y descubrimiento de servicios
- **Requisito:** #114, alcance de #64
- **Issue:** #114
- **PR:** #155
- **Rama inicial:** feature/catalogo-clasificacion
- **Decisión:** D-CAT-01
- **Base verificada:** b3d7534
- **Sustituye:** ninguna

## Controles

### C1 · Actualizar una base con V90 y anuncios en las nueve subcategorías

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/ActualizacionDeCatalogoIT.java` › `v33YV91ReclasificanSinCambiarIdentificadoresNiReferencias`
- **Origen:** ejecutada
- **Revisión probada:** a635732
- **Entorno:** Windows, Testcontainers con PostgreSQL, `mvnw verify -Dit.test=ActualizacionDeCatalogoIT`
- **Resultado observado:** Aprobada (2 de 2 en la clase). La suite completa corrió antes sobre 837549a: 215 unitarias (1 omitida) y 672 de integración en verde, SpotBugs sin hallazgos.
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
  1. Publicar «Fotografía de bodas» en Diseño y audiovisual → Fotografía con Eventos como secundaria, eligiéndola con el teclado.
  2. Cambiar, retirar y volver a añadir la secundaria; cambiar la principal e intentar guardar sin subcategoría.
  3. Explorar ambas categorías, filtrar por subcategoría, abrir el detalle y cortar la carga del catálogo para reintentar.
- **Origen:** ejecutada
- **Revisión probada:** afe2f35
- **Entorno:** stack Docker propio con datos ficticios, Chromium guiado por un script de Playwright; 390×844, 820×1180 y 1440×900
- **Resultado observado:** Todos los pasos correctos y sin desborde horizontal en los tres tamaños.
- **Evidencia:** El servicio aparece una vez en cada categoría, el filtro por una subcategoría de Eventos no lo devuelve y el catálogo se recupera al reintentar. Capturas adjuntas en el PR #155.

### C6 · El asistente no publica hasta que se confirma

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/publicacion-de-servicio.spec.ts` › `publicar espera a la confirmación y guarda la categoría secundaria`
- **Origen:** ejecutada
- **Revisión probada:** 23160c5
- **Entorno:** stack Docker propio con datos ficticios, Chromium
- **Resultado observado:** Falló antes del arreglo (el aviso de servicio creado aparecía al pulsar «Siguiente» en Precio) y pasó después.
- **Evidencia:** El fallo es anterior a #114: React reutilizaba el botón y lo convertía en `submit` durante el clic.

### C7 · Homónimos ajenos y destinos ocupados al actualizar

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/ActualizacionDeCatalogoIT.java` › `v91NoTocaHomonimosAjenosNiPisaDestinosOcupados`
- **Origen:** ejecutada
- **Revisión probada:** a635732
- **Entorno:** el de C1
- **Resultado observado:** Aprobada.
- **Evidencia:** Plomería, Diseño gráfico y Soporte técnico creados en Belleza no cambian; con Fontanería, Tecnología o Diseño gráfico ya presentes en el destino, la fila de V90 se queda como estaba. Anuncios, imágenes, solicitudes y guardados no cambian.

### C8 · Catálogo caído, clasificación no comprobable y foco

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/servicio/paginas/ClasificacionYFoco.test.tsx` › `alta: explica el fallo, conserva el borrador y se recupera con el teclado`
- **Origen:** ejecutada
- **Revisión probada:** 23160c5
- **Entorno:** Windows, Vitest; además lint, tipos, formato y build
- **Resultado observado:** Las 6 pruebas del archivo fallaron contra el formulario anterior y pasan con el nuevo; las 44 de `servicio` en verde.
- **Evidencia:** Alta y edición explican el 503, conservan el borrador, no envían una clasificación ausente de la pantalla y llevan el foco al paso, al error o al aviso del alta.

### C9 · Recorrido con teclado en Chromium

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/publicacion-de-servicio.spec.ts` › `con teclado, el foco sigue los pasos y un catálogo caído se recupera`
- **Origen:** ejecutada
- **Revisión probada:** 23160c5
- **Entorno:** el de C6
- **Resultado observado:** Falló contra el formulario anterior y pasa con el nuevo, junto con C6 (2 de 2).
- **Evidencia:** Capturas de fallo del catálogo, foco en paso y en error y alta guardada a 390×844, 820×1180 y 1440×900, sin desborde horizontal; se adjuntan al PR #155 al publicar estos commits.
