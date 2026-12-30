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
- **Base verificada:** f854a83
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
- **Evidencia:** Protege a un cliente antiguo, que no envía el campo. C25 comprueba que publicar sí exige más.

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
- **Resultado observado:** Aprobada. También `quienReportaDespuesDeTenerElCasoDejaDeDecidirYOtraPersonaLoRecibe`. La tercera prueba de entonces, sobre el número del caso, exigía respuestas distintas según quién mirara y se sustituyó por C26.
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
- **Resultado observado:** Aprobada: sin recuperar el foco, basta que entre otra cuenta en otra pestaña para que el borrador se tape y luego se borre. Repetidos los tres archivos afectados tras la corrección, 23 de 23; el resto de la suite ya había pasado. En el CI de `673e109` falló una vez y pasó al reintento: «Reportar» no apareció en 15 s. No se reprodujo en 60 repeticiones a velocidad normal, ni en 58 órdenes distintos de respuestas y avisos simulados con Vitest. Desde entonces pasa a la primera en el CI, pero su causa sigue sin determinarse.
- **Evidencia:** Una primera ejecución completa dio 54 de 57. Dos fallos eran pruebas de Guardados y de «Para empresas»: el aviso entre pestañas alcanzaba a toda la aplicación. Se limitó a las pantallas de esta entrega y esas pruebas pasan sin cambiar sus afirmaciones. El tercero era el gesto con que esta prueba marcaba las estrellas. Capturas adjuntas en el PR #174. Desde C30 recorre además el rechazo real de un reporte con la lista retenida. C11 ahora también recorre un conflicto que aparece con el caso ya asignado y su traspaso a otra persona.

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

### C25 · Publicar al calificar exige decir para qué cuenta se escribió

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/calificacion/PrivacidadDeComentariosIT.java` › `publicarAlCalificarExigeDecirParaQueCuentaSeEscribio`
- **Origen:** ejecutada
- **Revisión probada:** 0745445
- **Entorno:** CI de GitHub, Ubuntu, Java 21, Testcontainers con PostgreSQL 18
- **Resultado observado:** Aprobada. Con nombre o anónimo, sin la cabecera, vacía o que no es un número responde 400; de otra cuenta, 409; sin sesión también se rechaza. Ninguna guarda la calificación. Con la cuenta correcta se publica, y sin cabecera solo se admite un comentario privado.
- **Evidencia:** En `1c9d6f6` las pruebas publicaban sin cabecera y recibían 201, en su CI. Límite: la prueba nueva no se ejecutó contra ese código, así que falta demostrar que fallaría con él; queda para la auditoría independiente.

### C26 · Otro expediente no delata el caso de un comentario

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/moderacion/ReporteDeComentarioIT.java` › `otroExpedienteNoDelataElCasoDelComentarioNiPorElNumeroNiPorSuAusencia`
- **Origen:** ejecutada
- **Revisión probada:** 0745445
- **Entorno:** el de C25
- **Resultado observado:** Aprobada. La administradora que reportó el comentario y una ajena reciben el mismo expediente, el mismo aviso 409 y el mismo historial, sin número ni motivo. `laMedidaNacidaDeUnTratoSeCitaPorSuNumero` comprueba que los demás casos sí se citan.
- **Evidencia:** En `1c9d6f6` una prueba afirmaba lo contrario y pasaba en su CI: quien reportó recibía el número vacío y la ajena lo leía. Se sustituyó por esta, con el mismo límite que C25: no se ejecutó contra ese código. Una primera versión falló en la CI porque comparaba la hora con dos precisiones distintas; ahora compara dos lecturas. Límite: «otro caso» solo aparece cuando la medida nació de un comentario, así que indica eso, aunque no de cuál ni de quién.

