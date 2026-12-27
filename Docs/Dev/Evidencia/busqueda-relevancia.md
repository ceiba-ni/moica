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
- **Revisión probada:** 7a49ebc
- **Entorno:** CI de GitHub Actions, Java 21, Testcontainers con PostgreSQL 18, `mvnw verify`. La clase se repitió en Windows
- **Resultado observado:** Aprobada junto al resto de la clase. La suite completa terminó con 443 pruebas unitarias (1 omitida) y 866 de integración, sin fallos ni hallazgos de SpotBugs.
- **Evidencia:** Cada servicio aparece una vez aunque coincida por varias vías, y `soloBuscaEntreLoVisible` cubre lo oculto. Al mostrar las cuentas restringidas en una copia desechable, falló esa prueba.

### C2 · Niveles de relevancia y parciales aparte

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/BusquedaPorRelevanciaIT.java` › `ordenaPorNivelesYNingunaParcialSuperaAUnaCompleta`
- **Origen:** ejecutada
- **Revisión probada:** 7a49ebc
- **Entorno:** el de C1
- **Resultado observado:** Aprobada, igual que la búsqueda de tres conceptos con la marca solo en una etiqueta.
- **Evidencia:** Al tratar las parciales como completas en una copia desechable, fallaron cuatro pruebas de la clase.

### C3 · Pesos sin ventaja por repetir ni por acumular etiquetas

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/BusquedaPorRelevanciaIT.java` › `repetirTerminosOAcumularEtiquetasNoDaVentajaYNoTenerlasNoResta`
- **Origen:** ejecutada
- **Revisión probada:** 7a49ebc
- **Entorno:** el de C1
- **Resultado observado:** Aprobada. También se comprueba que la fecha, los trabajos y las calificaciones no cambian la relevancia.
- **Evidencia:** Reglas y desempates en `Docs/Dev/ContratoDeApi.md`. Al dar a una etiqueta más peso que al título en una copia desechable, falló `elTituloYLaEspecialidadPesanMasQueUnaEtiqueta`.

### C4 · Conceptos, conectores y nombres técnicos

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/BusquedaPorRelevanciaIT.java` › `distingueLosNombresTecnicos`
- **Origen:** ejecutada
- **Revisión probada:** 7a49ebc
- **Entorno:** el de C1
- **Resultado observado:** Aprobada. C#, C++, Node.js, Java y JavaScript no se confunden, y un conector solo no devuelve nada.
- **Evidencia:** `ConceptosDeBusquedaTest` cubre 46 casos de formas, equivalencias y conectores sin base de datos.

### C5 · Etiquetas relacionadas que sí dan resultados

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/OrdenDeLaExploracionIT.java` › `sugiereSoloLasRelacionadasQueDarianResultadosConLosDemasFiltros`
- **Origen:** ejecutada
- **Revisión probada:** 7a49ebc
- **Entorno:** el de C1
- **Resultado observado:** Aprobada, igual que la ausencia de relaciones, la búsqueda sin resultados exactos y la revisión de las 48 relaciones cargadas.
- **Evidencia:** Al sugerir sin mirar el tope de precio en una copia desechable, falló la prueba.

### C6 · Calificación ponderada

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/OrdenDeLaExploracionIT.java` › `ordenaPorLaNotaPonderadaYMuestraLaReal`
- **Origen:** ejecutada
- **Revisión probada:** 7a49ebc
- **Entorno:** el de C1
- **Resultado observado:** Aprobada con el caso de control: María, José, Andrea, Carlos y Daniel, este último sin calificaciones. La tarjeta muestra el promedio y la cantidad reales.
- **Evidencia:** También pasan otro peso de la media, varios anuncios de un prestador, los empates, el catálogo sin calificaciones y la reputación como cliente, que no cuenta. Al anular el peso de la media en una copia desechable, fallaron dos pruebas. Límite de la fórmula: con pocas calificaciones en todo Moica, una reseña de 5,0 puede superar a una trayectoria larga con menor promedio.

### C7 · Precio por grupos y tope

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/OrdenDeLaExploracionIT.java` › `elPrecioSeOrdenaPorGruposSinCompararUnidadesDistintas`
- **Origen:** ejecutada
- **Revisión probada:** 7a49ebc
- **Entorno:** el de C1
- **Resultado observado:** Aprobada en los dos sentidos, igual que `elTopeSoloAdmiteTotalesFijosAunqueQuedenEnOtraPagina`.
- **Evidencia:** Al aplicar el tope a cualquier precio en una copia desechable, falló la prueba del tope.

