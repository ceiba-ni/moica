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
- **Base verificada:** 7365c45b37a69f6f022fb7f5b128f0b98da36f9e
- **Sustituye:**
  - matriz «Ciclo e historial de solicitudes de P6» fila «Transiciones»
  - matriz «Chat y contactos de P7» fila «El hilo no existe antes de aceptar»
  - matriz «Chat y contactos de P7» fila «Revelación de contactos»
- **Nota en la matriz:** sí: secciones «Ciclo e historial de solicitudes de P6», «Chat y contactos de P7» y «Reportes y casos de moderación de P9»

Aportaciones de esta entrega al diccionario `Moica - Diccionario de Datos.xlsx`, ya unidas hoja por hoja con las del catálogo (#155):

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
| `OfertaSolicitud`, `PeticionContacto`, `AcuerdoServicio` | Hojas nuevas. `OfertaSolicitud` incluye `revisionDeLaOtraParte` y su restricción |

La rama incluye `develop` con la navegación por perfil (#154) y el catálogo con categoría secundaria (#155). El perfil propio se guarda en caché con el identificador de su cuenta, también para decidir el acceso principal.

## Controles

### C1 · Reglas de las condiciones y del precio visto

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/solicitud/entity/CondicionesDeServicioTest.java`
- **Origen:** ejecutada
- **Revisión probada:** 513f900d74616f91ce375e9c2fb55cd308a1b124
- **Entorno:** Windows, JDK 21, `mvnw verify`
- **Resultado observado:** 240 pruebas unitarias del backend, 0 fallos y 1 omitida, ajena a esta entrega. SpotBugs sin hallazgos.
- **Evidencia:** Una tarifa sin cantidad no promete un total y `800` y `800.00` son iguales. Ocho variantes que no se ven, como `U+200B`, no cambian unas condiciones; un centavo, un minuto, un punto o un espacio que separa sí. En `DatosDePrecioTest`, el precio visto distingue centavos, modalidad, unidad y preferencia.

### C2 · Interfaz de negociación

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/solicitud/componentes/NegociacionDeSolicitud.test.tsx` › `contrata solo tras confirmar y muestra el acuerdo con su horario`
- **Origen:** ejecutada
- **Revisión probada:** 45ab62804cc7b66f7c16f514e696b10ce426932e
- **Entorno:** Windows, Node 22, cuatro procesos
- **Resultado observado:** 739 de 739 pruebas en 64 archivos. Formato, lint, tipos y build correctos.
- **Evidencia:** La negociación cubre precio visto y vigente, cambio que solo toca la preferencia, total de 19 cifras, oferta sin chat, tarifa sin total, confirmación, oferta que cambia mientras se decide, rechazos, reintento tras un error y cuenta restringida. `cambioDeCuenta.test.tsx` retiene respuestas y cambia de cuenta: ni datos ni efectos alcanzan a la siguiente.

### C3 · Precio, acuerdo, contacto previo y privacidad por la API

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/solicitud/NegociacionDeSolicitudIT.java`
- **Origen:** ejecutada
- **Revisión probada:** 513f900d74616f91ce375e9c2fb55cd308a1b124
- **Entorno:** Windows, JDK 21, PostgreSQL 18 en Testcontainers; Spotless y SpotBugs sin hallazgos
- **Resultado observado:** 33 pruebas, 0 fallos. Las 748 de integración del backend también pasan.
- **Evidencia:** C$800 a C$1,000 antes de enviar no crea la solicitud; el cambio posterior conserva ambos precios; C$800, C$700 y C$750 dejan un acuerdo por C$750 con su horario; se repite con el prestador como aceptante. Si falla el acuerdo o el historial se revierte todo. Un carácter invisible no crea otra oferta ni permite insistir tras un rechazo; la regla completa está en C10. Un tercero recibe 404 y los contactos solo salen según la preferencia.

### C4 · Carreras con PostgreSQL real

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/solicitud/ConcurrenciaDeSolicitudIT.java`
- **Origen:** ejecutada
- **Revisión probada:** 513f900d74616f91ce375e9c2fb55cd308a1b124
- **Entorno:** Windows, JDK 21, PostgreSQL 18 en Testcontainers
- **Resultado observado:** 48 pruebas, 0 fallos.
- **Evidencia:** Doble aceptación, aceptación frente a oferta nueva, a cancelación y a revocación en ambos órdenes, y dos peticiones de contacto simultáneas. Solicitar mientras se edita precio, modalidad, unidad o preferencia, o se desactiva, no crea nada; reclasificar no avisa en falso; si gana la solicitud, conserva C$800. Un perfil público a medio leer no entrega contactos protegidos después por la preferencia, la verificación o la cuenta.

### C5 · Migración con solicitudes históricas

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/ActualizacionDeNegociacionIT.java`
- **Origen:** ejecutada
- **Revisión probada:** 513f900d74616f91ce375e9c2fb55cd308a1b124
- **Entorno:** Windows, JDK 21, PostgreSQL 18 en Testcontainers. Base limpia además con `scripts/smoke-produccion.mjs`
- **Resultado observado:** 1 prueba, 0 fallos: la aplicación actualiza la base anterior al arrancar y responde por HTTP. El smoke aplicó 24 migraciones en una base nueva. Aparte, con la aplicación real y datos escritos antes, pasan 96 de 96 comprobaciones de dos actualizaciones: desde el catálogo de #155 y desde la primera versión de esta rama, sin `V46`.
- **Evidencia:** Siete solicitudes con su historial completo, entre ellas una cancelada después de contratar y otra de una cuenta con una medida vigente. Se conservan mensajes, reportes, medida y guardados, sin inventar precio visto, ofertas, permisos ni acuerdos. La cancelada se lee y no admite mensajes; la cuenta restringida lee su hilo y los contactos, y recibe 403 al escribir.

### C6 · Reporte sin chat ni contratación

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/moderacion/ReporteDeParticipanteIT.java`
- **Origen:** ejecutada
- **Revisión probada:** 513f900d74616f91ce375e9c2fb55cd308a1b124
- **Entorno:** Windows, JDK 21, PostgreSQL 18 en Testcontainers
- **Resultado observado:** 27 pruebas, 0 fallos.
- **Evidencia:** Ambas partes reportan una solicitud pendiente, rechazada o cancelada; un segundo reporte de la misma persona se rechaza.

### C7 · Recorrido completo en navegador

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/marketplace.spec.ts` › `Recorrido principal del marketplace`
- **Origen:** ejecutada
- **Revisión probada:** 45ab62804cc7b66f7c16f514e696b10ce426932e
- **Entorno:** Compose aislado con base nueva, Chromium
- **Resultado observado:** 47 de 47 recorridos, incluidos los de navegación y catálogo.
- **Evidencia:** Incluye contacto previo sin revelar medios, C$800, C$700 y C$750, acuerdo, mensaje sin conexión, cierre, calificación y reporte.

### C8 · Teléfono, tableta y escritorio, con teclado, carga y error

- **Tipo:** manual
- **Pasos:**
  1. Recorrer solicitud nueva, oferta, contraoferta, contacto previo, acuerdo, bandejas, contactos y perfil público a 375, 768 y 1280 px con datos ficticios.
  2. Repetir la negociación solo con teclado y comprobar foco, carga y error.
- **Origen:** ejecutada
- **Revisión probada:** c5e58db493c82659f8721f64de6b2c2f61728899
- **Entorno:** Chromium de Playwright, datos ficticios
- **Resultado observado:** 33 combinaciones de once pantallas sin desborde; en `f272a95`, seis más con el cambio de preferencia y el total de 19 cifras. También allí, contratar con la respuesta retenida y entrar con otra cuenta en otra pestaña no vuelve a pintar nada de la anterior; con `21aaa96`, el detalle reaparece. Se contrata solo con teclado, el foco pasa a la confirmación (a dónde va después está en C11), un doble clic en «Aceptar oferta» no contrata y el error de red permite reintentar.
- **Evidencia:** Capturas adjuntas en el PR. axe solo señala asuntos previos a esta entrega: falta de título principal al cargar o fallar el detalle, contraste de la hora del chat y de un botón de la bandeja, y la etiqueta de las estrellas sin nota.

### C9 · Editar y cambiar el estado de un servicio a la vez

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/solicitud/ConcurrenciaDeSolicitudIT.java`
- **Origen:** ejecutada
- **Revisión probada:** 8be52e2cb6dac5b75de26f08480094efbe4828b8
- **Entorno:** Windows, JDK 21, PostgreSQL 18 en Testcontainers; Spotless y SpotBugs sin hallazgos
- **Resultado observado:** En `8be52e2` tal cual fallan las cinco carreras nuevas (`unaActivacionQueEsperoConservaLaEdicionYaConfirmada` y las cuatro de `editarYCambiarElEstadoALaVezConservaAmbosCambios`) y pasan los cuatro controles en serie. Con la corrección, que va en el mismo commit que este control, pasan las 32 pruebas de la clase y otras 102 de servicio, imágenes, descubrimiento, solicitud y negociación.
- **Evidencia:** En `513f900`, ya con la categoría secundaria del catálogo, los diez casos que la guardan o la quitan mientras cambia el estado también pasan. El fallo ya existía en `develop`. Una activación que esperaba por el perfil devolvía el servicio de C$1,000 y nombre nuevo a C$800 y nombre anterior; en el orden inverso, la edición deshacía el cambio de estado. Ahora activar o desactivar frente a editar conserva nombre, descripción, subcategoría, precio y estado en ambos órdenes. Si la revocación de la verificación gana a la activación, responde 409 y el servicio sigue inactivo. Un servicio ajeno sigue respondiendo 404.

### C10 · Volver a pedir una conversación rechazada

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/solicitud/NegociacionDeSolicitudIT.java` › `trasUnRechazoSoloLaOfertaDeQuienRechazoPermiteVolverAPedirlo`
- **Origen:** ejecutada
- **Revisión probada:** 513f900d74616f91ce375e9c2fb55cd308a1b124
- **Entorno:** Windows, JDK 21, PostgreSQL 18 en Testcontainers; Spotless y SpotBugs sin hallazgos
- **Resultado observado:** Pasan las 33 pruebas de la clase, las 48 de `ConcurrenciaDeSolicitudIT` y las 3 de `OfertaSolicitudTest`. Con la regla de `53ed21b`, que aceptaba cualquier revisión, la misma ejecución termina con 5 fallos y 1 error. Los 5 son comprobaciones de la regla que no se cumplen: los dos sentidos, el prestador rechazado sin oferta previa, ambos rechazados y los cambios propios sucesivos. El error es de otra clase: en la carrera entre insistir y la oferta propia, el lector de la prueba busca el código de un rechazo en una respuesta que no lo trae y se interrumpe antes de comprobar nada.
- **Evidencia:** Quien recibió el rechazo solo puede insistir después de una oferta de la otra persona posterior a ese rechazo. Una contraoferta anterior, tres cambios propios seguidos, hasta C$90,000, y que le rechacen la oferta no lo habilitan. Un cambio propio tampoco le quita el permiso ya devuelto, y otro rechazo vuelve a cerrar. Quien rechazó puede pedirlo siempre y contratar abre el chat. Con la solicitud retenida, oferta y rechazo se ordenan: solo reabre la oferta confirmada después. Cada comprobación mira el dato que recibe la interfaz y la respuesta 409 del servidor.

### C11 · Foco al contratar y al fallar

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/marketplace.spec.ts` › `Recorrido principal del marketplace` › `tras un rechazo solo reabre la contraoferta, y contratar lleva el foco al acuerdo`
- **Origen:** ejecutada
- **Revisión probada:** 45ab62804cc7b66f7c16f514e696b10ce426932e
- **Entorno:** Compose aislado con base nueva, Chromium, solo teclado
- **Resultado observado:** Pasa. En `53ed21b`, el mismo recorrido dejaba el foco en `body` tanto al contratar como al fallar. En `NegociacionDeSolicitud.test.tsx`, quitar el aviso de contratación hace fallar dos pruebas.
- **Evidencia:** Tras «Sí, contratar» el foco queda en el título «Acuerdo», visible y con contorno, y Tab sigue en el mensaje. Con un error de red el foco se queda en el botón y se puede reintentar. Abrir un acuerdo, recargar o que contrate la otra persona no lo mueven. axe no encuentra problemas en la sección. Capturas comparativas en teléfono, tableta y escritorio adjuntas en el PR.

### C12 · El acceso principal no usa el perfil de otra cuenta

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/accesoPrincipal.transitorios.test.tsx` › `la respuesta tardía del perfil anterior no le da su panel a la cuenta nueva`
- **Origen:** ejecutada
- **Revisión probada:** 45ab62804cc7b66f7c16f514e696b10ce426932e
- **Entorno:** Windows, Node 22
- **Resultado observado:** Pasa junto con las otras 52 pruebas de acceso principal, foco y navegación, dentro de las 739.
- **Evidencia:** La cuenta 1 pide su perfil y, antes de la respuesta, la sesión pasa a la cuenta 2, sin perfil. Al llegar la respuesta tardía, la cuenta 2 sigue viendo «Explorar servicios» y no «Ir a mi panel». Lo protegen dos defensas: la clave por cuenta y la limpieza al cambiar de sesión; por eso la prueba sigue pasando si se retira solo la clave. Una sesión con el segundo factor pendiente no pide el perfil.

### C13 · Una sola orden a la vez por solicitud

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/solicitud/componentes/OrdenesDeSolicitud.test.tsx` › `mientras contrata no se abre la cancelación, y si falla vuelve a estar disponible`
- **Origen:** ejecutada
- **Revisión probada:** 45ab62804cc7b66f7c16f514e696b10ce426932e
- **Entorno:** Windows, Node 22; aparte, Chromium con el build de producción y respuestas simuladas
- **Resultado observado:** 18 de 18. Con el código de `b8a8e1f` no pasa ninguna: 14 por el comportamiento y 4 porque leen un dato que entonces no existía. En Chromium, un doble clic sin pausa enviaba dos peticiones en 25 de 25 intentos; ahora, una en los 40 de la misma matriz.
- **Evidencia:** Contratar, ofertar, rechazar la oferta o la solicitud, cancelar con o sin motivo, completar, pedir conversar y responder la petición envían una sola petición aunque se repitan con doble clic, Enter o Espacio. Mientras una espera, ninguna otra de esa solicitud sale, aunque su pregunta ya estuviera abierta, y «Volver» queda bloqueado. Si falla, se puede reintentar. Otra solicitud, otra cuenta y una sesión nueva no quedan bloqueadas; salir de la pantalla y volver no la libera antes de tiempo. Con el servidor real, dos Enter seguidos en «Sí, contratar» envían una sola aceptación (C11).
