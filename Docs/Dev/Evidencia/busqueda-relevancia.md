<!-- ficha-evidencia: 1 -->
# Búsqueda por relevancia y órdenes de la exploración

Al buscar «mecánico Toyota a domicilio», quien cumple los tres conceptos sale primero aunque la marca solo esté en una etiqueta, y quien cumple una parte queda aparte. Se puede ordenar por relevancia, calificación, precio o fecha y recorrer páginas. Antes había que coincidir con todo el texto seguido y el resultado era una sola lista sin orden elegible.

## Ficha

- **Clave:** busqueda-relevancia
- **Capacidad:** Búsqueda y exploración pública de servicios
- **Requisito:** #118, criterios C1 a C14
- **Issue:** #118
- **PR:** #171
- **Rama inicial:** feat/busqueda-relevancia-i3
- **Decisión:** D-BUS-01
- **Base verificada:** 38d46d1
- **Sustituye:** ninguna

## Controles

### C1 · Visibilidad y filtros antes de ordenar y paginar

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/BusquedaPorRelevanciaIT.java` › `losFiltrosSeAplicanEnLosDosBloquesAntesDePaginar`
- **Origen:** ejecutada
- **Revisión probada:** 2788d95
- **Entorno:** CI de GitHub Actions, Java 21, Testcontainers con PostgreSQL 18, `mvnw verify`. La clase se repitió en Windows
- **Resultado observado:** Aprobada junto al resto de la clase. La suite completa terminó con 460 pruebas unitarias (1 omitida) y 896 de integración, sin fallos ni hallazgos de SpotBugs.
- **Evidencia:** Cada servicio aparece una vez aunque coincida por varias vías, y `soloBuscaEntreLoVisible` cubre lo oculto. Al mostrar las cuentas restringidas en una copia desechable, falló esa prueba.

### C2 · Niveles de relevancia y parciales aparte

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/BusquedaPorRelevanciaIT.java` › `ordenaPorNivelesYNingunaParcialSuperaAUnaCompleta`
- **Origen:** ejecutada
- **Revisión probada:** 2788d95
- **Entorno:** el de C1
- **Resultado observado:** Aprobada, igual que la búsqueda de tres conceptos con la marca solo en una etiqueta.
- **Evidencia:** Al tratar las parciales como completas en una copia desechable, fallaron cuatro pruebas de la clase.

### C3 · Pesos sin ventaja por repetir ni por acumular etiquetas

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/BusquedaPorRelevanciaIT.java` › `repetirTerminosOAcumularEtiquetasNoDaVentajaYNoTenerlasNoResta`
- **Origen:** ejecutada
- **Revisión probada:** 2788d95
- **Entorno:** el de C1
- **Resultado observado:** Aprobada. También se comprueba que la fecha, los trabajos y las calificaciones no cambian la relevancia.
- **Evidencia:** Reglas y desempates en `Docs/Dev/ContratoDeApi.md`. Al dar a una etiqueta más peso que al título en una copia desechable, falló `elTituloYLaEspecialidadPesanMasQueUnaEtiqueta`.

### C4 · Conceptos, conectores y nombres técnicos

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/BusquedaPorRelevanciaIT.java` › `cadaNombreTecnicoSeReconoceEnTodosLosCamposYEnTodasSusGrafias`
- **Origen:** ejecutada
- **Revisión probada:** 2788d95
- **Entorno:** el de C1
- **Resultado observado:** Aprobada en el nombre, la descripción y las etiquetas. C, C#, C++, Node.js, Java y JavaScript no se confunden aunque se escriban en dos partes, como «Java Script» o «C Sharp».
- **Evidencia:** Antes de la corrección, «Java» encontraba «Java Script» y «C» encontraba «C Sharp»: la prueba fallaba. `ConceptosDeBusquedaTest` cubre 62 casos de formas, equivalencias y conectores sin base de datos.

