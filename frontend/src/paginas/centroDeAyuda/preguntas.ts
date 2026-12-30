import { RUTA_INICIO_SESION, RUTA_SEGURIDAD } from '../../capacidades/auth';
import { RUTA_EXPLORAR } from '../../capacidades/busqueda';
import { rutaDeComprobacion } from '../../capacidades/constancia';
import { RUTA_PRESTADOR } from '../../capacidades/prestador';
import { RUTA_SERVICIOS } from '../../capacidades/servicio';
import { RUTA_MENSAJES, RUTA_SOLICITUDES } from '../../capacidades/solicitud';

export interface Pregunta {
  id: string;
  pregunta: string;
  respuesta: readonly string[];
  /** Condiciones o casos, cuando la respuesta es una lista y no un párrafo. */
  puntos?: readonly string[];
  /** El siguiente paso comprobable: dónde mirar o qué hacer. */
  siguiente: { texto: string; enlaces: readonly { etiqueta: string; destino: string }[] };
}

export interface GrupoDePreguntas {
  id: string;
  titulo: string;
  preguntas: readonly Pregunta[];
}

/**
 * Preguntas por tarea, redactadas contra las reglas vigentes de `develop`
 * (`DefinicionProducto.md` y `DecisionesTecnicas.md` §3). Se mantienen a mano a propósito: una
 * respuesta nueva es una regla que alguien comprobó, no una entrada de un buscador.
 */
