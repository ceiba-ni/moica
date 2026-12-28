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
- **Decisión:** D-RES-01, D-RES-02, D-RES-03, D-RES-04 y D-RES-05
- **Base verificada:** 38d46d1
- **Sustituye:** ninguna

## Controles

### C1 · Un comentario anónimo no delata a su autor en ninguna respuesta pública

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/calificacion/PrivacidadDeComentariosIT.java` › `anonimoOmiteAlAutorEnTodaRespuestaPublicaParaCualquierSesion`
- **Origen:** ejecutada
- **Revisión probada:** 1c6a2f9
- **Entorno:** Windows, Java 21, Testcontainers con PostgreSQL 18, `mvnw verify`
- **Resultado observado:** Aprobada junto al resto de la clase. La suite completa terminó con 397 pruebas unitarias (1 omitida) y 845 de integración, sin fallos ni hallazgos de SpotBugs.
- **Evidencia:** La respuesta es la misma para visitante, contraparte, tercero y administración. Al publicar el nombre también en los anónimos, en una copia desechable, fallaron dos pruebas. Límite: lo que se deduzca del texto, de las estrellas o del mes no se puede impedir; la pantalla lo advierte antes de elegir.

### C2 · Un comentario privado no sale por ninguna ruta pública

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/calificacion/PrivacidadDeComentariosIT.java` › `privadoNoSaleEnNingunaRutaPublicaNiEnLasDeLaContraparte`
- **Origen:** ejecutada
- **Revisión probada:** 1c6a2f9
- **Entorno:** el de C1
- **Resultado observado:** Aprobada.
- **Evidencia:** Al dejar de excluir los privados del listado, en una copia desechable, fallaron nueve pruebas.

### C3 · Las estrellas cuentan igual con las tres opciones

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/calificacion/PrivacidadDeComentariosIT.java` › `lasEstrellasCuentanIgualConLasTresPrivacidades`
- **Origen:** ejecutada
- **Revisión probada:** 1c6a2f9
- **Entorno:** el de C1
- **Resultado observado:** Aprobada.
- **Evidencia:** Tres calificaciones, una por opción, cuentan como tres y publican dos comentarios. C9 comprueba lo mismo al retirar.

### C4 · Sin elección expresa el comentario queda privado

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/calificacion/PrivacidadDeComentariosIT.java` › `omitirLaPrivacidadGuardaElComentarioComoPrivado`
- **Origen:** ejecutada
- **Revisión probada:** 1c6a2f9
- **Entorno:** el de C1
- **Resultado observado:** Aprobada. Una opción desconocida se rechaza sin guardar la calificación.
- **Evidencia:** Protege a un cliente antiguo, que no envía el campo.

### C5 · Lo escrito antes queda privado e intacto

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/ActualizacionDePrivacidadIT.java` › `loEscritoAntesQuedaPrivadoIntactoYSePuedeVolverAtras`
- **Origen:** ejecutada
- **Revisión probada:** 1c6a2f9
- **Entorno:** el de C1
- **Resultado observado:** Aprobada.
- **Evidencia:** Desde el esquema anterior con datos se aplica solo `V53`: textos, estrellas y fechas quedan iguales y nada se publica. También se prueba el procedimiento manual para volver atrás, descrito en el README de migraciones: con un caso de comentario y su medida vigente, la cuenta recupera su estado, una medida ajena se conserva y `V53` se vuelve a aplicar.

### C6 · Una pantalla atrasada no vuelve a publicar

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/calificacion/PrivacidadDeComentariosIT.java` › `publicarConUnaRevisionViejaNoDeshaceUnCambioPosterior`
- **Origen:** ejecutada
- **Revisión probada:** 1c6a2f9
- **Entorno:** el de C1
- **Resultado observado:** Aprobada. Solo el autor cambia su comentario; una cuenta restringida puede volverlo privado, no publicarlo.
- **Evidencia:** Al ignorar la revisión, en una copia desechable, fallaron esta prueba y la de dos pantallas a la vez.

