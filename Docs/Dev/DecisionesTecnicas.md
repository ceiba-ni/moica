# Decisiones técnicas y permisos de Moica

Este documento reúne las reglas transversales que siguen vigentes después de
cerrar el plan de implementación del MVP (`PlanImplementacionMvp.md`, hoy
histórico): qué fuente manda cuando dos documentos discrepan, las decisiones
técnicas con identificador que cita el código (`D-SEC-01`, `D-MOD-03`, …) y la
matriz de permisos por acción y por estado de cuenta.

Describe el sistema tal como está implementado. Si una regla cambia, se cambia
aquí en el mismo PR que el código.

## 1. Precedencia de las fuentes

Cuando dos documentos parezcan discrepar, manda el primero de esta lista:

1. `Docs/Core/DefinicionProducto.md`: alcance y reglas funcionales del producto
   integrado.
2. `Docs/Dev/Moica - Diccionario de Datos.xlsx`, `Docs/Dev/DiagramaLogico.mmd` y
   las migraciones de `backend/src/main/resources/db/migration`: estructura,
   nulabilidad, dominios y restricciones de PostgreSQL.
3. Este documento: decisiones técnicas y permisos.
4. `Docs/Dev/ContratoDeApi.md`: rutas, cuerpos y códigos de error.
5. UML de casos de uso, actividades y clases: actores, recorridos y
   responsabilidades.
6. `Docs/Core/prompt.md`: restricciones técnicas.
7. `Docs/Core/post-mvp.md`: exclusiones expresas y decisiones aprobadas después
   del MVP, todavía sin implementar.
8. `Docs/Design/` y `Docs/Marketing/`: lenguaje, identidad, accesibilidad y
   experiencia visual.

`DefinicionProducto.md` describe lo que Moica es hoy; `post-mvp.md` recoge lo
decidido para después. Una decisión posterior no cambia el producto integrado
hasta que el PR que la implementa actualiza `DefinicionProducto.md`.

`Docs/Core/DocumentoBase.md` y `Docs/Dev/PlanImplementacionMvp.md` son
históricos: explican de dónde viene una decisión, pero no se programa a partir
de ellos. `Docs/Dev/MatrizCumplimiento.md` es el registro histórico de evidencia
del MVP; las entregas nuevas usan fichas según la norma de #136. Ni la matriz ni
las fichas son fuentes de reglas.

## 2. Decisiones vigentes

