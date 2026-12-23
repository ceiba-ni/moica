import { RUTA_INICIO_SESION, RUTA_SEGURIDAD } from '../../capacidades/auth';
import { RUTA_EXPLORAR } from '../../capacidades/busqueda';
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
          'Cuando el prestador acepta tu solicitud. Mientras está pendiente no hay chat ni contactos, porque todavía no decidió. Si la solicitud se cierra sin que el prestador la acepte, tampoco los habrá.',
          'Al aceptar se abre un chat de texto solo entre ustedes dos y ves sus medios de contacto externos. Si después se completa o se cancela, puedes leer el historial pero ya no escribir.',
        ],
        siguiente: {
          texto:
            'Abre tu solicitud: si su estado es «Aceptada», ya puedes escribir. Tus conversaciones están en Mensajes.',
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
          'Pendiente: no vence por tiempo. Mientras esté pendiente, podés cancelarla con «Cancelar solicitud» desde su detalle, sin dar motivo. Es definitivo: para volver a intentarlo hay que enviar otra solicitud.',
          'Si a un prestador le revocan la verificación básica, Moica cancela las solicitudes pendientes que había recibido: ambas partes ven en el historial «Solicitud cancelada por Moica» y que el prestador dejó de tener la verificación básica. Las aceptadas siguen su curso. Revocar solo la verificación profesional no cancela ninguna, y recuperar la básica no reabre las canceladas.',
          'Aceptada: cualquiera de las dos partes puede cancelarla, indicando el motivo. El chat queda en solo lectura.',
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
          'No. Enviarla solo le avisa al prestador de que te interesa su servicio. El trato empieza cuando él la acepta.',
          'Moica no cobra ni procesa pagos: el servicio dice si su precio es fijo, un mínimo («Desde») o «A convenir», y el trato final lo acuerdan ustedes por el chat. La solicitud no vence por tiempo. Mientras esté pendiente, podés cancelarla sin dar motivo.',
        ],
        siguiente: {
          texto: 'Busca un servicio y revisa el perfil de quien lo ofrece antes de enviar.',
          enlaces: [{ etiqueta: 'Explorar servicios', destino: RUTA_EXPLORAR }],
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
          'Las que te llegan están en tu lista, en la bandeja de recibidas. Al abrir una puedes ver la reputación como cliente de quien la envió, y elegir «Aceptar» o «Rechazar». Rechazar es definitivo y no pide motivo.',
          'Aceptar exige tener la cuenta activa y la verificación básica vigente. Al aceptar se abre el chat y el cliente ve tus medios de contacto. Cuando termines el trabajo, tú marcas la solicitud como completada.',
        ],
        siguiente: {
          texto: 'Abre la solicitud pendiente y revisa los datos antes de decidir.',
          enlaces: [{ etiqueta: 'Mis solicitudes', destino: RUTA_SOLICITUDES }],
        },
      },
      {
        id: 'quien-ve-contactos',
        pregunta: '¿Quién ve mis medios de contacto?',
        respuesta: [
          'Solo el cliente de una solicitud que aceptaste, y siempre en su versión más reciente: si los editas después, verá los nuevos. No son públicos y se mantienen ocultos mientras la solicitud está pendiente.',
          'Tú no ves los contactos externos del cliente; para hablar con él tienes el chat.',
        ],
        siguiente: {
          texto: 'Revisa y edita tus entradas de contacto en tu perfil.',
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