### C7 · Cambios y reportes simultáneos

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/calificacion/ConcurrenciaDeComentariosIT.java` › `noSeAbreUnCasoSobreLoQueSuAutorHacePrivadoALaVez`
- **Origen:** ejecutada
- **Revisión probada:** 1c6a2f9
- **Entorno:** el de C1
- **Resultado observado:** Aprobada, igual que las otras tres de la clase: publicar mientras otra pantalla lo hace privado, dos reportes de la misma cuenta y dos casos que retiran lo mismo.
- **Evidencia:** Cada prueba usa transacciones reales en paralelo sobre PostgreSQL.

### C8 · Solo se reporta lo que se puede leer

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/moderacion/ReporteDeComentarioIT.java` › `soloSeReportaLoQueSePuedeLeer`
- **Origen:** ejecutada
- **Revisión probada:** 1c6a2f9
- **Entorno:** el de C1
- **Resultado observado:** Aprobada. Lo privado, lo que su autor volvió privado y lo inexistente responden lo mismo; reportar exige sesión, no admite el comentario propio ni repetirse, y el acuse no nombra al autor.
- **Evidencia:** Al admitir el reporte de lo no publicado, en una copia desechable, fallaron tres pruebas.

### C9 · Retirar un comentario conserva las estrellas

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/moderacion/ReporteDeComentarioIT.java` › `retirarLoQuitaDelPerfilConservaLasEstrellasYNoSeDeshaceRepublicando`
- **Origen:** ejecutada
- **Revisión probada:** 1c6a2f9
- **Entorno:** el de C1
- **Resultado observado:** Aprobada. Restaurar tampoco publica lo que su autor hizo privado entre tanto.
- **Evidencia:** Al dejar de excluir lo retirado, en una copia desechable, falló esta prueba.

### C10 · Quien es parte del caso no lo ve aunque administre

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/moderacion/ReporteDeComentarioIT.java` › `quienEsParteDelCasoNoLoVeAunqueAdministre`
- **Origen:** ejecutada
- **Revisión probada:** 1c6a2f9
- **Entorno:** el de C1
- **Resultado observado:** Aprobada. El expediente muestra la autoría a quien lo revisa, sin abrir la solicitud ni sus mensajes.
- **Evidencia:** Al quitar esa exclusión, en una copia desechable, falló esta prueba.

### C11 · Recorrido completo con varias cuentas

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/privacidad-resenas.spec.ts` › `el autor elige quién lee su comentario y nadie más averigua quién escribió uno anónimo`
- **Origen:** ejecutada
- **Revisión probada:** 223cfae
- **Entorno:** Windows, Docker con las imágenes de producción, Chromium
- **Resultado observado:** Aprobada. Elegir, leer como visitante, reportar y moderar se revisaron a 320, 375, 768 y 1280 píxeles, sin desborde ni hallazgos de axe en la zona, y con teclado.
- **Evidencia:** Capturas adjuntas en el PR #174. Cuando se escribió este recorrido fallaron dos pruebas: las estrellas llevaban un nombre accesible sobre un elemento sin rol, defecto anterior a esta entrega que se corrigió, y el índice de «Seguridad en Moica» ganó un apartado que la prueba no conocía.

### C12 · Estados del formulario, del perfil y del expediente

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/solicitud/componentes/CalificacionDeSolicitud.test.tsx` › `no guarda un comentario hasta que su autor elige quién lo lee`
- **Origen:** ejecutada
- **Revisión probada:** bb9a21e
- **Entorno:** Windows, Node 22, Vitest
- **Resultado observado:** En `dfaca80` pasaron las 846 pruebas de 66 archivos. Después se acotó el aviso entre pestañas y se repitieron los 14 archivos afectados: 161 de 161. Tras proteger la bandeja, el expediente y la lista se repitieron los 36 archivos relacionados: 426 de 426. También pasan formato, lint, tipos y build.
- **Evidencia:** Ninguna opción viene marcada; un conflicto de revisión se explica y vuelve a leer; un listado que falla se puede reintentar.

### C13 · Smoke de producción local

- **Tipo:** comando
- **Localizador:** `cd .. && node scripts/smoke-produccion.mjs --no-build` en `scripts`
- **Origen:** ejecutada
- **Revisión probada:** 239434d
- **Entorno:** Windows, Docker, puerto propio
- **Resultado observado:** Terminó con código 0: 27 migraciones sobre una base limpia, rutas, cabeceras, sesión, CSRF y persistencia tras reiniciar. El TLS público y R2 no se prueban en local.
- **Evidencia:** Usó las imágenes que construyó C11.