| ID | Decisión |
|---|---|
| D-SEC-01 | «Recordarme» usa una cookie persistente durante siete días por defecto (`MOICA_SESION_DURACION`). Se conserva ese comportamiento para clientes anteriores que omiten la elección o envían `null`. Sin marcar, la cookie es de sesión y el servidor limita el acceso a doce horas o al plazo configurado si es menor. La fila y el JWT vencen desde el inicio con contraseña, sin renovación automática ni extensión al verificar el segundo factor. La cookie es `HttpOnly`, `SameSite=Lax` y del mismo origen, con `Secure` obligatorio en producción. Cada petición revalida la fila aunque el navegador restaure la cookie. |
| D-SEC-02 | La contraseña tiene de 8 a 72 caracteres, con al menos una mayúscula, una minúscula, un número y un símbolo, y no supera 72 bytes en UTF-8 (límite de BCrypt). Cambiarla exige la contraseña actual y revoca todas las sesiones. No hay recuperación de contraseña en el MVP. |
| D-MOD-01 | Toda medida la elige una persona administradora. Reincidencia, umbrales, recomendación y escalamiento automáticos quedan fuera del MVP. |
| D-MOD-02 | Los administradores gestionan el catálogo de medidas. Una medida nunca se borra: se deshabilita. Los efectos de cada `EstadoCuenta` son una política fija, no un motor dinámico de permisos por medida. |
| D-MOD-03 | Cada cuenta sostiene como máximo una medida vigente (índice único de `V52`). Aplicar otra exige confirmar la sustitución. Al revocarse o expirar, la cuenta vuelve a `ACTIVA`. |
| D-MOD-04 | La apelación llega por un canal externo que la aplicación muestra (`MOICA_SOPORTE_CANAL`). No hay formulario de apelación: el administrador responsable la registra, la resuelve y, si la acepta, puede reabrir el caso. |
| D-MEDIA-01 | Las imágenes públicas (perfil, portafolio y servicios) llegan como `multipart/form-data`, se validan como JPEG, PNG o WebP por firma binaria, con un máximo de 5 MB, y se guardan en el bucket público de Cloudflare R2 detrás de una interfaz de almacenamiento. La base persiste solo la URL. |
| D-MEDIA-02 | Los expedientes de verificación admiten JPEG, PNG o PDF de hasta 5 MB por archivo, van al bucket privado y persisten una clave opaca y metadatos. Solo un administrador con TOTP los abre, mediante una URL prefirmada de corta duración. |
| D-ADM-01 | El primer administrador es una cuenta ordinaria ya registrada que un bootstrap idempotente promueve según la configuración del entorno. No hay registro público de administradores, contraseña fija ni secreto versionado. El administrador necesita el TOTP activo para entrar al área administrativa y no puede desactivarlo. |
| D-CAT-01 | El catálogo de servicios son 11 categorías y 61 subcategorías, «Otros» incluido (#114). `V91` actualiza en el sitio lo que cargó `V90`, conservando identificadores. Solo toca las filas de `V90`, reconocidas por categoría original y nombre; ante un destino ocupado no fusiona ni reasigna. La categoría principal se deduce de la subcategoría; la secundaria es una columna opcional de `servicio_publicado` (`V33`) y la aplicación valida que sea distinta. |
| D-ETQ-01 | Las etiquetas son texto del servicio con una clave normalizada (`V34`), sin clave foránea al vocabulario de Moica (`V92`): un término nuevo no necesita existir antes (#115). La clave la calcula la aplicación; Java y TypeScript comparten la tabla de casos `backend/src/test/resources/etiquetas/claves.json`. Las equivalencias se resuelven al leer, sin reescribir lo guardado. El umbral de cinco prestadores se cuenta en cada consulta sobre los servicios visibles, con las mismas condiciones que la búsqueda pública: no hay contador, caché ni proceso periódico que se desactualice, tampoco en el navegador. Un índice de trigramas (`pg_trgm`, incluida en PostgreSQL) evita leer la tabla entera; es opcional: si el rol de migración no puede instalar la extensión, `V34` avisa y la búsqueda responde igual, más lenta. Las lecturas públicas usan `REPEATABLE READ` para que la visibilidad y el contenido salgan del mismo momento; el perfil público abre siempre las suyas, sin participar en la de quien llama, y lee los contactos después (`D-CON-01`): protegerlos alcanza también a las cargas en curso, y los cambios sin confirmar no se publican. Omitir `etiquetas` en `PUT` las conserva. No existe retiro administrativo directo ni lista de términos vetados. |
| D-BUS-01 | La exploración filtra, puntúa, ordena, cuenta y pagina en una sola consulta SQL (`BusquedaDeServiciosRepository`, #118): ordenar en el navegador o en Java obligaría a traer el catálogo entero. Niveles, pesos y desempates están en el contrato de la API, y el código no los repite en otro lugar. Una función de PostgreSQL, `palabras_de_busqueda` (`V35`), normaliza tanto lo guardado —en columnas calculadas— como lo escrito, para que no puedan diferir. También une las grafías de un nombre técnico («Java Script», «C Sharp», «Node JS»); una grafía nueva de varias palabras en `equivalencia_etiqueta` exige una migración que cambie la función y recalcule las columnas. No se usa la búsqueda de texto completo de PostgreSQL: descarta los signos de «C#» y «C++» y reduce palabras distintas a una misma raíz. La consulta lee todos los servicios visibles en cada búsqueda, sin índice de texto. Por eso admite 12 conceptos como máximo, compara textos literales y no expresiones regulares, compara una sola vez cada categoría y cada etiqueta distinta, y busca cada palabra una vez, por el comienzo que comparten sus formas: escribirla en singular o en plural cuesta lo mismo. Las búsquedas usan como mucho seis de las diez conexiones, para que el resto de Moica siempre tenga con qué responder: las demás esperan su turno hasta 3 segundos y cada una se cancela a los 4, así que la web, que abandona a los 10, siempre recibe la respuesta. Si cambia el número de conexiones, se revisa el de turnos. Lo que excede se rechaza con su motivo y no se recorta, porque se estaría respondiendo otra búsqueda. Las medidas están en la ficha de evidencia. Es un endpoint nuevo y no un cambio de `GET /api/servicios`, porque la respuesta deja de ser un arreglo y habría pestañas abiertas con la versión anterior. La fecha de publicación la fija un disparador la primera vez que un servicio queda `ACTIVO`: así vale para cualquier vía que lo active. Las etiquetas relacionadas son filas de `V93`, en un solo sentido y solo entre etiquetas conocidas, de modo que nunca nombran lo que escribió un prestador. |
| D-DEP-01 | El despliegue usa imágenes Docker y mismo origen: Nginx sirve el frontend y hace de proxy de `/api`. El proveedor elegido fue Railway (`Docs/Dev/DespliegueProduccion.md`). |
| D-VER-01 | La verificación pertenece al perfil de prestador, con los niveles `SIN_VERIFICAR`, `VERIFICADO_BASICO` y `PROFESIONAL_VERIFICADO`. La básica habilita la visibilidad pública y la activación de servicios; la profesional es posterior y opcional. |
| D-VER-02 | La revisión del expediente es manual, por un administrador con TOTP. OCR, biometría, prueba de vida y proveedores externos de verificación quedan fuera del MVP. |
| D-VER-03 | Una insignia confirma una revisión documental, no la calidad futura del trabajo. Una solicitud rechazada puede volver a presentarse. Revocar la básica oculta el perfil, bloquea nuevas contrataciones y cancela en la misma transacción solo las solicitudes de servicio recibidas pendientes. Las contratadas siguen su curso. Recuperar la básica no reabre las canceladas. Revocar solo la profesional conserva la básica y todas las solicitudes. Crear, contratar y revocar bloquean primero el perfil y después la solicitud. La revocación bloquea las pendientes por identificador ascendente. El historial conserva administrador, instante y motivo. La marca `porRevocacionBasica` distingue el origen incluso si el administrador es cliente y permite ocultar su identidad en esa entrada. La observación queda en el expediente. |
| D-PRE-01 | El precio de un servicio separa importe, moneda (`NIO`), modalidad, unidad y preferencia de negociación (`V32`, #116). La base guarda solo `FIJO` o `DESDE`. Sin modalidad ni importe es `A_CONVENIR`; sin modalidad pero con importe es `REFERENCIA`, un precio anterior a `V32` cuyo significado nadie declaró. Una `REFERENCIA` no se convierte sola ni se puede crear: se conserva intacta o el prestador elige otra modalidad. El tope de la búsqueda compara solo `FIJO` por `TRABAJO`; por eso `OTRA` no admite un nombre equivalente a una unidad de la lista. El texto del precio sale de un único lugar, `frontend/src/comun/precio.ts`. |
| D-CON-01 | El prestador elige una visibilidad para todos sus contactos externos (`perfil_prestador.visibilidad_contactos`, `V24`, #144). `TRAS_CONTRATAR`, por defecto y también para los perfiles anteriores, los muestra solo al cliente de una solicitud que llegó a `ACEPTADA`. `SIEMPRE` los agrega a `GET /api/prestadores/{id}` mientras el perfil sea público, y a ninguna otra superficie. El permiso y los medios se leen en una sola consulta y siempre en una transacción nueva, sea cual sea la de quien llama, para que una lectura en curso no entregue lo que el prestador acaba de proteger. Autorizar el chat antes de contratar no los revela. |
| D-NEG-01 | `estado_actual` conserva su dominio: `PENDIENTE` es sin contratar y `ACEPTADA`, contratada (#144). Oferta, petición de contacto y acuerdo viven en tablas propias (`V45`), porque son decisiones independientes: ninguna de ellas, salvo aceptar la última oferta, cambia el estado. |
| D-NEG-02 | `oferta_solicitud` guarda una sola fila por solicitud y un número de revisión. Aceptar, rechazar y proponer envían la revisión que la persona vio; si ya no es la última responden 409 `OFERTA_DESACTUALIZADA`. Repetir una acción ya aplicada por la misma persona devuelve el mismo resultado, para que perder la respuesta no duplique ni falle. |
| D-NEG-03 | `acuerdo_servicio` es inmutable, con un disparador que rechaza `UPDATE` y `DELETE`. El acuerdo 1 se inserta en la misma transacción que el paso a `ACEPTADA`. `numero` deja lugar a los ajustes posteriores a contratar sin tocar los anteriores. Las contratadas antes de `V45` no reciben un acuerdo inventado. |
| D-NEG-04 | La solicitud guarda el precio que vio el cliente (`V44`) y crearla exige enviarlo en `precioVisto`. Se comparan importe con centavos, moneda, modalidad, unidad y preferencia; cualquier diferencia responde 409 `PRECIO_CAMBIADO`. La clasificación del servicio no participa. Crear bloquea perfil, servicio y solicitud, en ese orden, y compara después: una edición simultánea ocurre entera antes o entera después. Editar, activar y desactivar un servicio lo cargan ya bloqueado; activar bloquea antes el perfil. Así, ninguna de esas acciones restaura datos que otra acaba de confirmar. |
| D-NEG-05 | Entre dos ofertas seguidas del mismo autor sin respuesta hay una espera (`MOICA_NEGOCIACION_ESPERA_ENTRE_OFERTAS`, 30 segundos por defecto). Tras rechazar un contacto, quien lo pidió solo puede insistir con una revisión de la contraparte posterior al rechazo; las propias no cuentan ni tapan la de la contraparte, y para eso `revision_de_la_otra_parte` (`V46`) recuerda su última revisión. Se decide por persona: si a los dos les rechazaron una petición, cada uno espera la oferta del otro. Una revisión exige una diferencia que se lea: un carácter invisible no la crea. Son los dos límites contra la insistencia; no hay máximo de rondas. |
| D-NEG-06 | Un cambio posterior a contratar vive en `ajuste_acuerdo` (`V48`, #145), una fila por solicitud como la oferta: solo cuenta la última revisión y los borradores no se archivan. La propuesta lleva solo lo que cambia, para poder ajustar el precio cuando el horario ya pasó sin abrir la puerta a un horario nuevo pasado. Aceptarla inserta el acuerdo siguiente y no exige verificación básica: `D-VER-03` deja intacto lo contratado. |
| D-NEG-07 | Completar envía el número del acuerdo que se vio y, si hay un cambio pendiente, la revisión que se confirma descartar. Si algo cambió mientras se confirmaba, responde 409 y la solicitud sigue abierta: nadie cierra con un importe que no leyó. El cierre por ambas partes (#146) usará el mismo número. |
| D-NEG-08 | Cada acuerdo guarda los nombres de ese momento y el motivo (`V47`). Los nombres de los acuerdos anteriores quedan nulos y se dice que no se registraron: ni la constancia ni el detalle ponen en su lugar el nombre actual. |
| D-DOC-01 | La constancia es un PDF que el servidor arma en cada descarga con OpenPDF. El archivo no se guarda; sí queda en `constancia_emitida` (`V47`) el código, la fecha y el estado impreso, una vez que el documento está hecho. El código es de la emisión y no del acuerdo: si no, se reconocería una constancia que nadie recibió y dos descargas con distinto estado llevarían el mismo QR. Emitir es `POST` porque deja registro. La tipografía va incrustada; un símbolo que no trae se imprime como □ con una aclaración. El PDF no está etiquetado para lectores de pantalla; los mismos datos están en el detalle de la solicitud. |
| D-DOC-02 | Reconocer un código acredita que Moica emitió esa constancia y nada más. La respuesta pública no trae nombres, montos ni condiciones, trae la fecha de emisión y avisa si hay un acuerdo posterior sin decir cuál. El estado impreso no se publica. Quien necesite comparar el contenido se lo pide a una de las dos partes, que lo ve con su sesión. No hay firma digital ni huella del archivo: cada descarga puede reflejar otro estado y daría falsas alarmas. |
| D-DOC-03 | La dirección del QR se imprime y no se puede corregir después. `MOICA_URL_PUBLICA` no tiene valor por omisión: sin ella Moica arranca y responde 503 al pedir una constancia, y el perfil `prod` rechaza una que no use `https://`. El dominio definitivo se elige antes de emitir la primera en producción. |
| D-RES-01 | Cada comentario tiene una visibilidad elegida por su autor (`calificacion_usuario.visibilidad`, `V53`, #120): `PRIVADO`, `PUBLICO_ANONIMO` o `PUBLICO_CON_NOMBRE`. Falla cerrado: las calificaciones anteriores, los clientes que no envían el campo y el código anterior a `V53` dejan `PRIVADO`; un valor desconocido responde 400 y publicar exige en la base una elección fechada, un texto y que la persona calificada sea el prestador. La visibilidad no participa en el promedio. Tampoco el estado de la cuenta de quien escribió participa en el listado, la firma ni el promedio: suspenderla no cambia lo publicado (decisión de producto del 27 de diciembre de 2026, `DefinicionProducto.md` §10.1). |
| D-RES-02 | Los comentarios publicados solo salen por `GET /api/prestadores/{id}/comentarios`, con una referencia aleatoria, el mes y el nombre solo si el autor lo eligió. La respuesta es la misma con cualquier sesión, incluida la del autor, y se ordena por mes y referencia: ni el identificador, ni la hora, ni la posición permiten emparejar un anónimo con su solicitud. La referencia se renueva cada vez que cambia la elección o se levanta un retiro, para que tampoco empareje la versión firmada con la anónima; los casos y la unicidad del reporte usan el identificador interno. El permiso del perfil y la página se leen en una sola instantánea propia (`REQUIRES_NEW` con `REPEATABLE READ`), que no se hereda de quien llama. No se añade a listados, detalle de servicio, guardados ni sugerencias. Lo que se deduce del propio texto, de las estrellas o del mes no se puede impedir, y por eso se advierte antes de elegir. |
| D-RES-03 | Publicar envía la revisión que la persona vio, igual que las ofertas (D-NEG-02): una petición atrasada responde 409 `VISIBILIDAD_DESACTUALIZADA` y no vuelve a publicar lo que ya se hizo privado. Volver a privado no la necesita y también se permite a una cuenta restringida; publicar exige cuenta `ACTIVA`. |
| D-RES-04 | Un comentario publicado se reporta con el mismo `caso_moderacion`, con `id_calificacion_usuario`, y no con una tabla aparte. El expediente lleva el comentario y su autor, no la solicitud ni los mensajes. Una persona administradora que lo escribió, lo recibió o lo reportó no lo ve ni lo lleva, porque el expediente revela al autor de un anónimo. Desde otro expediente, un caso nacido de un comentario no se cita por su número en la medida vigente, en el aviso de sustitución ni en el historial, y la respuesta es la misma para cualquier administradora: si solo se callara a quien lo reportó, el hueco le diría de quién era el comentario. Se comprueba por comentario y no por caso, y otra vez en cada decisión: quien lo reporta teniendo ya el caso deja de poder decidir, y es la única situación en que un caso cerrado cambia de responsable. El retiro (`id_caso_retiro`) es independiente de la visibilidad y prevalece sobre ella; exige un caso `CERRADO` como `PROCEDENTE` y no aplica ninguna medida. |
| D-RES-05 | Lo escrito por una cuenta no se muestra ni se atribuye a otra que entró después en el mismo navegador. Publicar al calificar, reportar, cambiar la visibilidad, retirar y restaurar exigen `X-Moica-Cuenta`, igual que los guardados; la cabecera solo puede impedir y quién actúa lo dice siempre la sesión. En la interfaz, la calificación, el reporte de un comentario, la bandeja de casos y el expediente se tapan y se bloquean mientras la sesión se comprueba o no se puede comprobar. Que sea la misma cuenta no basta en la bandeja ni en el expediente de un comentario: al volver también se releen, y siguen tapados hasta que el servidor conteste bien, porque reportar quita el permiso sin cambiar de sesión. Esas superficies se enteran además al momento si otra pestaña cambia la sesión o confirma un reporte; el aviso solo pide volver a comprobar y no lleva datos. El resto de la aplicación sigue comprobándolo al volver a la ventana. La lista pública no enseña al abrirse la copia de una visita anterior y, si no se puede releer, deja de mostrarse. Un reporte a medio escribir se conserva sin su comentario y sin poder enviarse; va atado a la referencia y a la cuenta, así que no pasa a otro comentario ni a otra persona. Si al enviarlo el servidor contesta que el comentario ya no está, su texto y su firma dejan de verse en ese momento, sin esperar a releer la lista, y lo que se estuviera leyendo desde antes se descarta; los demás comentarios siguen a la vista. |

## 3. Matriz de permisos

La autorización se aplica siempre en el backend. Ocultar un botón en la
interfaz mejora la experiencia, pero no es un control de seguridad.

| Acción | Visitante | Usuario autenticado | Regla adicional |
|---|---:|---:|---|
| Explorar servicios, perfiles públicos, categorías, insignias y reputación pública | Sí | Sí | Solo servicios activos de prestadores disponibles, con verificación básica vigente y cuenta `ACTIVA`. Los contactos solo aparecen en el perfil público de quien eligió `SIEMPRE`. |
| Guardar, quitar y consultar los servicios y prestadores propios | No | Sí | Solo la cuenta de la sesión, sin confirmar correo y también si está restringida. Solo se guarda lo visible públicamente. |
| Crear o editar perfil, contactos, portafolio y servicios | No | Sí | Solo el propietario, con cuenta `ACTIVA`. Se puede preparar sin verificación. |
| Activar un servicio | No | Sí | Solo el propietario, con cuenta `ACTIVA`, prestador disponible y al menos `VERIFICADO_BASICO`. |
| Enviar un expediente de verificación | No | Sí | Solo el propietario del perfil, con cuenta `ACTIVA`. Una solicitud abierta por nivel; la profesional exige la básica vigente; pedir un nivel ya vigente responde 409. |
| Consultar las solicitudes de verificación propias | No | Sí | Solo el propietario y solo metadatos: el archivo no se le entrega. |
| Revisar verificaciones y abrir documentos privados | No | No | Solo administrador con TOTP verificado. Aprobar o rechazar exige haber tomado la solicitud; revocar, no. |
| Enviar una solicitud de servicio | No | Sí | Cuenta `ACTIVA` de ambas partes, servicio ajeno y activo, prestador disponible y verificado, municipio habilitado y el precio publicado que vio. |
| Enviar o cambiar una oferta | No | Sí | Cuenta `ACTIVA`; solo los participantes y en `PENDIENTE`. La primera es del prestador destinatario. |
| Aceptar una oferta (contratar) | No | Sí | Solo la parte que no la propuso, sobre la última revisión vigente y con horario futuro. Ambas cuentas `ACTIVA` y verificación básica vigente. |
| Rechazar una oferta | No | Sí | Cuenta `ACTIVA`; solo la parte que no la propuso. La solicitud sigue abierta. |
| Pedir conversar antes de contratar | No | Sí | Cuenta `ACTIVA`; solo los participantes y en `PENDIENTE`. Una petición abierta por solicitud. |
| Autorizar o rechazar esa petición | No | Sí | Cuenta `ACTIVA`; solo la parte que no la hizo. |
| Proponer un cambio sobre un acuerdo | No | Sí | Cuenta `ACTIVA`; solo los participantes y en `ACEPTADA`, sobre el acuerdo y la propuesta que vieron. |
| Aceptar un cambio | No | Sí | Solo la parte que no lo propuso, sobre la última revisión. Ambas cuentas `ACTIVA`; no exige verificación básica. |
| Rechazar o retirar un cambio | No | Sí | Cuenta `ACTIVA`. Rechaza quien no lo propuso; retira quien lo propuso. |
| Descargar la constancia o comparar una copia | No | Sí | Solo los participantes, en cualquier estado posterior a contratar. También se permite a una cuenta restringida. A cualquier otra cuenta le responde 404. |
| Comprobar el código de una constancia | Sí | Sí | La respuesta es la misma para todos y no trae nada de lo acordado. |
| Rechazar la solicitud o completarla | No | Sí | Cuenta `ACTIVA`; solo el prestador destinatario y con una transición válida. Completar exige confirmar el cambio pendiente que se descarta. |
| Cancelar manualmente | No | Sí | En `PENDIENTE`, solo el cliente y sin motivo. La cancelación automática de D-VER-03 no concede permisos de cancelación al administrador. En `ACEPTADA`, cualquiera de las dos partes y con motivo. También se permite a una cuenta restringida. |
| Leer o enviar mensajes | No | Sí | Solo los participantes. Lectura si se contrató o se autorizó el contacto; envío solo mientras la solicitud siga abierta (`PENDIENTE` autorizada o `ACEPTADA`) y con cuenta `ACTIVA`. |
| Ver los contactos del prestador en una solicitud | No | Sí | Solo el cliente, si se contrató, y siempre en su versión vigente. |
| Elegir la visibilidad de los contactos | No | Sí | Solo el propietario del perfil, con cuenta `ACTIVA`. |
| Calificar | No | Sí | Cuenta `ACTIVA`, solicitud `COMPLETADA` y una vez por parte. |
| Leer los comentarios publicados sobre un prestador | Sí | Sí | Solo los que su autor hizo públicos y ningún caso retiró, mientras el perfil sea visible. El autor de un anónimo no se revela a nadie, tampoco al prestador. |
| Elegir quién lee un comentario | No | Sí | Solo su autor y solo sobre un prestador. Publicar exige cuenta `ACTIVA`; volver a privado, no. |
| Reportar un comentario publicado | No | Sí | Cualquier cuenta con sesión plena salvo su autor, una vez por comentario aunque cambie su referencia. También se permite a una cuenta restringida. |
| Consultar la reputación como cliente | No | Sí | Solo el prestador destinatario de una solicitud de esa persona. |
| Reportar | No | Sí | Un participante, en cualquier estado de la solicitud y una vez por solicitud. También se permite a una cuenta restringida. |
| Consultar casos de moderación y sus mensajes | No | No | Solo administrador con TOTP verificado. Los casos sobre un comentario no dan acceso a mensajes y quedan fuera del alcance de quien lo escribió, lo recibió o lo reportó. |
| Retirar un comentario publicado o volver a mostrarlo | No | No | Solo el administrador responsable asignado al caso. Retirar exige un caso `CERRADO` como `PROCEDENTE`. |
| Iniciar la revisión, cerrar, aplicar o revocar medidas y gestionar apelaciones | No | No | Solo el administrador responsable asignado al caso. Aplicar exige un caso `CERRADO` como `PROCEDENTE`, una medida habilitada y confirmar la sustitución si ya hay otra vigente. |
| Gestionar el catálogo de medidas | No | No | Solo administrador con TOTP verificado. |

### 3.1 Efectos del estado de cuenta

| Estado | Puede | No puede |
|---|---|---|
| `ACTIVA` | Todo lo que autoricen su rol, la propiedad y el estado del recurso. | Nada adicional. |
| `RESTRINGIDA_TEMPORAL` | Navegar, consultar su historial, gestionar su seguridad, cerrar sesión, cancelar solicitudes existentes, reportar y consultar sus reportes, volver privados sus comentarios, descargar sus constancias y gestionar sus guardados. | Crear o editar perfil, portafolio, servicios o contactos; pedir verificación; enviar, rechazar o completar solicitudes; ofertar, responder ofertas, contratar o responder peticiones de contacto; enviar mensajes; calificar; publicar un comentario. La otra parte tampoco puede contratar con ella. Su perfil y sus servicios dejan de aparecer en el descubrimiento. Conserva sus sesiones. |
| `SUSPENDIDA_TEMPORAL` | Ver, al intentar iniciar sesión, el aviso con la fecha de fin y el canal de soporte; navegar como visitante. | Iniciar sesión hasta `fechaFinEstadoCuenta`. Al aplicarse la medida se revocan todas sus sesiones. |
| `SUSPENDIDA_PERMANENTE` | Ver el aviso y el canal de soporte; navegar como visitante. | Iniciar sesión. No hay reactivación automática: solo la revocación de la medida devuelve la cuenta a `ACTIVA`. |

## 4. Registro de evidencia

Desde la norma de #136, en vigor al integrarse en `develop`, la evidencia de cada
entrega nueva aplicable vive en una ficha de `Docs/Dev/Evidencia/`, según su
[procedimiento](Evidencia/README.md). `Docs/Dev/MatrizCumplimiento.md` queda
como registro histórico del MVP: no se rellena con entregas nuevas, no se
sobrescribe y solo recibe notas excepcionales cuando una entrega sustituye una
regla. Esto completa la última frase del apartado 1: ni la matriz ni las fichas
son fuentes de reglas. Un PR exclusivamente documental puede declarar
«Evidencia: no aplica — <motivo>». Los PR ya abiertos al integrarse la norma
pueden terminar con la política anterior. La CI comprueba el formato y las
referencias de las fichas nuevas o modificadas. Los hallazgos no bloquean la integración.
