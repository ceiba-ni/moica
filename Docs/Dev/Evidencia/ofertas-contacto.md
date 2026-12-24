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
- **Revisión probada:** 74a2166b45c2d05de8a7d14cf61036bf3122ef93
- **Entorno:** Windows, JDK 21, `mvnw test`, sin Docker
- **Resultado observado:** 223 pruebas unitarias del backend, 0 fallos y 1 omitida, ajena a esta entrega.
- **Evidencia:** Una tarifa sin cantidad no promete un total, `800` y `800.00` son iguales y el precio visto distingue modalidad, unidad y preferencia.

### C2 · Interfaz de negociación

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/solicitud/componentes/NegociacionDeSolicitud.test.tsx` › `contrata solo tras confirmar y muestra el acuerdo con su horario`
- **Origen:** ejecutada
- **Revisión probada:** 74a2166b45c2d05de8a7d14cf61036bf3122ef93
- **Entorno:** Windows, Node 22
- **Resultado observado:** Suite completa con tres procesos y el equipo cargado: 616 de 617 pruebas en 57 archivos. El único fallo, el primer caso de `ContactosDelPrestador.test.tsx`, agotó la espera de un segundo; ese archivo pasa 8 de 8 en tres repeticiones aisladas. Falta una corrida completa en verde.
- **Evidencia:** La negociación cubre precio visto y vigente, oferta sin chat, tarifa sin total, confirmación, oferta que cambia mientras se decide, rechazos, reintento tras un error y cuenta restringida.

### C3 · Precio, acuerdo, contacto previo y privacidad por la API

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/solicitud/NegociacionDeSolicitudIT.java`
- **Origen:** pendiente
- **Revisión probada:** pendiente
- **Resultado observado:** pendiente
- **Evidencia:** pendiente

### C4 · Carreras con PostgreSQL real

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/solicitud/ConcurrenciaDeSolicitudIT.java`
- **Origen:** pendiente
- **Revisión probada:** pendiente
- **Resultado observado:** pendiente
- **Evidencia:** pendiente

### C5 · Migración con solicitudes históricas

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/ActualizacionDeNegociacionIT.java`
- **Origen:** pendiente
- **Revisión probada:** pendiente
- **Resultado observado:** pendiente
- **Evidencia:** pendiente

### C6 · Reporte sin chat ni contratación

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/moderacion/ReporteDeParticipanteIT.java`
- **Origen:** pendiente
- **Revisión probada:** pendiente
- **Resultado observado:** pendiente
- **Evidencia:** pendiente

### C7 · Recorrido completo en navegador

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/marketplace.spec.ts` › `Recorrido principal del marketplace`
- **Origen:** pendiente
- **Revisión probada:** pendiente
- **Resultado observado:** pendiente
- **Evidencia:** pendiente

### C8 · Teléfono, tableta y escritorio, con teclado, carga y error

- **Tipo:** manual
- **Pasos:**
  1. Recorrer solicitud nueva, oferta, contraoferta, contacto previo, acuerdo, bandejas, contactos y perfil público a 375, 768 y 1280 px con datos ficticios.
  2. Repetir la negociación solo con teclado y comprobar foco, carga y error.
- **Origen:** pendiente
- **Revisión probada:** pendiente
- **Resultado observado:** pendiente
- **Evidencia:** pendiente