### C14 · El permiso y la lista se leen en el mismo instante

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/calificacion/LecturaDeComentariosCoherenteIT.java` › `noEntregaUnTextoQueNuncaSePudoLeer`
- **Origen:** ejecutada
- **Revisión probada:** 1c6a2f9
- **Entorno:** el de C1
- **Resultado observado:** Aprobada junto a las otras cuatro de la clase: la transición inversa, el control y una llamada desde una transacción anterior con dos niveles de aislamiento.
- **Evidencia:** Contra `ad90b55` fallaban tres casos. En copias desechables, heredar la instantánea de quien llama hizo fallar dos y leer sin instantánea única, tres.

### C15 · Quien reportó un comentario no lee ningún expediente sobre él

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/moderacion/ReporteDeComentarioIT.java` › `quienReportoUnComentarioNoVeNingunExpedienteSobreEl`
- **Origen:** ejecutada
- **Revisión probada:** 1c6a2f9
- **Entorno:** el de C1
- **Resultado observado:** Aprobada. También `quienReportaDespuesDeTenerElCasoDejaDeDecidirYOtraPersonaLoRecibe` y `laMedidaVigenteNoNombraElCasoDelComentarioAQuienLoReporto`.
- **Evidencia:** Contra `ad90b55` las tres fallaban: el segundo caso, abierto por otra cuenta, mostraba la autoría a la administradora que ya lo había reportado.

### C16 · Lo escrito por una cuenta no se atribuye a la que entró después

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/moderacion/ReporteDeComentarioIT.java` › `loRedactadoPorUnaCuentaNoSeAtribuyeALaQueEntroDespues`
- **Origen:** ejecutada
- **Revisión probada:** 1c6a2f9
- **Entorno:** el de C1
- **Resultado observado:** Aprobada: responde 409 sin abrir caso, retirar ni restaurar. `loEscritoPorUnaCuentaNoSeGuardaComoDeOtra` comprueba lo mismo al calificar y al cambiar la privacidad.
- **Evidencia:** Contra `ad90b55` ambas fallaban y la escritura se completaba a nombre de la segunda cuenta.

### C17 · El borrador del reporte se borra si cambia la cuenta

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/busqueda/paginas/PrestadorPublico.test.tsx` › `si la cuenta es otra, el borrador se borra y no se envía nada`
- **Origen:** ejecutada
- **Revisión probada:** bb9a21e
- **Entorno:** el de C12
- **Resultado observado:** Aprobada, igual que las otras tres del reporte: con la misma cuenta se conserva lo escrito, una respuesta tardía no se atribuye a la nueva y un aviso del servidor vuelve a comprobar la sesión.
- **Evidencia:** Se retienen las respuestas para probar los dos órdenes de llegada.

### C18 · Cada cambio de exposición estrena referencia

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/calificacion/PrivacidadDeComentariosIT.java` › `cadaCambioDeExposicionEstrenaReferenciaYLaAnteriorDejaDeServir`
- **Origen:** ejecutada
- **Revisión probada:** 1c6a2f9
- **Entorno:** el de C1
- **Resultado observado:** Aprobada. La referencia anterior responde como inexistente y quien ya reportó no puede repetir con la nueva.
- **Evidencia:** Contra `ad90b55` fallaba: la versión firmada y la anónima compartían referencia. Límite: no borra lo que alguien ya leyó o copió; la pantalla lo advierte. Quien ya había reportado puede reconocer el comentario, porque al repetir el reporte recibe el aviso de duplicado.

### C19 · El expediente no se ve mientras la sesión está sin confirmar

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/moderacion/paginas/ExpedienteDeCaso.test.tsx` › `no muestra a la autora mientras se confirma quién está ni si la relectura falla`
- **Origen:** ejecutada
- **Revisión probada:** bb9a21e
- **Entorno:** el de C12
- **Resultado observado:** Aprobada. `CalificacionDeSolicitud.test.tsx` comprueba lo mismo con lo que el cliente escribió y `ConSesionConfirmada.test.tsx`, que basta el aviso de otra pestaña. El permiso sobre el caso se comprueba en C22.
- **Evidencia:** Contra `ad90b55` fallaban las dos primeras y la versión inicial de la tercera: el contenido de la cuenta anterior seguía a la vista.

