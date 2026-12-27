<!-- ficha-evidencia: 1 -->
# Privacidad de cada comentario y reporte de los publicados

Quien califica a un prestador elige si su comentario se publica con su nombre, sin él, o queda privado. Las estrellas cuentan igual en los tres casos. Los comentarios publicados aparecen en el perfil del prestador, se pueden reportar y moderación puede retirarlos. Antes todo comentario era privado y nadie más que su autor y administración lo leía; los que ya estaban escritos siguen así.

## Ficha

- **Clave:** privacidad-resenas
- **Capacidad:** Privacidad y moderación de comentarios de calificación
- **Requisito:** #120
- **Issue:** #120
- **PR:** #174
- **Rama inicial:** feat/privacidad-resenas-o
- **Decisión:** D-RES-01, D-RES-02, D-RES-03 y D-RES-04
- **Base verificada:** 38d46d1
- **Sustituye:** ninguna

## Controles

### C1 · Un comentario anónimo no delata a su autor en ninguna respuesta pública

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/calificacion/PrivacidadDeComentariosIT.java` › `anonimoOmiteAlAutorEnTodaRespuestaPublicaParaCualquierSesion`
- **Origen:** ejecutada
- **Revisión probada:** 4527e48
- **Entorno:** Windows, Java 21, Testcontainers con PostgreSQL 18, `mvnw verify`
- **Resultado observado:** Aprobada junto al resto de la clase. La suite completa terminó con 397 pruebas unitarias (1 omitida) y 834 de integración, sin fallos ni hallazgos de SpotBugs.
- **Evidencia:** La respuesta es la misma para visitante, contraparte, tercero y administración. Al publicar el nombre también en los anónimos, en una copia desechable, fallaron dos pruebas. Límite: lo que se deduzca del texto, de las estrellas o del mes no se puede impedir; la pantalla lo advierte antes de elegir.

### C2 · Un comentario privado no sale por ninguna ruta pública

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/calificacion/PrivacidadDeComentariosIT.java` › `privadoNoSaleEnNingunaRutaPublicaNiEnLasDeLaContraparte`
- **Origen:** ejecutada
- **Revisión probada:** 4527e48
- **Entorno:** el de C1
- **Resultado observado:** Aprobada.
- **Evidencia:** Al dejar de excluir los privados del listado, en una copia desechable, fallaron nueve pruebas.

### C3 · Las estrellas cuentan igual con las tres opciones

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/calificacion/PrivacidadDeComentariosIT.java` › `lasEstrellasCuentanIgualConLasTresPrivacidades`
- **Origen:** ejecutada
- **Revisión probada:** 4527e48
- **Entorno:** el de C1
- **Resultado observado:** Aprobada.
- **Evidencia:** Tres calificaciones, una por opción, cuentan como tres y publican dos comentarios. C9 comprueba lo mismo al retirar.

### C4 · Sin elección expresa el comentario queda privado

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/calificacion/PrivacidadDeComentariosIT.java` › `omitirLaPrivacidadGuardaElComentarioComoPrivado`
- **Origen:** ejecutada
- **Revisión probada:** 4527e48
- **Entorno:** el de C1
- **Resultado observado:** Aprobada. Una opción desconocida se rechaza sin guardar la calificación.
- **Evidencia:** Protege a un cliente antiguo, que no envía el campo.

### C5 · Lo escrito antes queda privado e intacto

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/ActualizacionDePrivacidadIT.java` › `loEscritoAntesQuedaPrivadoIntactoYSePuedeVolverAtras`
- **Origen:** ejecutada
- **Revisión probada:** 4527e48
- **Entorno:** el de C1
- **Resultado observado:** Aprobada.
- **Evidencia:** Desde el esquema anterior con datos se aplica solo `V53`: textos, estrellas y fechas quedan iguales y nada se publica. También se prueba el procedimiento manual para volver atrás, descrito en el README de migraciones.

### C6 · Una pantalla atrasada no vuelve a publicar

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/calificacion/PrivacidadDeComentariosIT.java` › `publicarConUnaRevisionViejaNoDeshaceUnCambioPosterior`
- **Origen:** ejecutada
- **Revisión probada:** 4527e48
- **Entorno:** el de C1
- **Resultado observado:** Aprobada. Solo el autor cambia su comentario; una cuenta restringida puede volverlo privado, no publicarlo.
- **Evidencia:** Al ignorar la revisión, en una copia desechable, fallaron esta prueba y la de dos pantallas a la vez.