### C5 · Etiquetas relacionadas que sí dan resultados

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/OrdenDeLaExploracionIT.java` › `sugiereSoloLasRelacionadasQueDarianResultadosConLosDemasFiltros`
- **Origen:** ejecutada
- **Revisión probada:** 2788d95
- **Entorno:** el de C1
- **Resultado observado:** Aprobada, igual que la ausencia de relaciones, la búsqueda sin resultados exactos y la revisión de las 48 relaciones cargadas.
- **Evidencia:** Al sugerir sin mirar el tope de precio en una copia desechable, falló la prueba.

### C6 · Calificación ponderada

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/OrdenDeLaExploracionIT.java` › `ordenaPorLaNotaPonderadaYMuestraLaReal`
- **Origen:** ejecutada
- **Revisión probada:** 2788d95
- **Entorno:** el de C1
- **Resultado observado:** Aprobada con el caso de control: María, José, Andrea, Carlos y Daniel, este último sin calificaciones. La tarjeta muestra el promedio y la cantidad reales.
- **Evidencia:** También pasan otro peso de la media, varios anuncios de un prestador, los empates, el catálogo sin calificaciones y la reputación como cliente, que no cuenta. Al anular el peso de la media en una copia desechable, fallaron dos pruebas. Límite de la fórmula: con pocas calificaciones en todo Moica, una reseña de 5,0 puede superar a una trayectoria larga con menor promedio.

### C7 · Precio por grupos y tope

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/OrdenDeLaExploracionIT.java` › `elPrecioSeOrdenaPorGruposSinCompararUnidadesDistintas`
- **Origen:** ejecutada
- **Revisión probada:** 2788d95
- **Entorno:** el de C1
- **Resultado observado:** Aprobada en los dos sentidos, igual que `elTopeSoloAdmiteTotalesFijosAunqueQuedenEnOtraPagina`.
- **Evidencia:** Al aplicar el tope a cualquier precio en una copia desechable, falló la prueba del tope.

### C8 · Más recientes por primera publicación

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/OrdenDeLaExploracionIT.java` › `sinTextoVaPrimeroLoPublicadoHaceMenosYEditarOReactivarNoLoCambia`
- **Origen:** ejecutada
- **Revisión probada:** 2788d95
- **Entorno:** el de C1
- **Resultado observado:** Aprobada.
- **Evidencia:** Al renovar la fecha en cada reactivación en una copia desechable, fallaron dos pruebas. De los servicios anteriores no se registró cuándo se publicaron: conservan su fecha de creación.

### C9 · Paginación estable en los cinco órdenes

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/OrdenDeLaExploracionIT.java` › `lasPaginasRecorrenTodoSinRepetirNiPerderAlCruzarBloquesYEmpates`
- **Origen:** ejecutada
- **Revisión probada:** 2788d95
- **Entorno:** el de C1
- **Resultado observado:** Aprobada en los cinco órdenes.
- **Evidencia:** Al cambiar el último desempate por uno al azar en una copia desechable, falló en los cinco órdenes. La estabilidad vale mientras no cambien los datos: si alguien publica entre dos páginas, la segunda se calcula con lo nuevo.

### C10 · Una búsqueda sale de un solo momento

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/LecturaPublicaCoherenteIT.java` › `laExploracionNoArmaTarjetasConLoEscritoDespuesDeOcultarse`
- **Origen:** ejecutada
- **Revisión probada:** 2788d95
- **Entorno:** el de C1
- **Resultado observado:** Aprobada.
- **Evidencia:** Sin la lectura de un solo momento, en una copia desechable, fallaron nueve de las diez pruebas de la clase, incluida esta.

