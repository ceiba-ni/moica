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
- **Revisión probada:** a4ff016
- **Entorno:** Windows, Java 21, Testcontainers con PostgreSQL 18, `mvnw verify`
- **Resultado observado:** Aprobada junto al resto de la clase. La suite completa terminó con 395 pruebas unitarias (1 omitida) y 796 de integración, sin fallos ni hallazgos de SpotBugs.
- **Evidencia:** De cero a cinco etiquetas, también en «Otros»; las equivalentes no gastan cupo; omitir el campo conserva y una lista vacía retira; una cuenta ajena o restringida no puede cambiarlas; dos ediciones simultáneas terminan en una de las dos listas.

### C2 · Búsqueda desde el primer uso, con filtros y un resultado por servicio

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/EtiquetasDeServicioIT.java` › `seEncuentraDesdeElPrimerUsoPulsandoOEscribiendoLaEtiquetaCompleta`
- **Origen:** ejecutada
- **Revisión probada:** a4ff016
- **Entorno:** el de C1
- **Resultado observado:** Aprobada. También pasan la combinación con todos los filtros, la distinción entre nombres técnicos parecidos, la desaparición al dejar de ser público y el número constante de consultas.
- **Evidencia:** Al quitar las etiquetas de la búsqueda por texto en una copia desechable, fallaron tres pruebas.

### C3 · Umbral de cinco prestadores distintos y visibles

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/SugerenciasDeEtiquetasIT.java` › `unTerminoNuevoApareceConCincoPrestadoresYDesapareceConCuatro`
- **Origen:** ejecutada
- **Revisión probada:** a4ff016
- **Entorno:** el de C1
- **Resultado observado:** Aprobada. También pasan varios servicios de una cuenta, grafías equivalentes, cambios de visibilidad, restricciones y la reserva de lo escrito en servicios ocultos.
- **Evidencia:** Cuatro alteraciones en una copia desechable (umbral de cuatro, contar servicios, contar inactivos, contar cuentas restringidas) hicieron fallar entre una y tres pruebas cada una.

### C4 · Controles técnicos sin lista de términos vetados

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/service/ReglasDeEtiquetasTest.java` › `rechazaTelefonosEnlacesYSusVariantes`
- **Origen:** ejecutada
- **Revisión probada:** a4ff016
- **Entorno:** el de C1
- **Resultado observado:** Aprobada junto a la admisión de C#, C++, ASP.NET, Node.js, Socket.io, marcas y cualquier actividad. Por HTTP también se revisa una escritura nueva aunque su clave ya estuviera guardada.
- **Evidencia:** Contra el código de `dbdec4a`, 29 de los 154 casos unitarios y las dos pruebas por HTTP fallaron: `asp.com` y «8888 y 7777» se guardaban. Límites conocidos: un teléfono repartido entre varias etiquetas y las terminaciones de dominio menos comunes no se detectan; «Epson 5190 y 3110» puede confundirse con un teléfono.

### C5 · Los servicios existentes no cambian

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/ActualizacionDeEtiquetasIT.java` › `v34YV92NoTocanLosServiciosNiLesInfierenEtiquetas`
- **Origen:** ejecutada
- **Revisión probada:** a4ff016
- **Entorno:** el de C1
- **Resultado observado:** Aprobada.
- **Evidencia:** Desde el esquema anterior con datos se aplican solo `V34` y `V92`; los servicios quedan iguales y sin etiquetas.

### C6 · Expediente de moderación en solo lectura

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/etiquetas.spec.ts` › `el expediente muestra las etiquetas que el servicio tiene ahora, sin poder editarlas`
- **Origen:** ejecutada
- **Revisión probada:** a4ff016
- **Entorno:** Windows, Docker con las imágenes de producción, Chromium
- **Resultado observado:** Aprobada a 320, 375, 768 y 1280 píxeles, sin desborde ni hallazgos de axe en la zona.
- **Evidencia:** Etiquetas añadidas después del reporte aparecen como vigentes y sin controles de edición. Captura adjunta en el PR #165.

### C7 · Recorrido con teclado y presentación en cada ancho

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/etiquetas.spec.ts` › `una etiqueta se agrega con el teclado y se encuentra al pulsarla y al buscarla`
- **Origen:** ejecutada
- **Revisión probada:** a4ff016
- **Entorno:** el de C6
- **Resultado observado:** Aprobada, igual que la de cinco etiquetas largas y el enlace rechazado en su campo. axe se limitó a la zona de etiquetas: en la misma pantalla hay un contraste insuficiente anterior a esta entrega en la píldora «ACTIVO».
- **Evidencia:** Capturas de edición, sugerencias, detalle y búsqueda adjuntas en el PR #165.