### C27 · Un reporte a medias sobrevive a un fallo sin enseñar lo que ya no es público

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/busqueda/paginas/PrestadorPublico.test.tsx` › `un 503 de la lista lo conserva sin dejar enviarlo, y Reintentar lo recupera`
- **Origen:** ejecutada
- **Revisión probada:** d5d0a83
- **Entorno:** el de C12
- **Resultado observado:** Aprobada con las otras siete del grupo: si el comentario deja de publicarse queda lo escrito, sin poder enviarse ni pasar a otro comentario; al cambiar de cuenta se borra. Con lo relacionado (Guardados, sesión, moderación, solicitudes y páginas institucionales), 516 de 516.
- **Evidencia:** Contra `1c9d6f6` fallaban las ocho: el formulario desaparecía con la lista. C21 lo recorre en el navegador.

### C28 · Los estados de un caso se leen con contraste suficiente

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/privacidad-resenas.spec.ts` › `el autor elige quién lee su comentario y nadie más averigua quién escribió uno anónimo`
- **Origen:** ejecutada
- **Revisión probada:** 0745445
- **Entorno:** CI de GitHub, imágenes de producción, Chromium
- **Resultado observado:** Aprobada. axe revisa la bandeja con todos los estados y resultados, y el expediente abierto, a 320, 375, 768 y 1280 píxeles, sin hallazgos.
- **Evidencia:** «Abierto» pasó de 3,77:1 a 6,97:1. «Cerrado» usaba un color sin definir; ahora tiene 13,34:1. Los demás ya superaban 4,5:1. La bandeja con todos los estados usa respuestas simuladas. A ese control le faltaba un caso sin responsable, que C31 mide con la fila real.

### C29 · Suspender al autor no cambia lo que publicó

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/moderacion/ReporteDeComentarioIT.java` › `suspenderAlAutorNoCambiaLoQuePublicoNiElPromedio`
- **Origen:** ejecutada
- **Revisión probada:** 0745445
- **Entorno:** el de C25
- **Resultado observado:** Aprobada. Con suspensión temporal, permanente y al reactivar la cuenta, la respuesta pública es la misma: el firmado conserva el nombre y el anónimo sigue sin él. Moderación puede retirar y restaurar el firmado mientras dura la suspensión, y su autora lo vuelve privado al recuperar la cuenta. El promedio no cambia en ningún paso.
- **Evidencia:** El código ya se comportaba así; solo se documentó la regla y se agregó la prueba, por lo que no hay un fallo anterior que mostrar.

### C30 · Si el servidor contesta que el comentario ya no está, deja de verse en ese momento

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/busqueda/paginas/PrestadorPublico.test.tsx` › `si la persona ya salió de la página, al volver tampoco lo repone`
- **Origen:** ejecutada
- **Revisión probada:** b502d85
- **Entorno:** el de C12
- **Resultado observado:** Aprobadas las nueve del grupo `cuando el servidor contesta que ese comentario ya no está`. Con la relectura retenida, firmado y anónimo, con clic y con Enter: no quedan el texto ni la firma, lo escrito se conserva sin poder enviarse, no sale un segundo envío y el comentario de al lado sigue a la vista. Una lectura que salió antes no lo repone, llegue antes o después; publicado otra vez es otro comentario y su formulario abre vacío. Con lo relacionado, 461 de 461.
- **Evidencia:** Contra `47e995e` fallaron ocho de las nueve; la otra es un control. Al dejar de descartar la lectura anterior, en el código corregido, falló la de esta ficha. En el navegador, C21 lo recorre con el 404 real, anónimo y firmado; contra `47e995e` el texto seguía visible.

### C31 · «Sin asignar» se lee con contraste suficiente

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/privacidad-resenas.spec.ts` › `el autor elige quién lee su comentario y nadie más averigua quién escribió uno anónimo`
- **Origen:** ejecutada
- **Revisión probada:** b502d85
- **Entorno:** el de C11
- **Resultado observado:** Aprobada con un caso real recién abierto, sin simular la bandeja: el contraste calculado de la insignia llega a 4,5:1 y axe no marca nada a 320, 375, 768 y 1280 píxeles.
- **Evidencia:** Contra `47e995e` la misma prueba midió 4,39:1 y falló. Ahora son 13,34:1.

### C32 · Si el servidor contesta que la cuenta es otra, se tapa antes de preguntar quién está

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/cuentaCambiada.test.tsx` › `tapa y suelta el foco antes de preguntar, y sigue así mientras espera`
- **Origen:** ejecutada
- **Revisión probada:** 7666956
- **Entorno:** el de C12
- **Resultado observado:** Aprobadas las 18: con una lectura y con una escritura reales, y en el reporte, el botón de guardar del perfil, el expediente y la calificación. Nada queda a la vista, con foco ni alcanzable al salir la petición, al devolver el control ni en el primer cuadro. Con otra cuenta o sin sesión se descarta; con la misma vuelven el texto y el foco. Una respuesta anterior que llega tarde no destapa. Si a la misma persona le quitaron el permiso (403 o 404) el caso se retira; si solo falla la lectura, se conserva tapado. No se repite ningún envío.
- **Evidencia:** Contra la integración con `develop` sin esta corrección (`549c459`) fallaron 13; las otras cinco son controles que ya se cumplían.

