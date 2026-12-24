<!-- ficha-evidencia: 1 -->
# Ofertas, contacto previo y primera contratación

Se contrata solo cuando la contraparte acepta la última oferta vigente. Conversar, reportar o mostrar contactos no compromete a nadie.

## Ficha

- **Clave:** ofertas-contacto
- **Capacidad:** Negociación y contratación de una solicitud
- **Requisito:** `DefinicionProducto.md` §7 a §9 y §11; issue #144
- **Issue:** #144
- **PR:** #156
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

Al unir esta rama con la que añade la categoría secundaria, la carrera de C9 se repite con ese campo. En el árbol combinado:

1. Añadir `idCategoriaSecundaria` a `edicionCompleta` y `id_categoria_secundaria` a `comprobarServicioEditado`, en `ConcurrenciaDeSolicitudIT`, con una categoría distinta de la principal.
2. Partir de un servicio sin secundaria y ejecutar los nueve casos de edición de C9: debe quedar la secundaria elegida, tanto en la fila como en la respuesta de activar.
3. Repetir al revés: el servicio parte con secundaria y la edición la quita. Debe quedar `NULL`.

## Controles

### C1 · Reglas de las condiciones y del precio visto

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/solicitud/entity/CondicionesDeServicioTest.java`
- **Origen:** ejecutada
- **Revisión probada:** f272a9576fd3c52b15722431d3c465087eaa8689
- **Entorno:** Windows, JDK 21, `mvnw verify`
- **Resultado observado:** 237 pruebas unitarias del backend, 0 fallos y 1 omitida, ajena a esta entrega. SpotBugs sin hallazgos.
- **Evidencia:** Una tarifa sin cantidad no promete un total y `800` y `800.00` son iguales. Ocho variantes que no se ven, como `U+200B`, no cambian unas condiciones; un centavo, un minuto, un punto o un espacio que separa sí. En `DatosDePrecioTest`, el precio visto distingue centavos, modalidad, unidad y preferencia.

### C2 · Interfaz de negociación

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/solicitud/componentes/NegociacionDeSolicitud.test.tsx` › `contrata solo tras confirmar y muestra el acuerdo con su horario`
- **Origen:** ejecutada
- **Revisión probada:** f272a9576fd3c52b15722431d3c465087eaa8689
- **Entorno:** Windows, Node 22, tres procesos
- **Resultado observado:** 645 de 645 pruebas en 58 archivos. Formato, lint, tipos y build correctos.
- **Evidencia:** La negociación cubre precio visto y vigente, cambio que solo toca la preferencia, total de 19 cifras, oferta sin chat, tarifa sin total, confirmación, oferta que cambia mientras se decide, rechazos, reintento tras un error y cuenta restringida. `cambioDeCuenta.test.tsx` retiene respuestas y cambia de cuenta: ni datos ni efectos alcanzan a la siguiente.

### C3 · Precio, acuerdo, contacto previo y privacidad por la API

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/solicitud/NegociacionDeSolicitudIT.java`
- **Origen:** ejecutada
- **Revisión probada:** f272a9576fd3c52b15722431d3c465087eaa8689
- **Entorno:** Windows, JDK 21, PostgreSQL 18 en Testcontainers; Spotless y SpotBugs sin hallazgos
- **Resultado observado:** 28 pruebas, 0 fallos. Con el código de `21aaa96`, las tres nuevas fallan. Otras 232 de integración de servicio, chat, solicitud, guardados, demo y verificación también pasan.
- **Evidencia:** C$800 a C$1,000 antes de enviar no crea la solicitud; el cambio posterior conserva ambos precios; C$800, C$700 y C$750 dejan un acuerdo por C$750 con su horario; se repite con el prestador como aceptante. Si falla el acuerdo o el historial se revierte todo. Un carácter invisible no crea otra oferta ni permite insistir tras un rechazo. Un tercero recibe 404 y los contactos solo salen según la preferencia.

### C4 · Carreras con PostgreSQL real

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/solicitud/ConcurrenciaDeSolicitudIT.java`
- **Origen:** ejecutada
- **Revisión probada:** f272a9576fd3c52b15722431d3c465087eaa8689
- **Entorno:** Windows, JDK 21, PostgreSQL 18 en Testcontainers
- **Resultado observado:** 21 pruebas, 0 fallos. Con el código de `21aaa96` fallan las 12 nuevas.
- **Evidencia:** Doble aceptación, aceptación frente a oferta nueva, a cancelación y a revocación en ambos órdenes, y dos peticiones de contacto simultáneas. Solicitar mientras se edita precio, modalidad, unidad o preferencia, o se desactiva, no crea nada; reclasificar no avisa en falso; si gana la solicitud, conserva C$800. Un perfil público a medio leer no entrega contactos protegidos después por la preferencia, la verificación o la cuenta.

