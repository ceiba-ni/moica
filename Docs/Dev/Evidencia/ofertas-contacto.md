<!-- ficha-evidencia: 1 -->
# Ofertas, contacto previo y primera contratación

Se contrata solo cuando la contraparte acepta la última oferta vigente. Conversar, reportar o mostrar contactos no compromete a nadie.

## Ficha

- **Clave:** ofertas-contacto
- **Capacidad:** Negociación y contratación de una solicitud
- **Requisito:** `DefinicionProducto.md` §7 a §9 y §11; issue #144
- **Issue:** #144
- **PR:** pendiente
- **Rama inicial:** feature/ofertas-contacto
- **Decisión:** D-NEG-01, D-NEG-02, D-NEG-03, D-NEG-04, D-NEG-05, D-CON-01, D-VER-03
- **Base verificada:** b3d75340de2e57e0cd166f987958caa04601adf2
- **Sustituye:**
  - matriz «Ciclo e historial de solicitudes de P6» fila «Transiciones»
  - matriz «Chat y contactos de P7» fila «El hilo no existe antes de aceptar»
  - matriz «Chat y contactos de P7» fila «Revelación de contactos»
- **Nota en la matriz:** sí: secciones «Ciclo e historial de solicitudes de P6», «Chat y contactos de P7» y «Reportes y casos de moderación de P9»

Aportaciones de esta entrega al diccionario `Moica - Diccionario de Datos.xlsx`, para unirlas hoja por hoja con las de otra rama:

| Hoja | Aportación |
|---|---|
| `Resumen` | Bloque «Contratación» con tres entidades más y totales |
| `Decisiones` | `OfertaSolicitud`, `AcuerdoServicio`, `PeticionContacto`, «Precio visto» y «Datos anteriores a la negociación» |
| `Dominios` | `VisibilidadContactos`, `EstadoOferta`, `EstadoPeticionContacto`; significado de `EstadoSolicitud`; dónde se aplican `Moneda`, `ModalidadPrecio` y `UnidadPrecio` |
| `Usuario` | Cuatro relaciones con las entidades nuevas |
| `PerfilPrestador` | `visibilidadContactos` y su restricción |
| `MedioContactoPrestador` | Descripción |
| `SolicitudServicio` | `precioVisto`, `monedaVista`, `modalidadVista`, `unidadVista`, `unidadPersonalizadaVista`, `negociableVisto`, tres relaciones y cuatro restricciones |
| `MensajeSolicitud` | Descripción y significado de la relación con la solicitud |
| `OfertaSolicitud`, `PeticionContacto`, `AcuerdoServicio` | Hojas nuevas |

## Controles

### C1 · Reglas de las condiciones y del precio visto

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/solicitud/entity/CondicionesDeServicioTest.java`
- **Origen:** ejecutada
- **Revisión probada:** 2b11742e65fe5cec0b0b883b6a3542cdebcf090e
- **Entorno:** Windows, JDK 21, `mvnw verify`
- **Resultado observado:** 223 pruebas unitarias del backend, 0 fallos y 1 omitida, ajena a esta entrega.
- **Evidencia:** Una tarifa sin cantidad no promete un total, `800` y `800.00` son iguales y, en `DatosDePrecioTest`, el precio visto distingue centavos, modalidad, unidad y preferencia.

### C2 · Interfaz de negociación

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/solicitud/componentes/NegociacionDeSolicitud.test.tsx` › `contrata solo tras confirmar y muestra el acuerdo con su horario`
- **Origen:** ejecutada
- **Revisión probada:** abfb513845ae554c68537ab158159c46a2e9e94d
- **Entorno:** Windows, Node 22, dos mitades con dos procesos cada una
- **Resultado observado:** 616 de 617 pruebas en 57 archivos. El fallo, un caso de `Portafolio.test.tsx`, superó los 5 segundos del límite con el equipo cargado y pasa al repetir el archivo aislado; esta entrega no lo modifica. Formato, lint, tipos y build correctos.
- **Evidencia:** La negociación cubre precio visto y vigente, oferta sin chat, tarifa sin total, confirmación, oferta que cambia mientras se decide, rechazos, reintento tras un error y cuenta restringida.