### C33 · El mismo rechazo, en el navegador y con el servidor real

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/sesion-en-otra-pestana.spec.ts` › `si el servidor contesta que la cuenta abierta es otra, el reporte a medias se tapa` › `${accion}: ${caso}`
- **Resolución:** dinámica: el nombre combina la acción y quién está al preguntar
- **Origen:** ejecutada
- **Revisión probada:** 7666956
- **Entorno:** el de C11
- **Resultado observado:** Aprobadas las seis: al reportar y al guardar el prestador, con otra cuenta, sin nadie y con la misma cuenta de vuelta. El reporte a medias no se ve ni una vez desde que sale la pregunta; con otra cuenta o sin nadie desaparece, y con la misma vuelve intacto. Un solo envío en cada caso, aunque se siga pulsando el teclado.
- **Evidencia:** Contra `549c459` fallaron las seis: lo escrito se veía al salir la petición y, en tres, también en el primer fotograma; cuántas llegan a pintarlo varía entre pasadas. Límite: se mide desde que la aplicación recibe el rechazo; antes no sabe que la cuenta cambió.

### C34 · El rechazo de un comentario que ya no está se explica una sola vez

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/busqueda/paginas/PrestadorPublico.test.tsx` › `con más páginas dice que ya no está, y no manda a buscarlo`
- **Origen:** ejecutada
- **Revisión probada:** 9955d35
- **Entorno:** el de C12
- **Resultado observado:** Aprobada con el resto del grupo de C30: queda una sola alerta, que dice que el comentario ya no está publicado y que lo escrito se puede copiar, y es también la descripción del botón apagado. Otro fallo al enviar, como un 503, se sigue contando aparte y se puede reintentar. Con el reporte de solicitudes y C32, 84 de 84.
- **Evidencia:** Contra `22545ea` fallaron seis: salían la explicación y la respuesta del servidor. C21 lo recorre con el 404 real, sin infracciones de axe de 320 a 1280 píxeles; contra `22545ea` también falló.

### C35 · Volver del servicio pide otra vez los comentarios, sin depender de la velocidad

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/privacidad-resenas.spec.ts` › `lo que una cuenta deja a medias no lo ve ni lo envía otra del mismo navegador`
- **Origen:** ejecutada
- **Revisión probada:** 8e288d2
- **Entorno:** Linux, Chromium sin interfaz, aplicación real con Java 21 y PostgreSQL 18
- **Resultado observado:** Aprobada 27 de 27 (15 con cinco pruebas a la vez y 12 con dos). La prueba espera a ver la ficha del servicio antes de volver atrás.
- **Evidencia:** En `6baf9f6` agotó el tiempo en los dos intentos de la CI. La dirección cambia antes que la pantalla: la prueba volvía a los pocos milisegundos, la lista no llegaba a irse y no se volvía a pedir, así que esperaba un pedido que no iba a salir. En local, con dos a la vez, esa versión falló 5 de 6; con cinco a la vez pasó 5 de 5, porque la carga oculta la carrera. En un recorrido reducido, en 28 de 40 vueltas la lista no se fue, y fueron las mismas 28 sin pedido; esperando la ficha, ninguna de 40. Lo que queda a la vista en ese caso es el aviso de que no se pudo cargar, sin ningún comentario. No es el fallo de «Reportar» que cuenta C21.