### C11 · Migraciones sin tocar lo escrito

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/ActualizacionDeBusquedaIT.java` › `v35ConservaLosServiciosYLesDaLaFechaDeCreacion`
- **Origen:** ejecutada
- **Revisión probada:** 2788d95
- **Entorno:** el de C1
- **Resultado observado:** Aprobada.
- **Evidencia:** Aparte, en PostgreSQL 18 y con 20 000 servicios ficticios, el SQL «Volver atrás de V35 y V93» retiró todo sin alterar los servicios y las dos migraciones se volvieron a aplicar. `V35` tardó 3,0 segundos.

### C12 · Volumen, conteo y rendimiento

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/VolumenDeBusquedaIT.java` › `conVeinteMilServiciosCuentaTodoYNoRepiteEntrePaginas`
- **Origen:** ejecutada
- **Revisión probada:** 2788d95
- **Entorno:** CI de GitHub Actions, por HTTP, mediana de nueve repeticiones
- **Resultado observado:** Aprobada: cuenta los 20 000 y recorre los 1 000 de una búsqueda sin repetir ni perder ninguno.
- **Evidencia:** Tres conceptos tardan 52 ms con 5 000 servicios y 126 ms con 20 000; doce conceptos, el máximo, 65 y 278 ms. Antes de C28 eran hasta 135 y 467 ms, y hasta 427 y 1638 ms. Sin texto, por precio o por etiqueta, con 20 000, tarda entre 96 y 180 ms: algo más que antes, entre 57 y 152 ms. **Límite medido:** cada búsqueda lee todo el catálogo visible y crece con los servicios y los conceptos, no con la página.

### C13 · Recorrido de los tres conceptos en cada ancho

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/busqueda.spec.ts` › `quien cumple los tres conceptos sale primero y los demás quedan aparte`
- **Origen:** ejecutada
- **Revisión probada:** 2788d95
- **Entorno:** CI de GitHub Actions, imágenes de producción, Chromium
- **Resultado observado:** Aprobada a 320, 375, 768 y 1280 píxeles, sin desborde ni hallazgos de axe en el contenido. Pasaron los 67 recorridos.
- **Evidencia:** Otros recorridos cubren calificación, precio, nombres técnicos, páginas, error con reintento y vacío. Capturas adjuntas en el PR #171.

### C14 · Cambio de etiqueta con el teclado

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/busqueda.spec.ts` › `una etiqueta relacionada reemplaza la activa con el teclado y conserva los filtros`
- **Origen:** ejecutada
- **Revisión probada:** 2788d95
- **Entorno:** el de C13
- **Resultado observado:** Aprobada: conserva el texto y el orden, lleva el foco al título y «Atrás» recupera la etiqueta anterior.
- **Evidencia:** Capturas de antes y después adjuntas en el PR #171.

### C15 · Estados y navegación de la pantalla

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/busqueda/paginas/ExplorarServicios.test.tsx` › `pasa de página en la dirección, lleva el foco al título y atrás vuelve`
- **Origen:** ejecutada
- **Revisión probada:** 2788d95
- **Entorno:** CI de GitHub Actions, Node 22
- **Resultado observado:** Aprobada junto a carga, error, vacío, solo parciales, página inexistente y respuesta tardía. La suite completa terminó con 842 pruebas.
- **Evidencia:** Cambiar la consulta, un filtro o el orden vuelve a la primera página.

### C16 · Repetir lo escrito no cambia el orden

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/BusquedaPorRelevanciaIT.java` › `repetirAlgoEnLaBusquedaNoCambiaNingunResultadoNiSuOrden`
- **Origen:** ejecutada
- **Revisión probada:** 2788d95
- **Entorno:** el de C1
- **Resultado observado:** Aprobada: «frenos frenos frenos» da los mismos resultados y el mismo orden que «frenos», y un título repetitivo no gana.
- **Evidencia:** Antes de la corrección, el título repetitivo pasaba al primer lugar y la prueba fallaba.

