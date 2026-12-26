<!-- ficha-evidencia: 1 -->
# Etiquetas opcionales y buscables en los servicios

Un servicio puede llevar hasta cinco etiquetas libres. Se muestran en su detalle, llevan a una búsqueda por ese término y se sugieren al escribir si son iniciales o si las usan cinco prestadores distintos visibles. Antes solo se encontraba un servicio por su nombre, su descripción o sus filtros.

## Ficha

- **Clave:** etiquetas-de-servicio
- **Capacidad:** Etiquetas y especialidades de un servicio
- **Requisito:** #115, decisiones 87 a 96 (93 B, 94 B, 94.1 B, 94.2 C, 95 A, 95.1 A y 96 D)
- **Issue:** #115
- **PR:** #165
- **Rama inicial:** feat/etiquetas-servicio-i2
- **Decisión:** D-ETQ-01
- **Base verificada:** 2453c96
- **Sustituye:** ninguna

## Controles

### C1 · Cupo, variantes, edición, permisos y concurrencia

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/EtiquetasDeServicioIT.java` › `unaSextaEtiquetaSeRechazaSinCambiarNadaDelServicio`
- **Origen:** ejecutada
- **Revisión probada:** aa703ec
- **Entorno:** Windows, Java 21, Testcontainers con PostgreSQL 18, `mvnw verify`
- **Resultado observado:** Aprobada junto al resto de la clase. La suite completa terminó con 344 pruebas unitarias (1 omitida) y 783 de integración, sin fallos ni hallazgos de SpotBugs.
- **Evidencia:** De cero a cinco etiquetas, también en «Otros»; las equivalentes no gastan cupo; omitir el campo conserva y una lista vacía retira; una cuenta ajena o restringida no puede cambiarlas; dos ediciones simultáneas terminan en una de las dos listas.

### C2 · Búsqueda desde el primer uso, con filtros y un resultado por servicio

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/EtiquetasDeServicioIT.java` › `seEncuentraDesdeElPrimerUsoPulsandoOEscribiendoLaEtiquetaCompleta`
- **Origen:** ejecutada
- **Revisión probada:** aa703ec
- **Entorno:** el de C1
- **Resultado observado:** Aprobada. También pasan la combinación con todos los filtros, la distinción entre nombres técnicos parecidos, la desaparición al dejar de ser público y el número constante de consultas.
- **Evidencia:** Al quitar las etiquetas de la búsqueda por texto en una copia desechable, fallaron tres pruebas.

### C3 · Umbral de cinco prestadores distintos y visibles

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/SugerenciasDeEtiquetasIT.java` › `unTerminoNuevoApareceConCincoPrestadoresYDesapareceConCuatro`
- **Origen:** ejecutada
- **Revisión probada:** aa703ec
- **Entorno:** el de C1
- **Resultado observado:** Aprobada. También pasan varios servicios de una cuenta, grafías equivalentes, cambios de visibilidad, restricciones y la reserva de lo escrito en servicios ocultos.
- **Evidencia:** Cuatro alteraciones en una copia desechable (umbral de cuatro, contar servicios, contar inactivos, contar cuentas restringidas) hicieron fallar entre una y tres pruebas cada una.

### C4 · Controles técnicos sin lista de términos vetados

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/service/ReglasDeEtiquetasTest.java` › `rechazaTelefonosEnlacesYSusVariantes`
- **Origen:** ejecutada
- **Revisión probada:** aa703ec
- **Entorno:** el de C1
- **Resultado observado:** Aprobada junto a la admisión de C#, C++, Node.js, marcas y cualquier actividad.
- **Evidencia:** Límites conocidos: dos bloques de cuatro dígitos unidos por una palabra, los dominios `.io` y un teléfono repartido entre varias etiquetas no se detectan.

### C5 · Los servicios existentes no cambian

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/ActualizacionDeEtiquetasIT.java` › `v34YV92NoTocanLosServiciosNiLesInfierenEtiquetas`
- **Origen:** ejecutada
- **Revisión probada:** aa703ec
- **Entorno:** el de C1
- **Resultado observado:** Aprobada.
- **Evidencia:** Desde el esquema anterior con datos se aplican solo `V34` y `V92`; los servicios quedan iguales y sin etiquetas.

### C6 · Expediente de moderación en solo lectura

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/etiquetas.spec.ts` › `el expediente muestra las etiquetas que el servicio tiene ahora, sin poder editarlas`
- **Origen:** ejecutada
- **Revisión probada:** aa703ec
- **Entorno:** Windows, Docker con las imágenes de producción, Chromium
- **Resultado observado:** Aprobada a 320, 375, 768 y 1280 píxeles, sin desborde ni hallazgos de axe en la zona.
- **Evidencia:** Etiquetas añadidas después del reporte aparecen como vigentes y sin controles de edición. Captura adjunta en el PR #165.

### C7 · Recorrido con teclado y presentación en cada ancho

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/etiquetas.spec.ts` › `una etiqueta se agrega con el teclado y se encuentra al pulsarla y al buscarla`
- **Origen:** ejecutada
- **Revisión probada:** aa703ec
- **Entorno:** el de C6
- **Resultado observado:** Aprobada, igual que la de cinco etiquetas largas y el enlace rechazado en su campo. axe se limitó a la zona de etiquetas: en la misma pantalla hay un contraste insuficiente anterior a esta entrega en la píldora «ACTIVO».
- **Evidencia:** Capturas de edición, sugerencias, detalle y búsqueda adjuntas en el PR #165.

### C8 · Estados del formulario y de la búsqueda

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/servicio/paginas/Etiquetas.test.tsx` › `un rechazo del servidor conserva lo elegido y lleva el foco al campo`
- **Origen:** ejecutada
- **Revisión probada:** aa703ec
- **Entorno:** Windows, Node 22, Vitest
- **Resultado observado:** 812 pruebas en 66 archivos, todas aprobadas; también formato, lint y tipos.
- **Evidencia:** Guardar otra cosa no envía etiquetas; las sugerencias que fallan no impiden agregar; una API anterior no hace perder lo escrito. Cinco alteraciones del código hicieron fallar al menos una prueba cada una.

### C9 · Smoke de producción local

- **Tipo:** comando
- **Localizador:** `cd .. && node scripts/smoke-produccion.mjs` en `scripts`
- **Origen:** ejecutada
- **Revisión probada:** 7a9c86e
- **Entorno:** Windows, Docker, puerto propio
- **Resultado observado:** Terminó con código 0: 26 migraciones sobre una base limpia, rutas, cabeceras, sesión, CSRF y persistencia tras reiniciar. El TLS público y R2 no se prueban en local.
- **Evidencia:** Los commits posteriores a esa revisión solo cambian documentación y una prueba E2E.
