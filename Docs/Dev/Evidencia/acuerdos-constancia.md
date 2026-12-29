<!-- ficha-evidencia: 1 -->
# Cambios de un acuerdo y su constancia

Después de contratar, cualquiera de los dos propone un cambio y solo la otra persona lo acepta. Cada acuerdo aceptado queda registrado y se puede descargar en una constancia. Cada descarga lleva su propio código, que cualquiera comprueba.

## Ficha

- **Clave:** acuerdos-constancia
- **Capacidad:** Acuerdos de una solicitud contratada y su constancia
- **Requisito:** `DefinicionProducto.md` §7.4, §7.5 y §8, reglas 49 a 51; issues #145 y #164
- **Issue:** #145, #164
- **PR:** #172
- **Rama inicial:** feature/acuerdos-y-constancia
- **Decisión:** D-NEG-06, D-NEG-07, D-NEG-08, D-DOC-01, D-DOC-02, D-DOC-03
- **Base verificada:** 38d46d15a791d8b4dfbdc59e54f401fd6bdf2cc3
- **Sustituye:** ninguna

Aportaciones de esta entrega al diccionario `Moica - Diccionario de Datos.xlsx`:

| Hoja | Aportación |
|---|---|
| `Resumen` | Bloque «Contratación» con dos entidades más y totales |
| `Decisiones` | `AjusteAcuerdo`, `ConstanciaEmitida` y nombres del acuerdo; función de `AcuerdoServicio` |
| `Dominios` | `EstadoAjuste`; dónde se aplican `EstadoSolicitud`, `Moneda` y `UnidadPrecio` |
| `Usuario` | Relación con el cambio propuesto |
| `AcuerdoServicio` | `motivo`, `nombreCliente`, `nombrePrestador`, dos relaciones y dos restricciones |
| `AjusteAcuerdo` y `ConstanciaEmitida` | Hojas nuevas |

El servidor completo da 1313 pruebas, 0 fallos y 1 omitida (449 unitarias y 864 de integración). Quedó fuera `CargaLocalDeDemoIT`, que necesita Docker: la corre la CI.

La revisión anterior de esta ficha (`0e4c013`) decía PostgreSQL 18 embebido, pero corrió con 17.11. Todo lo de abajo se repitió con 18.7, la misma versión mayor que usa Moica.

Los controles del servidor se corrieron sobre `3351727` y los de la web sobre `ea745e6`: entre las dos revisiones solo cambió la web.