### C17 · Todo lo escrito solo en la descripción

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/BusquedaPorRelevanciaIT.java` › `laDescripcionSolaCompletaLoEscritoPeroNoAlcanzaParaUnaParcial`
- **Origen:** ejecutada
- **Revisión probada:** 2788d95
- **Entorno:** el de C1
- **Resultado observado:** Aprobada: con todos los conceptos en la descripción es una coincidencia completa; con una parte solo ahí, no es un resultado.
- **Evidencia:** El código ya lo hacía. Se corrigió el texto de `Docs/Dev/ContratoDeApi.md`, que decía lo contrario.

### C18 · Unidades propias distintas en grupos separados

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/OrdenDeLaExploracionIT.java` › `lasUnidadesPropiasDistintasNoSeIntercalanAunqueSeEscribanParecido`
- **Origen:** ejecutada
- **Revisión probada:** 2788d95
- **Entorno:** el de C1
- **Resultado observado:** Aprobada en los dos sentidos: «1/2 kg» y «1-2 kg» forman dos grupos seguidos.
- **Evidencia:** Antes se intercalaban y la prueba fallaba. En la pantalla lo cubre el recorrido `dos unidades propias escritas parecido no se mezclan en ningún sentido`, con capturas en el PR #171.

### C19 · Volver del detalle sin mostrar lo retirado

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/busqueda.spec.ts` › `al volver no se ve nada retirado, ni mientras carga ni si falla, y la lista sigue en su lugar`
- **Origen:** ejecutada
- **Revisión probada:** 2788d95
- **Entorno:** el de C13
- **Resultado observado:** Aprobada: con la respuesta demorada o con un 503 no queda ningún servicio ni etiqueta sugerida; el aviso está a la vista, la dirección no cambia y «Reintentar» trae lo vigente.
- **Evidencia:** Al volver con éxito, la lista conserva su posición. Solo se muestra lo recibido después de entrar: al quitar esa regla en una copia, falló `mientras vuelve a preguntar tampoco lo muestra`. El recorrido se repitió 24 veces en Windows, hasta con la CPU veinte veces más lenta, sin fallos. Tras un error se mantiene el alto que tenía, así que debajo del aviso queda un espacio vacío. Capturas en el PR #171.

### C20 · Subcategoría de otra categoría en los filtros

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/busqueda.spec.ts` › `una subcategoría de otra categoría se ve en los filtros y se puede quitar`
- **Origen:** ejecutada
- **Revisión probada:** 2788d95
- **Entorno:** el de C13
- **Resultado observado:** Aprobada: con la categoría secundaria y una subcategoría de la principal, el selector nombra la subcategoría y su categoría, y permite quitarla.
- **Evidencia:** Antes decía «Todas» aunque filtraba. Capturas en el PR #171.

### C21 · Hasta doce conceptos, sin recortar

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/BusquedaPorRelevanciaIT.java` › `admiteDocePalabrasClaveYRechazaMasSinRecortarlas`
- **Origen:** ejecutada
- **Revisión probada:** 2788d95
- **Entorno:** el de C1
- **Resultado observado:** Aprobada: doce se admiten, aunque se repitan, lleven conectores o traigan un equivalente; trece responden 400 con el motivo en el campo `texto`.
- **Evidencia:** Antes no había tope y la prueba fallaba. Con 5 000 servicios y descripciones de 2 900 caracteres, cincuenta palabras de dos letras tardaban 24,5 s y ahora se rechazan en 27 ms. Entre 10 y 12 conceptos la diferencia era de 590 a 729 ms antes de C28: se eligió 12 para no rechazar títulos largos.

### C22 · Una búsqueda detenida se corta y no ocupa Moica

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/BusquedaPorRelevanciaIT.java` › `unaBusquedaDetenidaSeCortaSueltaSuConexionYLaSiguienteResponde`
- **Origen:** ejecutada
- **Revisión probada:** 2788d95
- **Entorno:** el de C1
- **Resultado observado:** Aprobada: con nueve búsquedas detenidas a la vez, todas responden 503 en menos de 8 segundos, ninguna consulta sigue en PostgreSQL y la siguiente búsqueda responde bien. Se detienen al buscar y al armar las tarjetas.
- **Evidencia:** Antes, esas nueve búsquedas agotaban las conexiones de Moica y la prueba fallaba al pedir una. `PlazoDeBusquedaTest` cubre el plazo que vence entre dos consultas; al no mirar la causa envuelta, falla.

