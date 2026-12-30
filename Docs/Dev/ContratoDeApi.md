# Contrato de la API

Endpoints, modelo de sesion, proteccion CSRF, politica de contraseña y forma de los errores.

## Endpoints

Todos los endpoints de negocio viven bajo `/api`, que es lo que reenvia el proxy de Vite en desarrollo y lo que comparte origen con el frontend en produccion.

| Metodo y ruta | Que hace | Quien puede |
|---|---|---|
| `POST /api/usuarios` | Registra una cuenta | Cualquiera |
| `POST /api/auth/sesion` | Inicia sesion y entrega la cookie de sesion | Cualquiera |
| `GET /api/auth/sesion` | Describe la sesion en curso | Sesion vigente, incluso provisional |
| `POST /api/auth/sesion/segundo-factor` | Completa la sesion en curso con el codigo TOTP | Sesion vigente, incluso provisional |
| `DELETE /api/auth/sesion` | Cierra la sesion y la revoca | Sesion vigente, incluso provisional |
| `PUT /api/auth/clave` | Cambia la contrasena y revoca todas las sesiones | Sesion plena |
| `GET /api/auth/segundo-factor` | Estado del segundo factor de la cuenta | Sesion plena |
| `POST /api/auth/segundo-factor` | Empieza la activacion y entrega el secreto una unica vez | Sesion plena |
| `POST /api/auth/segundo-factor/activacion` | Confirma la activacion con el primer codigo valido | Sesion plena |
| `POST /api/auth/segundo-factor/desactivacion` | Desactiva el segundo factor y revoca todas las sesiones | Sesion plena, sin rol administrativo |
| `GET /api/admin/resumen` | Describe la sesion administrativa en curso | Rol administrativo con segundo factor verificado |
| `GET /api/catalogos/departamentos` | Departamentos habilitados con sus municipios | Cualquiera |
| `GET /api/guardados` | Servicios y prestadores guardados por la cuenta | Sesion plena |
| `PUT /api/guardados/servicios/{id}` y `.../prestadores/{id}` | Guarda un elemento visible | Sesion plena |
| `DELETE /api/guardados/servicios/{id}` y `.../prestadores/{id}` | Quita un elemento | Sesion plena |
| `POST /api/prestador/perfil` | Crea el perfil de prestador propio | Sesion plena con cuenta `ACTIVA` |
| `GET /api/prestador/perfil` | Devuelve el perfil propio | Sesion plena |
| `PUT /api/prestador/perfil` | Actualiza el perfil propio | Sesion plena con cuenta `ACTIVA` |
| `PUT /api/prestador/disponibilidad` | Cambia entre `DISPONIBLE` y `NO_DISPONIBLE` | Sesion plena con cuenta `ACTIVA` |
| `PUT /api/prestador/perfil/imagen` | Sube o sustituye la imagen de perfil (`multipart/form-data`) | Sesion plena con cuenta `ACTIVA` |
| `DELETE /api/prestador/perfil/imagen` | Quita la imagen de perfil | Sesion plena con cuenta `ACTIVA` |
| `GET /api/prestador/contactos` | Lista los medios de contacto propios | Sesion plena |
| `POST /api/prestador/contactos` | Agrega un medio de contacto | Sesion plena con cuenta `ACTIVA` |
| `PUT /api/prestador/contactos/orden` | Reordena los contactos propios | Sesion plena con cuenta `ACTIVA` |
| `PUT /api/prestador/visibilidad-contactos` | Elige quien ve todos los contactos propios | Sesion plena con cuenta `ACTIVA` |
| `PUT /api/prestador/contactos/{id}` | Edita un contacto propio | Sesion plena con cuenta `ACTIVA` |
| `DELETE /api/prestador/contactos/{id}` | Elimina un contacto propio | Sesion plena con cuenta `ACTIVA` |
| `GET /api/prestador/portafolio/trabajos` | Lista los trabajos propios con sus imagenes | Sesion plena |
| `POST /api/prestador/portafolio/trabajos` | Agrega un trabajo al portafolio | Sesion plena con cuenta `ACTIVA` |
| `PUT /api/prestador/portafolio/trabajos/orden` | Reordena los trabajos propios | Sesion plena con cuenta `ACTIVA` |
| `PUT /api/prestador/portafolio/trabajos/{id}` | Edita un trabajo propio | Sesion plena con cuenta `ACTIVA` |
| `DELETE /api/prestador/portafolio/trabajos/{id}` | Elimina un trabajo, sus imagenes y sus objetos | Sesion plena con cuenta `ACTIVA` |
| `POST /api/prestador/portafolio/trabajos/{id}/imagenes` | Sube una imagen al trabajo (`multipart/form-data`) | Sesion plena con cuenta `ACTIVA` |
| `PUT /api/prestador/portafolio/trabajos/{id}/imagenes/orden` | Reordena las imagenes del trabajo | Sesion plena con cuenta `ACTIVA` |
| `PUT /api/prestador/portafolio/trabajos/{id}/imagenes/{idImagen}` | Cambia el texto alternativo de una imagen | Sesion plena con cuenta `ACTIVA` |
| `DELETE /api/prestador/portafolio/trabajos/{id}/imagenes/{idImagen}` | Elimina una imagen y su objeto | Sesion plena con cuenta `ACTIVA` |
| `GET /api/prestador/verificacion` | Nivel de verificacion vigente del perfil propio y que puede solicitar | Sesion plena |
| `GET /api/prestador/verificacion/solicitudes` | Historial propio, con los metadatos de cada expediente | Sesion plena |
| `GET /api/prestador/verificacion/solicitudes/{id}` | Una solicitud propia | Sesion plena |
| `POST /api/prestador/verificacion/solicitudes` | Envia una solicitud con todo su expediente (`multipart/form-data`) | Sesion plena con cuenta `ACTIVA` |
| `GET /api/admin/verificaciones` | Cola de solicitudes, con filtros `estado` y `nivel` | Rol administrativo con segundo factor verificado |
| `GET /api/admin/verificaciones/{id}` | Detalle de un expediente | Rol administrativo con segundo factor verificado |
| `POST /api/admin/verificaciones/{id}/toma` | Toma una solicitud pendiente para revisarla | Rol administrativo con segundo factor verificado |
| `POST /api/admin/verificaciones/{id}/aprobacion` | Aprueba y proyecta el nivel en el perfil | Rol administrativo con segundo factor verificado |
| `POST /api/admin/verificaciones/{id}/rechazo` | Rechaza con motivo obligatorio | Rol administrativo con segundo factor verificado |
| `POST /api/admin/verificaciones/{id}/revocacion` | Revoca una verificacion concedida, con motivo obligatorio | Rol administrativo con segundo factor verificado |
| `GET /api/admin/verificaciones/{id}/documentos/{idDocumento}/acceso` | Redirige a un acceso temporal al documento | Rol administrativo con segundo factor verificado |
| `GET /api/catalogos/categorias` | Categorias de servicio con sus subcategorias | Cualquiera |
| `GET /api/catalogos/etiquetas?texto=` | Hasta ocho nombres para completar una etiqueta | Sesion plena |
| `GET /api/catalogos/etiquetas/equivalencias` | Que grafias cuentan como la misma etiqueta | Sesion plena |
| `GET /api/prestador/servicios` | Lista los servicios propios, activos e inactivos | Sesion plena |
| `POST /api/prestador/servicios` | Prepara un servicio propio, siempre inactivo | Sesion plena con cuenta `ACTIVA` |
| `GET /api/prestador/servicios/{id}` | Devuelve un servicio propio | Sesion plena |
| `PUT /api/prestador/servicios/{id}` | Edita nombre, descripcion, clasificacion, precio y etiquetas | Sesion plena con cuenta `ACTIVA` |
| `PUT /api/prestador/servicios/{id}/estado` | Activa o desactiva un servicio propio | Sesion plena con cuenta `ACTIVA` |
| `POST /api/prestador/servicios/{id}/imagenes` | Sube una imagen al servicio (`multipart/form-data`) | Sesion plena con cuenta `ACTIVA` |
| `PUT /api/prestador/servicios/{id}/imagenes/orden` | Reordena las imagenes del servicio | Sesion plena con cuenta `ACTIVA` |
| `PUT /api/prestador/servicios/{id}/imagenes/{idImagen}` | Cambia el texto alternativo de una imagen | Sesion plena con cuenta `ACTIVA` |
| `DELETE /api/prestador/servicios/{id}/imagenes/{idImagen}` | Elimina una imagen y su objeto | Sesion plena con cuenta `ACTIVA` |
| `GET /api/servicios/busqueda` | Exploracion publica por paginas, con filtros, bloques y orden | Cualquiera |
| `GET /api/servicios` | Lista publica completa, sin paginas ni relevancia. La interfaz ya no la usa | Cualquiera |
| `GET /api/servicios/{id}` | Detalle publico de un servicio visible | Cualquiera |
| `GET /api/prestadores/{id}` | Perfil publico, portafolio, servicios activos y, si el prestador lo eligio, sus contactos | Cualquiera |
| `GET /api/prestadores/{id}/comentarios` | Comentarios que sus autores publicaron, de diez en diez (`pagina`) | Cualquiera |
| `POST /api/comentarios/{referencia}/reporte` | Abre un caso de moderacion sobre un comentario publicado | Sesion plena, tambien con cuenta `RESTRINGIDA_TEMPORAL`; nunca su autor |
| `POST /api/solicitudes` | Envia una solicitud a un servicio ajeno | Sesion plena con cuenta `ACTIVA` |
| `GET /api/solicitudes/enviadas` | Bandeja de solicitudes enviadas como cliente | Sesion plena |
| `GET /api/solicitudes/recibidas` | Bandeja de solicitudes recibidas en los servicios propios | Sesion plena |
| `GET /api/solicitudes/{id}` | Detalle e historial de una solicitud propia | Sesion plena; solo los dos participantes |
| `POST /api/solicitudes/{id}/oferta` | Propone o cambia las condiciones de una pendiente | Sesion plena con cuenta `ACTIVA`; los dos participantes, la primera solo el prestador |
| `POST /api/solicitudes/{id}/oferta/rechazo` | Rechaza la ultima oferta sin cerrar la solicitud | Sesion plena con cuenta `ACTIVA`; solo quien no la propuso |
| `POST /api/solicitudes/{id}/aceptacion` | Acepta la ultima oferta: contrata y registra el acuerdo 1 | Sesion plena con cuenta `ACTIVA`; solo quien no la propuso |
| `POST /api/solicitudes/{id}/contacto` | Pide conversar antes de contratar | Sesion plena con cuenta `ACTIVA`; los dos participantes |
| `POST /api/solicitudes/{id}/contacto/{idPeticion}/autorizacion` y `.../rechazo` | Responde esa peticion | Sesion plena con cuenta `ACTIVA`; solo quien no la hizo |
| `POST /api/solicitudes/{id}/rechazo` | El prestador destinatario rechaza la solicitud completa | Sesion plena con cuenta `ACTIVA` |
| `POST /api/solicitudes/{id}/cancelacion` | Cancela segun actor y estado; motivo si esta `ACEPTADA` | Sesion plena |
| `POST /api/solicitudes/{id}/completado` | El prestador destinatario marca una aceptada como completada | Sesion plena con cuenta `ACTIVA` |
| `POST /api/solicitudes/{id}/ajuste` | Propone un cambio sobre el acuerdo vigente, o responde a uno con otro | Sesion plena con cuenta `ACTIVA`; los dos participantes, mientras este `ACEPTADA` |
| `POST /api/solicitudes/{id}/ajuste/aceptacion` y `.../rechazo` | Responde el ultimo cambio; aceptarlo agrega un acuerdo | Sesion plena con cuenta `ACTIVA`; solo quien no lo propuso |
| `POST /api/solicitudes/{id}/ajuste/retiro` | Retira el cambio propio sin responder | Sesion plena con cuenta `ACTIVA`; solo quien lo propuso |
| `POST /api/solicitudes/{id}/constancias` | Emite una constancia y devuelve su PDF | Sesion plena, tambien `RESTRINGIDA_TEMPORAL`; solo los dos participantes |
| `GET /api/constancias/{codigo}` | Si Moica emitio una constancia con ese codigo y cuando | Cualquiera |
| `GET /api/constancias/{codigo}/acuerdo` | Lo que dice la constancia de ese codigo, para compararla con la copia | Sesion plena; solo los dos participantes |
| `GET /api/solicitudes/{id}/mensajes` | Hilo de mensajes de la solicitud, en orden cronologico | Sesion plena; solo los dos participantes, si se contrato o se autorizo el contacto |
| `POST /api/solicitudes/{id}/mensajes` | Agrega un mensaje al hilo | Sesion plena con cuenta `ACTIVA`; solo los dos participantes, mientras siga abierta y con el hilo habilitado |
| `GET /api/solicitudes/{id}/contactos` | Contactos externos del prestador revelados al contratar | Sesion plena; **solo el cliente** participante, y solo si llego a estar `ACEPTADA` |
| `GET /api/solicitudes/{id}/calificacion` | A quien califica la sesion, en que rol, si puede y que escribio | Sesion plena; solo los dos participantes |
| `POST /api/solicitudes/{id}/calificacion` | Registra la calificacion de la sesion sobre la contraparte | Sesion plena con cuenta `ACTIVA`; solo los dos participantes y solo si esta `COMPLETADA` |
| `PUT /api/solicitudes/{id}/calificacion/visibilidad` | Cambia quien puede leer el comentario propio | Sesion plena; solo quien lo escribio. Publicar exige cuenta `ACTIVA` |
| `GET /api/solicitudes/{id}/reputacion-del-cliente` | Reputacion como cliente de quien contrato | Sesion plena; **solo el prestador** participante |
| `GET /api/solicitudes/{id}/caso-moderacion` | A quien puede reportar la sesion y que caso abrio, si abrio uno | Sesion plena; solo los dos participantes |
| `POST /api/solicitudes/{id}/caso-moderacion` | Abre el caso de moderacion sobre la contraparte | Sesion plena, tambien con cuenta `RESTRINGIDA_TEMPORAL`; solo los dos participantes, en cualquier estado de la solicitud, tambien antes de contratar |
| `GET /api/admin/administradores` | Administradores disponibles para asignar un caso | Rol administrativo con segundo factor verificado |
| `GET /api/admin/casos` | Bandeja de casos, con filtros `estado` y `mios` | Rol administrativo con segundo factor verificado |
| `GET /api/admin/casos/{id}` | Expediente completo de un caso | Rol administrativo con segundo factor verificado |
| `GET /api/admin/casos/{id}/mensajes` | Hilo de la solicitud reportada, solo desde el caso | Rol administrativo con segundo factor verificado |
| `POST /api/admin/casos/{id}/asignacion` | Asigna o reasigna el responsable del caso | Rol administrativo con segundo factor verificado |
| `POST /api/admin/casos/{id}/revision` | Inicia la revision de un caso `ABIERTO` o `REABIERTO` | Rol administrativo con segundo factor verificado; solo el responsable asignado |
| `POST /api/admin/casos/{id}/cierre` | Cierra el caso con resultado y resolucion | Rol administrativo con segundo factor verificado; solo el responsable asignado |
| `POST /api/admin/casos/{id}/medida` | Aplica una medida desde un caso `CERRADO` y `PROCEDENTE` | Rol administrativo con segundo factor verificado; solo el responsable asignado |
| `POST /api/admin/casos/{id}/medida/revocacion` | Revoca la medida que sostiene el caso | Rol administrativo con segundo factor verificado; solo el responsable asignado |
| `POST /api/admin/casos/{id}/comentario/retiro` y `.../restauracion` | Retira del perfil publico el comentario reportado, o vuelve a mostrarlo | Rol administrativo con segundo factor verificado; solo el responsable asignado |
| `POST /api/admin/casos/{id}/apelacion` | Registra una apelacion recibida por el canal externo | Rol administrativo con segundo factor verificado; solo el responsable asignado |
| `POST /api/admin/casos/{id}/apelacion/resolucion` | Acepta o rechaza la apelacion pendiente | Rol administrativo con segundo factor verificado; solo el responsable asignado |
| `POST /api/admin/casos/{id}/reapertura` | Reabre un caso cerrado con la apelacion aceptada | Rol administrativo con segundo factor verificado; solo el responsable asignado |
| `GET /api/admin/medidas` | Catalogo de medidas, incluidas las deshabilitadas | Rol administrativo con segundo factor verificado |
| `POST /api/admin/medidas` | Anade una medida al catalogo | Rol administrativo con segundo factor verificado |
| `PUT /api/admin/medidas/{id}` | Edita una medida; el codigo no cambia | Rol administrativo con segundo factor verificado |
| `PUT /api/admin/medidas/{id}/habilitacion` | Deshabilita o vuelve a habilitar una medida | Rol administrativo con segundo factor verificado |
| `GET /actuator/health` | Estado de la aplicacion | Cualquiera |

**Sesion plena** es la que no esta pendiente del segundo factor y pertenece a una cuenta que no esta
suspendida. Es tambien lo que exige por omision cualquier ruta no declarada fuera de `/api/admin/**`:
la cadena de autorizacion cierra todo lo que no se declara. Todo `/api/admin/**` exige rol
administrativo y segundo factor verificado en esa sesion.

## Como se autentica una peticion

El cuerpo JSON de `POST /api/auth/sesion` incluye `correoElectronico`, `clave` y el booleano
opcional `recordarme`. El formulario siempre envia la eleccion y empieza sin marcar.

| `recordarme` | Cookie `moica_sesion` | Vigencia del JWT y de la fila |
|---|---|---|
| `true` | Persistente, con `Max-Age` y `Expires` | Siete dias por defecto (`MOICA_SESION_DURACION=P7D`) |
| `false` | De sesion, sin `Max-Age` ni `Expires` | Doce horas como maximo, o el limite configurado si es menor |
| Omitido o `null` | Persistente por compatibilidad con clientes anteriores | Igual que `true` |

El navegador normalmente descarta la cookie de sesion al cerrarse. Si la restaura, el
servidor sigue exigiendo el mismo vencimiento. Cerrar el navegador no revoca la fila.

1. Al iniciar sesion, Moica crea una fila en `sesion` con un identificador aleatorio y una fecha de expiracion fija. El JWT copia el inicio y el vencimiento de esa fila.
2. Ese identificador viaja como `jti` dentro de un JWT firmado, y el JWT viaja en la cookie `moica_sesion`, que es `HttpOnly`, `SameSite=Lax` y `Secure` en produccion. **El token no se guarda en `localStorage` ni en `sessionStorage`.**
3. En cada peticion autenticada, el backend lee el `jti` y comprueba la fila: debe existir, no haber expirado y no haber sido revocada. Si falla cualquiera de las tres, la respuesta es 401.

Por eso cerrar sesion tiene efecto inmediato aunque el JWT conserve una expiracion futura: la fuente de verdad es la fila, no el token.