### C5 · Migración con solicitudes históricas

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/ActualizacionDeNegociacionIT.java`
- **Origen:** ejecutada
- **Revisión probada:** f272a9576fd3c52b15722431d3c465087eaa8689
- **Entorno:** Windows, JDK 21, PostgreSQL 18 en Testcontainers. Base limpia además con `scripts/smoke-produccion.mjs`
- **Resultado observado:** 1 prueba, 0 fallos: la aplicación actualiza la base anterior al arrancar y responde por HTTP. En `2b11742`, el smoke aplicó 21 migraciones en una base nueva.
- **Evidencia:** Siete solicitudes con su historial completo, entre ellas una cancelada después de contratar y otra de una cuenta con una medida vigente. Se conservan mensajes, reportes, medida y guardados, sin inventar precio visto, ofertas, permisos ni acuerdos. La cancelada se lee y no admite mensajes; la cuenta restringida lee su hilo y los contactos, y recibe 403 al escribir.

### C6 · Reporte sin chat ni contratación

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/moderacion/ReporteDeParticipanteIT.java`
- **Origen:** ejecutada
- **Revisión probada:** f272a9576fd3c52b15722431d3c465087eaa8689
- **Entorno:** Windows, JDK 21, PostgreSQL 18 en Testcontainers
- **Resultado observado:** 27 pruebas, 0 fallos.
- **Evidencia:** Ambas partes reportan una solicitud pendiente, rechazada o cancelada; un segundo reporte de la misma persona se rechaza.

### C7 · Recorrido completo en navegador

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/marketplace.spec.ts` › `Recorrido principal del marketplace`
- **Origen:** ejecutada
- **Revisión probada:** f272a9576fd3c52b15722431d3c465087eaa8689
- **Entorno:** Compose aislado con base nueva, Chromium
- **Resultado observado:** 23 de 23 recorridos de marketplace, precios, guardados, sesiones, seguridad, calidad y administración. Los 31 completos pasaron en `2b11742`.
- **Evidencia:** Incluye contacto previo sin revelar medios, C$800, C$700 y C$750, acuerdo, mensaje sin conexión, cierre, calificación y reporte.

### C8 · Teléfono, tableta y escritorio, con teclado, carga y error

- **Tipo:** manual
- **Pasos:**
  1. Recorrer solicitud nueva, oferta, contraoferta, contacto previo, acuerdo, bandejas, contactos y perfil público a 375, 768 y 1280 px con datos ficticios.
  2. Repetir la negociación solo con teclado y comprobar foco, carga y error.
- **Origen:** ejecutada
- **Revisión probada:** c5e58db493c82659f8721f64de6b2c2f61728899
- **Entorno:** Chromium de Playwright, datos ficticios
- **Resultado observado:** 33 combinaciones de once pantallas sin desborde; en `f272a95`, seis más con el cambio de preferencia y el total de 19 cifras. También allí, contratar con la respuesta retenida y entrar con otra cuenta en otra pestaña no vuelve a pintar nada de la anterior; con `21aaa96`, el detalle reaparece. Se contrata solo con teclado, el foco pasa a la confirmación y vuelve, un doble clic en «Aceptar oferta» no contrata y el error de red permite reintentar.
- **Evidencia:** Capturas adjuntas en el PR. axe solo señala asuntos previos a esta entrega: falta de título principal al cargar o fallar el detalle, contraste de la hora del chat y de un botón de la bandeja, y la etiqueta de las estrellas sin nota.

### C9 · Editar y cambiar el estado de un servicio a la vez

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/solicitud/ConcurrenciaDeSolicitudIT.java`
- **Origen:** ejecutada
- **Revisión probada:** 8be52e2cb6dac5b75de26f08480094efbe4828b8
- **Entorno:** Windows, JDK 21, PostgreSQL 18 en Testcontainers; Spotless y SpotBugs sin hallazgos
- **Resultado observado:** En `8be52e2` tal cual fallan las cinco carreras nuevas (`unaActivacionQueEsperoConservaLaEdicionYaConfirmada` y las cuatro de `editarYCambiarElEstadoALaVezConservaAmbosCambios`) y pasan los cuatro controles en serie. Con la corrección, que va en el mismo commit que este control, pasan las 32 pruebas de la clase y otras 102 de servicio, imágenes, descubrimiento, solicitud y negociación.
- **Evidencia:** El fallo ya existía en `develop`. Una activación que esperaba por el perfil devolvía el servicio de C$1,000 y nombre nuevo a C$800 y nombre anterior; en el orden inverso, la edición deshacía el cambio de estado. Ahora activar o desactivar frente a editar conserva nombre, descripción, subcategoría, precio y estado en ambos órdenes. Si la revocación de la verificación gana a la activación, responde 409 y el servicio sigue inactivo. Un servicio ajeno sigue respondiendo 404.