### C23 · Costo de las búsquedas admitidas

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/VolumenDeBusquedaIT.java` › `conVeinteMilServiciosCuentaTodoYNoRepiteEntrePaginas`
- **Origen:** ejecutada
- **Revisión probada:** 2788d95
- **Entorno:** el de C12. La comparación de antes y ahora es de Windows, por HTTP, con los mismos datos ficticios y descripciones de 2 900 caracteres
- **Resultado observado:** Aprobada. Con diez búsquedas de doce conceptos a la vez y 3 000 servicios, abrir un detalle pasó de un máximo de 9 182 ms a 725 ms. Con otras palabras seguían agotando el plazo: lo corrige C28.
- **Evidencia:** Con 1 000 servicios, tres conceptos pasaron de 392 a 130 ms y doce de 1 253 a 188 ms; con 5 000, de 889 a 309 ms y de 4 335 a 729 ms. PostgreSQL repetía cada comparación tres veces. La consulta nueva y la anterior devolvieron lo mismo y en el mismo orden en 60 búsquedas y 49 670 filas.

### C24 · Un texto no admitido dice por qué y se edita

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/busqueda.spec.ts` › `un texto que no se admite dice por qué y se puede editar`
- **Origen:** ejecutada
- **Revisión probada:** 2788d95
- **Entorno:** el de C13
- **Resultado observado:** Aprobada a 320, 375, 768 y 1280 píxeles: 149 y 150 caracteres se buscan; con 151, desde un enlace, se lee el motivo, no hay «Reintentar» y «Editar la búsqueda» lleva al campo con el texto entero.
- **Evidencia:** Antes decía «Revisa los datos enviados» y ofrecía un reintento que volvía a fallar. Lo mismo vale para más de doce palabras clave y para el carácter nulo.

### C25 · El foco no se pierde tras un error

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/busqueda.spec.ts` › `a 320 px y con el teclado, un error al volver a la segunda página deja el foco en el aviso`
- **Origen:** ejecutada
- **Revisión probada:** 2788d95
- **Entorno:** el de C13
- **Resultado observado:** Aprobada: el aviso recibe el foco y «Reintentar» queda a una tabulación, cuando antes eran 24. Al recuperarse, el foco va a una tarjeta que se ve, sin mover la lista, y Tab sigue desde ahí; no aparece lo retirado. «Quitar el tope» lleva al título, a la vista.
- **Evidencia:** Antes, al recuperarse el foco quedaba en el título, 5 017 píxeles por encima de la vista, y el siguiente Tab devolvía la página al comienzo. Repetido en Chromium a 320, 375, 768 y 1280. `ExplorarServicios.test.tsx` comprueba además que no se le quita el foco a quien escribe y que reintentar sin nada cargado dice «Buscando servicios…», que antes no aparecía.

### C26 · El carácter nulo es un error de quien busca

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/BusquedaPorRelevanciaIT.java` › `unCaracterNuloEsUnErrorDeQuienBuscaYNoUnFallo`
- **Origen:** ejecutada
- **Revisión probada:** 2788d95
- **Entorno:** el de C1
- **Resultado observado:** Aprobada en `GET /api/servicios/busqueda` y en `GET /api/servicios`: responde 400 antes de llegar a PostgreSQL y una búsqueda válida sigue funcionando.
- **Evidencia:** Antes respondía 500 en las dos rutas y la prueba fallaba.