### C3 · Precio, acuerdo, contacto previo y privacidad por la API

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/solicitud/NegociacionDeSolicitudIT.java`
- **Origen:** ejecutada
- **Revisión probada:** c62dc8b58b95ccb7bce38b4e53c8ebe85aa45f3f
- **Entorno:** Windows, JDK 21, PostgreSQL 18 en Testcontainers; Spotless y SpotBugs sin hallazgos
- **Resultado observado:** 25 pruebas, 0 fallos. El `verify` completo anterior, en `2b11742`, dio 695 de 696 de integración: el fallo era una aserción de `ArranqueDeDemoIT` que prohibía el campo `contactos` en el perfil público, corregida y repetida en verde.
- **Evidencia:** C$800 a C$1,000 antes de enviar no crea la solicitud; el cambio posterior conserva ambos precios; C$800, C$700 y C$750 dejan un acuerdo por C$750 con su horario; se repite con el prestador como aceptante. Si falla el acuerdo o el historial se revierte todo. Un tercero recibe 404 y los contactos solo salen según la preferencia.

### C4 · Carreras con PostgreSQL real

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/solicitud/ConcurrenciaDeSolicitudIT.java`
- **Origen:** ejecutada
- **Revisión probada:** 2b11742e65fe5cec0b0b883b6a3542cdebcf090e
- **Entorno:** Windows, JDK 21, PostgreSQL 18 en Testcontainers
- **Resultado observado:** 9 pruebas, 0 fallos.
- **Evidencia:** Doble aceptación, aceptación frente a oferta nueva, a cancelación y a revocación en ambos órdenes, y dos peticiones de contacto simultáneas: queda un solo resultado coherente.

### C5 · Migración con solicitudes históricas

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/ActualizacionDeNegociacionIT.java`
- **Origen:** ejecutada
- **Revisión probada:** 2b11742e65fe5cec0b0b883b6a3542cdebcf090e
- **Entorno:** Windows, JDK 21, PostgreSQL 18 en Testcontainers. Base limpia además con `scripts/smoke-produccion.mjs`
- **Resultado observado:** La actualización desde la base anterior pasa y el smoke aplica 21 migraciones en una base nueva.
- **Evidencia:** Solicitudes, mensajes, reportes y guardados previos se conservan sin inventar precio visto, ofertas, permisos ni acuerdos.

### C6 · Reporte sin chat ni contratación

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/moderacion/ReporteDeParticipanteIT.java`
- **Origen:** ejecutada
- **Revisión probada:** 2b11742e65fe5cec0b0b883b6a3542cdebcf090e
- **Entorno:** Windows, JDK 21, PostgreSQL 18 en Testcontainers
- **Resultado observado:** 27 pruebas en el `verify` completo, 0 fallos.
- **Evidencia:** Ambas partes reportan una solicitud pendiente, rechazada o cancelada; un segundo reporte de la misma persona se rechaza.

### C7 · Recorrido completo en navegador

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/marketplace.spec.ts` › `Recorrido principal del marketplace`
- **Origen:** ejecutada
- **Revisión probada:** 2b11742e65fe5cec0b0b883b6a3542cdebcf090e
- **Entorno:** Compose aislado con base nueva, Chromium
- **Resultado observado:** 31 de 31 recorridos. Tras las correcciones visuales se repitieron marketplace y seguridad pública: 4 de 4.
- **Evidencia:** Incluye contacto previo sin revelar medios, C$800, C$700 y C$750, acuerdo, mensaje sin conexión, cierre, calificación y reporte.

### C8 · Teléfono, tableta y escritorio, con teclado, carga y error

- **Tipo:** manual
- **Pasos:**
  1. Recorrer solicitud nueva, oferta, contraoferta, contacto previo, acuerdo, bandejas, contactos y perfil público a 375, 768 y 1280 px con datos ficticios.
  2. Repetir la negociación solo con teclado y comprobar foco, carga y error.
- **Origen:** ejecutada
- **Revisión probada:** c5e58db493c82659f8721f64de6b2c2f61728899
- **Entorno:** Chromium de Playwright, datos ficticios
- **Resultado observado:** 33 combinaciones de once pantallas sin desborde. Se contrata solo con teclado, el foco pasa a la confirmación y vuelve, un doble clic en «Aceptar oferta» no contrata y el error de red permite reintentar.
- **Evidencia:** Capturas adjuntas en el PR. axe solo señala asuntos previos a esta entrega: falta de título principal al cargar o fallar el detalle, contraste de la hora del chat y de un botón de la bandeja, y la etiqueta de las estrellas sin nota.