## Sesion provisional y segundo factor

Cuando la cuenta tiene el segundo factor en estado `ACTIVO`, acertar el correo y la contrasena **no
termina de abrir la sesion**. `POST /api/auth/sesion` responde 201 y entrega la cookie, pero el
cuerpo lo dice sin rodeos:

```json
{
  "usuario": { "...": "..." },
  "sesion": {
    "fechaInicio": "2026-08-24T11:02:10.501-06:00",
    "fechaExpiracion": "2026-08-31T11:02:10.501-06:00",
    "segundoFactorRequerido": true,
    "segundoFactorVerificado": false,
    "pendienteDeSegundoFactor": true
  }
}
```

Mientras `pendienteDeSegundoFactor` sea `true`, esa sesion solo sirve para tres cosas: consultarse
(`GET /api/auth/sesion`), presentar su codigo (`POST /api/auth/sesion/segundo-factor`) y cerrarse
(`DELETE /api/auth/sesion`). Cualquier otra ruta protegida responde 403.

Las dos condiciones son necesarias: `segundoFactorVerificado: false` en una cuenta **sin** segundo
factor activo describe una sesion normal y completa, no una provisional.

El segundo paso recibe solo `codigo`. Conserva la cookie y las fechas del primer paso,
sin reiniciar el plazo ni pedir de nuevo `recordarme`.
Verificar el codigo completa **solo esa sesion**. Las que la misma cuenta tenga abiertas en otros
dispositivos siguen pendientes hasta que cada una presente el suyo.

## Ciclo del segundo factor

Los estados son los del dominio `EstadoSegundoFactor`: `PENDIENTE_ACTIVACION`, `ACTIVO` y
`DESACTIVADO`. Es opcional para una cuenta ordinaria y obligatorio para el rol administrativo.

1. `POST /api/auth/segundo-factor` genera un secreto nuevo y devuelve **la unica respuesta sensible
   del ciclo**: la clave manual en Base32 y la URI `otpauth://` equivalente, junto con los digitos y
   el periodo. Repetir la llamada sustituye el secreto pendiente, de modo que una activacion
   abandonada no deja nada utilizable.
2. `POST /api/auth/segundo-factor/activacion` confirma con el primer codigo valido. El estado pasa a
   `ACTIVO` y la sesion desde la que se activo queda verificada.
3. `POST /api/auth/segundo-factor/desactivacion` exige contrasena **y** codigo. Deja el estado en
   `DESACTIVADO` y revoca todas las sesiones de la cuenta como `CAMBIO_CREDENCIALES`.

Una reactivacion vuelve al paso 1 con un secreto distinto: el anterior pudo quedarse en un telefono
que ya no se controla.

Despues de activarlo, el secreto **no se puede recuperar**: `GET /api/auth/segundo-factor` devuelve
el estado, si es obligatorio y la fecha de activacion, y nada mas. En la base de datos se guarda
cifrado con AES-GCM y una clave que llega por `MOICA_TOTP_CLAVE_CIFRADO`.

Ninguna respuesta de la API se guarda en cache: la cadena de seguridad emite un `Cache-Control` con
`no-store` en todas. Sobre `POST /api/auth/segundo-factor`, que es la unica que lleva el secreto,
hay ademas una prueba que lo fija, para que retirar esa cabecera no pase inadvertido.

Un codigo aceptado **puede volver a presentarse mientras dure su ventana** y los intentos fallidos
no estan limitados. Las dos cosas son endurecimientos pendientes de decision del equipo, descritos
en «Segundo factor: reutilizacion de codigo e intentos» de
[la matriz de cumplimiento](MatrizCumplimiento.md).

Los codigos son de 6 digitos y duran 30 segundos, y se aceptan tambien los del periodo anterior y
el siguiente para absorber el desfase de reloj. Los tres valores estan centralizados en
`moica.segundo-factor.*` y son los mismos que anuncia la URI `otpauth://`.

## Cambio de contrasena

`PUT /api/auth/clave` recibe `claveActual` y `claveNueva`, comprueba la primera, guarda el hash de
la segunda y **revoca todas las sesiones de la cuenta en la misma operacion**, incluida aquella
desde la que se pidio el cambio. Responde 204 y caduca la cookie: despues hay que volver a iniciar
sesion, aqui y en cualquier otro dispositivo. El motivo que queda en la fila es
`CAMBIO_CREDENCIALES`.

La recuperacion de contrasena sigue fuera del MVP.

## Area administrativa

`/api/admin/**` exige **dos condiciones simultaneas**: que la cuenta tenga el rol administrativo y
que **esa** sesion haya verificado el segundo factor. Un usuario ordinario recibe 403; un
administrador sin segundo factor activo, tambien; y un administrador que todavia no ha presentado su
codigo en esa sesion, tambien. Solo entra el administrador con la sesion verificada.

