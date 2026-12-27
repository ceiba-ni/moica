<!-- ficha-evidencia: 1 -->
# Cambios de un acuerdo y su constancia

Después de contratar, cualquiera de los dos propone un cambio y solo la otra persona lo acepta. Cada acuerdo aceptado queda registrado y se puede descargar en una constancia cuyo código cualquiera comprueba.

## Ficha

- **Clave:** acuerdos-constancia
- **Capacidad:** Acuerdos de una solicitud contratada y su constancia
- **Requisito:** `DefinicionProducto.md` §7.4, §7.5 y §8, reglas 49 a 51; issues #145 y #164
- **Issue:** #145, #164
- **PR:** pendiente
- **Rama inicial:** feature/acuerdos-y-constancia
- **Decisión:** D-NEG-06, D-NEG-07, D-NEG-08, D-DOC-01, D-DOC-02, D-DOC-03
- **Base verificada:** 38d46d15a791d8b4dfbdc59e54f401fd6bdf2cc3
- **Sustituye:** ninguna

Aportaciones de esta entrega al diccionario `Moica - Diccionario de Datos.xlsx`:

| Hoja | Aportación |
|---|---|
| `Resumen` | Bloque «Contratación» con una entidad más y totales |
| `Decisiones` | `AjusteAcuerdo` y «Nombres y código del acuerdo»; función de `AcuerdoServicio` |
| `Dominios` | `EstadoAjuste`; dónde se aplican `Moneda` y `UnidadPrecio` |
| `Usuario` | Relación con el cambio propuesto |
| `AcuerdoServicio` | `motivo`, `nombreCliente`, `nombrePrestador`, `codigo`, una relación y cuatro restricciones |
| `AjusteAcuerdo` | Hoja nueva |

El servidor completo da 1300 pruebas, 0 fallos y 1 omitida (440 unitarias y 860 de integración). Quedó fuera `CargaLocalDeDemoIT`, que necesita Docker: la corre la CI.

## Controles

### C1 · Cambios sobre un acuerdo por la API

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/solicitud/AjusteDeAcuerdoIT.java`
- **Origen:** ejecutada
- **Revisión probada:** 0e4c0133d6a04bb2139c5402a87f7b2d2e792e0f
- **Entorno:** Linux, JDK 21, PostgreSQL 18 embebido en lugar de Testcontainers
- **Resultado observado:** 25 pruebas, 0 fallos.
- **Evidencia:** De C$750 a C$950 propuesto y C$900 aceptado quedan dos acuerdos y ningún borrador. Cubre rechazo, retiro, cambio solo de horario, precio con la hora ya pasada, horario nuevo pasado (rechazado), pestaña vieja, reintento, cuenta restringida, pérdida de la verificación básica, terceros (404) y contrataciones sin condiciones. Si falla el acuerdo nuevo, el cambio sigue pendiente.

### C2 · Completar o cancelar con un cambio pendiente

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/solicitud/AjusteDeAcuerdoIT.java` › `completarConUnCambioPendienteExigeConfirmarQueSeDescarta`
- **Origen:** ejecutada
- **Revisión probada:** 0e4c0133d6a04bb2139c5402a87f7b2d2e792e0f
- **Entorno:** Linux, JDK 21, PostgreSQL 18 embebido en lugar de Testcontainers
- **Resultado observado:** Pasa, dentro de las 25 de la clase.
- **Evidencia:** Sin confirmar responde 409 `CAMBIO_PENDIENTE` y la solicitud sigue abierta. Con otro acuerdo u otro cambio que el visto tampoco se completa. Cancelar descarta el cambio y conserva lo acordado.

### C3 · Carreras sobre el mismo acuerdo

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/solicitud/ConcurrenciaDeSolicitudIT.java`
- **Origen:** ejecutada
- **Revisión probada:** 0e4c0133d6a04bb2139c5402a87f7b2d2e792e0f
- **Entorno:** Linux, JDK 21, PostgreSQL 18 embebido en lugar de Testcontainers
- **Resultado observado:** 57 pruebas, 0 fallos.
- **Evidencia:** Aceptar el mismo cambio desde dos pestañas agrega un solo acuerdo. Aceptar mientras llega una contraoferta no acepta otra cifra. Dos propuestas a la vez no se tapan. Aceptar frente a retirar, cancelar o completar se aplica en orden, y nunca se cierra con un importe que no se vio.

### C4 · Actualización de acuerdos existentes

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/ActualizacionDeAcuerdosIT.java`
- **Origen:** ejecutada
- **Revisión probada:** 0e4c0133d6a04bb2139c5402a87f7b2d2e792e0f
- **Entorno:** Linux, JDK 21, PostgreSQL 18 embebido en lugar de Testcontainers
- **Resultado observado:** 1 prueba, 0 fallos.
- **Evidencia:** Los acuerdos anteriores a `V47` reciben un código propio y ningún nombre inventado, con el disparador que impide modificarlos activo.