export const GRUPOS_DE_PREGUNTAS: readonly GrupoDePreguntas[] = [
  {
    id: 'mas-consultadas',
    titulo: 'Las más consultadas',
    preguntas: [
      {
        id: 'servicio-no-aparece',
        pregunta: '¿Por qué no aparece mi servicio?',
        respuesta: [
          'Un servicio solo se muestra en el buscador cuando se cumple todo esto a la vez:',
        ],
        puntos: [
          'El servicio está activo. Todos nacen inactivos y activarlo es decisión tuya.',
          'Tu perfil tiene la verificación básica vigente. Sin ella el perfil es privado. Si una persona administradora la revocó, tus servicios activos siguen activos pero ocultos hasta que la recuperes. Además, Moica cancela las solicitudes pendientes que habías recibido; las aceptadas siguen su curso.',
          'Estás marcado como disponible.',
          'Tu cuenta está activa. Con una restricción temporal, tu perfil y tus servicios dejan de aparecer.',
          'Quien busca por municipio ve los servicios de prestadores cuyo municipio principal coincide; la cobertura que describes en texto no filtra.',
        ],
        siguiente: {
          texto:
            'Revisa el estado de cada servicio y, en tu perfil, tu verificación, disponibilidad y municipio principal.',
          enlaces: [
            { etiqueta: 'Mis servicios', destino: RUTA_SERVICIOS },
            { etiqueta: 'Mi perfil de prestador', destino: RUTA_PRESTADOR },
          ],
        },
      },
      {
        id: 'cuando-escribir',
        pregunta: '¿Cuándo puedo escribirle al prestador?',
        respuesta: [
          'Antes de contratar, cualquiera de los dos puede pedir conversar desde el detalle de la solicitud. El chat se abre solo si la otra persona lo autoriza, y conversar no los compromete a nada. Si prefiere no hacerlo, la negociación sigue igual y podés volver a pedírselo cuando te envíe una nueva oferta.',
          'Al contratar, el chat queda abierto y el cliente ve los medios de contacto externos del prestador. Si después se completa o se cancela, pueden leer el historial pero ya no escribir.',
        ],
        siguiente: {
          texto:
            'Abrí tu solicitud y usá «Pedir conversar». Las conversaciones autorizadas están en Mensajes.',
          enlaces: [
            { etiqueta: 'Mis solicitudes', destino: RUTA_SOLICITUDES },
            { etiqueta: 'Mensajes', destino: RUTA_MENSAJES },
          ],
        },
      },
      {
        id: 'cancelar-solicitud',
        pregunta: '¿Cómo cancelo una solicitud?',
        respuesta: [],
        puntos: [
          'Pendiente: no vence por tiempo. Mientras esté pendiente, podés cancelarla con «Cancelar solicitud» desde su detalle, sin dar motivo y aunque haya una oferta. Es definitivo: para volver a intentarlo hay que enviar otra solicitud.',
          'Si a un prestador le revocan la verificación básica, Moica cancela las solicitudes pendientes que había recibido: ambas partes ven en el historial «Solicitud cancelada por Moica» y que el prestador dejó de tener la verificación básica. Las aceptadas siguen su curso. Revocar solo la verificación profesional no cancela ninguna, y recuperar la básica no reabre las canceladas.',
          'Aceptada, es decir, contratada: cualquiera de las dos partes puede cancelarla, indicando el motivo. El chat queda en solo lectura.',
          'Rechazada, cancelada o completada: ya está cerrada y no se puede cancelar.',
          'Con una restricción temporal en tu cuenta todavía puedes cancelar las solicitudes que ya tenías.',
        ],
        siguiente: {
          texto:
            'Entra a la solicitud desde tu lista y usa la acción de cancelar que aparece en su detalle.',
          enlaces: [{ etiqueta: 'Mis solicitudes', destino: RUTA_SOLICITUDES }],
        },
      },
      {
        id: 'cuando-calificar',
        pregunta: '¿Cuándo puedo calificar?',
        respuesta: [
          'Después de que el prestador marque la solicitud como completada. Solo el prestador puede hacerlo; si el trabajo ya terminó y sigue «Aceptada», pídeselo por el chat.',
          'Calificar es opcional para las dos partes, se hace una vez por solicitud (de 1 a 5 estrellas, con comentario opcional) y exige tener la cuenta activa. No calificar no penaliza. El cliente califica al prestador y el prestador califica al cliente.',
          'Si escribes un comentario sobre un prestador, eliges quién puede leerlo: público con tu nombre, público y anónimo o privado. Las estrellas cuentan igual en los tres casos y puedes cambiar tu elección después. Si lo haces privado cuando ya lo reportaron, deja de verse en el perfil, pero el equipo que revisa ese reporte lo sigue leyendo. Lo que un prestador escribe sobre un cliente siempre es privado.',
        ],
        siguiente: {
          texto: 'Abre la solicitud completada: el formulario aparece al final, en «Calificación».',
          enlaces: [{ etiqueta: 'Mis solicitudes', destino: RUTA_SOLICITUDES }],
        },
      },
    ],
  },
  {
    id: 'como-cliente',
    titulo: 'Si buscas un servicio',
    preguntas: [
      {
        id: 'enviar-es-contratar',
        pregunta: '¿Enviar una solicitud es contratar?',
        respuesta: [
          'No. Enviarla le cuenta al prestador qué necesitás y guarda el precio publicado que viste. El prestador te responde con una oferta: precio, qué incluye y horario.',
          'Se contrata cuando uno de los dos acepta la última oferta del otro. Hasta entonces podés comparar ofertas de varios prestadores, contraofertar o rechazar. La solicitud no vence por tiempo y podés cancelarla sin dar motivo mientras esté pendiente. Moica no cobra ni procesa pagos.',
        ],
        siguiente: {
          texto: 'Busca un servicio y revisa el perfil de quien lo ofrece antes de enviar.',
          enlaces: [{ etiqueta: 'Explorar servicios', destino: RUTA_EXPLORAR }],
        },
      },
      {
        id: 'cambio-de-precio',
        pregunta: '¿Qué pasa si cambia el precio publicado?',
        respuesta: [
          'Si cambia antes de que envíes la solicitud, Moica te muestra el nuevo y te pide revisarlo; lo que escribiste no se pierde.',
          'Si cambia después, tu solicitud conserva el precio que viste y muestra también el actual. Lo que vale al contratar es la oferta que aceptan: una vez acordada, no la cambia el anuncio.',
        ],
        siguiente: {
          texto: 'Abrí la solicitud para ver el precio de cuando la enviaste y la oferta vigente.',
          enlaces: [{ etiqueta: 'Mis solicitudes', destino: RUTA_SOLICITUDES }],
        },
      },
    ],
  },
  {
    id: 'despues-de-contratar',
    titulo: 'Después de contratar',
    preguntas: [
      {
        id: 'cambiar-acuerdo',
        pregunta: '¿Se puede cambiar lo que ya acordamos?',
        respuesta: [
          'Sí, mientras el servicio siga contratado. Cualquiera de los dos propone otro precio, otro horario u otro detalle de lo que incluye, y explica por qué. La otra persona lo acepta, lo rechaza o responde con otra propuesta.',
          'Hasta que lo acepte sigue valiendo lo último que acordaron. Los acuerdos anteriores no se borran: quedan en el detalle con su fecha y su motivo.',
        ],
        siguiente: {
          texto: 'Abrí la solicitud contratada y usá «Proponer un cambio».',
          enlaces: [{ etiqueta: 'Mis solicitudes', destino: RUTA_SOLICITUDES }],
        },
      },
      {
        id: 'constancia',
        pregunta: '¿Qué es la constancia de un acuerdo?',
        respuesta: [
          'Un PDF con lo que acordaron: precio, horario, qué incluye y cada cambio aceptado. Lo pueden descargar los dos desde la solicitud contratada. No es una factura ni un comprobante de pago: Moica no cobra ni verifica pagos.',
          'Cada descarga lleva su propio código, que cualquiera puede comprobar sin cuenta. Eso confirma que Moica la emitió y cuándo, pero no muestra lo acordado ni prueba que nadie haya cambiado la copia. Para compararla, pedile a una de las dos personas que entre a Moica con su cuenta.',
        ],
        siguiente: {
          texto: 'Descargá la tuya desde la solicitud, o comprobá el código de una que te dieron.',
          enlaces: [
            { etiqueta: 'Mis solicitudes', destino: RUTA_SOLICITUDES },
            { etiqueta: 'Comprobar una constancia', destino: rutaDeComprobacion() },
          ],
        },
      },
    ],
  },
  {
    id: 'como-prestador',
    titulo: 'Si ofreces servicios',
    preguntas: [
      {
        id: 'verificar-identidad',
        pregunta: '¿Cómo verifico mi identidad?',
        respuesta: [
          'Desde tu perfil de prestador envías tu documento de identidad (imagen JPEG, PNG o PDF). Una persona administradora de Moica lo revisa a mano; nada se aprueba en automático.',
          'Hasta que se apruebe, tu perfil es privado: no apareces en el buscador, no puedes activar servicios y no recibes solicitudes. Si la rechazan, verás la observación y puedes presentar una solicitud nueva con los documentos corregidos.',
        ],
        siguiente: {
          texto:
            'Entra a tu perfil y busca la sección de verificación para ver el estado de tu solicitud.',
          enlaces: [{ etiqueta: 'Mi perfil de prestador', destino: RUTA_PRESTADOR }],
        },
      },
      {
        id: 'responder-solicitudes',
        pregunta: '¿Cómo respondo una solicitud?',
        respuesta: [
          'Las que te llegan están en tu lista, en la bandeja de recibidas. Al abrir una puedes ver la reputación como cliente de quien la envió, y usar «Enviar una oferta» con tu precio, qué incluye y el horario. Si necesitás aclarar algo antes, pedile conversar. «Rechazar solicitud» cierra el caso completo: es definitivo y no pide motivo.',
          'El cliente puede aceptar tu oferta, rechazarla o contraofertar, y vos podés aceptar la suya. Se contrata al aceptar la última, y ahí tu cuenta tiene que estar activa y con la verificación básica vigente. Cuando termines el trabajo, marcás la solicitud como completada.',
        ],
        siguiente: {
          texto: 'Abrí la solicitud pendiente y revisá los datos antes de ofertar.',
          enlaces: [{ etiqueta: 'Mis solicitudes', destino: RUTA_SOLICITUDES }],
        },
      },
      {
        id: 'quien-ve-contactos',
        pregunta: '¿Quién ve mis medios de contacto?',
        respuesta: [
          'Vos lo elegís para todos a la vez. De entrada solo los ve quien te contrata, siempre en su versión más reciente. Si preferís, podés mostrarlos en tu perfil público a cualquier persona, también sin cuenta.',
          'Autorizar el chat antes de contratar no los muestra. Tú no ves los contactos externos del cliente; para hablar con él tienes el chat.',
        ],
        siguiente: {
          texto: 'Revisá tus medios de contacto y quién puede verlos en tu perfil.',
          enlaces: [{ etiqueta: 'Mi perfil de prestador', destino: RUTA_PRESTADOR }],
        },
      },
    ],
  },
  {
    id: 'mi-cuenta',
    titulo: 'Mi cuenta',
    preguntas: [
      {
        id: 'segundo-factor',
        pregunta: '¿Cómo activo el segundo factor?',
        respuesta: [
          'Es opcional para cuentas normales. Usa una aplicación autenticadora que genera códigos temporales: además de tu contraseña, te pedirá uno al iniciar sesión.',
        ],
        siguiente: {
          texto: 'Actívalo o desactívalo cuando quieras desde la seguridad de tu cuenta.',
          enlaces: [{ etiqueta: 'Seguridad de la cuenta', destino: RUTA_SEGURIDAD }],
        },
      },
      {
        id: 'cuenta-restringida',
        pregunta: '¿Qué significa que mi cuenta esté restringida o suspendida?',
        respuesta: [
          'Son medidas que aplica una persona administradora tras revisar un caso. Con una restricción temporal puedes iniciar sesión y navegar, ver un aviso con la fecha de fin y cancelar solicitudes que ya tenías, pero no enviar, aceptar, rechazar ni completar solicitudes, ni escribir mensajes ni calificar.',
          'Con una suspensión no puedes iniciar sesión. El mensaje con el que se rechaza el acceso dice hasta cuándo dura y a dónde escribir si crees que es un error.',
        ],
        siguiente: {
          texto:
            'Lee el aviso completo al intentar iniciar sesión: ahí aparece el canal de apelación.',
          enlaces: [{ etiqueta: 'Iniciar sesión', destino: RUTA_INICIO_SESION }],
        },
      },
    ],
  },
];