### C8 · Más recientes por primera publicación

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/OrdenDeLaExploracionIT.java` › `sinTextoVaPrimeroLoPublicadoHaceMenosYEditarOReactivarNoLoCambia`
- **Origen:** ejecutada
- **Revisión probada:** 7a49ebc
- **Entorno:** el de C1
- **Resultado observado:** Aprobada.
- **Evidencia:** Al renovar la fecha en cada reactivación en una copia desechable, fallaron dos pruebas. De los servicios anteriores no se registró cuándo se publicaron: conservan su fecha de creación.

### C9 · Paginación estable en los cinco órdenes

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/OrdenDeLaExploracionIT.java` › `lasPaginasRecorrenTodoSinRepetirNiPerderAlCruzarBloquesYEmpates`
- **Origen:** ejecutada
- **Revisión probada:** 7a49ebc
- **Entorno:** el de C1
- **Resultado observado:** Aprobada en los cinco órdenes.
- **Evidencia:** Al cambiar el último desempate por uno al azar en una copia desechable, falló en los cinco órdenes. La estabilidad vale mientras no cambien los datos: si alguien publica entre dos páginas, la segunda se calcula con lo nuevo.

### C10 · Una búsqueda sale de un solo momento

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/LecturaPublicaCoherenteIT.java` › `laExploracionNoArmaTarjetasConLoEscritoDespuesDeOcultarse`
- **Origen:** ejecutada
- **Revisión probada:** 7a49ebc
- **Entorno:** el de C1
- **Resultado observado:** Aprobada.
- **Evidencia:** Sin la lectura de un solo momento, en una copia desechable, fallaron nueve de las diez pruebas de la clase, incluida esta.

### C11 · Migraciones sin tocar lo escrito

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/ActualizacionDeBusquedaIT.java` › `v35ConservaLosServiciosYLesDaLaFechaDeCreacion`
- **Origen:** ejecutada
- **Revisión probada:** 7a49ebc
- **Entorno:** el de C1
- **Resultado observado:** Aprobada.
- **Evidencia:** Aparte, en PostgreSQL 18 y con 20 000 servicios ficticios, el SQL «Volver atrás de V35 y V93» retiró todo sin alterar los servicios y las dos migraciones se volvieron a aplicar. `V35` tardó 2,6 segundos.

### C12 · Volumen, conteo y rendimiento

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/servicio/VolumenDeBusquedaIT.java` › `conVeinteMilServiciosCuentaTodoYNoRepiteEntrePaginas`
- **Origen:** ejecutada
- **Revisión probada:** 7a49ebc
- **Entorno:** CI de GitHub Actions, por HTTP, mediana de nueve repeticiones
- **Resultado observado:** Aprobada: cuenta los 20 000 y recorre los 1 000 de una búsqueda sin repetir ni perder ninguno.
- **Evidencia:** Tiempos con 5 000 y 20 000 servicios: sin texto, 37 y 54 ms; un concepto, 74 y 222 ms; tres conceptos, 208 y 786 ms; la página 20 de esos tres, 206 y 787 ms. **Límite medido:** cada búsqueda lee todo el catálogo visible y crece con los servicios y los conceptos, no con la página. En los planes de PostgreSQL casi todo el tiempo está en comparar las palabras de cada servicio. Con decenas de miles de servicios convendrá reducir antes los candidatos.

### C13 · Recorrido de los tres conceptos en cada ancho

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/busqueda.spec.ts` › `quien cumple los tres conceptos sale primero y los demás quedan aparte`
- **Origen:** ejecutada
- **Revisión probada:** 7a49ebc
- **Entorno:** CI de GitHub Actions, imágenes de producción, Chromium
- **Resultado observado:** Aprobada a 320, 375, 768 y 1280 píxeles, sin desborde ni hallazgos de axe en el contenido. Pasaron los 61 recorridos.
- **Evidencia:** Otros cinco recorridos cubren calificación, precio, páginas, error con reintento y vacío. Capturas adjuntas en el PR #171.

### C14 · Cambio de etiqueta con el teclado

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/busqueda.spec.ts` › `una etiqueta relacionada reemplaza la activa con el teclado y conserva los filtros`
- **Origen:** ejecutada
- **Revisión probada:** 7a49ebc
- **Entorno:** el de C13
- **Resultado observado:** Aprobada: conserva el texto y el orden, lleva el foco al título y «Atrás» recupera la etiqueta anterior.
- **Evidencia:** Capturas de antes y después adjuntas en el PR #171.

### C15 · Estados y navegación de la pantalla

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/busqueda/paginas/ExplorarServicios.test.tsx` › `pasa de página en la dirección, lleva el foco al título y atrás vuelve`
- **Origen:** ejecutada
- **Revisión probada:** 7a49ebc
- **Entorno:** CI de GitHub Actions, Node 22
- **Resultado observado:** Aprobada junto a carga, error, vacío, solo parciales, página inexistente y respuesta tardía. La suite completa terminó con 830 pruebas.
- **Evidencia:** Cambiar la consulta, un filtro o el orden vuelve a la primera página.