Después se incorporó `develop` con la búsqueda por relevancia (#118). Sobre esa fusión, `4f65317`, se repitió todo: el servidor da 1464 pruebas, 0 fallos y 1 omitida, otra vez sin `CargaLocalDeDemoIT`; la web, 963 pruebas, 0 fallos; y los recorridos, 96 de 96.

Las correcciones de la tercera revisión solo cambian la web. Sobre `fff5d93` se repitieron la suite web, 971 pruebas, 0 fallos, y los recorridos, 102 de 102. De ahí salen C18, C20 y C21.

## Controles

### C1 · Cambios sobre un acuerdo por la API

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/solicitud/AjusteDeAcuerdoIT.java`
- **Origen:** ejecutada
- **Revisión probada:** 335172754f0e5330a5734ba5b42305eae969c909
- **Entorno:** Linux, JDK 21, PostgreSQL 18.7 embebido en lugar de Testcontainers
- **Resultado observado:** 25 pruebas, 0 fallos.
- **Evidencia:** De C$750 a C$950 propuesto y C$900 aceptado quedan dos acuerdos y ningún borrador. Cubre rechazo, retiro, cambio solo de horario, precio con la hora ya pasada, horario nuevo pasado (rechazado), pestaña vieja, reintento, cuenta restringida, pérdida de la verificación básica, terceros (404) y contrataciones sin condiciones. Si falla el acuerdo nuevo, el cambio sigue pendiente.

### C2 · Completar o cancelar con un cambio pendiente

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/solicitud/AjusteDeAcuerdoIT.java` › `completarConUnCambioPendienteExigeConfirmarQueSeDescarta`
- **Origen:** ejecutada
- **Revisión probada:** 335172754f0e5330a5734ba5b42305eae969c909
- **Entorno:** Linux, JDK 21, PostgreSQL 18.7 embebido en lugar de Testcontainers
- **Resultado observado:** Pasa, dentro de las 25 de la clase.
- **Evidencia:** Sin confirmar responde 409 `CAMBIO_PENDIENTE` y la solicitud sigue abierta. Con otro acuerdo u otro cambio que el visto tampoco se completa. Cancelar descarta el cambio y conserva lo acordado.

### C3 · Carreras sobre el mismo acuerdo

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/solicitud/ConcurrenciaDeSolicitudIT.java`
- **Origen:** ejecutada
- **Revisión probada:** 335172754f0e5330a5734ba5b42305eae969c909
- **Entorno:** Linux, JDK 21, PostgreSQL 18.7 embebido en lugar de Testcontainers
- **Resultado observado:** 57 pruebas, 0 fallos.
- **Evidencia:** Aceptar el mismo cambio desde dos pestañas agrega un solo acuerdo. Aceptar mientras llega una contraoferta no acepta otra cifra. Dos propuestas a la vez no se tapan. Aceptar frente a retirar, cancelar o completar se aplica en orden, y nunca se cierra con un importe que no se vio.

### C4 · Actualización de acuerdos existentes

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/ActualizacionDeAcuerdosIT.java`
- **Origen:** ejecutada
- **Revisión probada:** 335172754f0e5330a5734ba5b42305eae969c909
- **Entorno:** Linux, JDK 21, PostgreSQL 18.7 embebido en lugar de Testcontainers
- **Resultado observado:** 1 prueba, 0 fallos.
- **Evidencia:** Los acuerdos anteriores a `V47` siguen idénticos, sin nombres inventados y sin ninguna constancia registrada: nadie la recibió. La base rechaza un código mal formado, repetido o de una solicitud sin contratar.

### C5 · Constancia por la API y privacidad

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/constancia/ConstanciaIT.java`
- **Origen:** ejecutada
- **Revisión probada:** 335172754f0e5330a5734ba5b42305eae969c909
- **Entorno:** Linux, JDK 21, PostgreSQL 18.7 embebido en lugar de Testcontainers
- **Resultado observado:** 10 pruebas, 0 fallos.
- **Evidencia:** Las dos partes descargan lo mismo, y cada descarga lleva su propio código. Lo registrado no se puede corregir ni borrar. Se lee el texto del PDF: no aparecen dirección, contactos ni motivo de cancelación. Conserva los nombres de cuando se acordó. A quien no participa le responde 404.

### C6 · Contenido y páginas del PDF

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/constancia/pdf/GeneradorDeConstanciaTest.java`
- **Origen:** ejecutada
- **Revisión probada:** 335172754f0e5330a5734ba5b42305eae969c909
- **Entorno:** Linux, JDK 21
- **Resultado observado:** 14 pruebas, 0 fallos. Con el PDF de `48f35fe` fallan 5.
- **Evidencia:** Total vigente e historial, hora de Nicaragua aunque el servidor use otra zona, tarifa sin total, mismo total con otro desglose, cancelada, datos no registrados, símbolos sin glifo y documentos de varias páginas identificadas, también con un solo acuerdo más alto que una hoja. Con ocho acuerdos, 3000 caracteres de alcance y los importes más altos, la tabla de cambios queda en la portada y ningún importe se parte. Aparte se generaron 352 documentos variando esos límites: ninguno pierde la tabla de la portada, parte un importe ni deja un título solo al final de la hoja. En `48f35fe`, 332 de esos 352 la empezaban después.

### C7 · Comprobación pública del código

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/constancia/ComprobacionDeCodigoIT.java`
- **Origen:** ejecutada
- **Revisión probada:** 335172754f0e5330a5734ba5b42305eae969c909
- **Entorno:** Linux, JDK 21, PostgreSQL 18.7 embebido en lugar de Testcontainers
- **Resultado observado:** 11 pruebas, 0 fallos.
- **Evidencia:** La respuesta es la misma con y sin cuenta y no trae datos del acuerdo. Un código de un acuerdo anterior se reconoce y avisa que hay otro. Dos descargas del mismo acuerdo, antes y después de completar, se comprueban por separado, cada una con su fecha y su estado. Solo las dos partes ven lo acordado; otra cuenta recibe el mismo 404 que con un código inexistente.

### C8 · Interfaz de los cambios

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/solicitud/componentes/CambiosDelAcuerdo.test.tsx` › `si llega otra propuesta mientras decide, descarta la pregunta y lleva el foco al aviso`
- **Origen:** ejecutada
- **Revisión probada:** ea745e6d24aff389c7a0c29bee9a791876385783
- **Entorno:** Linux, Node 22, cuatro procesos, `TZ=UTC` como en la CI
- **Resultado observado:** Pasa; la suite completa da 941 pruebas, 0 fallos.
- **Evidencia:** Se muestra solo lo que cambia, con su diferencia; quien propuso no puede aceptar; volver no responde nada; si algo cambia mientras se escribe o se decide, no se envía encima y se conserva lo escrito. Si no se pudo enviar, el aviso sale junto al botón.

### C9 · Interfaz de la constancia y su comprobación

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/constancia/paginas/ComprobacionDeConstancia.test.tsx` › `una cuenta que no participa ve lo mismo que cualquiera`
- **Origen:** ejecutada
- **Revisión probada:** ea745e6d24aff389c7a0c29bee9a791876385783
- **Entorno:** Linux, Node 22, cuatro procesos, `TZ=UTC` como en la CI
- **Resultado observado:** Pasa, dentro de la suite completa del control anterior.
- **Evidencia:** La fecha sale en hora de Nicaragua aunque el dispositivo esté en otra. Un fallo de red no se confunde con un código falso. Quien entra desde esa página vuelve al mismo código, también con segundo factor.

### C10 · Cambio de acuerdo entre dos sesiones

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/acuerdos.spec.ts` › `Cambios sobre un acuerdo` › `de C$750 a C$900 tras una contraoferta: dos acuerdos y una constancia para descargar`
- **Origen:** ejecutada
- **Revisión probada:** ea745e6d24aff389c7a0c29bee9a791876385783
- **Entorno:** Linux, Chromium, API, web y PostgreSQL locales
- **Resultado observado:** Pasa; la suite completa da 84 de 84.
- **Evidencia:** Incluye completar con un cambio pendiente (volver lo conserva, confirmar lo descarta) y un cambio aceptado mientras el prestador completa: no se cierra con el importe viejo. axe no señala violaciones en la sección.

### C11 · Comprobar una constancia en el navegador

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/constancia.spec.ts` › `Comprobar el código de una constancia` › `un visitante no ve lo acordado; una de las partes entra ahí mismo y lo compara`
- **Origen:** ejecutada
- **Revisión probada:** ea745e6d24aff389c7a0c29bee9a791876385783
- **Entorno:** Linux, Chromium, API, web y PostgreSQL locales
- **Resultado observado:** Pasa, dentro de la suite completa del control anterior.
- **Evidencia:** Visitante, tercera cuenta y participante. Una constancia descargada antes de completar y otra después tienen códigos distintos, y las dos se reconocen. axe no señala violaciones.

### C12 · Del PDF descargado al QR, en tres tamaños y con teclado

- **Tipo:** manual
- **Pasos:**
  1. Contratar en C$750, descargar la constancia desde la aplicación y pasar la primera página a grises a 100 ppp.
  2. Leer el QR de esa imagen con un lector y abrir la dirección obtenida sin cuenta y con la del cliente. Repetir la descarga con el servicio completado.
  3. Recorrer acuerdo, propuesta, confirmaciones, bandejas, panel y comprobación a 390, 820 y 1366 px con las dos cuentas.
  4. A 320 px, proponer y aceptar un cambio solo con el teclado.
  5. Comparar importes de C$950 a C$125,000.50 a 320, 360 y 375 px.
- **Origen:** ejecutada
- **Revisión probada:** 335172754f0e5330a5734ba5b42305eae969c909
- **Entorno:** Linux, Chromium de Playwright, datos ficticios
- **Resultado observado:** El lector obtiene la dirección completa a 60, 100, 150 y 300 ppp en las dos descargas, cada una con su código. El cliente ve el importe y el estado de esa constancia para comparar. Sin desborde horizontal a 320 px y ningún importe partido.
- **Evidencia:** Capturas en el PR. Los pasos 3 a 5 se recorrieron sobre `0e4c013`; en esta revisión se repitieron la descarga, el QR y la página de comprobación a 320, 390, 820 y 1366 px. El escaneo con un teléfono, en pantalla y en papel, está en C19.

### C13 · Solo se reconoce lo que Moica entregó

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/constancia/service/ConstanciaServiceTest.java`
- **Origen:** ejecutada
- **Revisión probada:** 335172754f0e5330a5734ba5b42305eae969c909
- **Entorno:** Linux, JDK 21
- **Resultado observado:** 5 pruebas, 0 fallos.
- **Evidencia:** Sin dirección pública o si falla el generador no queda ningún código registrado, y si no se pudo registrar no se entrega el PDF. `ConstanciaIT` y `ComprobacionDeCodigoIT` lo confirman por la API: contratar no emite nada, y un acuerdo del que nadie descargó constancia no tiene código que reconocer.

### C14 · Cambio de cuenta con un pedido en curso

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/constancia.spec.ts` › `Comprobar el código de una constancia` › `si en otra pestaña entra otra cuenta con el pedido en curso` › `el PDF no se descarga`
- **Origen:** ejecutada
- **Revisión probada:** ea745e6d24aff389c7a0c29bee9a791876385783
- **Entorno:** Linux, Chromium, API, web y PostgreSQL locales
- **Resultado observado:** Pasa, igual que `lo acordado no se le muestra`.
- **Evidencia:** Se retiene la respuesta del participante, entra otra cuenta y se suelta después. En `DescargaDeConstancia.test.tsx` y `ComprobacionDeConstancia.test.tsx` se prueban los dos órdenes de llegada, con otra cuenta y con la sesión cerrada: nunca se muestra ni se guarda. Con el código de `48f35fe` fallan 11 de esas 32 pruebas.

### C15 · Nombres que no quedaron registrados

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/solicitud/componentes/AcuerdoDeSolicitud.test.tsx`
- **Origen:** ejecutada
- **Revisión probada:** ea745e6d24aff389c7a0c29bee9a791876385783
- **Entorno:** Linux, Node 22, cuatro procesos, `TZ=UTC` como en la CI
- **Resultado observado:** Pasa, dentro de la suite completa. Con el código de `48f35fe` fallan las dos pruebas nuevas.
- **Evidencia:** Desde las dos cuentas y con el perfil renombrado, la tarjeta y el historial dicen «el prestador» o «el cliente» y aclaran que no quedó registrado su nombre, igual que el PDF.

### C16 · Volver sin completar, con el teclado

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/acuerdos.spec.ts` › `Cambios sobre un acuerdo` › `volver de completar devuelve el foco al botón y no completa`
- **Origen:** ejecutada
- **Revisión probada:** ea745e6d24aff389c7a0c29bee9a791876385783
- **Entorno:** Linux, Chromium, API, web y PostgreSQL locales
- **Resultado observado:** Pasa. Con el código de `797a743` falla: el botón no tiene el foco.
- **Evidencia:** Con Tab y Enter, el foco vuelve a «Marcar como completada» sin otro Tab, y se ve. Se prueba sin nada pendiente y con C$750 vigentes y C$950 propuestos: siguen los importes, la solicitud sigue contratada y no sale ningún pedido de completar. En `AccionesDeContratada.test.tsx`, si la pregunta se cierra sola el foco va al aviso, y si la persona ya está en otro control no se mueve. «Cancelar con motivo» también recupera el foco.

### C17 · Contraste de la promoción del panel

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/calidad.spec.ts` › `en el panel del prestador, la promoción se lee en todos los tamaños`
- **Origen:** ejecutada
- **Revisión probada:** ea745e6d24aff389c7a0c29bee9a791876385783
- **Entorno:** Linux, Chromium, API, web y PostgreSQL locales
- **Resultado observado:** Pasa. Con el código de `797a743` falla.
- **Evidencia:** axe midió el texto de 14 px sobre `#fff3e0` con dos cuentas, a 320, 375, 768 y 1280 px. Antes daba 4,4:1 (`#6b7280`) en los cuatro tamaños; ahora da 13,38:1 (`#1f2937`), sin violaciones en toda la página. El estilo se usa solo en ese párrafo.

### C18 · Volver a una solicitud abierta después de un cambio de sesión

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/sesion-en-otra-pestana.spec.ts` › `al volver a una pantalla abierta, nada privado se ve hasta saber quién está`
- **Origen:** ejecutada
- **Revisión probada:** fff5d93e7a4574136e1cec80b0f5cc72abf753b1
- **Entorno:** Linux, Chromium, API, web y PostgreSQL locales
- **Resultado observado:** Pasan los 20 casos. Con el código de `bb6f69e` fallan los 20: entre la señal y el tapado había una o dos muestras con datos y foco.
- **Evidencia:** Tres situaciones (entró otra cuenta, se cerró la sesión, sigue la misma) por tres órdenes (sin descargar, llega antes el PDF, llega antes la sesión), en el detalle y en la comparación del QR. Los otros dos casos usan dos pestañas reales: en una se cierra la sesión y la otra se tapa con el aviso, sin recuperar la ventana. Se mide desde la señal: apenas termina de atenderse, cuando sale el pedido de la sesión y en cada fotograma. En todas las muestras hay cero datos privados y cero foco en lo tapado, tampoco con Tab. Con otra cuenta o sin sesión hay cero descargas; con la misma se recuperan el texto y el foco, y el PDF se guarda una vez. `ConSesionConfirmada.test.tsx` comprueba que ya está tapado cuando sale el pedido, también al confirmar la sesión antes de guardar el PDF. La protección es la misma que usa el #174: con esta versión en una copia de `113ed30` pasan 442 pruebas de ese PR: sesión, búsqueda, moderación y solicitudes.

### C19 · Escanear la constancia con un teléfono, en pantalla y en papel

- **Tipo:** manual
- **Pasos:**
  1. Contratar en C$750, aceptar el cambio a C$900 y descargar la constancia, con `MOICA_URL_PUBLICA` apuntando a la computadora en la red local.
  2. Mostrar el PDF en la computadora, escanear el QR con el teléfono y abrir la dirección.
  3. Imprimir la constancia en blanco y negro, escanear el QR del papel y abrir la dirección.
- **Origen:** ejecutada
- **Revisión probada:** fdc5a4a9f1e57133f6f5f36a037217cf95846a58
- **Entorno:** Teléfono Samsung con Android y una aplicación lectora de QR, en la misma Wi-Fi que la computadora; datos ficticios
- **Resultado observado:** Las dos veces el teléfono lee la dirección completa, con el código impreso `MOI-GYNC-ZHZN-FJJV`, y abre «El código es auténtico», sin nombres ni montos.
- **Evidencia:** Recortes de la grabación de pantalla en el PR. Se probó con un solo teléfono y una sola impresora. Falta un iPhone y repetirlo con el dominio definitivo, porque la dirección cambia el dibujo del QR.

### C20 · Cuándo se propuso y cuándo se aceptó cada acuerdo

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/solicitud/componentes/AcuerdoDeSolicitud.test.tsx`
- **Origen:** ejecutada
- **Revisión probada:** fff5d93e7a4574136e1cec80b0f5cc72abf753b1
- **Entorno:** Linux, Node 22, dos mitades de cuatro procesos, `TZ=UTC` como en la CI
- **Resultado observado:** Pasa; la suite completa da 971 pruebas, 0 fallos. Con el código de `bb6f69e` fallan las dos cuentas.
- **Evidencia:** Con dos acuerdos propuestos y aceptados a horas distintas, el cliente y el prestador ven las dos fechas, en hora de Nicaragua, en la tarjeta y en el historial. Ninguna se calcula: `fecha_propuesta` y `fecha_aceptacion` son obligatorias desde que existe la tabla, y ninguna migración rellenó acuerdos.

### C21 · Envío de un cambio que se corta, solo con el teclado

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/acuerdos.spec.ts` › `Cambios sobre un acuerdo`
- **Origen:** ejecutada
- **Revisión probada:** fff5d93e7a4574136e1cec80b0f5cc72abf753b1
- **Entorno:** Linux, Chromium, API, web y PostgreSQL locales
- **Resultado observado:** Pasa a 320 × 720, 375 × 812, 768 × 1024 y 1280 × 800. Con el código de `bb6f69e` fallan los cuatro.
- **Evidencia:** Son las cuatro pruebas «si se corta el envío se lee el aviso entero y se reintenta con Enter», una por tamaño. Se cambia precio y materiales y se corta la red dos veces: una enviando desde el botón y otra con Enter desde el importe. Las dos veces el aviso y el botón quedan enteros a la vista, el foco queda en «Enviar la propuesta» y no se pierde lo escrito. Dos Enter seguidos mandan un solo pedido, y el reintento registra un solo cambio. En `CambiosDelAcuerdo.test.tsx`, si el servidor rechaza un dato el foco va a ese campo, y si la persona ya estaba en otra parte de la página no se mueve.