### C20 · Una lista que no se puede releer deja de mostrarse

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/busqueda/paginas/PrestadorPublico.test.tsx` › `si no puede releerlos al volver, deja de mostrarlos y reintenta desde el principio`
- **Origen:** ejecutada
- **Revisión probada:** bb9a21e
- **Entorno:** el de C12
- **Resultado observado:** Aprobada, con sus controles: si solo falla la página siguiente se conserva lo leído, y al reintentar el foco pasa a la lista en vez de perderse.
- **Evidencia:** Contra `ad90b55` fallaba: el comentario seguía a la vista tras el error.

### C21 · Dos cuentas en el mismo navegador, con la aplicación real

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/privacidad-resenas.spec.ts` › `lo que una cuenta deja a medias no lo ve ni lo envía otra del mismo navegador`
- **Origen:** ejecutada
- **Revisión probada:** 223cfae
- **Entorno:** el de C11
- **Resultado observado:** Aprobada: sin recuperar el foco, basta que entre otra cuenta en otra pestaña para que el borrador se tape y luego se borre. Repetidos los tres archivos afectados tras la corrección, 23 de 23; el resto de la suite ya había pasado. En el CI de `673e109` falló una vez y pasó al reintento: «Reportar» no apareció en 15 s. No se reprodujo en 60 repeticiones a velocidad normal y su causa sigue sin determinarse.
- **Evidencia:** Una primera ejecución completa dio 54 de 57. Dos fallos eran pruebas de Guardados y de «Para empresas»: el aviso entre pestañas alcanzaba a toda la aplicación. Se limitó a las pantallas de esta entrega y esas pruebas pasan sin cambiar sus afirmaciones. El tercero era el gesto con que esta prueba marcaba las estrellas. Capturas adjuntas en el PR #174. C11 ahora también recorre un conflicto que aparece con el caso ya asignado y su traspaso a otra persona.

### C22 · Con la misma cuenta, el expediente no reaparece si ya no puede verlo

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/moderacion/paginas/ExpedienteDeCaso.test.tsx` › `basta el aviso de la otra pestaña, también con la primera lectura en camino`
- **Origen:** ejecutada
- **Revisión probada:** bb9a21e
- **Entorno:** el de C12
- **Resultado observado:** Aprobada. También al volver a la ventana, conteste antes la sesión o el caso: con 403 o 503 sigue tapado y, si sigue autorizada, recupera lo que escribía. El expediente de una solicitud no cambia.
- **Evidencia:** Contra `673e109` fallaron siete casos: al confirmarse la misma cuenta se volvía a ver a la autora. C11 lo recorre con dos pestañas reales y un reporte enviado desde la segunda.

### C23 · La bandeja se tapa mientras no se sabe quién mira

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/moderacion/paginas/BandejaDeCasos.test.tsx` › `se tapa y se bloquea mientras entra otra cuenta, y no vuelve para quien no tiene rol`
- **Origen:** ejecutada
- **Revisión probada:** bb9a21e
- **Entorno:** el de C12
- **Resultado observado:** Aprobada, con la misma cuenta en los dos órdenes, un fallo que se reintenta y el regreso desde el expediente.
- **Evidencia:** Contra `673e109` fallaron los cinco casos: los nombres y el enlace seguían a la vista. C11 lo recorre con una cuenta sin rol.

### C24 · Volver con Atrás no revive un comentario privatizado

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/busqueda/paginas/PrestadorPublico.test.tsx` › `si vuelve a fallar sigue sin mostrarse, y Reintentar recupera lo que siga publicado`
- **Origen:** ejecutada
- **Revisión probada:** bb9a21e
- **Entorno:** el de C12
- **Resultado observado:** Aprobada. También con la lectura en camino, con y sin un fallo previo: se vigila cada cambio de la página y el texto no llega a pintarse.
- **Evidencia:** Contra `673e109` fallaron los tres casos. C21 lo recorre en el navegador con la primera página retenida.
