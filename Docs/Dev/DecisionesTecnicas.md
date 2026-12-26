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
| D-DEP-01 | El despliegue usa imágenes Docker y mismo origen: Nginx sirve el frontend y hace de proxy de `/api`. El proveedor elegido fue Railway (`Docs/Dev/DespliegueProduccion.md`). |
| D-VER-01 | La verificación pertenece al perfil de prestador, con los niveles `SIN_VERIFICAR`, `VERIFICADO_BASICO` y `PROFESIONAL_VERIFICADO`. La básica habilita la visibilidad pública y la activación de servicios; la profesional es posterior y opcional. |
| D-VER-02 | La revisión del expediente es manual, por un administrador con TOTP. OCR, biometría, prueba de vida y proveedores externos de verificación quedan fuera del MVP. |
| D-VER-03 | Una insignia confirma una revisión documental, no la calidad futura del trabajo. Una solicitud rechazada puede volver a presentarse. Revocar la básica oculta el perfil, bloquea nuevas contrataciones y cancela en la misma transacción solo las solicitudes de servicio recibidas pendientes. Las aceptadas siguen su curso. Recuperar la básica no reabre las canceladas. Revocar solo la profesional conserva la básica y todas las solicitudes. Crear, aceptar y revocar bloquean primero el perfil. La revocación bloquea las pendientes por identificador ascendente. El historial conserva administrador, instante y motivo. La marca `porRevocacionBasica` distingue el origen incluso si el administrador es cliente y permite ocultar su identidad en esa entrada. La observación queda en el expediente. |
| D-PRE-01 | El precio de un servicio separa importe, moneda (`NIO`), modalidad, unidad y preferencia de negociación (`V32`, #116). La base guarda solo `FIJO` o `DESDE`. Sin modalidad ni importe es `A_CONVENIR`; sin modalidad pero con importe es `REFERENCIA`, un precio anterior a `V32` cuyo significado nadie declaró. Una `REFERENCIA` no se convierte sola ni se puede crear: se conserva intacta o el prestador elige otra modalidad. El tope de la búsqueda compara solo `FIJO` por `TRABAJO`; por eso `OTRA` no admite un nombre equivalente a una unidad de la lista. El texto del precio sale de un único lugar, `frontend/src/comun/precio.ts`. |
| D-CON-01 | Los contactos externos del prestador permanecen ocultos hasta que la solicitud llega a `ACEPTADA`, y solo los ve el cliente. Cambiar esta regla exige actualizar antes la definición funcional. |

## 3. Matriz de permisos

La autorización se aplica siempre en el backend. Ocultar un botón en la
interfaz mejora la experiencia, pero no es un control de seguridad.

| Acción | Visitante | Usuario autenticado | Regla adicional |
|---|---:|---:|---|
| Explorar servicios, perfiles públicos, categorías, insignias y reputación pública | Sí | Sí | Solo servicios activos de prestadores disponibles, con verificación básica vigente y cuenta `ACTIVA`. Los contactos permanecen ocultos. |
| Guardar, quitar y consultar los servicios y prestadores propios | No | Sí | Solo la cuenta de la sesión, sin confirmar correo y también si está restringida. Solo se guarda lo visible públicamente. |
| Crear o editar perfil, contactos, portafolio y servicios | No | Sí | Solo el propietario, con cuenta `ACTIVA`. Se puede preparar sin verificación. |
| Activar un servicio | No | Sí | Solo el propietario, con cuenta `ACTIVA`, prestador disponible y al menos `VERIFICADO_BASICO`. |
| Enviar un expediente de verificación | No | Sí | Solo el propietario del perfil, con cuenta `ACTIVA`. Una solicitud abierta por nivel; la profesional exige la básica vigente; pedir un nivel ya vigente responde 409. |
| Consultar las solicitudes de verificación propias | No | Sí | Solo el propietario y solo metadatos: el archivo no se le entrega. |
| Revisar verificaciones y abrir documentos privados | No | No | Solo administrador con TOTP verificado. Aprobar o rechazar exige haber tomado la solicitud; revocar, no. |
| Enviar una solicitud de servicio | No | Sí | Cuenta `ACTIVA` de ambas partes, servicio ajeno y activo, prestador disponible y verificado, municipio habilitado. |
| Aceptar, rechazar o completar | No | Sí | Cuenta `ACTIVA`; solo el prestador destinatario y con una transición válida. Aceptar exige además la verificación básica vigente. |
| Cancelar manualmente | No | Sí | En `PENDIENTE`, solo el cliente y sin motivo. La cancelación automática de D-VER-03 no concede permisos de cancelación al administrador. En `ACEPTADA`, cualquiera de las dos partes y con motivo. También se permite a una cuenta restringida. |
| Leer o enviar mensajes | No | Sí | Solo los participantes. Lectura si la solicitud llegó a aceptarse; envío solo en `ACEPTADA` y con cuenta `ACTIVA`. |
| Ver los contactos del prestador | No | Sí | Solo el cliente, si la solicitud llegó a aceptarse, y siempre en su versión vigente. |
| Calificar | No | Sí | Cuenta `ACTIVA`, solicitud `COMPLETADA` y una vez por parte. |
| Consultar la reputación como cliente | No | Sí | Solo el prestador destinatario de una solicitud de esa persona. |
| Reportar | No | Sí | Un participante, sobre una solicitud que llegó a `ACEPTADA`, una vez por solicitud. También se permite a una cuenta restringida. |
| Consultar casos de moderación y sus mensajes | No | No | Solo administrador con TOTP verificado. |
| Iniciar la revisión, cerrar, aplicar o revocar medidas y gestionar apelaciones | No | No | Solo el administrador responsable asignado al caso. Aplicar exige un caso `CERRADO` como `PROCEDENTE`, una medida habilitada y confirmar la sustitución si ya hay otra vigente. |
| Gestionar el catálogo de medidas | No | No | Solo administrador con TOTP verificado. |

### 3.1 Efectos del estado de cuenta

| Estado | Puede | No puede |
|---|---|---|
| `ACTIVA` | Todo lo que autoricen su rol, la propiedad y el estado del recurso. | Nada adicional. |
| `RESTRINGIDA_TEMPORAL` | Navegar, consultar su historial, gestionar su seguridad, cerrar sesión, cancelar solicitudes existentes, reportar y consultar sus reportes, y gestionar sus guardados. | Crear o editar perfil, portafolio, servicios o contactos; pedir verificación; enviar, aceptar, rechazar o completar solicitudes; enviar mensajes; calificar. Su perfil y sus servicios dejan de aparecer en el descubrimiento. Conserva sus sesiones. |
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