### C27 · «Inglés» no es el plural de «ingle»

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/BusquedaPorRelevanciaIT.java` › `inglesEIngleSonPalabrasDistintasConTildeOSinElla`
- **Origen:** ejecutada
- **Revisión probada:** 2788d95
- **Entorno:** el de C1
- **Resultado observado:** Aprobada en los dos sentidos, con tilde o sin ella. «Ingleses» sigue encontrando «inglés».
- **Evidencia:** Antes «inglés» encontraba «Depilación de ingle» y la prueba fallaba. Entre las 255 palabras de categorías, subcategorías y etiquetas de Moica no hay otro par que choque así. Como se compara sin tildes, «ingles» en plural se lee como el idioma.

### C28 · Diez búsquedas amplias a la vez, sin cortes

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/VolumenDeBusquedaIT.java` › `diezBusquedasAmpliasALaVezRespondenTodas`
- **Origen:** ejecutada
- **Revisión probada:** 2788d95
- **Entorno:** el de C12. La comparación de antes y ahora es de Windows, por HTTP, con los datos de la auditoría R3
- **Resultado observado:** Aprobada: con 8 000 servicios, las diez responden en 1 075 ms. En un equipo rápido también pasaba antes: la prueba vigila el resultado y la diferencia está en las mediciones.
- **Evidencia:** Con 5 000 servicios, seis de las diez daban 503, y en otra corrida las diez; ahora ninguna y tardan entre 680 y 1 443 ms. Con otras palabras, treinta a la vez seguían perdiendo el turno: lo corrige C30. Una palabra con categoría tardaba 4 115 ms ella sola y ahora 132 ms. La consulta nueva y la anterior respondieron lo mismo en 110 búsquedas.

### C29 · Abrir un servicio no espera por las búsquedas

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/BusquedaPorRelevanciaIT.java` › `diezBusquedasDetenidasNoImpidenAbrirUnServicio`
- **Origen:** ejecutada
- **Revisión probada:** 2788d95
- **Entorno:** el de C1
- **Resultado observado:** Aprobada: con diez búsquedas detenidas, el detalle responde antes de que termine ninguna.
- **Evidencia:** Antes, el detalle esperaba a que las búsquedas soltaran una conexión y la prueba fallaba. Con 5 000 servicios y diez búsquedas a la vez, abrir un detalle tardaba 3 632 ms y ahora 58 ms como máximo.

### C30 · Escribir en singular o en plural cuesta lo mismo

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/VolumenDeBusquedaIT.java` › `escribirEnSingularOEnPluralCuestaLoMismo`
- **Origen:** ejecutada
- **Revisión probada:** 2788d95
- **Entorno:** el de C12. La comparación de antes y ahora es de Windows, por HTTP, con el catálogo de la auditoría R4: 5 000 servicios
- **Resultado observado:** Aprobada: 99 ms en singular y 95 ms en plural. Antes el singular costaba 1,77 veces el plural y la prueba fallaba.
- **Evidencia:** De treinta búsquedas en singular a la vez, entre 6 y 12 daban 503 en cuatro corridas; ahora responden todas en otras cuatro, la última entre 2 432 y 2 933 ms. En 1 350 búsquedas con palabras que se confunden, la respuesta es idéntica a la anterior. **Límite medido:** con sesenta a la vez, 13 no consiguen turno; abrir un servicio sigue tardando 22 ms.

### C31 · La palabra buscada después de otras que empiezan igual

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/BusquedaPorRelevanciaIT.java` › `encuentraLaPalabraDespuesDeOtrasQueEmpiezanIgual`
- **Origen:** ejecutada
- **Revisión probada:** 2788d95
- **Entorno:** el de C1
- **Resultado observado:** Aprobada: «cocina» encuentra «cocinero y dos cocinas» y no «cocinero» solo; igual con «material» y «materialismo», «moto» y «motores», y «gypsum» y «tabla roca».
- **Evidencia:** También pasaba antes: vigila la forma nueva de buscar. Al mirar solo la primera palabra que empieza igual en una copia desechable, falló junto a la de los nombres técnicos.

El ejemplo de `README.md` es la respuesta real de `GET /api/servicios/busqueda?texto=laptops&idMunicipio=3` con los datos de demostración.