### C5 · Constancia por la API y privacidad

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/constancia/ConstanciaIT.java`
- **Origen:** ejecutada
- **Revisión probada:** 0e4c0133d6a04bb2139c5402a87f7b2d2e792e0f
- **Entorno:** Linux, JDK 21, PostgreSQL 18 embebido en lugar de Testcontainers
- **Resultado observado:** 8 pruebas, 0 fallos.
- **Evidencia:** Las dos partes descargan la misma constancia. Se lee el texto del PDF: no aparecen dirección, contactos ni motivo de cancelación. Conserva los nombres de cuando se acordó. A quien no participa le responde 404.

### C6 · Contenido y páginas del PDF

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/constancia/pdf/GeneradorDeConstanciaTest.java`
- **Origen:** ejecutada
- **Revisión probada:** 0e4c0133d6a04bb2139c5402a87f7b2d2e792e0f
- **Entorno:** Linux, JDK 21
- **Resultado observado:** 11 pruebas, 0 fallos.
- **Evidencia:** Total vigente e historial, hora de Nicaragua aunque el servidor use otra zona, tarifa sin total, mismo total con otro desglose, cancelada, datos no registrados, símbolos sin glifo y documentos de varias páginas identificadas, también con un solo acuerdo más alto que una hoja. Aparte se generaron 306 documentos de 2 a 4 páginas, la mitad con precio por hora: ninguno deja un título solo al final de la hoja ni parte una tabla.

### C7 · Comprobación pública del código

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/constancia/ComprobacionDeCodigoIT.java`
- **Origen:** ejecutada
- **Revisión probada:** 0e4c0133d6a04bb2139c5402a87f7b2d2e792e0f
- **Entorno:** Linux, JDK 21, PostgreSQL 18 embebido en lugar de Testcontainers
- **Resultado observado:** 9 pruebas, 0 fallos.
- **Evidencia:** La respuesta es la misma con y sin cuenta y no trae datos del acuerdo. Un código anterior se reconoce y avisa que hay otro. Solo las dos partes ven lo acordado; otra cuenta recibe el mismo 404 que con un código inexistente.

### C8 · Interfaz de los cambios

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/solicitud/componentes/CambiosDelAcuerdo.test.tsx` › `si llega otra propuesta mientras decide, descarta la pregunta y lleva el foco al aviso`
- **Origen:** ejecutada
- **Revisión probada:** 0e4c0133d6a04bb2139c5402a87f7b2d2e792e0f
- **Entorno:** Linux, Node 22, cuatro procesos, `TZ=UTC` como en la CI
- **Resultado observado:** Pasa; la suite completa da 911 pruebas, 0 fallos.
- **Evidencia:** Se muestra solo lo que cambia, con su diferencia; quien propuso no puede aceptar; volver no responde nada; si algo cambia mientras se escribe o se decide, no se envía encima y se conserva lo escrito.

### C9 · Interfaz de la constancia y su comprobación

- **Tipo:** vitest
- **Localizador:** `frontend/src/capacidades/constancia/paginas/ComprobacionDeConstancia.test.tsx` › `una cuenta que no participa ve lo mismo que cualquiera`
- **Origen:** ejecutada
- **Revisión probada:** 0e4c0133d6a04bb2139c5402a87f7b2d2e792e0f
- **Entorno:** Linux, Node 22, cuatro procesos, `TZ=UTC` como en la CI
- **Resultado observado:** Pasa, dentro de la suite completa del control anterior.
- **Evidencia:** La fecha sale en hora de Nicaragua aunque el dispositivo esté en otra. Un fallo de red no se confunde con un código falso. Quien entra desde esa página vuelve al mismo código, también con segundo factor.

### C10 · Cambio de acuerdo entre dos sesiones

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/acuerdos.spec.ts` › `Cambios sobre un acuerdo` › `de C$750 a C$900 tras una contraoferta: dos acuerdos y una constancia para descargar`
- **Origen:** ejecutada
- **Revisión probada:** 0e4c0133d6a04bb2139c5402a87f7b2d2e792e0f
- **Entorno:** Linux, Chromium, API, web y PostgreSQL locales
- **Resultado observado:** Pasa; la suite completa da 61 de 61.
- **Evidencia:** Incluye completar con un cambio pendiente (volver lo conserva, confirmar lo descarta) y un cambio aceptado mientras el prestador completa: no se cierra con el importe viejo. axe no señala violaciones en la sección.

### C11 · Comprobar una constancia en el navegador

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/constancia.spec.ts` › `Comprobar el código de una constancia` › `un visitante no ve lo acordado; una de las partes entra ahí mismo y lo compara`
- **Origen:** ejecutada
- **Revisión probada:** 0e4c0133d6a04bb2139c5402a87f7b2d2e792e0f
- **Entorno:** Linux, Chromium, API, web y PostgreSQL locales
- **Resultado observado:** Pasa, dentro de la suite completa del control anterior.
- **Evidencia:** Visitante, tercera cuenta y participante. axe no señala violaciones.

### C12 · Del PDF descargado al QR, en tres tamaños y con teclado

- **Tipo:** manual
- **Pasos:**
  1. Contratar en C$750, descargar la constancia desde la aplicación y pasar la primera página a grises a 100 ppp.
  2. Leer el QR de esa imagen con un lector y abrir la dirección obtenida sin cuenta y con la del cliente.
  3. Recorrer acuerdo, propuesta, confirmaciones, bandejas, panel y comprobación a 390, 820 y 1366 px con las dos cuentas.
  4. A 320 px, proponer y aceptar un cambio solo con el teclado.
  5. Comparar importes de C$950 a C$125,000.50 a 320, 360 y 375 px.
- **Origen:** ejecutada
- **Revisión probada:** 0e4c0133d6a04bb2139c5402a87f7b2d2e792e0f
- **Entorno:** Linux, Chromium de Playwright, datos ficticios
- **Resultado observado:** El lector obtiene la dirección completa y la página reconoce el código. El cliente ve C$750 para comparar. Sin desborde horizontal a 320 px y ningún importe partido; el foco siempre se ve y pasa a la confirmación y luego al aviso del resultado. El QR también se lee a 60, 150 y 300 ppp.
- **Evidencia:** Capturas en el PR. No se escaneó con la cámara de un teléfono ni desde un papel impreso.