### C7 · Cambios y reportes simultáneos

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/calificacion/ConcurrenciaDeComentariosIT.java` › `noSeAbreUnCasoSobreLoQueSuAutorHacePrivadoALaVez`
- **Origen:** ejecutada
- **Revisión probada:** 4527e48
- **Entorno:** el de C1
- **Resultado observado:** Aprobada, igual que las otras tres de la clase: publicar mientras otra pantalla lo hace privado, dos reportes de la misma cuenta y dos casos que retiran lo mismo.
- **Evidencia:** Cada prueba usa transacciones reales en paralelo sobre PostgreSQL.

### C8 · Solo se reporta lo que se puede leer

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/moderacion/ReporteDeComentarioIT.java` › `soloSeReportaLoQueSePuedeLeer`
- **Origen:** ejecutada
- **Revisión probada:** 4527e48
- **Entorno:** el de C1
- **Resultado observado:** Aprobada. Lo privado, lo que su autor volvió privado y lo inexistente responden lo mismo; reportar exige sesión, no admite el comentario propio ni repetirse, y el acuse no nombra al autor.
- **Evidencia:** Al admitir el reporte de lo no publicado, en una copia desechable, fallaron tres pruebas.

### C9 · Retirar un comentario conserva las estrellas

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/moderacion/ReporteDeComentarioIT.java` › `retirarLoQuitaDelPerfilConservaLasEstrellasYNoSeDeshaceRepublicando`
- **Origen:** ejecutada
- **Revisión probada:** 4527e48
- **Entorno:** el de C1
- **Resultado observado:** Aprobada. Restaurar tampoco publica lo que su autor hizo privado entre tanto.
- **Evidencia:** Al dejar de excluir lo retirado, en una copia desechable, falló esta prueba.

### C10 · Quien es parte del caso no lo ve aunque administre

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/moderacion/ReporteDeComentarioIT.java` › `quienEsParteDelCasoNoLoVeAunqueAdministre`
- **Origen:** ejecutada
- **Revisión probada:** 4527e48
- **Entorno:** el de C1
- **Resultado observado:** Aprobada. El expediente muestra la autoría a quien lo revisa, sin abrir la solicitud ni sus mensajes.
- **Evidencia:** Al quitar esa exclusión, en una copia desechable, falló esta prueba.

### C11 · Recorrido completo con varias cuentas

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/privacidad-resenas.spec.ts` › `el autor elige quién lee su comentario y nadie más averigua quién escribió uno anónimo`
- **Origen:** ejecutada
- **Revisión probada:** c28649c
- **Entorno:** Windows, Docker con las imágenes de producción, Chromium
- **Resultado observado:** Aprobada dentro de la suite completa: 56 de 56. Elegir, leer como visitante, reportar y moderar se revisaron a 320, 375, 768 y 1280 píxeles, sin desborde ni hallazgos de axe en la zona, y con teclado.
- **Evidencia:** Capturas adjuntas en el PR #174. En la primera ejecución fallaron dos pruebas: las estrellas llevaban un nombre accesible sobre un elemento sin rol, defecto anterior a esta entrega que se corrigió, y el índice de «Seguridad en Moica» ganó un apartado que la prueba no conocía.

### C12 · Estados del formulario, del perfil y del expediente

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/solicitud/componentes/CalificacionDeSolicitud.test.tsx` › `no guarda un comentario hasta que su autor elige quién lo lee`
- **Origen:** ejecutada
- **Revisión probada:** f16acbf
- **Entorno:** Windows, Node 22, Vitest
- **Resultado observado:** De 831 pruebas en 66 archivos pasaron 828. Las otras tres, ajenas a los comentarios, agotaron su espera con el equipo cargado; repetidos solos, sus tres archivos pasaron completos (66 pruebas). También pasan formato, lint, tipos y build.
- **Evidencia:** Ninguna opción viene marcada; un conflicto de revisión se explica y vuelve a leer; un listado que falla se puede reintentar.

### C13 · Smoke de producción local

- **Tipo:** comando
- **Localizador:** `cd .. && node scripts/smoke-produccion.mjs --no-build` en `scripts`
- **Origen:** ejecutada
- **Revisión probada:** c28649c
- **Entorno:** Windows, Docker, puerto propio
- **Resultado observado:** Terminó con código 0: 27 migraciones sobre una base limpia, rutas, cabeceras, sesión, CSRF y persistencia tras reiniciar. El TLS público y R2 no se prueban en local.
- **Evidencia:** Usó las imágenes que construyó C11.