### C8 · Estados del formulario y de la búsqueda

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/servicio/paginas/Etiquetas.test.tsx` › `un rechazo del servidor conserva lo elegido y lleva el foco al campo`
- **Origen:** ejecutada
- **Revisión probada:** a4ff016
- **Entorno:** Windows, Node 22, Vitest
- **Resultado observado:** 821 pruebas en 66 archivos, todas aprobadas; también formato, lint y tipos.
- **Evidencia:** Guardar otra cosa no envía etiquetas; las sugerencias que fallan no impiden agregar; una API anterior no hace perder lo escrito. Cinco alteraciones del código hicieron fallar al menos una prueba cada una.

### C9 · Smoke de producción local

- **Tipo:** comando
- **Localizador:** `cd .. && node scripts/smoke-produccion.mjs` en `scripts`
- **Origen:** ejecutada
- **Revisión probada:** a4ff016
- **Entorno:** Windows, Docker, puerto propio
- **Resultado observado:** Terminó con código 0: 26 migraciones sobre una base limpia, rutas, cabeceras, sesión, CSRF y persistencia tras reiniciar. El TLS público y R2 no se prueban en local.
- **Evidencia:** `V34` se aplicó con el rol de esa base y creó el índice de trigramas.

### C10 · Una lectura pública sale de un solo momento

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/LecturaPublicaCoherenteIT.java` › `elDetalleNoEntregaLoEscritoDespuesDeOcultarse`
- **Origen:** ejecutada
- **Revisión probada:** 321ae4e
- **Entorno:** el de C1
- **Resultado observado:** Aprobada para servicio inactivo, prestador no disponible, verificación retirada y cuenta restringida. También el listado, el perfil público y Guardados.
- **Evidencia:** Las nueve pruebas de la clase fallaron contra el código de `dbdec4a`: un visitante recibía lo escrito después de ocultar el servicio.

### C11 · Proteger los contactos alcanza a un perfil que ya se estaba cargando

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/solicitud/ConcurrenciaDeSolicitudIT.java` › `unPerfilQueYaSeEstabaLeyendoNoPublicaContactosProtegidosDespues`
- **Origen:** ejecutada
- **Revisión probada:** 321ae4e
- **Entorno:** el de C1
- **Resultado observado:** Aprobada en sus tres casos.
- **Evidencia:** Es una prueba anterior a I2. La primera versión de C10 la hizo fallar en `3db1b40`; por eso los contactos se leen después del perfil, en su propia transacción.

### C12 · Sugerencias al día en el navegador

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/etiquetas.spec.ts` › `una sugerencia que dejó de ser pública no reaparece, tampoco mientras se consulta o si falla`
- **Origen:** ejecutada
- **Revisión probada:** a4ff016
- **Entorno:** el de C6
- **Resultado observado:** Aprobada con cinco prestadores reales y uno que se oculta. También la que no ofrece una etiqueta que ya cuenta entre las agregadas.
- **Evidencia:** Con la interfaz de `dbdec4a` fallaron las dos: no volvía a consultar y ofrecía «Bodas» con «Boda» agregada.

### C13 · Quinta etiqueta sin el mapa de equivalencias

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/etiquetas.spec.ts` › `sin las equivalencias se guarda la quinta etiqueta distinta`
- **Origen:** ejecutada
- **Revisión probada:** a4ff016
- **Entorno:** el de C6
- **Resultado observado:** Aprobada: seis textos que son cinco etiquetas se guardan como cinco. Sin desborde ni hallazgos de axe en la zona.
- **Evidencia:** Con la interfaz de `dbdec4a` el sexto texto no se podía agregar.

### C14 · La sugerencia elegida con las flechas queda a la vista

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/etiquetas.spec.ts` › `con las flechas la sugerencia elegida queda siempre a la vista`
- **Origen:** ejecutada
- **Revisión probada:** a4ff016
- **Entorno:** el de C6
- **Resultado observado:** Aprobada con ocho opciones a 320, 768 y 1280 píxeles, también al dar la vuelta.
- **Evidencia:** Con la interfaz de `dbdec4a` la sexta opción quedaba fuera de la vista. Captura adjunta en el PR #165.

### C15 · La migración no depende de poder instalar `pg_trgm`

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/ActualizacionDeEtiquetasIT.java` › `sinPermisoParaLaExtensionV34CreaLasTablasYNoElIndice`
- **Origen:** ejecutada
- **Revisión probada:** a4ff016
- **Entorno:** el de C1
- **Resultado observado:** Aprobada: un rol sin `CREATE` sobre la base crea las tablas, no el índice, y Flyway deja un aviso con la causa.
- **Evidencia:** Fuera de la suite se aplicó `V34` en PostgreSQL 15, 17 y 18 con superusuario, dueño de la base, rol limitado, extensión en otro esquema y servidor sin la extensión. Antes de este cambio los tres últimos detenían la migración, sin dejar restos. Con 300 000 etiquetas, siete búsquedas de sugerencias pasaron de 102–588 a 0,4–171 ms con el índice y a 18–168 ms sin él, con iguales resultados. No se consultó producción.

### C16 · El perfil público no hereda la transacción de quien lo pide

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/FronteraDelPerfilPublicoIT.java` › `protegerLosContactosAlcanzaAQuienTeniaUnaInstantaneaAnterior`
- **Origen:** ejecutada
- **Revisión probada:** 321ae4e
- **Entorno:** el de C1
- **Resultado observado:** Aprobadas las 12 pruebas de la clase, la mitad con cada aislamiento de quien llama (`READ COMMITTED` y `REPEATABLE READ`): protegidos por preferencia, verificación o cuenta, publicados después, cambios a mitad de la lectura y cambios sin confirmar. La suite completa terminó con 397 pruebas unitarias (1 omitida) y 808 de integración, sin fallos ni hallazgos de SpotBugs.
- **Evidencia:** Contra `c9d828b` fallaron ocho: un llamador con una instantánea anterior todavía publicaba contactos protegidos, y uno en `READ COMMITTED` mezclaba dos momentos. Usa entradas sintéticas y solo comprueba si se publican. La única llamada de producción es el endpoint público, que no abre transacción. `DemoIT` pasó a confirmar sus datos antes de consultar el perfil y conserva sus aserciones.