El rol no se solicita ni se concede desde la API: no hay registro publico de administradores ni
endpoint de promocion. Lo asigna el arranque a partir de `MOICA_ADMIN_CORREO`, sobre una cuenta
ordinaria ya registrada (ver [la guia de entorno local](GuiaEntornoLocal.md#rol-administrativo)).

La primera funcion del area es la cola de verificaciones documentales; la
revision de casos de moderacion, el catalogo de medidas y las apelaciones se
describen en sus secciones propias mas abajo.

## Cuando es 401 y cuando es 403

| Situacion | Estado | Codigo |
|---|---|---|
| Correo o contrasena incorrectos al iniciar sesion | 401 | `CREDENCIALES_INVALIDAS` |
| No llega cookie, o su token es invalido | 401 | `NO_AUTENTICADO` |
| La sesion expiro o fue revocada | 401 | `NO_AUTENTICADO` |
| Falta el token CSRF en una operacion mutable | 403 | `ACCESO_DENEGADO` |
| Sesion provisional en una ruta que no le corresponde | 403 | `ACCESO_DENEGADO` |
| Sesion valida sin el rol o sin el segundo factor que exige la ruta | 403 | `ACCESO_DENEGADO` |
| Contrasena actual incorrecta al cambiarla o al desactivar el segundo factor | 403 | `CREDENCIALES_INVALIDAS` |
| Codigo del segundo factor incorrecto, vencido o fuera de tolerancia | 403 | `CODIGO_INVALIDO` |
| La cuenta esta suspendida al iniciar sesion | 403 | `CUENTA_SUSPENDIDA` |
| La cuenta esta restringida y pide una operacion que exige cuenta `ACTIVA` (ver cada seccion) | 403 | `CUENTA_RESTRINGIDA` |
| Un administrador quiere resolver una revision que tomo otro | 403 | `REVISION_DE_OTRO_ADMINISTRADOR` |

La regla es una sola: **401 significa que ya no hay sesion y 403 que la hay pero no alcanza**. Al
iniciar sesion todavia no hay ninguna, y por eso unas credenciales incorrectas responden 401. Con la
sesion ya abierta, una contrasena o un codigo equivocados no devuelven 401 aunque sean credenciales: la sesion
sigue viva y responder 401 haria creer a la interfaz que acaba de morir. Tampoco son 400: lo que
falla no es la forma de la solicitud sino una credencial que se presento con ella, y la RFC 9110
reserva el 403 justamente para «se recibieron credenciales y el servidor las considera
insuficientes».

Dentro del 403 hay dos situaciones que piden cosas distintas, y **el codigo es lo que las separa**:

| El 403 dice | Codigo | Que tiene que hacer quien lo recibe |
|---|---|---|
| A esta sesion le falta algo para operar aqui | `ACCESO_DENEGADO` | Resolver lo que falta: verificar el segundo factor, recargar para obtener el token CSRF o desistir |
| La sesion alcanza, pero el dato presentado no es correcto | `CREDENCIALES_INVALIDAS`, `CODIGO_INVALIDO` | Volver a escribirlo; la sesion sigue vigente |
| Un administrador intenta desactivar su segundo factor | `SEGUNDO_FACTOR_OBLIGATORIO` | Nada: el rol administrativo exige conservarlo activo |

Ningun cliente debe deducir de un 403 que la sesion termino: eso solo lo dice el 401.

## Perfil de prestador, contactos y portafolio

Todo lo de esta seccion opera **siempre sobre la cuenta de la sesion**. Ninguna
ruta lleva un identificador de cuenta: operar sobre el perfil de otra persona no
es una peticion que se pueda formular.

### Quien puede que

| Situacion | Lectura de lo propio | Mutacion de lo propio |
|---|---|---|
| Sin sesion | 401 `NO_AUTENTICADO` | 401 `NO_AUTENTICADO` |
| Sesion provisional (falta el segundo factor) | 403 `ACCESO_DENEGADO` | 403 `ACCESO_DENEGADO` |
| Cuenta `ACTIVA` | Si | Si |
| Cuenta `RESTRINGIDA_TEMPORAL` | Si | 403 `CUENTA_RESTRINGIDA` |
| Cuenta `SUSPENDIDA_TEMPORAL` o `SUSPENDIDA_PERMANENTE` | 403 `ACCESO_DENEGADO` | 403 `ACCESO_DENEGADO` |
| Cuenta sin perfil de prestador | 404 `PERFIL_NO_ENCONTRADO` | 404 `PERFIL_NO_ENCONTRADO` |
| Recurso de **otro** prestador | 404 `RECURSO_NO_ENCONTRADO` | 404 `RECURSO_NO_ENCONTRADO` |

La fila «sin perfil» vale tambien para contactos, portafolio, servicios propios y
verificacion: todos cuelgan del perfil.

Un recurso ajeno responde **404 y no 403** a proposito: distinguirlos permitiria
enumerar identificadores para averiguar que contactos o trabajos existen.

### Ciclo del perfil

- Cada cuenta puede tener **como maximo un perfil**. Un segundo intento responde
  409 `PERFIL_YA_EXISTE`.
- Consultar el perfil de una cuenta que todavia no lo creo responde 404
  `PERFIL_NO_ENCONTRADO`; ese codigo es lo que distingue «aun no existe» de un
  fallo, y es lo que usa la interfaz para ofrecer el formulario de creacion.
- Todo perfil nace `DISPONIBLE` y `SIN_VERIFICAR`.
- El municipio principal debe existir y pertenecer a un departamento
  **habilitado**; si no, 400 `MUNICIPIO_NO_DISPONIBLE`. El mensaje no distingue
  entre inexistente y deshabilitado: para quien elige en el formulario, ninguna
  de las dos es una opcion valida.
- **No existe borrar el perfil.** La definicion vigente solo autoriza crearlo y
  actualizarlo.
- `nivelVerificacion` es de **solo lectura**: lo proyecta el flujo de
  verificacion documental al aprobar o revocar una solicitud. Ningun DTO del
  prestador lo acepta, asi que enviarlo no tiene efecto.

Mientras el perfil este `SIN_VERIFICAR` **no aparece en ninguna superficie
publica**. El descubrimiento de P5 solo entrega perfiles con al menos
verificacion basica, cuenta `ACTIVA` y —para listar un servicio— prestador
`DISPONIBLE` y servicio `ACTIVO`.

### Contactos

Entradas libres —un numero, un correo, un usuario o un enlace—, sin
clasificacion por plataforma. Aqui **solo los ve y los administra su
propietario**. A un cliente se le revelan por
`GET /api/solicitudes/{id}/contactos` cuando contrata.

`visibilidadContactos` viaja en el perfil propio y vale para todas las entradas
a la vez. Se cambia con `PUT /api/prestador/visibilidad-contactos` y el cuerpo
`{ "visibilidad": "TRAS_CONTRATAR" | "SIEMPRE" }`; responde el perfil propio
actualizado. Por omision es `TRAS_CONTRATAR`, también en los perfiles
anteriores. Con `SIEMPRE`, los contactos se agregan a
`GET /api/prestadores/{id}` y a ninguna otra respuesta publica. El permiso se
decide al final, con lo vigente en ese instante: si el prestador los protege
mientras alguien carga su perfil, esa respuesta ya no los lleva.

### Orden

Reordenar envia la **lista completa** de identificadores, no un movimiento:

```json
{ "idsEnOrden": [7, 3, 12] }
```

Debe traer exactamente los elementos existentes, sin repetir ninguno; si sobra,
falta o se repite alguno, la respuesta es 400 `ORDEN_INVALIDO`. Una lista vacia
responde 400 `VALIDACION`. Asi la operacion
es idempotente, no depende de en que orden lleguen dos cambios y no puede dejar
posiciones huerfanas.

### Imagenes

Se suben con `multipart/form-data`. El navegador **no** sube directamente al
almacenamiento: siempre pasa por la API.

- Parte `archivo`: el binario. En la subida de una imagen de portafolio o de
  servicio, el campo opcional `textoAlternativo` (maximo 200 caracteres) viaja
  en el mismo formulario.
- Formatos admitidos: **JPEG, PNG y WebP**. SVG y PDF no se admiten en esta
  superficie publica.
- Maximo configurable por imagen, 5 MB por omision
  (`MOICA_IMAGEN_TAMANO_MAXIMO`).
- La validacion es del backend, nunca solo del navegador, y **no confia en la
  extension ni en el `Content-Type`**: comprueba tambien la firma binaria real
  del archivo. Una cabecera que no corresponde con el contenido se rechaza.

| Situacion | Estado | Codigo |
|---|---|---|
| Supera el maximo por imagen | 413 | `IMAGEN_DEMASIADO_GRANDE` |
| Formato no admitido, archivo vacio o firma que no corresponde | 400 | `IMAGEN_NO_ADMITIDA` |
| El almacenamiento no responde o no esta configurado | 503 | `ALMACENAMIENTO_NO_DISPONIBLE` |
| La peticion supera el tope de transporte multipart | 413 | `CONTENIDO_DEMASIADO_GRANDE` |

PostgreSQL guarda **unicamente la URL publica**, nunca el binario. Las claves de
los objetos son opacas y no se derivan del nombre original. El detalle del
proveedor —endpoint, credenciales, bucket— no aparece en ninguna respuesta ni en
ningun registro. Ver [Almacenamiento.md](Almacenamiento.md). Las imagenes de
servicio reutilizan el mismo almacén publico y el mismo tope; su prefijo es
`servicios/`.

## Servicios publicados y descubrimiento

La gestion propia opera **siempre sobre la cuenta de la sesion**. El
descubrimiento es publico: Spring Security abre unicamente los `GET` de
catalogos, listado, detalle y perfil publico. No se abren rutas propias,
administrativas ni mutables.

### Quien puede que (gestion propia)

La misma matriz de lectura y mutacion del perfil. Un servicio o imagen de
**otro** prestador responde 404 `RECURSO_NO_ENCONTRADO`, no 403.

No existe `DELETE` del servicio: se desactiva. Borrar fisicamente no es una
peticion que se pueda formular.

### Ciclo de un servicio propio

- Crear exige cuenta `ACTIVA` y perfil existente. El servicio **nace
  `INACTIVO`**, aunque el perfil ya este verificado: activar es una decision
  posterior.
- Un perfil `SIN_VERIFICAR` puede preparar servicios; permanecen inactivos.
- Activar exige, leidos con el perfil bloqueado para no competir con un cambio
  de disponibilidad o una revocacion:
  - cuenta `ACTIVA` (ya comprobada al exigir modificar);
  - prestador `DISPONIBLE`;
  - al menos `VERIFICADO_BASICO`.
- Sin verificacion basica, 409 `VERIFICACION_BASICA_REQUERIDA`. Sin
  disponibilidad, 409 `PRESTADOR_NO_DISPONIBLE`.
- Desactivar no exige verificacion ni disponibilidad.
- La subcategoria debe existir; si no, 400 `SUBCATEGORIA_NO_DISPONIBLE`. Fija la
  categoria principal: no se envia aparte.
- `idCategoriaSecundaria` es opcional. Debe existir (400
  `CATEGORIA_SECUNDARIA_NO_DISPONIBLE`) y ser distinta de la principal (400
  `CATEGORIA_SECUNDARIA_REPETIDA`). Como `PUT` sustituye el servicio, omitirla o
  enviar `null` la retira.
- El servicio propio, el listado, el detalle y el perfil publico devuelven
  `idCategoriaSecundaria` y `nombreCategoriaSecundaria`, ambos `null` si no hay.
- El precio son seis campos, iguales en el servicio propio, el listado, el
  detalle y el perfil publico:

  | Campo | Valores | `FIJO` / `DESDE` | `A_CONVENIR` | `REFERENCIA` |
  |---|---|---|---|---|
  | `modalidadPrecio` | `FIJO`, `DESDE`, `A_CONVENIR`, `REFERENCIA` | | | |
  | `precioReferencia` | 0.01 a 9999999999.99, maximo dos decimales | obligatorio | `null` | el importe anterior |
  | `moneda` | `NIO` | `NIO` | `NIO` | `NIO` |
  | `unidadPrecio` | `TRABAJO`, `HORA`, `DIA`, `UNIDAD`, `METRO_CUADRADO`, `OTRA` | obligatorio | `null` | `null` |
  | `unidadPersonalizada` | texto visible de 1 a 30 caracteres | obligatorio con `OTRA`, `null` si no | `null` | `null` |
  | `precioNegociable` | booleano | `false` si se omite | siempre `true` | `null` |

- Omitir no es contradecir. Sin `moneda` se entiende `NIO`. Sin
  `modalidadPrecio` y sin ningun otro dato del precio, queda `A_CONVENIR`, como
  hacia un cliente anterior. Al editar, sin modalidad y con el mismo importe
  guardado, el precio se conserva entero. Un importe nuevo sin modalidad
  responde 400: no se adivina si es un total, un minimo o una tarifa.
- `REFERENCIA` es un precio publicado antes de `V32`. Solo se acepta al editar un
  servicio que ya la tiene y con el mismo importe. No se puede crear.
- Un dato que la modalidad no admite (por ejemplo `A_CONVENIR` con importe, o
  `unidadPersonalizada` sin `OTRA`) responde 400 `VALIDACION` con el campo en
  `errores`; no se descarta en silencio ni se redondea. Un valor fuera de los
  dominios, como `"moneda": "USD"`, responde 400 `SOLICITUD_INVALIDA`.
- Los datos nuevos del precio exigen su tipo JSON exacto: cadena, o booleano en
  `precioNegociable`. Un ordinal, un numero por booleano, `"true"`, una cadena
  vacia o una lista responden 400 `SOLICITUD_INVALIDA` y no cambian nada.
  `precioReferencia` conserva la lectura que ya tenia: numero o cadena numerica.
- `unidadPersonalizada` no puede repetir una unidad de la lista. No se miran
  mayusculas, tildes, espacios, plural ni articulos: `"trabajo"`, `" TRABAJO "`,
  `"por hora"` o `"m²"` responden 400 `VALIDACION` en ese campo. «Persona» o
  «sesion» son nombres propios. Una fila que ya lo tuviera se sigue leyendo, y la
  web la muestra como `por «trabajo» (unidad propia)`.

  | Cuerpo | Se lee |
  |---|---|
  | `{"modalidadPrecio":"FIJO","precioReferencia":250,"unidadPrecio":"TRABAJO"}` | C$250 por trabajo |
  | `{"modalidadPrecio":"DESDE","precioReferencia":450,"unidadPrecio":"TRABAJO"}` | Desde C$450 por trabajo |
  | `{"modalidadPrecio":"FIJO","precioReferencia":150,"unidadPrecio":"HORA"}` | C$150 por hora |
  | `{"modalidadPrecio":"DESDE","precioReferencia":900,"unidadPrecio":"OTRA","unidadPersonalizada":"persona"}` | Desde C$900 por persona |
  | `{"modalidadPrecio":"A_CONVENIR"}` | A convenir |

### Etiquetas de un servicio

`etiquetas` es opcional en `POST` y `PUT`: una lista JSON de cadenas, en el orden
elegido.

- **En `PUT`, omitir el campo o enviar `null` conserva las guardadas**; `[]` las
  retira todas. Es la excepcion a que `PUT` sustituye el servicio: un cliente
  anterior a las etiquetas no las borra al editar otra cosa. Si dos ediciones
  compiten gana la ultima, entera; las listas no se mezclan.
- De cada cadena se quitan `#` iniciales, caracteres invisibles y espacios
  sobrantes. Se guarda como la escribio el prestador.
- Se comparan sin mayusculas ni tildes, conservando la ñ, los espacios y los
  signos («C++» y «C#» son distintas). Entre dos letras, el guion equivale a un
  espacio. Las equivalencias aprobadas («boda» y «Bodas») tambien cuentan como
  una: se conserva la primera.
- Despues de unir las repetidas, maximo **cinco** por servicio y **40**
  caracteres cada una.
- Caracteres: letras latinas, numeros, espacio y `+ # . & / ' -`, con al menos
  una letra. No se admiten letras decorativas («Ⓛenovo», «Ｌｅｎｏｖｏ») ni enlaces,
  correos o telefonos, tampoco separados o deletreados («8888 y 7777»).
  «ASP.NET», «ADO.NET», «VB.NET», «ML.NET», «Socket.io» y «Draw.io» se admiten por
  su nombre exacto. Son controles tecnicos: no hay lista de palabras prohibidas.
  Solo se exigen a los textos que el servicio no tenia: otra forma de escribir una
  etiqueta ya guardada es un texto nuevo.
- Un rechazo responde 400 `VALIDACION` con el campo `etiquetas`, sin indice y con
  el termino en el mensaje cuando ayuda. Nada del servicio cambia. Un tipo JSON
  distinto (texto suelto, numeros dentro de la lista) responde 400
  `SOLICITUD_INVALIDA`.

El servicio propio devuelve un objeto por grupo:
`{"texto":"Bodas","tambienEscritas":["boda"]}`. `tambienEscritas` solo tiene algo
si una equivalencia posterior unio dos etiquetas ya guardadas; nada se reescribe
hasta que el prestador cambie sus etiquetas. El detalle publico devuelve
`etiquetas`, solo los textos.

`GET /api/catalogos/etiquetas?texto=bod` completa lo escrito a partir de dos
caracteres; con menos responde `[]`. Sugiere las iniciales y toda etiqueta que
usen hoy cinco prestadores distintos en servicios que el publico puede ver. El
recuento se hace en cada consulta: si baja de cinco, deja de sugerirse. El cliente
no debe conservar la respuesta: tiene que volver a preguntar cada vez y no mostrar la
anterior mientras espera o si falla. Las
equivalentes suman juntas y un prestador cuenta una vez. Ordena por cercania a lo
escrito y despues por cantidad de prestadores. No devuelve cifras, servicios ni
prestadores.

`GET /api/catalogos/etiquetas/equivalencias` devuelve un objeto de clave de la
grafia a clave de su etiqueta, para avisar antes de enviar. Publicar no depende de
ninguno de los dos: sin las equivalencias, el cliente puede enviar mas de cinco (se
leen hasta veinte) y el limite se aplica despues de unirlas.

### Descubrimiento publico

Cada lectura publica —busqueda, listado, detalle, perfil y guardados— ve un unico momento de la
base. Si coincide con la retirada de un servicio, responde lo que ya era publico o 404,
nunca algo escrito despues de ocultarlo.

#### Exploracion por paginas

`GET /api/servicios/busqueda` filtra, puntua, ordena, cuenta y corta la pagina en la
base, sobre todo el catalogo visible. Ningun parametro es obligatorio y uno vacio no
filtra:

| Parametro | Significado |
|---|---|
| `texto` | Hasta 150 caracteres y 12 conceptos |
| `idCategoria` | Categoria principal o secundaria |
| `idSubcategoria` | Subcategoria de la principal |
| `idMunicipio` | Municipio principal del prestador |
| `etiqueta` | Una sola, exacta, con sus equivalentes |
| `precioMaximo` | De 0.01 a 9999999999.99, con dos decimales como maximo. Solo lo cumplen precios `FIJO` por `TRABAJO` |
| `orden` | `RELEVANCIA`, `CALIFICACION`, `PRECIO_ASC`, `PRECIO_DESC` o `RECIENTES` |
| `pagina` | Desde 1. Por omision, 1 |
| `tamano` | De 1 a 50. Por omision, 24 |

Sin `orden` se usa `RELEVANCIA` si hay texto y `RECIENTES` si no. `RELEVANCIA` sin
texto equivale a `RECIENTES`. Un valor invalido responde 400.

El texto no se recorta: si se pasa de alguno de los dos limites, o si trae el caracter nulo
(`%00`), responde 400 `VALIDACION` con el motivo en `errores`, campo `texto`. Los conceptos
se cuentan despues de quitar conectores, palabras genericas, repeticiones y equivalentes. El
caracter nulo se rechaza igual en `GET /api/servicios`; en `etiqueta` se ignora, como los
demas que no se ven.

Se atienden seis busquedas a la vez, para que siempre queden conexiones con las que abrir un
servicio o un perfil. Las demas esperan su turno, por orden de llegada, hasta 3 segundos. La
que no lo consigue, o no termina en los 4 segundos siguientes, responde 503
`BUSQUEDA_DEMORADA`. Al agotarse el plazo PostgreSQL la cancela y su conexion queda libre. Se
puede reintentar.

Respuesta a `?texto=laptops&idMunicipio=3` con los datos de demostracion. La tarjeta esta
recortada; entera, en `README.md`:

```json
{
  "completos": [
    {
      "idServicioPublicado": 7,
      "nombre": "Diagnóstico y mantenimiento de laptops"
    }
  ],
  "parciales": [],
  "totalCompletos": 1,
  "totalParciales": 0,
  "sinTotalComparable": 0,
  "orden": "RELEVANCIA",
  "pagina": 1,
  "tamano": 24,
  "etiquetasRelacionadas": []
}
```

`completos` y `parciales` llevan las mismas tarjetas que el listado y forman una sola
secuencia: primero todos los completos y despues todos los parciales. Una pagina puede
traer el final de un bloque y el comienzo del otro. Los totales son de toda la
busqueda. Una pagina posterior a la ultima llega vacia, con los totales. Sin texto,
todo es completo. `sinTotalComparable` cuenta lo que dejo fuera `precioMaximo` por no
ser un total. `orden` es el que se aplico.

**Conceptos.** «mecanico Toyota a domicilio» son tres. Se comparan palabras enteras,
sin mayusculas ni tildes. Un nombre tecnico conocido es una sola palabra aunque se escriba en dos
partes: «Java» no encuentra «JavaScript» ni «Java Script», «C» no encuentra «C#», «C ++» ni
«C Sharp», y «JavaScript» no encuentra «Node JS». Valen el singular, el plural, el genero de las palabras de siete
letras o mas («mecanico» y «Mecanica») y las equivalencias de etiquetas. «Ingles» es siempre
el idioma y no el plural de «ingle», que sin tilde se escribe igual. No hay otros
sinonimos ni correccion de errores de escritura. Los conectores no cuentan; «busco»,
«necesito», «ocupo», «quiero» y «servicio» tampoco, salvo que sean lo unico escrito.
Repetir una palabra o su equivalente no cambia los resultados ni su orden, tampoco en el
nivel 1: «frenos frenos» busca lo mismo que «frenos». Si solo hay conectores no hay resultados.

**Niveles.** Cada servicio aparece una vez, en el primero que cumpla:

1. Lo escrito, sin las repeticiones, esta seguido y en el mismo orden en el nombre.
2. Todos los conceptos estan en el nombre, la clasificacion o las etiquetas.
3. Todos estan, y al menos uno solo en la descripcion. Pueden estar todos solo ahi: es
   una coincidencia completa.
4. Solo una parte, con al menos un concepto fuera de la descripcion. Son los
   parciales. Una parte que solo esta en la descripcion no es un resultado.

**Puntos.** Dentro de un nivel, `RELEVANCIA` compara cuantos conceptos cumple, despues
sus puntos, despues el nombre y por ultimo el identificador mas nuevo. Cada concepto
suma una vez, por su mejor lugar: nombre 5, subcategoria 4, etiqueta o categoria 2,
descripcion 1. Con «mecanico Toyota a domicilio»:

| Servicio | Nivel | Puntos |
|---|---|---|
| «Mecanico Toyota a domicilio» | 1 | 15 |
| «Mecanico para Toyota», etiqueta «A domicilio» | 2 | 5 + 5 + 2 = 12 |
| «Revision de motores» en Mecanica, etiquetas «Toyota» y «A domicilio» | 2 | 4 + 2 + 2 = 8 |
| «Mecanico para Toyota», «voy a domicilio» en la descripcion | 3 | 5 + 5 + 1 = 11 |
| «Mecanico general» | 4 | 5 |

El nivel pesa mas que los puntos. No cuentan la antiguedad, los trabajos completados,
las calificaciones, las repeticiones ni la cantidad de etiquetas.

**Otros ordenes.** Se aplican dentro de cada bloque, sin mezclarlos. Todos empatan por
publicacion mas reciente y despues por identificador, asi que ningun servicio se repite
ni se pierde entre paginas mientras el catalogo no cambie.

- `RECIENTES` usa la primera publicacion. Editar, desactivar o reactivar no la cambia.
- `CALIFICACION` ordena por `P = (v * R + m * C) / (v + m)`: `R` y `v` son el promedio y
  la cantidad del prestador; `C`, el promedio de todas las calificaciones a
  prestadores, igual para cualquier filtro o pagina; `m`, 5 por omision
  (`moica.busqueda.peso-de-la-media`, interno). La respuesta no incluye `P`: la tarjeta
  lleva el promedio y la cantidad reales. Sin calificaciones va al final del bloque.
- `PRECIO_ASC` y `PRECIO_DESC` separan, siempre en este orden, `FIJO` por `TRABAJO`;
  `DESDE` por `TRABAJO`; las demas unidades, una por una y con lo fijo antes que lo
  minimo; las `REFERENCIA`, y `A_CONVENIR`. Solo se comparan importes dentro de cada
  grupo; entre referencias no se compara el importe. Dos unidades propias son la misma si
  solo cambian las mayusculas, las tildes o los espacios; los signos cuentan, y «1/2 kg» y
  «1-2 kg» son grupos distintos.

**Etiquetas relacionadas.** Con `etiqueta`, hasta cinco para reemplazarla, en el orden
elegido por Moica (`V93`). Solo salen del vocabulario de Moica y solo si hoy darian algun
resultado con los demas filtros. No agregan servicios a la busqueda.

En la pantalla, `/explorar` usa los mismos nombres de parametros. Cambiar el texto, un
filtro o el orden vuelve a la primera pagina. Al volver del detalle se pregunta otra vez:
mientras se espera, o si falla, no se muestra ningun resultado ni sugerencia anterior.
Un 400 muestra su motivo y no ofrece reintentar; si es del texto, lleva a editarlo.

#### Listado completo

`GET /api/servicios` se conserva para consumidores anteriores. Combina `texto`, `idCategoria`, `idSubcategoria`,
`idMunicipio` y `etiqueta`. Los parametros ausentes o vacios no filtran. `idCategoria`
encuentra el servicio por su categoria principal o por la secundaria, una sola
vez; `idSubcategoria` solo mira la principal. El orden es
determinista: nombre y, si empatan, identificador. No hay paginacion.

`etiqueta` es una sola, escrita de cualquier forma, y encuentra tambien sus
equivalentes; se suma a los demas filtros. Si no queda nada que buscar, como en
`etiqueta=#`, la lista sale vacia.

`texto` busca en nombre y descripcion. Si **completo** equivale a una etiqueta,
encuentra ademas los servicios que la llevan; una frase que la contenga no se
interpreta por partes. Las etiquetas no cambian su orden.

Cada resultado lleva `etiquetaCoincidente`: la etiqueta que lo explica, o `null`.
Tiene valor al filtrar por etiqueta, o si el texto no esta en el nombre ni en la
descripcion. En el perfil publico y en los guardados es siempre `null`.

El precio no es un parametro de este endpoint. Alternativas al tope de la busqueda: #117.

#### Reglas comunes

En la direccion de `/explorar`, `precioMaximo` es un decimal escrito de 0.01 a
9999999999.99, con dos decimales como maximo. Uno que no lo sea (`499.999`, `0.001`, `0x100`, `1e3`) no se
redondea ni se envia: sale de la direccion, los demas filtros quedan y la pagina
lo avisa.

Solo aparecen servicios `ACTIVO` de cuentas `ACTIVA`, prestadores `DISPONIBLE` y
perfiles `VERIFICADO_BASICO` o `PROFESIONAL_VERIFICADO`. Un identificador que no
cumpla eso responde 404, igual que uno inexistente.

`GET /api/prestadores/{id}` es distinto: si la cuenta esta `ACTIVA` y el
perfil tiene al menos verificacion basica, el perfil y su portafolio siguen
visibles aunque el prestador este `NO_DISPONIBLE`. En ese caso `servicios` sale
vacio y `admiteContratacion` es falso. Sus servicios tampoco aparecen en el
listado ni en el detalle publico.

El detalle y el perfil publico llevan `significadoVerificacion` y
`advertenciaDeInsignia`. La advertencia es la misma en todos los niveles: la
insignia no garantiza la calidad futura. No viajan correos privados,
documentos, numeros de identidad, observaciones administrativas ni claves de
almacenamiento.

Las tres superficies publicas llevan ademas `reputacionPrestador`, el agregado
real del prestador que publica —no del servicio concreto—: no existe una
reputacion por servicio, asi que todas las tarjetas de una misma persona
muestran la misma cifra. Es el mismo objeto que se describe en «Calificaciones y
reputacion»: promedio, cantidad y desglose por estrellas, sin comentarios ni
identidades de quienes calificaron; los comentarios publicados tienen su propia ruta. `promedio` es `null` mientras no haya
ninguna calificacion; **no se envia `0.0`**. El listado resuelve los agregados
de todos sus prestadores con una sola consulta agrupada.

El perfil publico (solo `GET /api/prestadores/{id}`) lleva ademas
`trabajosCompletados`, un entero mayor o igual que cero: las solicitudes en
`COMPLETADA` en las que esa persona fue el prestador. No cuenta lo que contrato
como cliente ni depende de los servicios visibles, del portafolio o de las
calificaciones. Solo viaja la cifra, sin clientes ni solicitudes.

`contactos`, también exclusivo del perfil publico, es `null` si el prestador los
reserva para quien contrate y una lista —quiza vacia— si eligio `SIEMPRE`. Ni el
listado, ni el detalle de un servicio, ni los guardados lo llevan. Cambiar la
preferencia a `TRAS_CONTRATAR` lo devuelve a `null` en la siguiente lectura.
Preferencia, cuenta, verificacion y medios se leen en una sola consulta: una
lectura que ya estaba en curso tampoco entrega medios posteriores al cambio.

`admiteContratacion` avisa si hoy se podria solicitar. Es falso cuando el
prestador no esta disponible. Solicitar vive en `/api/solicitudes`; este campo
no revela contactos.

`GET /api/catalogos/departamentos` y `GET /api/catalogos/categorias` son
publicos para alimentar los filtros. El catalogo de servicios son 11 categorias
y 61 subcategorias, con «Otros» al final de cada lista.

## Guardados

Dos listas privadas e independientes: servicios y prestadores (#119). La cuenta
sale siempre de la sesion; ninguna ruta admite indicar otra. Exigen sesion plena
con cualquier estado de cuenta que permita operar, incluida
`RESTRINGIDA_TEMPORAL`: guardar es una preferencia propia, sin efecto sobre
terceros. Sin sesion responden 401. Las mutaciones llevan token CSRF. Las
respuestas salen con `Cache-Control: no-store`, y ninguna superficie publica
incluye datos de guardados.

`PUT` y `DELETE` responden 204 sin cuerpo y repetirlos no cambia nada. `PUT`
solo admite lo que el descubrimiento publico muestra en ese momento; en otro caso
responde 404 `RECURSO_NO_ENCONTRADO`, igual que un identificador inexistente.
`DELETE` responde 204 aunque no estuviera guardado.

La cookie de sesion es de todo el navegador: en otra pestaña pudo entrar otra
cuenta. Por eso las cinco operaciones exigen la cabecera `X-Moica-Cuenta` con el
`idUsuario` para el que el cliente cree actuar. Si no es el de la sesion
responden 409 `CUENTA_CAMBIADA` sin leer ni cambiar nada; sin la cabecera,
400 `SOLICITUD_INVALIDA`. La cabecera nunca elige la cuenta ni concede nada:
solo puede impedir. Ante el 409 el cliente vuelve a consultar la sesion y
descarta lo que tenia de la cuenta anterior.

`GET /api/guardados`, del mas reciente al mas antiguo:

```json
{
  "servicios": [{ "idServicioPublicado": 10, "servicio": null }],
  "prestadores": [{ "idPrestador": 1, "prestador": { "nombrePublico": "..." } }]
}
```

`servicio` es la tarjeta publica de `GET /api/servicios` y `prestador` los datos
publicos de `GET /api/prestadores/{id}`. Cuando el elemento deja de ser visible
viaja `null`: se conserva el identificador para poder quitarlo y no se entrega
ningun dato. Un prestador `NO_DISPONIBLE` sigue visible, con su
`disponibilidad`; sus servicios no. Guardar no sigue, no avisa ni crea
colecciones (#134).

## Solicitudes de servicio

El ciclo de contratacion opera sobre la sesion. Las acciones son explicitas
—ofertar, aceptar una oferta, rechazar, cancelar, completar— y no un cambio generico de estado. No
hay `DELETE`. El chat, la revelacion de contactos, las calificaciones y los
reportes cuelgan de la solicitud, pero cada uno en su propia superficie
autorizada: ver «Chat y contactos de una solicitud», «Calificaciones y
reputacion» y «Reportes y casos de moderacion».

### Quien puede que

Solo el cliente solicitante y el prestador destinatario leen una solicitud, su
ubicacion escrita y su historial. Un tercero recibe 404 `RECURSO_NO_ENCONTRADO`,
igual que en el resto de recursos propios.

Una cuenta `RESTRINGIDA_TEMPORAL` consulta sus bandejas, el detalle y cancela
un compromiso existente. Enviar, negociar, contratar, rechazar y completar
exigen cuenta `ACTIVA`: una restringida no puede ejecutar ninguna de esas acciones.
Una cuenta suspendida no ejecuta acciones autenticadas de negocio: la cadena
responde 403 `ACCESO_DENEGADO`.

### Crear

`POST /api/solicitudes` exige sesion plena y cuenta `ACTIVA`. En la misma
transaccion nace `PENDIENTE` y el cambio inicial del historial
(`estadoAnterior` nulo, actor = cliente). Las pendientes no expiran.

El cuerpo `SolicitudDeContratacion`:

| Campo | Obligatorio | Limite |
|---|---|---|
| `idServicioPublicado` | Si | Identificador existente |
| `descripcionNecesidad` | Si | Texto, maximo 3000 caracteres de aplicacion |
| `idMunicipio` | Si | Municipio de un departamento habilitado |
| `indicacionUbicacion` | Si | Texto, maximo 2000 caracteres de aplicacion |
| `fechaPreferida` | No | `DATE` (`YYYY-MM-DD`). No se exige que sea futura |
| `precioVisto` | Si | El precio publicado que la persona tenia delante: `precioReferencia`, `moneda`, `modalidadPrecio`, `unidadPrecio`, `unidadPersonalizada` y `precioNegociable`, tal como los entrega `GET /api/servicios/{id}` |

`precioVisto` se compara con el publicado en ese instante. Cualquier diferencia
—centavos, moneda, modalidad, unidad o preferencia— responde 409
`PRECIO_CAMBIADO` y no crea nada. `800` y `800.00` son el mismo importe. Lo que
se guarda es el precio publicado, no el texto recibido.

Si el prestador edita o desactiva el servicio a la vez, una operacion espera a la
otra. Si termina antes la edicion, crear responde 409; si termina antes la
solicitud, conserva el precio visto y el detalle muestra ambos.

Rechazos al crear:

| Situacion | HTTP | Codigo |
|---|---|---|
| Sin sesion | 401 | `NO_AUTENTICADO` |
| Cuenta restringida | 403 | `CUENTA_RESTRINGIDA` |
| Servicio inexistente | 404 | `RECURSO_NO_ENCONTRADO` |
| Servicio propio | 409 | `SERVICIO_PROPIO` |
| Servicio `INACTIVO` | 409 | `SERVICIO_INACTIVO` |
| Perfil sin verificacion basica | 409 | `VERIFICACION_BASICA_REQUERIDA` |
| Prestador no disponible o cuenta no operativa | 409 | `PRESTADOR_NO_DISPONIBLE` |
| Municipio de un departamento no habilitado | 400 | `MUNICIPIO_NO_DISPONIBLE` |
| El precio publicado ya no es `precioVisto` | 409 | `PRECIO_CAMBIADO` |
| Descripcion o ubicacion vacias, o `precioVisto` ausente | 400 | `VALIDACION` |

No se impide enviar varias solicitudes historicas al mismo servicio.

### Transiciones

| Estado actual | Accion | Actor | Resultado | Motivo |
|---|---|---|---|---|
| `PENDIENTE` | Aceptar la última oferta | Quien no la propuso; ambas cuentas `ACTIVA` y verificación básica vigente | `ACEPTADA` | No |
| `PENDIENTE` | Rechazar | Prestador destinatario con cuenta `ACTIVA` | `RECHAZADA` | No |
| `PENDIENTE` | Cancelar | Cliente solicitante | `CANCELADA` | No |
| `PENDIENTE` | Revocar la básica del prestador | Moica, dentro de la revocación | `CANCELADA` | Pérdida de la verificación básica |
| `ACEPTADA` | Cancelar | Cualquiera de los dos | `CANCELADA` | Obligatorio |
| `ACEPTADA` | Completar | Prestador destinatario con cuenta `ACTIVA`, sobre el acuerdo que vio | `COMPLETADA` | No |

`RECHAZADA`, `CANCELADA` y `COMPLETADA` son definitivos. No se reabren.

Cada transicion ocurre en una transaccion, bloquea la fila, actualiza
`estadoActual` y escribe `CambioEstadoSolicitud` con el mismo instante. El
estado vigente coincide siempre con el ultimo cambio del historial. Dos
acciones simultaneas no dejan transiciones incompatibles.

Cancelar una `ACEPTADA` sin motivo o con motivo en blanco responde 400
`MOTIVO_OBLIGATORIO`. El tope del motivo es 2000 caracteres. Un actor o un
estado incorrectos responden 409 `TRANSICION_NO_PERMITIDA`. Una cuenta
restringida que intenta enviar, negociar, contratar, rechazar o completar responde 403
`CUENTA_RESTRINGIDA` y no escribe historial.

`POST /completado` recibe lo que el prestador tenia delante:

```json
{ "acuerdoVisto": 1, "cambioADescartar": 2 }
```

`acuerdoVisto` es el numero del acuerdo que cierra; se omite solo si la solicitud no
tiene ninguno. `cambioADescartar` es la revision del cambio pendiente que confirmo
descartar. Si el acuerdo ya es otro responde 409 `ACUERDO_DESACTUALIZADO`, y si hay
un cambio pendiente que no confirmo, 409 `CAMBIO_PENDIENTE`. En los dos casos la
solicitud sigue abierta. Completar o cancelar deja `DESCARTADO` el cambio que
siguiera pendiente, en la misma transaccion.

Crear, contratar y revocar bloquean primero el perfil. Si la contratación gana,
la solicitud sigue contratada. Si la creación gana, la revocación incluye la
nueva pendiente. Si gana la revocación, crear responde 409
`VERIFICACION_BASICA_REQUERIDA`. Tras la cancelación automática, los intentos
de negociar, contratar, rechazar o cancelar responden 409
`TRANSICION_NO_PERMITIDA` y no añaden historial.

Contratar no revela correos ni contactos en este cuerpo: habilita el hilo y la
revelacion de contactos, que viven en su propia superficie autorizada.

### Ofertas y contratacion

Negociar no cambia `estadoActual`: `PENDIENTE` es una solicitud sin contratar.
Todas las acciones de esta seccion responden 200 con el detalle actualizado.

`POST /api/solicitudes/{id}/oferta` con el cuerpo `OfertaAProponer`:

| Campo | Obligatorio | Limite |
|---|---|---|
| `revisionVista` | Si | La revision que la persona tenia delante; `0` si no habia oferta |
| `importe` | Si | Mayor que cero, hasta 9999999999.99. En córdobas |
| `unidadPrecio` | Si | `TRABAJO`, `HORA`, `DIA`, `UNIDAD`, `METRO_CUADRADO` u `OTRA` |
| `unidadPersonalizada` | Solo con `OTRA` | 30 caracteres, distinta de las unidades de la lista |
| `cantidad` | No | Mayor que cero, hasta 99999999.99. No se admite con `TRABAJO` |
| `alcance` | Si | 3000 caracteres |
| `fechaServicio` | Si | Instante futuro con desfase. Se guarda con precision de minutos |

La respuesta y el detalle llevan `oferta`: esos datos mas `revision`, `idAutor`,
`estado` (`VIGENTE`, `RECHAZADA`, `ACEPTADA`), `total`, `fechaPropuesta` y
`fechaRespuesta`. `total` es el importe con `TRABAJO`, importe por cantidad con
otra unidad, y `null` si es una tarifa sin cantidad. Solo existe la ultima
revision: las anteriores no se consultan.

`total` viaja como texto decimal (`"12345678899987654.32"`), en `oferta` y en
`acuerdo`: importe por cantidad puede tener mas cifras de las que conserva un
numero de JavaScript. `importe` y `cantidad` siguen siendo numeros.

Dos ofertas son la misma si no se leeria diferencia entre ellas. Un centavo, un
minuto o una letra cuentan. No cuentan los caracteres que no se ven (como
`U+200B`), los espacios repetidos ni la forma de codificar una tilde. El alcance
se guarda como se escribio, y uno sin nada visible se rechaza como vacio.

`/oferta/rechazo` y `/aceptacion` reciben `{ "revision": n }`, la que la persona
vio. Aceptar cambia el estado a `ACEPTADA`, escribe el historial e inserta el
acuerdo 1 en una sola transaccion. `acuerdo` lleva las condiciones aceptadas,
`numero`, las dos partes, `idAutor`, `idAceptante`, `revisionAceptada`,
`nombreServicio` y los instantes de propuesta y aceptacion. Es `null` sin contratar y en
las contratadas antes de `V45`.

| Situacion | HTTP | Codigo |
|---|---|---|
| Solicitud inexistente o ajena | 404 | `RECURSO_NO_ENCONTRADO` |
| Solicitud que ya no esta `PENDIENTE` | 409 | `TRANSICION_NO_PERMITIDA` |
| El cliente oferta primero, o se responde sin que haya oferta | 409 | `SIN_OFERTA` |
| La revision enviada no es la ultima | 409 | `OFERTA_DESACTUALIZADA` |
| Aceptar o rechazar la oferta propia | 409 | `OFERTA_PROPIA` |
| Aceptar una oferta rechazada o con el horario ya pasado | 409 | `OFERTA_NO_VIGENTE` |
| Proponer las condiciones de la ultima oferta, o una diferencia que no se ve | 409 | `OFERTA_SIN_CAMBIOS` |
| Cambiar la oferta propia antes de la espera configurada | 429 | `OFERTAS_MUY_SEGUIDAS` |
| Contratar sin la básica vigente del prestador | 409 | `VERIFICACION_BASICA_REQUERIDA` |
| Contratar cuando la otra cuenta no esta `ACTIVA` | 409 | `CONTRAPARTE_NO_DISPONIBLE` |
| Cuenta propia restringida | 403 | `CUENTA_RESTRINGIDA` |

**Reintentos.** Repetir la misma oferta con la misma `revisionVista`, el mismo
rechazo o la misma aceptacion devuelve el detalle sin crear nada. Si se perdio
la respuesta, basta con volver a enviar. Dos aceptaciones simultaneas dejan un
solo acuerdo; entre una oferta nueva y una aceptacion simultaneas gana la
primera en bloquear la solicitud y la otra responde 409.

### Cambios sobre un acuerdo

Se llaman `ajuste` en la API y «cambio» en pantalla. Solo existen mientras la
solicitud esta `ACEPTADA`, no cambian `estadoActual` y no exigen verificacion
basica. Todas las acciones responden 200 con el detalle actualizado.

`POST /api/solicitudes/{id}/ajuste` con el cuerpo `AjusteAProponer`. Solo viaja lo
que cambia; lo que falta o llega `null` queda como esta acordado:

| Campo | Obligatorio | Limite |
|---|---|---|
| `acuerdoVisto` | Si | El `numero` del acuerdo que la persona tenia delante |
| `revisionVista` | Si | La ultima propuesta que tenia delante; `0` si no habia |
| `precio` | No | `importe`, `unidadPrecio`, `unidadPersonalizada` y `cantidad`, con los limites de una oferta |
| `fechaServicio` | No | Instante futuro con desfase. Si no viaja, se conserva el horario aunque ya haya pasado |
| `alcance` | No | 3000 caracteres |
| `motivo` | Si | 500 caracteres |

La respuesta, el detalle y las bandejas llevan `ajuste`: las condiciones completas
que quedarian, `revision`, `idAutor`, `estado` (`VIGENTE`, `ACEPTADO`, `RECHAZADO`,
`RETIRADO`, `DESCARTADO`), `motivo`, `total`, `fechaPropuesta` y `fechaRespuesta`.
Solo existe la ultima revision.

`/ajuste/aceptacion`, `/ajuste/rechazo` y `/ajuste/retiro` reciben
`{ "revision": n }`, la que la persona vio. Aceptar inserta el acuerdo siguiente con
las condiciones y el motivo de esa revision; los anteriores no se tocan. `acuerdo` es
siempre el ultimo aceptado, y el detalle agrega `acuerdosAnteriores`, del primero al
penultimo. Cada acuerdo lleva `motivo` (`null` en el 1), `nombreCliente` y
`nombrePrestador`: como se llamaban al aceptarlo, o `null` en los anteriores a `V47`.

| Situacion | HTTP | Codigo |
|---|---|---|
| Solicitud inexistente o ajena | 404 | `RECURSO_NO_ENCONTRADO` |
| Solicitud que no esta `ACEPTADA` | 409 | `TRANSICION_NO_PERMITIDA` |
| Contratada antes de que se guardaran los acuerdos | 409 | `SIN_ACUERDO_REGISTRADO` |
| `acuerdoVisto` ya no es el vigente | 409 | `ACUERDO_DESACTUALIZADO` |
| La revision enviada no es la ultima | 409 | `CAMBIO_DESACTUALIZADO` |
| No cambia nada, repite lo que rechazaron o lo que ya propuso la otra parte | 409 | `CAMBIO_SIN_DIFERENCIAS` |
| Volver a proponer antes de la espera configurada, tambien tras retirar | 429 | `CAMBIOS_MUY_SEGUIDOS` |
| Responder sin que haya un cambio | 409 | `SIN_CAMBIO` |
| Aceptar o rechazar el cambio propio | 409 | `CAMBIO_PROPIO` |
| Retirar el cambio de la otra parte | 409 | `CAMBIO_AJENO` |
| El cambio ya se respondio, o su horario nuevo ya paso | 409 | `CAMBIO_NO_VIGENTE` |
| Aceptar cuando la otra cuenta no esta `ACTIVA` | 409 | `CONTRAPARTE_NO_DISPONIBLE` |
| Cuenta propia restringida | 403 | `CUENTA_RESTRINGIDA` |

**Reintentos.** Repetir la misma propuesta o la misma respuesta devuelve el detalle
sin crear nada. Proponer, responder, cancelar y completar bloquean la solicitud: la
segunda accion decide sobre lo que dejo la primera.

### Constancia

`POST /api/solicitudes/{id}/constancias`, sin cuerpo y con token CSRF, responde 201
`application/pdf` con `Content-Disposition: attachment` y el nombre
`constancia-moica-solicitud-{id}-acuerdo-{numero}.pdf`. Se arma con el ultimo acuerdo
y el estado de ese momento. El archivo no se guarda, pero si queda registrado que se
emitio: su codigo, su fecha y el estado impreso. Por eso no es un `GET`.

Cada llamada es otra emision, con otro codigo. El codigo se registra cuando el
documento ya esta hecho: si dibujarlo falla, no existe.

No lleva la direccion, los contactos, el motivo de una cancelacion ni las
propuestas sin aceptar.

| Situacion | HTTP | Codigo |
|---|---|---|
| Solicitud inexistente o ajena | 404 | `RECURSO_NO_ENCONTRADO` |
| Sin contratar, o contratada antes de `V45` | 409 | `SIN_ACUERDO_REGISTRADO` |
| Entorno sin `MOICA_URL_PUBLICA` | 503 | `CONSTANCIA_NO_DISPONIBLE` |

El QR abre `{MOICA_URL_PUBLICA}/verificar/{codigo}`. Esa direccion queda impresa:
la ruta y el dominio no se pueden cambiar sin invalidar lo ya emitido.

`GET /api/constancias/{codigo}` no pide sesion y responde lo mismo a cualquiera:

```json
{
  "codigo": "MOI-7K4Q-9XPD-2M3T",
  "fechaEmision": "2027-01-18T21:05:00Z",
  "fechaAcuerdo": "2027-01-16T16:52:00Z",
  "hayUnoPosterior": false
}
```

Acepta el codigo sin guiones, sin `MOI` y en minusculas. Tiene doce caracteres
aleatorios de un alfabeto de 30, asi que no se deduce de otro. Un codigo que Moica
nunca entrego recibe 404 `CODIGO_DESCONOCIDO`, aunque el acuerdo exista. Reconocerlo
no acredita que la copia este intacta, ni el pago, ni que el servicio se hiciera.

`GET /api/constancias/{codigo}/acuerdo` devuelve `idSolicitudServicio`,
`estadoAlEmitir` y `acuerdo`: el estado y el acuerdo que quedaron impresos, aunque
despues hayan cambiado. Quien no participa recibe 404
`CODIGO_DESCONOCIDO`, igual que con un codigo inexistente.

### Conversar antes de contratar

`POST /api/solicitudes/{id}/contacto`, sin cuerpo, deja una peticion en
`peticionContacto`: `idPeticionContacto`, `idSolicitante`, `estado`
(`PENDIENTE`, `AUTORIZADA`, `RECHAZADA`), `fechaPeticion` y `fechaRespuesta`. La otra
persona responde **esa** peticion por su identificador. Autorizarla habilita el
hilo; no contrata ni revela contactos. Rechazarla no toca la oferta.

`puedePedirContacto` dice si la sesion puede pedirlo ahora. Tras un rechazo:

- Quien lo pidio espera a que **la otra persona** presente una oferta o contraoferta
  posterior al rechazo. Sus propias revisiones no cuentan, ni antes ni despues, y
  tampoco le quitan el permiso que la otra persona ya le devolvio.
- Quien rechazo conserva la iniciativa: puede pedirlo cuando quiera.
- Si no habia oferta, vale la primera que presente la otra persona. Rechazar la
  oferta no es presentar una.
- Otro rechazo vuelve a cerrar hasta la siguiente oferta de la otra persona.
- Contratar abre el hilo sin peticion ni autorizacion, aunque se hubiera rechazado.

La regla se comprueba en el servidor con la solicitud bloqueada: una oferta y un
rechazo simultaneos se ordenan, y solo cuenta la oferta confirmada despues.

| Situacion | HTTP | Codigo |
|---|---|---|
| Insistir tras un rechazo sin una oferta nueva de la otra persona | 409 | `CONTACTO_RECHAZADO` |
| Pedirlo cuando la otra parte ya lo pidio | 409 | `PETICION_POR_RESPONDER` |
| Responder la peticion propia | 409 | `PETICION_PROPIA` |
| Cambiar una respuesta ya dada | 409 | `PETICION_YA_RESPONDIDA` |
| Peticion inexistente en esa solicitud | 404 | `RECURSO_NO_ENCONTRADO` |

### Lectura

`GET /api/solicitudes/enviadas` y `GET /api/solicitudes/recibidas` ordenan de
la mas reciente a la mas antigua. Cada fila lleva `oferta` (o `null`), para comparar
prestadores sin abrir cada solicitud; `acuerdo` y `ajuste` (o `null`), para marcar
un cambio por responder; y `tieneChat`, que decide si aparece en Mensajes.

El detalle agrega `precioVisto` (`null` si no se registro, en las anteriores a
`V44`), `precioVigente` y `precioCambio`, que solo es verdadero si ambos se
conocen y difieren; `oferta`, `acuerdo`, `acuerdosAnteriores`, `ajuste`, `peticionContacto`,
`puedePedirContacto`, `tieneChat` y `admiteMensajes`. También incluye el historial
cronologico. En los cambios manuales `porRevocacionBasica` es `false` y se
conservan `idActor` y `nombreActor`. En la cancelación automática ambas partes
ven «Solicitud cancelada por Moica». Ejemplo de la entrada que reciben en
`GET /api/solicitudes/{id}` y en el mismo detalle usado por moderación

```json
{
  "idCambioEstadoSolicitud": 42,
  "estadoAnterior": "PENDIENTE",
  "estadoNuevo": "CANCELADA",
  "porRevocacionBasica": true,
  "idActor": null,
  "nombreActor": null,
  "motivo": "El prestador dejó de tener la verificación básica.",
  "fechaCambio": "2026-12-18T18:00:00Z"
}
```

Ningun cuerpo lleva `correoElectronico`, contactos externos,
documentos, hashes, secretos TOTP ni claves de almacenamiento.

Contratar habilita el hilo de mensajes y la revelacion de contactos, pero ninguno
de los dos viaja en estos cuerpos: viven en su propia superficie autorizada, la
de la seccion siguiente.

### Puntos de integracion

- **Cierre y discrepancias (#146).** El cierre se confirma sobre el `numero` del
  acuerdo que la persona vio, igual que `acuerdoVisto` en `/completado`. La constancia
  tiene reservado el lugar para sus declaraciones y hoy no imprime nada ahi. Los instantes disponibles son `fechaServicio`,
  `fechaPropuesta` y `fechaAceptacion` del acuerdo, y el historial de la solicitud.
  Un reporte de conducta admite un caso por persona y solicitud, tambien antes de
  contratar. Una discrepancia sobre el trabajo debe registrarse aparte de ese cupo:
  quien ya reporto no puede quedarse sin esa via.
- **Avisos (#122).** Los hechos que podrian avisarse son oferta nueva, oferta
  rechazada, contacto pedido, autorizado o rechazado, contratacion, y cambio de un
  acuerdo propuesto, aceptado, rechazado, retirado o descartado. Hoy no se
  emite ninguno: cada parte los ve al consultar la solicitud.

## Chat y contactos de una solicitud

El hilo es la solicitud: no hay recurso `conversacion` ni identificador de hilo.
Cada mensaje cuelga de `/api/solicitudes/{id}`, y el estado del chat se deriva
de esa solicitud. Solo hay leer y escribir: **no existe `PUT`,
`PATCH` ni `DELETE`** de un mensaje. Tampoco imagenes, audios, archivos,
reacciones ni confirmaciones de lectura.

La actualizacion es por **short polling** desde el navegador —cinco segundos el
hilo, veinte el detalle—. El MVP no usa WebSockets.

### Cuando existe el hilo

El estado vigente no basta para saberlo. Lo que decide es si la solicitud **se
contrato alguna vez** o si **la contraparte autorizo conversar**. La interfaz no lo
deduce: usa `tieneChat` y `admiteMensajes` del detalle. Contratar conserva el hilo
que ya existiera. Los contactos externos dependen solo de haber contratado.

| Estado de la solicitud | Leer el hilo | Enviar | Contactos externos |
|---|---|---|---|
| `PENDIENTE` sin autorizar | 409 `CHAT_NO_HABILITADO` | 409 `CHAT_NO_HABILITADO` | 409 `CONTACTOS_NO_REVELADOS` |
| `PENDIENTE` con contacto autorizado | Los dos participantes | Los dos, con cuenta `ACTIVA` | 409 `CONTACTOS_NO_REVELADOS` |
| `ACEPTADA` | Los dos participantes | Los dos, con cuenta `ACTIVA` | Solo el cliente participante |
| Cerrada sin contratar ni autorizar | 409 `CHAT_NO_HABILITADO` | 409 `CHAT_NO_HABILITADO` | 409 `CONTACTOS_NO_REVELADOS` |
| Cerrada sin contratar, con contacto autorizado | Los dos, solo lectura | 409 `CHAT_SOLO_LECTURA` | 409 `CONTACTOS_NO_REVELADOS` |
| `CANCELADA` tras `ACEPTADA` | Los dos, solo lectura | 409 `CHAT_SOLO_LECTURA` | Sigue revelado al cliente |
| `COMPLETADA` | Los dos, solo lectura | 409 `CHAT_SOLO_LECTURA` | Sigue revelado al cliente |

Cancelar o completar **no vuelve a ocultar** los contactos: el compromiso
existio. Y ni la disponibilidad del prestador ni una revocacion posterior de su
verificacion cierran el hilo de una contratada; eso dejaria un compromiso sin
forma de coordinarse.

### Quien puede que

Un tercero recibe **404 `RECURSO_NO_ENCONTRADO`** en las tres rutas, igual que
en el resto de recursos propios: no puede confirmar que el hilo, los mensajes o
los contactos existan.

En `/contactos` el **prestador tambien recibe 404**. La revelacion es un recurso
del cliente; el prestador administra sus propios medios en
`GET /api/prestador/contactos`. Asi esa ruta responde 200 a una sola persona.

Una cuenta `RESTRINGIDA_TEMPORAL` **lee** el hilo y conserva la revelacion, pero
al enviar recibe 403 `CUENTA_RESTRINGIDA`. Una cuenta suspendida no llega:
la cadena responde 403 `ACCESO_DENEGADO`.

### Enviar un mensaje

`POST /api/solicitudes/{id}/mensajes` con el cuerpo `MensajeAEnviar`:

| Campo | Obligatorio | Limite |
|---|---|---|
| `contenido` | Si | Texto, maximo 2000 caracteres de aplicacion |

El diccionario modela `contenido` como `TEXT` sin maximo; los 2000 caracteres
son un limite de la aplicacion, como en el resto de textos libres de Moica. El
contenido se recorta antes de validarlo, de modo que un mensaje de espacios
queda vacio y responde 400 `VALIDACION`. La base lo respalda con
`ck_mensaje_solicitud_contenido`.

**El remitente sale siempre de la sesion.** El cuerpo no lo lleva y un
`idRemitente` enviado por el navegador se ignora: escribir en nombre de otra
persona no es una peticion que se pueda formular.

La respuesta es 201 con el mensaje creado: identificador, solicitud, remitente,
`nombreRemitente` —el `nombreCompleto` de la cuenta, el mismo que ya viaja como
`nombreActor` en el historial—, contenido e instante. Nunca correo, estado de cuenta ni datos administrativos.

El envio **bloquea la fila de la solicitud** antes de comprobar su estado y no
la suelta hasta confirmar. Por eso solo hay dos desenlaces posibles cuando
alguien escribe justo mientras la solicitud se cierra: o el mensaje queda
confirmado antes de la transicion, o la transicion gana y el envio responde 409.
Nunca aparece un mensaje con instante posterior al cierre.

### Leer el hilo

`GET /api/solicitudes/{id}/mensajes` devuelve la lista completa ordenada por
`fechaEnvio` y, a igualdad de instante, por `idMensajeSolicitud`: el orden es
estable entre dos lecturas.

### Contactos revelados

`GET /api/solicitudes/{id}/contactos` devuelve las entradas libres que el
prestador configuro como `MedioContactoPrestador`, en su orden de
visualizacion. **Una lista vacia es una respuesta legitima:** significa que el
prestador no publico ningun contacto, no que falte permiso.

Solo se revelan esas entradas. Nunca el correo de la cuenta ni ningun dato
tomado de la autenticacion. Aparte de esta ruta, solo los lleva el perfil publico
de quien eligio `SIEMPRE`; el listado, el detalle de un servicio, los guardados,
las bandejas y el detalle de la solicitud siguen sin llevarlos.

## Calificaciones y reputacion

Cuando el prestador marca la solicitud como `COMPLETADA`, cada participante
puede calificar **una sola vez** a la contraparte. La calificacion cuelga de la
solicitud, igual que el hilo de mensajes: no existe una ruta para calificar a
una persona cualquiera. La puntuacion y el texto **no se editan ni se borran**: no hay
`PATCH` ni `DELETE`, y el unico `PUT` cambia quien puede leer el comentario.

No hay recurso `reputacion` ni tabla que la almacene. El promedio, la cantidad y
el desglose se calculan desde las calificaciones cada vez que se piden, y se
mantienen **separados por rol**: la reputacion como cliente y como prestador son
cifras distintas de la misma persona y nunca se suman.

### Cuando se puede calificar

| Estado de la solicitud | Consultar el estado | Calificar |
|---|---|---|
| `PENDIENTE` | Los dos participantes | 409 `SOLICITUD_NO_COMPLETADA` |
| `ACEPTADA` | Los dos participantes | 409 `SOLICITUD_NO_COMPLETADA` |
| `RECHAZADA` | Los dos participantes | 409 `SOLICITUD_NO_COMPLETADA` |
| `CANCELADA` | Los dos participantes | 409 `SOLICITUD_NO_COMPLETADA` |
| `COMPLETADA` | Los dos participantes | Los dos, con cuenta `ACTIVA`, una vez cada uno |

`COMPLETADA` es definitivo, asi que una vez alcanzado la ventana no se cierra:
no hay plazo para calificar. **Calificar es opcional y no calificar no
penaliza**: no baja ningun promedio, no genera aviso y no tiene efecto alguno.

### Quien puede que

Un tercero recibe **404 `RECURSO_NO_ENCONTRADO`** en las tres rutas, igual que
en el resto de recursos propios: no puede confirmar que la solicitud exista.

En `/reputacion-del-cliente` el **cliente tambien recibe 404**. La reputacion
como cliente se publica a una sola persona, el prestador destinatario, y solo
desde una solicitud en la que participa. Los perfiles de cliente no son
publicos y este incremento no los convierte en tales.

Una cuenta `RESTRINGIDA_TEMPORAL` **consulta** su estado y la calificacion que
ya hubiera emitido, pero al calificar recibe 403 `CUENTA_RESTRINGIDA`. Una
cuenta suspendida no llega: la cadena responde 403 `ACCESO_DENEGADO`.

### Registrar una calificacion

`POST /api/solicitudes/{id}/calificacion` con el cuerpo `CalificacionAEmitir`:

| Campo | Obligatorio | Limite |
|---|---|---|
| `puntuacion` | Si | Entero de 1 a 5 |
| `comentario` | No | Texto, maximo 2000 caracteres de aplicacion |
| `visibilidad` | No | `PRIVADO`, `PUBLICO_ANONIMO` o `PUBLICO_CON_NOMBRE`; ausente o `null` es `PRIVADO` |

El diccionario modela `comentario` como `TEXT` sin maximo; los 2000 caracteres
son un limite de la aplicacion, como en el resto de textos libres de Moica. El
comentario se recorta antes de validarlo y, si queda vacio, **se guarda como
`null`**: un comentario de espacios no es un comentario.

**El calificado y su rol salen siempre de la solicitud.** El cuerpo no los
lleva, y un `idCalificado`, un `idCalificador` o un `rolCalificado` enviados por
el navegador se ignoran. El cliente califica al propietario del servicio como
`PRESTADOR` y el prestador califica al cliente como `CLIENTE`; calificarse a si
misma no es una peticion formulable —una solicitud sobre un servicio propio ya
se rechaza al crearse— y `ck_calificacion_usuario_participantes` lo respalda en
la base.

La cabecera `X-Moica-Cuenta` (ver «Guardados») es obligatoria para publicar, con nombre o
anonimo. Solo se puede omitir si el comentario queda privado: un cliente anterior no
envia ninguna de las dos cosas y sigue pudiendo calificar. Si llega, siempre se comprueba.

La respuesta es 201 con la calificacion creada: identificador, solicitud, las
dos personas por identificador, rol, puntuacion, comentario, instante,
`visibilidad`, `revisionVisibilidad` y `retiradoPorModeracion`. Solo la recibe quien
la escribio.

Rechazos al calificar:

| Situacion | HTTP | Codigo |
|---|---|---|
| Sin sesion | 401 | `NO_AUTENTICADO` |
| Cuenta suspendida | 403 | `ACCESO_DENEGADO` |
| Cuenta restringida | 403 | `CUENTA_RESTRINGIDA` |
| Solicitud inexistente o ajena | 404 | `RECURSO_NO_ENCONTRADO` |
| Solicitud que no esta `COMPLETADA` | 409 | `SOLICITUD_NO_COMPLETADA` |
| Esta persona ya califico esa solicitud | 409 | `CALIFICACION_DUPLICADA` |
| Puntuacion ausente o fuera de 1 a 5 | 400 | `VALIDACION` |
| Comentario que supera los 2000 caracteres | 400 | `VALIDACION` |
| Publicar sin comentario o sobre un cliente | 400 | `VALIDACION`, campo `visibilidad` |
| `visibilidad` desconocida o numerica | 400 | `SOLICITUD_INVALIDA` |
| Publicar sin `X-Moica-Cuenta`, o una que no es un numero | 400 | `SOLICITUD_INVALIDA` |
| `X-Moica-Cuenta` de otra cuenta | 409 | `CUENTA_CAMBIADA` |

La unicidad vive tambien en PostgreSQL, en
`uq_calificacion_usuario_solicitud_calificador`. La comprobacion previa cubre el
caso normal; la restriccion decide la carrera entre dos envios simultaneos, de
modo que el perdedor recibe 409 y no 500. Una solicitud admite como maximo dos
calificaciones, una de cada participante, y
`uq_calificacion_usuario_solicitud_calificado` lo respalda.

### Consultar el estado

`GET /api/solicitudes/{id}/calificacion` responde en cualquier estado de la
solicitud, para que la interfaz no tenga que deducir la regla:

| Campo | Que dice |
|---|---|
| `solicitudCompletada` | Si la solicitud llego a `COMPLETADA` |
| `idCalificado`, `nombreCalificado` | A quien califica esta sesion |
| `rolCalificado` | `CLIENTE` o `PRESTADOR`, derivado de la solicitud |
| `puedeCalificar` | Solicitud completada, sin calificacion previa y cuenta `ACTIVA` |
| `calificacionEmitida` | Lo que esta sesion ya califico, o `null` |

`nombreCalificado` es el mismo nombre que ya viaja en el detalle de la
solicitud: `nombrePublico` del perfil para el prestador y `nombreCompleto` para
el cliente. No se publican correos, contactos ni datos administrativos.

### Quien puede leer el comentario

`PUT /api/solicitudes/{id}/calificacion/visibilidad` con
`{ "visibilidad": "PUBLICO_ANONIMO", "revision": 0 }` cambia la eleccion de quien
escribio el comentario y devuelve su calificacion. `revision` es la
`revisionVisibilidad` que la persona tenia a la vista; volver a `PRIVADO` no la
exige. La cabecera `X-Moica-Cuenta` es obligatoria.

| Situacion | HTTP | Codigo |
|---|---|---|
| Falta la cabecera `X-Moica-Cuenta` | 400 | `SOLICITUD_INVALIDA` |
| La sesion es de otra cuenta | 409 | `CUENTA_CAMBIADA` |
| Falta `visibilidad`, o `revision` al publicar | 400 | `VALIDACION` |
| Publicar sin comentario o sobre un cliente | 400 | `VALIDACION`, campo `visibilidad` |
| Publicar con la cuenta restringida | 403 | `CUENTA_RESTRINGIDA` |
| Solicitud ajena, inexistente o sin calificacion propia | 404 | `RECURSO_NO_ENCONTRADO` |
| Publicar cuando la eleccion ya cambio desde esa revision | 409 | `VISIBILIDAD_DESACTUALIZADA` |

Repetir la eleccion vigente responde 200 sin subir la revision, asi que un reintento
no falla ni duplica. Un «publicar» atrasado no deshace un «volver a privado»; al reves
si, porque ante la duda gana lo privado. Volver a `PRIVADO` se permite tambien con la
cuenta restringida.

Las calificaciones anteriores a `V53` son `PRIVADO` con `revisionVisibilidad` 0. Un
cliente antiguo, que no envia `visibilidad`, sigue funcionando y no publica nada.

### Comentarios publicados

`GET /api/prestadores/{id}/comentarios?pagina=0` responde
`{ "comentarios": [...], "hayMas": false }`, con diez por pagina. Cada uno lleva:

| Campo | Que dice |
|---|---|
| `referencia` | UUID aleatorio, lo unico que lo identifica fuera. Vale solo mientras dure esa publicacion |
| `puntuacion`, `comentario` | Las estrellas y el texto |
| `mes` | `AAAA-MM` en que se califico, en la hora de Managua; nunca el dia |
| `nombreAutor` | El nombre de la cuenta si eligio `PUBLICO_CON_NOMBRE`; `null` si es anonimo. Suspender esa cuenta no lo cambia |

No viajan identificadores del autor, de la calificacion ni de la solicitud, ni si un
comentario se retiro. La respuesta es **la misma con cualquier sesion**: no marca cual
es el propio, para que nadie se lo atribuya a otra persona mirando su pantalla. El
orden es por mes, del mas reciente al mas antiguo, y dentro del mes por la referencia,
que no dice cual llego antes. Un prestador que no es visible responde 404
`RECURSO_NO_ENCONTRADO`, igual que su perfil. Un comentario privado o retirado
simplemente no aparece.

El permiso del perfil, la pagina y los nombres salen de una sola instantanea de la base:
la respuesta nunca mezcla un perfil que era visible antes con un comentario que se hizo
publico despues.

**La `referencia` cambia cada vez que el autor elige otra opcion y cuando se levanta un
retiro**, y la anterior deja de existir: reportar con ella responde 404. Asi, quien guardo
la de un comentario firmado no reconoce por ella la version anonima. No borra lo que
alguien ya leyo o copio: el texto, las estrellas y el mes pueden seguir emparejandolos.

Los avisos de calificacion de #122 deben respetar este limite: ni el texto privado, ni
la visibilidad elegida, ni el autor de un anonimo.

### Reputacion

El agregado tiene la misma forma en todas las superficies:

| Campo | Que dice |
|---|---|
| `rol` | `CLIENTE` o `PRESTADOR`; el agregado nunca mezcla los dos |
| `promedio` | Media redondeada a un decimal, o **`null` si no hay ninguna calificacion** |
| `cantidad` | Numero de calificaciones recibidas en ese rol |
| `desglose` | Las cinco filas, de cinco a una estrella, con `estrellas` y `cantidad` |

**Un promedio ausente es `null`, nunca `0.0`.** Quien no ha sido calificado no
tiene una nota pesima: no tiene nota. El desglose llega siempre completo, con
cero donde no hubo votos, para que ninguna pantalla tenga que reconstruir las
filas que faltan.

La reputacion como **prestador** es publica y viaja en `reputacionPrestador` de
`GET /api/servicios`, `GET /api/servicios/{id}` y `GET /api/prestadores/{id}`.
La reputacion como **cliente** solo se obtiene en
`GET /api/solicitudes/{id}/reputacion-del-cliente`, y solo la ve el prestador
participante. El agregado no lleva comentarios, identidades de quienes
calificaron ni las solicitudes que lo originaron, y cuenta todas las
calificaciones: privadas, publicadas y retiradas. Los comentarios publicados se
piden aparte, en «Comentarios publicados».

## Reportes y casos de moderacion

Desde que existe la solicitud, cualquiera de los dos participantes puede reportar a la contraparte. El reporte abre un
`CasoModeracion` —el expediente de la investigacion— y crea su primera version
`HistorialCaso` en la misma transaccion. El caso cuelga de la solicitud, igual
que el hilo de mensajes y la calificacion: no existe una ruta para reportar a
una persona cualquiera. Lo que cualquiera puede leer se reporta aparte, en «Reportar
un comentario publicado». Solo hay consultar y crear; **no existe `PUT`, `PATCH`
ni `DELETE`**: en el MVP un reporte no se edita ni se retira.

**Reportar no sanciona.** No cambia el estado de la solicitud, no toca ninguna
cuenta, no asigna administrador, no elige ni aplica una medida, no revoca
sesiones y no depende de reincidencia, severidad ni numero de casos. Segun la
definicion 11.3, en el MVP cada medida la elige una persona administradora.

Lo que ve el reportante es **su** expediente y solo el suyo. La bandeja
administrativa, la asignacion de responsable, los cambios de estado y las
resoluciones son otra superficie, la de P10A, descrita mas abajo. El catalogo de
medidas, su aplicacion y las apelaciones se describen en «Medidas
administrativas» y «Apelaciones de un caso».

### Cuando se puede reportar

En cualquier estado de la solicitud, los dos participantes y una vez cada uno. No
hace falta haber conversado, ofertado ni contratado: el trato inapropiado puede
llegar en la propia solicitud. Tampoco hay plazo: cerrar la solicitud no cierra la
ventana.

### Quien puede que

Un tercero recibe **404 `RECURSO_NO_ENCONTRADO`** en las dos rutas, igual que
en el resto de recursos propios: no puede confirmar que la solicitud exista.

Una cuenta `RESTRINGIDA_TEMPORAL` **conserva el reporte y su consulta**. Es lo
contrario que calificar: reportar es la via por la que alguien pide ayuda, y
quitarsela justo a quien ya arrastra una restriccion la dejaria sin recurso
frente a la contraparte. Una cuenta suspendida no llega: la cadena responde
403 `ACCESO_DENEGADO`, porque toda ruta de negocio exige sesion plena.

**Cada participante ve solo el caso que el mismo presento.** El que la
contraparte haya podido abrir sobre la misma solicitud no aparece por ningun
lado, ni siquiera como indicio de que existe.

### Abrir un caso

`POST /api/solicitudes/{id}/caso-moderacion` con el cuerpo `ReporteAPresentar`:

| Campo | Obligatorio | Limite |
|---|---|---|
| `motivo` | Si | Texto, maximo 120 caracteres |
| `descripcion` | Si | Texto, maximo 3000 caracteres de aplicacion |

Los 120 caracteres del motivo son el ancho de la columna `varchar(120)` del
diccionario. El diccionario modela `descripcion` como `TEXT` sin maximo; los
3000 caracteres son un limite de la aplicacion, el mismo que la descripcion de
una solicitud, que es el otro texto largo obligatorio de Moica. Los dos textos
se recortan antes de validarlos, asi que uno formado solo por espacios se
rechaza como vacio en lugar de guardarse en blanco.

**El reportado sale siempre de la solicitud.** El cuerpo no lo lleva, y un
`idReportado`, un `idReportante` o un `estadoActual` enviados por el navegador
se ignoran. Quien reporta es la sesion y el reportado es la contraparte;
reportarse a si misma no es una peticion formulable —una solicitud sobre un
servicio propio ya se rechaza al crearse— y `ck_caso_moderacion_participantes`
lo respalda en la base.

La respuesta es 201 con el caso abierto y solo con lo que el reportante
necesita para reconocer su expediente:

| Campo | Que dice |
|---|---|
| `idCasoModeracion` | Identificador del expediente |
| `idSolicitudServicio` | Solicitud que relaciona a las dos personas |
| `idReportado`, `nombreReportado` | A quien se reporto |
| `motivo`, `descripcion` | Lo que la persona escribio |
| `estadoActual` | Etapa vigente; recien abierto es siempre `ABIERTO` |
| `fechaApertura` | Instante en que se abrio |

**No viaja nada administrativo:** ni administrador responsable, ni medida
vinculada, ni resultado, ni resolucion, ni fechas de cierre o de fin de medida.
Son la decision de Moica sobre una persona, no el acuse del reporte.

Rechazos al reportar:

| Situacion | HTTP | Codigo |
|---|---|---|
| Sin sesion | 401 | `NO_AUTENTICADO` |
| Cuenta suspendida | 403 | `ACCESO_DENEGADO` |
| Solicitud inexistente o ajena | 404 | `RECURSO_NO_ENCONTRADO` |
| Esta persona ya reporto esa solicitud | 409 | `REPORTE_DUPLICADO` |
| Motivo o descripcion ausentes o en blanco | 400 | `VALIDACION` |
| Motivo de mas de 120 o descripcion de mas de 3000 caracteres | 400 | `VALIDACION` |

La unicidad vive tambien en PostgreSQL, en
`uq_caso_moderacion_solicitud_reportante`. La comprobacion previa cubre el caso
normal; la restriccion decide la carrera entre dos envios simultaneos, de modo
que el perdedor recibe 409 y no 500. Una solicitud admite como maximo **dos**
casos: uno por cada participante.

### La primera version del historial

El caso y su version inicial **se confirman o se revierten juntos**: un
expediente sin la fotografia con la que nace no seria auditable. La version
llega con estos valores, y ninguno lo elige el navegador:

| Campo | Valor en la apertura |
|---|---|
| `numeroVersion` | `1` |
| `tipoActor` | `USUARIO` |
| `tipoEvento` | `CASO_ABIERTO` |
| `estadoCaso` | `ABIERTO` |
| `idActor` | El reportante |
| `idUsuarioAfectado` | El reportado |
| `estadoCuenta` | El estado **real y vigente** de la cuenta reportada |
| `esVersionActual` | `true` |
| `fechaFinVigencia` | `null` |
| `detalleCambio` | Texto no vacio que explica la apertura |
| Responsable, medida, resultado, resolucion y fecha de fin de medida | `null` |

`fechaApertura`, `fechaActualizacion` y `fechaInicioVigencia` salen del mismo
reloj de la operacion, de modo que el historial no empiece antes ni despues de
existir el expediente que describe. El historial no se publica al reportante:
solo lo lee el area administrativa, dentro del expediente del caso.

### Reportar un comentario publicado

`POST /api/comentarios/{referencia}/reporte` con el mismo cuerpo `ReporteAPresentar`
abre un caso en el que la persona reportada es quien escribio el comentario. Reporta
cualquier sesion plena, participara o no en la solicitud. La respuesta es 201 con
`idCasoModeracion` y `fechaApertura`, y nada mas: **no dice quien lo escribio**, tampoco
si es anonimo. La cabecera `X-Moica-Cuenta` es obligatoria: lo que redacto una cuenta no se
atribuye a otra que entro despues en el mismo navegador.

| Situacion | HTTP | Codigo |
|---|---|---|
| Sin sesion | 401 | `NO_AUTENTICADO` |
| Falta la cabecera `X-Moica-Cuenta` | 400 | `SOLICITUD_INVALIDA` |
| La sesion es de otra cuenta | 409 | `CUENTA_CAMBIADA` |
| No existe, es privado, esta retirado o su prestador no es visible | 404 | `COMENTARIO_NO_ENCONTRADO` |
| El comentario es de quien reporta | 409 | `COMENTARIO_PROPIO` |
| Esta cuenta ya lo reporto, aunque la referencia haya cambiado | 409 | `REPORTE_DUPLICADO` |

Los cuatro motivos del 404 son indistinguibles a proposito. Reportar un comentario no
gasta el reporte de la solicitud, ni al reves: `V53` separa las dos unicidades. El
reporte no retira nada por si solo.

### Consultar el caso propio

`GET /api/solicitudes/{id}/caso-moderacion` responde en cualquier estado de la
solicitud, para que la interfaz no tenga que deducir la regla:

| Campo | Que dice |
|---|---|
| `idReportado`, `nombreReportado` | A quien puede reportar esta sesion |
| `puedeReportar` | Si la sesion todavia no abrio un caso sobre esta solicitud |
| `casoAbierto` | El caso que **esta sesion** presento, o `null` |

`nombreReportado` es el mismo nombre que ya viaja en el detalle de la
solicitud: `nombrePublico` del perfil para el prestador y `nombreCompleto` para
el cliente. No se publican correos, contactos ni datos administrativos.

## Revision administrativa de casos

Todo lo que sigue cuelga de `/api/admin/casos` y hereda las dos condiciones del
area administrativa: **rol administrativo y segundo factor verificado en esa
misma sesion**. Las impone la cadena de seguridad y el servicio las repite como
ultima red, tambien en las lecturas: una bandeja de casos son datos sobre
personas reportadas, no informacion publica.

Sin sesion la respuesta es 401. Con sesion pero sin rol, o con rol y sin el
segundo factor verificado en esa sesion, es 403 `ACCESO_DENEGADO`. Un caso que
no existe es 404 `CASO_NO_ENCONTRADO`.

**Resolver no sanciona.** Cerrar un caso como `PROCEDENTE` declara que amerita
una decision administrativa; no elige medida, no cambia el `EstadoCuenta` de
nadie y no revoca ninguna sesion. Elegir y aplicar la medida es una decision
aparte y posterior, descrita en «Medidas administrativas», y segun la definicion
11.3 siempre la toma una persona.

### Quien puede que

| Accion | Quien | Regla adicional |
|---|---|---|
| Consultar la bandeja y un expediente | Cualquier administrador con TOTP | Revisar exige poder leer lo que aun no se tiene asignado. Los casos sobre un comentario no aparecen, y responden 403 `CASO_PROPIO`, para quien lo escribio, lo recibio o lo reporto, **aunque ese caso lo haya abierto otra persona** |
| Consultar los mensajes del caso | Cualquier administrador con TOTP | Solo desde el caso; no existe ruta administrativa por solicitud |
| Asignar y reasignar | Cualquier administrador con TOTP | Repartir trabajo es coordinacion; queda en el historial. A nadie se le asigna el caso de un comentario del que es parte: 400 `ADMINISTRADOR_NO_VALIDO` |
| Iniciar la revision, cerrar y toda decision posterior | **Solo el responsable asignado** | 403 `CASO_PROPIO` si despues de recibirlo reporto ese comentario; 409 `CASO_SIN_RESPONSABLE` si no hay ninguno; 403 `CASO_DE_OTRO_ADMINISTRADOR` si lo lleva otra persona |

### Transiciones

Las que P10A admite son exactamente estas:

| Estado actual | Accion | Estado resultante |
|---|---|---|
| `ABIERTO` | `POST /{id}/revision` | `EN_REVISION` |
| `REABIERTO` | `POST /{id}/revision` | `EN_REVISION` |
| `EN_REVISION` | `POST /{id}/cierre` | `CERRADO` |

Cualquier otra responde **409 `TRANSICION_NO_PERMITIDA`** y el mensaje nombra el
estado real, que es lo que quien revisa necesita para entender que paso mientras
tenia la pantalla abierta. `CERRADO` a `REABIERTO` nace de aceptar una apelacion
y vive en `POST /{id}/reapertura`. Un caso cerrado tampoco se reasigna: su
resolucion dejaria de decir quien la firmo. La unica excepcion es que quien lo lleva haya
reportado despues el comentario (`necesitaOtroResponsable`): ya no puede decidir y, sin
traspaso, nadie podria restaurarlo, revocar la medida ni atender una apelacion. El
historial conserva quien firmo la resolucion.

Cada accion es un recurso propio en lugar de un campo de estado que se
sobrescribe, igual que en la revision de verificaciones. **No existe `PUT`,
`PATCH` ni `DELETE`**: un caso es la evidencia de una investigacion y solo avanza
por sus transiciones.

### La bandeja

`GET /api/admin/casos` devuelve los casos del mas antiguo al mas reciente, que
es el orden en que conviene atenderlos. Sin parametros muestra lo que espera
decision: `ABIERTO`, `EN_REVISION` y `REABIERTO`. Con `estado` se piden otros
—`CERRADO`, para consultar una decision anterior— y con `mios=true` se acota a
los del responsable que consulta.

Cada fila lleva `idCasoModeracion`, `idSolicitudServicio`, quien reporto y a
quien con el `nombreCompleto` de su cuenta, `sobreComentario`, `motivo`, `estadoActual`, `resultadoActual`, el
responsable con su nombre y las fechas de apertura y de ultima actualizacion. La
descripcion del reporte y el historial no viajan aqui: son del expediente.

### El expediente

`GET /api/admin/casos/{id}` reune en una respuesta todo lo que hoy existe
vinculado al caso:

| Campo | Que lleva |
|---|---|
| `caso` | La misma fila de la bandeja |
| `descripcion` | Lo que escribio quien reporto |
| `resolucionActual` | La decision vigente, o `null` |
| `solicitud` | El detalle de la solicitud reportada, con su historial, la última oferta y el acuerdo si se contrato; `null` en un caso sobre un comentario |
| `comentario` | El comentario reportado: texto, estrellas, prestador, `visibilidad` e `idCasoRetiro`; `null` en los demas casos |
| `imagenesDelServicio` | Las imagenes del servicio contratado |
| `etiquetasDelServicio` | Las etiquetas que el servicio muestra ahora, solo para leer |
| `historial` | Las versiones SCD2 del caso, de la mas antigua a la mas reciente |
| `puedeResolver` | Si la sesion es la responsable |
| `necesitaOtroResponsable` | Si quien lo lleva quedo implicado despues de recibirlo y hay que asignarselo a otra persona, tambien con el caso cerrado |
| `estadoCuentaReportada` | El estado operativo que la cuenta reportada tiene ahora mismo |
| `medidaVigente` | La unica medida que esa cuenta sostiene, o `null` |
| `apelacion` | `SIN_APELACION`, `PENDIENTE`, `ACEPTADA` o `RECHAZADA` |

`imagenesDelServicio` es la unica evidencia material que Moica ya guarda del
trato; **no existe ninguna forma de adjuntar algo nuevo a un caso**. Se devuelven
aunque el servicio ya no este activo, porque el expediente describe lo que hubo.

`etiquetasDelServicio` son las vigentes al abrir el expediente, no una copia de
las que habia al reportar: el prestador pudo cambiarlas despues. La
administracion no las edita; ante una etiqueta indebida usa el reporte y las
medidas de siempre.

No viajan correos, contactos ni documentos de verificacion, que tienen su propia
superficie autorizada. En `caso`, reportante y reportado van con el
`nombreCompleto` de su cuenta. En `solicitud`, el prestador aparece con el
`nombrePublico` de su perfil, igual que en el detalle que ven los participantes.

### Los mensajes del caso

`GET /api/admin/casos/{id}/mensajes` devuelve el hilo de la solicitud reportada,
en orden cronologico y con la misma forma que ven los participantes.

**Cuelga del caso y no de la solicitud, a proposito.** Sin un expediente que lo
justifique no hay forma de leer una conversacion privada desde el area
administrativa, ni siquiera conociendo el identificador de la solicitud. Es la
lectura acotada al contexto que exige la matriz de permisos de `DecisionesTecnicas.md`.

Solo se lee: no existe ninguna ruta para escribir en el hilo desde `/api/admin`.

Un caso sobre un comentario publicado responde 409 `CASO_SIN_CONVERSACION`: para
decidir sobre algo que ya lee cualquiera no hace falta abrir el trato privado.

### Asignar y reasignar

`POST /api/admin/casos/{id}/asignacion` con `{ "idAdministrador": 9 }`. La misma
ruta cubre la primera asignacion y un traspaso posterior; lo que cambia es el
detalle que queda en el historial.

Si esa cuenta no tiene rol administrativo la respuesta es **400
`ADMINISTRADOR_NO_VALIDO`**. Reasignar a quien ya lo tiene responde 200 y no
crea version: una fotografia identica a la vigente solo ensuciaria el historial.

Asignar no cambia el estado. Un caso puede tener responsable y seguir `ABIERTO`.

### Cerrar el caso

`POST /api/admin/casos/{id}/cierre` con `{ "resultado": "PROCEDENTE",
"resolucion": "..." }`. Los dos campos viajan juntos porque el cierre es un
bloque: `ck_caso_moderacion_cierre` exige resultado, resolucion y fecha de cierre
a la vez, y una decision sin explicacion no seria auditable meses despues.

`resultado` es `PROCEDENTE` o `DESESTIMADO`; no hay un tercer valor. La
resolucion se recorta antes de validarla —igual que el reporte—, asi que un texto
de solo espacios se rechaza con 400 `VALIDACION`, y no puede pasar de 3000
caracteres.

### Retirar un comentario publicado

`POST /api/admin/casos/{id}/comentario/retiro` y `.../comentario/restauracion`, con
`{ "motivo": "..." }` de hasta 2000 caracteres, devuelven el expediente. Solo las
ejecuta el responsable asignado, y exigen la cabecera `X-Moica-Cuenta` como los guardados.

| Situacion | HTTP | Codigo |
|---|---|---|
| El caso no nacio de un comentario | 409 | `CASO_SIN_COMENTARIO` |
| Retirar sin que el caso este `CERRADO` como `PROCEDENTE` | 409 | `RETIRO_NO_APLICABLE` |
| Ya lo retiro este u otro caso | 409 | `COMENTARIO_YA_RETIRADO` |
| Restaurar lo que este caso no retiro | 409 | `COMENTARIO_NO_RETIRADO` |

El retiro es independiente de la eleccion del autor: si lo publica otra vez, sigue sin
verse; si lo hizo privado, restaurarlo no lo publica. No cambia el promedio ni la cuenta
de nadie: aplicar una medida es otra decision.

### Como versiona cada cambio

Toda mutacion administrativa hace lo mismo, **en una sola transaccion**: bloquea
la fila del caso, comprueba la transicion, la aplica, cierra la version vigente y
crea la siguiente. Si algo falla no queda un caso mutado sin historial ni dos
versiones diciendo ser la actual.

| Accion | `tipoEvento` de la version nueva |
|---|---|
| Asignar o reasignar | `RESPONSABLE_ASIGNADO` |
| Iniciar la revision | `ESTADO_CASO_CAMBIADO` |
| Cerrar | `RESOLUCION_REGISTRADA` |
| Retirar un comentario o volver a mostrarlo | `COMENTARIO_RETIRADO` y `COMENTARIO_RESTAURADO` |

La version nueva retrata el caso **ya mutado**: responsable, estado, resultado y
resolucion salen de la fila vigente, `tipoActor` es `ADMINISTRADOR` e `idActor`
es quien decidio. `numeroVersion` es el de la anterior mas uno.

**El actor y el responsable son campos distintos.** Cada version publica
`idActor` y `nombreActor` —quien ejecuto el evento— junto a
`idAdministradorResponsable` y `nombreAdministradorResponsable` —quien respondia
por el caso en ese periodo—. En una reasignacion no coinciden: una persona
ejecuta y otra recibe el caso, y el historial tiene que poder distinguirlas. Las
versiones anteriores a la primera asignacion dejan los dos campos del
responsable en `null`, porque entonces no habia ninguno; el actor solo es `null`
cuando el evento lo origino el sistema.

`estadoCuenta` es el estado real y vigente de la cuenta reportada en ese
instante. P10A nunca lo cambia: se copia porque el historial retrata tambien que
acceso tenia la persona cuando se tomo cada decision.

El fin de la version anterior es el mismo instante en que empieza la nueva. Como
el intervalo es semiabierto `[inicio, fin)`, los dos periodos se tocan sin
superponerse: `ex_historial_caso_vigencia` lo comprueba y
`uq_historial_caso_version_actual` garantiza que solo quede una vigente.

El bloqueo es lo que ordena a dos administradores simultaneos. Quien llega
segundo lee el estado que dejo el primero, de modo que un cierre repetido sale
como 409 y no como una segunda resolucion, y una reasignacion cruzada con un
cierre deja siempre uno de los dos desenlaces coherentes, nunca una decision
firmada por quien ya no llevaba el caso.

### Directorio de administradores

`GET /api/admin/administradores` devuelve `idAdministrador` y `nombreCompleto` de
las cuentas con rol, ordenadas por nombre. Lo consume la reasignacion. No lleva
correo, fecha de asignacion ni estado de cuenta: es un desplegable para elegir a
quien pasar un expediente, no un directorio de cuentas.

## Medidas administrativas

El catalogo cuelga de `/api/admin/medidas` y la aplicacion de una medida, de
`/api/admin/casos/{id}`. Las dos superficies heredan las condiciones del area
administrativa: **rol y segundo factor verificado en esa misma sesion**. Sin
sesion es 401; con sesion pero sin rol, o con rol y sin el segundo factor
verificado en esa sesion, es 403 `ACCESO_DENEGADO`.

**La sancion la decide siempre una persona.** Moica no recomienda medidas, no las
elige por reincidencia, no escala por severidad y no puntua riesgos: la
definicion 11.3 y la decision D-MOD-01 lo dejan fuera del MVP. El
`nivelSeveridad` del catalogo es descriptivo y solo ordena la lista para quien
elige.

Lo unico que ocurre sin nadie delante es la **expiracion** de una medida temporal
cuyo plazo fijo una persona, descrita mas abajo.

### El catalogo

| Verbo y ruta | Que hace | Exito |
|---|---|---|
| `GET /api/admin/medidas` | El catalogo entero, de la mas leve a la mas grave | 200 |
| `POST /api/admin/medidas` | Anade una medida | 201 |
| `PUT /api/admin/medidas/{id}` | Reescribe nombre, descripcion, severidad, estado resultante y plazo | 200 |
| `PUT /api/admin/medidas/{id}/habilitacion` | Deja de ofrecerla, o vuelve a ofrecerla | 200 |

**No existe `DELETE`, y no es un olvido.** Una medida citada por un caso o por
una version del historial es la evidencia de una decision, y todas sus claves
foraneas son `RESTRICT`. Lo que el negocio llama «eliminar» es deshabilitarla:
deja de poder elegirse para aplicaciones nuevas, las ya aplicadas siguen vigentes
sobre sus cuentas y el historial la sigue nombrando. La lectura devuelve tambien
las deshabilitadas, porque la pantalla de gestion necesita poder rehabilitarlas.

Cada medida publica `idMedidaAdministrativa`, `codigo`, `nombre`, `descripcion`,
`nivelSeveridad`, `estadoCuentaResultante`, `requiereFechaFin` y `habilitada`.

El **codigo** solo viaja al crear. Es lo que identifica la medida ante las
decisiones que ya la citaron, asi que la edicion no lo acepta: cambiarlo dejaria
un historial hablando de algo que no existe. Se normaliza a mayusculas y solo
admite mayusculas, digitos y guion bajo.

`estadoCuentaResultante` puede ser `null`: una advertencia queda registrada en el
expediente sin tocar el acceso.

**El plazo y el estado tienen que decir lo mismo.** Los dos estados temporales
terminan en una fecha, asi que la medida que los impone debe exigirla; `ACTIVA` y
`SUSPENDIDA_PERMANENTE` no terminan solos, asi que pedirla seria prometer una
reactivacion que nunca llegaria.

| `estadoCuentaResultante` | `requiereFechaFin` obligatorio |
|---|---|
| `null` (advertencia) | `false` |
| `ACTIVA` (advertencia) | `false` |
| `RESTRINGIDA_TEMPORAL` | `true` |
| `SUSPENDIDA_TEMPORAL` | `true` |
| `SUSPENDIDA_PERMANENTE` | `false` |

Cualquier otra combinacion responde **400 `MEDIDA_INCOHERENTE`**. Un codigo o un
nombre repetidos responden **409 `MEDIDA_DUPLICADA`**: la comprobacion previa
cubre el caso normal y las restricciones unicas de PostgreSQL arbitran dos altas
simultaneas, de modo que la perdedora recibe 409 y no un 500. Una medida
inexistente es **404 `MEDIDA_NO_ENCONTRADA`**.

### Aplicar una medida

`POST /api/admin/casos/{id}/medida`

```json
{
  "idMedidaAdministrativa": 3,
  "fechaFinMedida": "2026-10-05T12:00:00-06:00",
  "justificacion": "La conducta acreditada amerita limitar la cuenta.",
  "confirmaReemplazo": false
}
```

Devuelve **200** con el expediente completo ya actualizado, para que la interfaz
pinte el resultado sin encadenar una segunda consulta que podria llegar tarde.

Solo se aplica desde un caso **`CERRADO` con resultado `PROCEDENTE`**, que es la
unica decision que segun la definicion 11.2 declara que el caso amerita una
decision administrativa. Desde cualquier otro estado, o tras un `DESESTIMADO`, la
respuesta es **409 `MEDIDA_NO_APLICABLE`**. Y solo la aplica **el responsable
asignado**: 409 `CASO_SIN_RESPONSABLE` si no hay ninguno, 403
`CASO_DE_OTRO_ADMINISTRADOR` si lo lleva otra persona.

`fechaFinMedida` debe estar presente exactamente cuando la medida la exige, y
siempre en el futuro:

| Situacion | Respuesta |
|---|---|
| La medida no la exige y llega una fecha | 400 `FECHA_FIN_NO_ADMITIDA` |
| La medida la exige y no llega ninguna | 400 `FECHA_FIN_REQUERIDA` |
| Llega una fecha ya pasada | 400 `FECHA_FIN_INVALIDA` |

Una medida deshabilitada entre que se pinto el formulario y se envio responde
**409 `MEDIDA_DESHABILITADA`**.

### Una sola medida vigente por cuenta

La regla D-MOD-03 es de la **cuenta**, no del expediente: una persona con tres
casos abiertos sostiene como mucho una sancion, la sostenga el caso que la
sostenga.

Aplicar una segunda **no sustituye nada en silencio**. La primera peticion
responde **409 `MEDIDA_VIGENTE_EXISTENTE`** y el mensaje dice que expediente la
impuso, que es lo que la interfaz necesita para advertir antes de preguntar. El
expediente ya publica lo mismo en `medidaVigente`, con `esDeEsteCaso` para
distinguir la propia de la de otro caso.

Si la medida la impuso **otro** caso y ese caso nacio del reporte de un comentario, su
numero no se da: `idCasoModeracion` llega `null`, y el mensaje y el historial de la
sustitucion dicen «otro caso». Quien reporto el comentario reconoceria el numero de su
acuse y sabria quien lo escribio. La respuesta es identica para cualquier administradora,
porque callarlo solo a esa persona se lo diria igual, y no explica el motivo.

Solo un reenvio con `"confirmaReemplazo": true` sustituye, y entonces todo ocurre
**dentro de la misma transaccion**: se revoca la anterior, se aplica la nueva, se
proyecta el estado de cuenta, se versionan los expedientes afectados y se revocan
las sesiones si corresponde. No existe ningun instante confirmado en el que la
cuenta tenga dos.

Cuando la medida sustituida la sostenia **otro** expediente, cada uno registra su
parte: el que la pierde deja `MEDIDA_REVOCADA` y el que la recibe,
`MEDIDA_APLICADA`. Cuando la sostenia el mismo caso, la sustitucion deja una sola
version `MEDIDA_APLICADA`: dos fotografias en el mismo instante no cabrian en la
exclusion temporal del historial.

**Concurrencia.** Toda decision bloquea primero la fila de la **cuenta afectada**
y despues la del expediente. Bloquear solo el caso no serviria, porque dos
expedientes distintos de la misma persona son filas distintas y las dos
transacciones leerian que no hay ninguna medida vigente. El orden fijo evita
ademas un abrazo mortal con el reemplazo, que necesita dos expedientes. Por
encima de todo eso, `uq_caso_moderacion_medida_vigente_por_cuenta` sostiene la
regla desde PostgreSQL aunque el codigo se equivocara, y una carrera que llegara
alli sale como 409 y no como 500.

### Efecto sobre la cuenta y sus sesiones

Aplicar proyecta en la cuenta el `estadoCuenta` que la medida impone y su fecha
de fin. Es una proyeccion, no una decision: la evidencia de por que la cuenta
quedo asi vive en el historial del caso.

| Estado resultante | Sesiones abiertas |
|---|---|
| `ACTIVA` (advertencia) | Se conservan |
| `RESTRINGIDA_TEMPORAL` | **Se conservan** |
| `SUSPENDIDA_TEMPORAL` | Se revocan con motivo `MEDIDA_ADMINISTRATIVA` |
| `SUSPENDIDA_PERMANENTE` | Se revocan con motivo `MEDIDA_ADMINISTRATIVA` |

Una cuenta restringida conserva la sesion a proposito: sigue pudiendo consultar
su historial, cerrar compromisos existentes y abrir casos propios, y expulsarla
no protegeria nada. Lo que no puede hacer se lo impide la autorizacion, que relee
el estado de la cuenta en cada peticion.

Con una suspension no basta con eso: mientras el JWT siga siendo valido, su
portador seguiria llegando al servidor. Revocar la fila de sesion es lo que hace
que **la peticion siguiente ya no tenga acceso aunque el token no haya
expirado**.

### Revocar una medida

`POST /api/admin/casos/{id}/medida/revocacion` con `{ "motivo": "..." }`.
Devuelve 200 con el expediente.

Levanta la medida que **este** expediente sostenia y devuelve la cuenta a
`ACTIVA`; la regla de una sola vigente garantiza que no habia otra esperando
debajo. No revoca sesiones: volver a estar activa devuelve acceso, no lo quita.

**No exige ningun estado del caso**, a diferencia de aplicar. Revocar siempre
reduce la sancion, y condicionarla dejaria sancionada a una persona justo
mientras su expediente vuelve a revisarse, que es cuando una apelacion aceptada
pide levantarla. Si el caso ya no sostiene ninguna, la respuesta es **409
`SIN_MEDIDA_VIGENTE`**.

### Expiracion automatica

Un barrido periodico levanta las medidas temporales cuyo plazo ya se cumplio. El
periodo se configura con `MOICA_EXPIRACION_MEDIDAS_PERIODO` (por omision un
minuto). Cada barrido empieza ese periodo despues de terminar el anterior, asi
que el retraso maximo entre que una medida vence y la cuenta vuelve a estar
activa es el periodo mas lo que dure un barrido.

**No es una sancion automatica.** No elige medida, no escala severidad, no mira
reincidencia y no sanciona a nadie: ejecuta el plazo que una persona fijo al
aplicarla, que es exactamente lo que la definicion 11.3 admite. Por eso su
version del historial lleva `tipoActor` `SISTEMA` e `idActor` nulo, los unicos
valores que `ck_historial_caso_actor` admite para un evento sin persona detras.

Al vencer, el caso suelta la medida, la cuenta vuelve a `ACTIVA` y se registra
`MEDIDA_EXPIRADA`. Es idempotente y vuelve a comprobar cada caso despues de
bloquearlo, asi que una medida revocada a mano o sustituida entre la consulta y
el bloqueo simplemente se salta.

No hay ninguna ruta para dispararlo: no es una operacion que nadie decida.

## Apelaciones de un caso

**La apelacion no se presenta dentro de Moica.** No hay formulario, ni endpoint
publico, ni adjuntos, ni buzon, ni correo automatizado: la decision D-MOD-04 y la
definicion 11.5 lo excluyen del MVP. La aplicacion solo **muestra** el canal
externo junto al aviso de la medida, y lo que existe aqui es el registro
administrativo de lo que llego por ese canal.

Las tres rutas cuelgan de `/api/admin/casos/{id}` y las tres exigen ser **el
responsable asignado**. Todas devuelven 200 con el expediente completo.

| Verbo y ruta | Cuerpo | Precondicion | Evento |
|---|---|---|---|
| `POST /{id}/apelacion` | `{ "relato": "..." }` | Caso `CERRADO` y sin apelacion pendiente | `APELACION_PRESENTADA` |
| `POST /{id}/apelacion/resolucion` | `{ "aceptada": true, "resolucion": "..." }` | Apelacion `PENDIENTE` | `APELACION_ACEPTADA` o `APELACION_RECHAZADA` |
| `POST /{id}/reapertura` | `{ "motivo": "..." }` | Caso `CERRADO` y apelacion `ACEPTADA` | `CASO_REABIERTO` |

Errores: **409 `TRANSICION_NO_PERMITIDA`** si el caso no esta cerrado, **409
`APELACION_PENDIENTE`** si ya hay una sin resolver, **409
`SIN_APELACION_PENDIENTE`** si no hay ninguna que resolver y **409
`APELACION_NO_ACEPTADA`** al intentar reabrir sin una apelacion aceptada.

**La apelacion no es una tabla.** El diccionario de datos no la modela como
entidad: la representa con los eventos del historial, y eso basta porque una
apelacion no tiene mas estado que el de la ultima decision tomada sobre ella. El
campo `apelacion` del expediente se lee de ahi, mirando el ultimo evento
relevante del caso. `CASO_REABIERTO` cuenta como relevante y devuelve
`SIN_APELACION`: reabrir **consume** el derecho que aceptar la apelacion
concedio, de modo que reabrir dos veces exige que la persona vuelva a apelar.

El actor de `APELACION_PRESENTADA` es **la persona administradora que registra**,
no quien apelo. Es lo honesto: dentro de Moica el acto verificable es el
registro, y la persona sancionada no ejecuto nada aqui —ni podria, si una
suspension le revoco las sesiones—. El detalle de la version deja constancia de
que lo apelado vino de fuera.

### Aceptar y reabrir son dos decisiones

Aceptar una apelacion **no reabre el caso ni levanta la medida**. La definicion
11.5 las separa —se aceptara o se rechazara «y, cuando proceda, se reabrira el
mismo expediente»— y a veces basta con aceptarla y revocar la medida sin volver a
investigar. Separarlas deja ademas un evento por decision, en lugar de dos
fotografias en el mismo instante que la exclusion temporal no admitiria.

Reabrir completa la unica transicion que faltaba, `CERRADO` a `REABIERTO`. Desde
ahi el caso sigue el camino de siempre, `REABIERTO` a `EN_REVISION`.

**La resolucion anterior no se pierde.** La fila del caso la suelta porque
`ck_caso_moderacion_cierre` solo admite resultado, resolucion y fecha de cierre
en `CERRADO`: una decision que dejo de ser definitiva no puede seguir figurando
como vigente. La version del historial que la registro la conserva integra, y por
eso reabrir crea una version nueva en lugar de reescribir la anterior.

La medida **sobrevive** a la reapertura: volver a mirar el expediente no absuelve
a nadie. Si quien revisa decide levantarla, la revoca, y eso es otra decision con
su propio motivo y su propio evento.

## Aviso de la cuenta sancionada

Lo unico que la persona afectada ve dentro de Moica, y lo unico que necesita: en
que estado esta su cuenta, hasta cuando si es temporal y a donde escribir para
apelar. **No dice que medida se aplico, ni desde que caso, ni quien la decidio**:
eso es informacion del expediente y no sale de `/api/admin`.

El canal se configura con `MOICA_SOPORTE_CANAL`. No es un secreto: se publica a
quien esta sancionado.

Las tres respuestas de sesion —`POST /api/auth/sesion`, `GET /api/auth/sesion`
y `POST /api/auth/sesion/segundo-factor`— ganan un campo:

```json
{
  "usuario": {
    "estadoCuenta": "RESTRINGIDA_TEMPORAL",
    "fechaFinEstadoCuenta": "2026-10-05T12:00:00-06:00"
  },
  "sesion": { },
  "avisoDeCuenta": {
    "fechaFin": "2026-10-05T12:00:00-06:00",
    "canalDeSoporte": "soporte@moica.ni"
  }
}
```

`avisoDeCuenta` es `null` cuando la cuenta esta `ACTIVA`, que es el caso normal y
no necesita ningun aviso. `fechaFinEstadoCuenta` se anade tambien a
`DatosDeUsuario`, cuyas unicas salidas son el registro y esas tres respuestas de
sesion: solo viaja al propio titular.

**Una cuenta suspendida no llega a esa respuesta.** Aplicar la suspension le
revoco las sesiones y ademas `POST /api/auth/sesion` le niega abrir otra. Lo
unico que lee es ese rechazo, asi que **su mensaje lleva el aviso completo**:

```json
{
  "estado": 403,
  "codigo": "CUENTA_SUSPENDIDA",
  "mensaje": "Esta cuenta esta suspendida hasta el 5 de octubre de 2026. Si crees que es un error, escribe a soporte@moica.ni."
}
```

Sin eso quedaria fuera sin saber hasta cuando ni a quien escribir, y la apelacion
que la definicion 11.5 le reconoce seria inalcanzable en la practica. Se sigue
comprobando **despues** de la contrasena, de modo que quien no acierte las
credenciales sigue sin averiguar nada de una cuenta ajena.

## Verificacion documental del prestador

El expediente propio se opera **siempre sobre la cuenta de la sesion**: ninguna
ruta de `/api/prestador/verificacion` lleva identificador de perfil. Resolver
una solicitud vive aparte, en `/api/admin/verificaciones`, y hereda las dos
condiciones del area administrativa.

### Niveles y estados

| Nivel del perfil | Como se alcanza |
|---|---|
| `SIN_VERIFICAR` | Estado inicial de todo perfil, y al que vuelve tras revocar la basica |
| `VERIFICADO_BASICO` | Un administrador aprobo una solicitud `BASICA` |
| `PROFESIONAL_VERIFICADO` | Sobre la basica vigente, un administrador aprobo una solicitud `PROFESIONAL` |

Una solicitud recorre `PENDIENTE`, `EN_REVISION`, `APROBADA`, `RECHAZADA` y
`REVOCADA`. **No existe `BORRADOR`.** Las unicas transiciones permitidas son:

```text
PENDIENTE   --toma-->       EN_REVISION
EN_REVISION --aprobacion--> APROBADA
EN_REVISION --rechazo-->    RECHAZADA
APROBADA    --revocacion--> REVOCADA
```

Cualquier otra responde `409 TRANSICION_NO_PERMITIDA` y no deja nada a medias.

### Enviar un expediente

`POST /api/prestador/verificacion/solicitudes` recibe `multipart/form-data` con:

- `nivelSolicitado`: `BASICA` o `PROFESIONAL`.
- una parte `archivo` por documento;
- un campo `tipoDocumento` por documento, **en el mismo orden** que los
  archivos. Los valores son los del dominio: `IDENTIDAD`, `CERTIFICACION`,
  `CONSTANCIA`, `REGISTRO_NEGOCIO` y `OTRO_RESPALDO`.

Es **una sola peticion** a proposito: la solicitud y su expediente nacen juntos
o no nacen. Si algo falla, no queda una solicitud pendiente sin documentos ni un
archivo suelto en el almacenamiento. El navegador **no** sube directamente al
proveedor: siempre pasa por la API.

Reglas que se aplican al recibirlo:

- Solo una cuenta `ACTIVA` puede enviar. Una restringida conserva la lectura de
  lo suyo.
- `BASICA` se solicita cuando el perfil esta `SIN_VERIFICAR` y exige **al menos
  un documento `IDENTIDAD`**.
- `PROFESIONAL` exige **una basica vigente** y **al menos un respaldo que no sea
  identidad**.
- Solo puede haber **una solicitud abierta** —`PENDIENTE` o `EN_REVISION`— del
  mismo nivel por perfil. Lo garantiza tambien un indice parcial en PostgreSQL,
  asi que dos envios simultaneos no crean dos.
- Una solicitud rechazada **puede reenviarse como una solicitud nueva**; la
  anterior y sus documentos se conservan.
- **No se pueden editar ni sustituir documentos despues de enviar.** Corregir
  algo significa presentar otra solicitud.
- No hay un maximo de documentos por expediente: el limite efectivo es el tope
  de transporte multipart (25 MB por peticion) y los 5 MB por archivo.

### Formatos y validacion

Solo `image/jpeg`, `image/png` y `application/pdf`. Se valida en el backend
—nunca solo en el navegador— el tamano, el tipo declarado y **la firma binaria
real**, que debe corresponder con lo declarado.

| Situacion | Estado | Codigo |
|---|---|---|
| Supera el maximo por documento | 413 | `DOCUMENTO_DEMASIADO_GRANDE` |
| Formato no admitido, archivo vacio o firma que no corresponde | 400 | `DOCUMENTO_NO_ADMITIDO` |
| Expediente sin documentos o sin el respaldo que exige el nivel | 400 | `EXPEDIENTE_INCOMPLETO` |
| Archivos y tipos en distinto numero, o un nivel o tipo desconocido | 400 | `SOLICITUD_INVALIDA` |
| Ya hay una solicitud abierta de ese nivel | 409 | `SOLICITUD_ABIERTA_DUPLICADA` |
| El perfil ya tiene ese nivel vigente | 409 | `NIVEL_YA_VIGENTE` |
| Se pide la profesional sin una basica vigente | 409 | `VERIFICACION_BASICA_REQUERIDA` |
| El almacenamiento privado no responde o no esta configurado | 503 | `ALMACENAMIENTO_NO_DISPONIBLE` |
| La peticion supera el tope de transporte multipart | 413 | `CONTENIDO_DEMASIADO_GRANDE` |

### Que ve cada quien

| | Propietario del perfil | Administrador con TOTP verificado |
|---|---|---|
| Estado, nivel, fechas y motivo de la decision | Si | Si |
| Metadatos de los documentos (tipo, nombre saneado, MIME, tamano) | Si | Si |
| A que cuenta pertenece el perfil (nombre y correo) | Su propia cuenta | Si |
| Que administrador tiene la revision | **No** | Si |
| Abrir el archivo | **No** | Si, con acceso temporal |
| Clave de almacenamiento o URL del archivo | **Nunca** | **Nunca** |

Consultar una solicitud de otro prestador responde **404 `SOLICITUD_NO_ENCONTRADA`
y no 403**, igual que
el resto de recursos propios: distinguirlos permitiria enumerar quien presento
expediente.

### Revisar y resolver

- Tomar una solicitud la pasa de `PENDIENTE` a `EN_REVISION` y la asigna a quien
  la tomo. Una toma concurrente responde `409 SOLICITUD_YA_TOMADA`; la fila se
  bloquea, asi que dos administradores no pueden quedarsela los dos.
- **Solo quien tomo la revision puede aprobarla o rechazarla.** Otro
  administrador recibe `403 REVISION_DE_OTRO_ADMINISTRADOR`.
- Aprobar proyecta el nivel en el perfil. Aprobar una profesional vuelve a
  comprobar que la basica siga vigente: si se revoco entre el envio y la
  revision, responde `409 VERIFICACION_BASICA_REQUERIDA` y hay que rechazarla
  indicando el motivo.
- Esa comprobacion vale tambien **mientras** se revoca la basica, no solo
  despues. Aprobar, rechazar y revocar toman antes la fila del perfil, asi que
  dos resoluciones sobre solicitudes distintas del mismo prestador se resuelven
  una detras de otra: la segunda ve lo que decidio la primera. Si la revocacion
  de la basica llega primero, la aprobacion profesional responde
  `409 VERIFICACION_BASICA_REQUERIDA`; si llega despues, arrastra tambien la
  profesional recien aprobada. Nunca queda un nivel que contradiga a las
  solicitudes.
- Editar el perfil, cambiar la disponibilidad o sustituir la imagen comparten esa
  misma fila y ese mismo turno. Guardar el perfil no devuelve una insignia
  retirada ni borra la que acaba de concederse, y una resolucion administrativa
  no revierte los datos que el propietario acaba de editar.
- **Rechazar y revocar exigen una observacion no vacia.** Sin ella la respuesta
  es `400 VALIDACION`, y PostgreSQL lo vuelve a exigir con
  `ck_solicitud_verificacion_observacion`.
- Rechazar una profesional **no toca la basica vigente**.
- Revocar **no exige haber tomado la solicitud**: la aprobo otra persona en otro
  momento y esa revision ya esta cerrada.

### Efectos de una revocacion

- Revocar solo la **profesional** degrada el perfil a `VERIFICADO_BASICO` y conserva todas las solicitudes de servicio.
- Revocar una **basica** devuelve el perfil a `SIN_VERIFICAR` y, **en la misma
  transaccion**, deja `REVOCADA` cualquier profesional aprobada de ese perfil,
  con el **mismo motivo, el mismo administrador y el mismo instante**.
- En esa misma transacción, cada solicitud de servicio pendiente recibida por
  ese prestador pasa a `CANCELADA` una sola vez. El historial interno conserva
  administrador e instante de la revocación con el motivo público específico.
  La observación del expediente no se copia a la solicitud. Las aceptadas,
  las enviadas como cliente y las de otros prestadores no cambian. Recuperar
  la básica no reabre solicitudes.
- Una profesional revocada asi **no se reactiva sola** si el perfil vuelve a
  obtener la basica: recuperar la insignia exige una solicitud nueva.

Las solicitudes y los documentos resueltos **no se eliminan**: son la evidencia
de que se reviso y de quien lo decidio. El propietario nunca puede cambiar el
nivel de su perfil por ninguna via.

### Abrir un documento

`GET /api/admin/verificaciones/{id}/documentos/{idDocumento}/acceso` responde
**302** hacia una URL prefirmada de vida corta, con `Cache-Control: no-store`.
Se prefiere la redireccion a devolverla en un cuerpo JSON para que la direccion
firmada no pase por el JavaScript de la aplicacion ni entre en su cache. La URL
no se persiste en ninguna parte, caduca sola —`PT5M` por omision— y la
autorizacion se comprueba en **cada** peticion. Un documento que no pertenece a
ese expediente responde `404 DOCUMENTO_NO_ENCONTRADO`. Ver
[Almacenamiento.md](Almacenamiento.md).

## Proteccion CSRF

La proteccion CSRF esta activa para todas las operaciones mutables. El backend emite la cookie `XSRF-TOKEN` —legible por JavaScript a proposito— y espera recibirla de vuelta en la cabecera `X-XSRF-TOKEN`. El frontend lo hace solo; para probar con `curl` hay que repetir el tramite:

```bash
# 1. Una peticion que atraviesa la cadena completa trae la cookie con el token.
#    `GET /api/auth/sesion` sin sesion corta antes en 401 y puede no emitirla,
#    asi que el tramite se cierra con un catalogo publico.
curl -s -c galletas.txt -o /dev/null http://localhost:8080/api/auth/sesion
curl -s -b galletas.txt -c galletas.txt -o /dev/null http://localhost:8080/api/catalogos/categorias

# 2. Se devuelve en la cabecera de la operacion mutable
TOKEN=$(grep XSRF-TOKEN galletas.txt | awk '{print $7}')
curl -s -b galletas.txt -X POST http://localhost:8080/api/usuarios   -H "Content-Type: application/json" -H "X-XSRF-TOKEN: $TOKEN"   -d '{"nombreCompleto":"Persona de prueba","correoElectronico":"persona@moica.test","clave":"Moica2026$segura"}'
```

Sin el paso 2 la respuesta es `403`.

El token se mantiene estable entre peticiones ordinarias, autenticadas o no: varias lecturas y mutaciones simultaneas usan el mismo. Se sustituye solo cuando cambia la autenticacion, en la respuesta correcta de estas operaciones: iniciar sesion (`POST /api/auth/sesion`), completar el segundo factor, confirmar su activacion, desactivarlo, cambiar la contraseña y cerrar sesion. Un intento fallido no lo cambia. Despues de una de ellas hay que volver a leer la cookie: el valor anterior responde `403`. Una mutacion enviada mientras una de esas transiciones esta en curso puede recibir ese `403`; con repetirla basta.

El token no esta ligado a la fila `sesion`: es la comparacion cookie-cabecera de Spring Security. Que una sesion expire o se revoque desde fuera no lo cambia; el siguiente inicio de sesion si.

## Correo del registro

El correo se guarda normalizado: sin espacios exteriores y en minusculas, igual que en el inicio de sesion. Un correo del dominio de nivel superior `.invalid` se rechaza con `400 VALIDACION` en `correoElectronico`: la RFC 2606 reserva ese dominio para direcciones que nunca reciben correo, y los datos de demostracion lo usan (`demo.moica.invalid`) justamente para que nadie pueda registrar esas cuentas antes que el cargador.

## Politica de contraseña

De 8 a 72 caracteres, con al menos una mayuscula, una minuscula, un numero y un simbolo. No hace falta alternar tipos en cada caracter. El maximo lo impone BCrypt, que solo tiene en cuenta los primeros 72 bytes: una contraseña con acentos o emojis puede alcanzar ese limite antes de los 72 caracteres, y en ese caso se rechaza con una explicacion, no con un error del servidor.

La recuperacion de contraseña queda fuera del MVP.

## Forma de los errores

Todos los errores comparten cuerpo. El detalle por campo solo aparece en los fallos de validacion del cuerpo JSON; un `VALIDACION` lanzado al validar un campo de un formulario `multipart/form-data`, como `textoAlternativo`, llega sin `errores`:

```json
{
  "instante": "2026-08-21T11:18:40.222525-06:00",
  "estado": 400,
  "codigo": "VALIDACION",
  "mensaje": "Revisa los datos enviados.",
  "ruta": "/api/usuarios",
  "errores": [{ "campo": "correoElectronico", "mensaje": "Escribe un correo electronico valido." }]
}
```

Codigos que devuelve hoy la API: `VALIDACION`, `SOLICITUD_INVALIDA`, `CORREO_YA_REGISTRADO`, `CREDENCIALES_INVALIDAS`, `CUENTA_SUSPENDIDA`, `CUENTA_RESTRINGIDA`, `NO_AUTENTICADO`, `ACCESO_DENEGADO`, `CODIGO_INVALIDO`, `SEGUNDO_FACTOR_NO_ACTIVO`, `SEGUNDO_FACTOR_YA_ACTIVO`, `SEGUNDO_FACTOR_SIN_ACTIVACION_PENDIENTE`, `SEGUNDO_FACTOR_OBLIGATORIO`, `PERFIL_YA_EXISTE`, `PERFIL_NO_ENCONTRADO`, `MUNICIPIO_NO_DISPONIBLE`, `SUBCATEGORIA_NO_DISPONIBLE`, `CATEGORIA_SECUNDARIA_NO_DISPONIBLE`, `CATEGORIA_SECUNDARIA_REPETIDA`, `ORDEN_INVALIDO`, `IMAGEN_NO_ADMITIDA`, `IMAGEN_DEMASIADO_GRANDE`, `DOCUMENTO_NO_ADMITIDO`, `DOCUMENTO_DEMASIADO_GRANDE`, `DOCUMENTO_NO_ENCONTRADO`, `EXPEDIENTE_INCOMPLETO`, `SOLICITUD_ABIERTA_DUPLICADA`, `SOLICITUD_NO_ENCONTRADA`, `SOLICITUD_YA_TOMADA`, `NIVEL_YA_VIGENTE`, `VERIFICACION_BASICA_REQUERIDA`, `TRANSICION_NO_PERMITIDA`, `REVISION_DE_OTRO_ADMINISTRADOR`, `SERVICIO_PROPIO`, `SERVICIO_INACTIVO`, `PRESTADOR_NO_DISPONIBLE`, `MOTIVO_OBLIGATORIO`, `CHAT_NO_HABILITADO`, `CHAT_SOLO_LECTURA`, `CONTACTOS_NO_REVELADOS`, `SOLICITUD_NO_COMPLETADA`, `CALIFICACION_DUPLICADA`, `PRECIO_CAMBIADO`, `SIN_OFERTA`, `OFERTA_DESACTUALIZADA`, `OFERTA_PROPIA`, `OFERTA_NO_VIGENTE`, `OFERTA_SIN_CAMBIOS`, `OFERTAS_MUY_SEGUIDAS`, `CONTRAPARTE_NO_DISPONIBLE`, `CONTACTO_RECHAZADO`, `PETICION_POR_RESPONDER`, `PETICION_PROPIA`, `PETICION_YA_RESPONDIDA`, `REPORTE_DUPLICADO`, `VISIBILIDAD_DESACTUALIZADA`, `COMENTARIO_NO_ENCONTRADO`, `COMENTARIO_PROPIO`, `CASO_PROPIO`, `CASO_SIN_CONVERSACION`, `CASO_SIN_COMENTARIO`, `RETIRO_NO_APLICABLE`, `COMENTARIO_YA_RETIRADO`, `COMENTARIO_NO_RETIRADO`, `CASO_NO_ENCONTRADO`, `CASO_SIN_RESPONSABLE`, `CASO_DE_OTRO_ADMINISTRADOR`, `ADMINISTRADOR_NO_VALIDO`, `MEDIDA_NO_ENCONTRADA`, `MEDIDA_DUPLICADA`, `MEDIDA_INCOHERENTE`, `MEDIDA_DESHABILITADA`, `MEDIDA_NO_APLICABLE`, `MEDIDA_VIGENTE_EXISTENTE`, `SIN_MEDIDA_VIGENTE`, `FECHA_FIN_REQUERIDA`, `FECHA_FIN_NO_ADMITIDA`, `FECHA_FIN_INVALIDA`, `APELACION_PENDIENTE`, `SIN_APELACION_PENDIENTE`, `APELACION_NO_ACEPTADA`, `ALMACENAMIENTO_NO_DISPONIBLE`, `RECURSO_NO_ENCONTRADO`, `METODO_NO_PERMITIDO`, `CONTENIDO_DEMASIADO_GRANDE`, `TIPO_DE_CONTENIDO_NO_ADMITIDO` y `ERROR_INTERNO`. `SUBCATEGORIA_NO_DISPONIBLE`, `CATEGORIA_SECUNDARIA_NO_DISPONIBLE` y `CATEGORIA_SECUNDARIA_REPETIDA` responden 400; `SOLICITUD_NO_COMPLETADA` y `CALIFICACION_DUPLICADA` responden 409, como ya fijan «Ciclo de un servicio propio» y «Registrar una calificacion». `CORREO_YA_REGISTRADO`, `SEGUNDO_FACTOR_NO_ACTIVO`, `SEGUNDO_FACTOR_YA_ACTIVO` y `SEGUNDO_FACTOR_SIN_ACTIVACION_PENDIENTE` responden 409; `SEGUNDO_FACTOR_OBLIGATORIO` 403; `PERFIL_NO_ENCONTRADO` y `SOLICITUD_NO_ENCONTRADA` 404; y `CREDENCIALES_INVALIDAS` 401 al iniciar sesion y 403 al cambiar la contrasena o desactivar el segundo factor. Los de la revision administrativa: `CASO_NO_ENCONTRADO` 404, `ADMINISTRADOR_NO_VALIDO` 400, `CASO_SIN_RESPONSABLE` 409 y `CASO_DE_OTRO_ADMINISTRADOR` 403. Los de las medidas: `MEDIDA_NO_ENCONTRADA` 404; `MEDIDA_INCOHERENTE`, `FECHA_FIN_REQUERIDA`, `FECHA_FIN_NO_ADMITIDA` y `FECHA_FIN_INVALIDA` 400; y `MEDIDA_DUPLICADA`, `MEDIDA_DESHABILITADA`, `MEDIDA_NO_APLICABLE`, `MEDIDA_VIGENTE_EXISTENTE` y `SIN_MEDIDA_VIGENTE` 409. Los de las apelaciones —`APELACION_PENDIENTE`, `SIN_APELACION_PENDIENTE` y `APELACION_NO_ACEPTADA`— responden 409. Ninguna respuesta de error lleva trazas, SQL, secretos TOTP, hashes, claves de almacenamiento, URL prefirmadas ni valores internos.
