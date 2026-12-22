import { RUTA_REGISTRO } from '../../capacidades/auth';
import { RUTA_EXPLORAR } from '../../capacidades/busqueda';
import { RUTA_PRESTADOR } from '../../capacidades/prestador';
import { RUTA_SERVICIOS } from '../../capacidades/servicio';
import { RUTA_MENSAJES, RUTA_SOLICITUDES } from '../../capacidades/solicitud';

export interface PasoDeRecorrido {
  titulo: string;
  /** Quién puede dar este paso. Es parte del contenido: nadie debe adivinarlo. */
  quien: string;
  texto: string;
  enlace?: { etiqueta: string; destino: string };
}

/**
 * Los dos recorridos describen lo que la aplicación hace hoy, según `DefinicionProducto.md` §5-§10.
 * Si una regla cambia (por ejemplo, la expiración de solicitudes pendientes, que sigue en el
 * post-MVP), se corrige aquí y en el Centro de ayuda.
 */
export const RECORRIDO_DE_CLIENTE: readonly PasoDeRecorrido[] = [
  {
    titulo: 'Explora',
    quien: 'Cualquier persona, sin cuenta',
    texto:
      'Busca por texto, categoría y municipio. Puedes mirar servicios y perfiles públicos sin registrarte.',
    enlace: { etiqueta: 'Explorar servicios', destino: RUTA_EXPLORAR },
  },
  {
    titulo: 'Elige',
    quien: 'Cualquier persona, sin cuenta',
    texto:
      'Revisa el perfil: insignia de verificación, portafolio, cobertura, disponibilidad y calificaciones de trabajos ya completados.',
  },
  {
    titulo: 'Envía la solicitud',
    quien: 'Cliente, con cuenta activa',
    texto:
      'Cuenta qué necesitas, en qué municipio y una referencia del lugar. Enviar no es contratar: solo le avisa al prestador. No puedes pedir un servicio publicado por tu propia cuenta.',
    enlace: { etiqueta: 'Crear mi cuenta', destino: RUTA_REGISTRO },
  },
  {
    titulo: 'Espera la respuesta',
    quien: 'El prestador decide',
    texto:
      'El prestador puede aceptar o rechazar. Mientras esté pendiente no hay chat ni contactos. La solicitud no vence por tiempo. Mientras esté pendiente, podés cancelarla sin dar motivo. Si al prestador le revocan la verificación básica, Moica la cancela.',
    enlace: { etiqueta: 'Mis solicitudes', destino: RUTA_SOLICITUDES },
  },
  {
    titulo: 'Conversa',
    quien: 'Cliente y prestador',
    texto:
      'Cuando el prestador acepta se abre el chat de texto y ves sus medios de contacto. Ahí acuerdan los detalles y el precio: Moica no cobra ni procesa pagos.',
    enlace: { etiqueta: 'Mis mensajes', destino: RUTA_MENSAJES },
  },
  {
    titulo: 'Completa',
    quien: 'Solo el prestador',
    texto:
      'Cuando el trabajo termina, el prestador marca la solicitud como completada. El chat queda en solo lectura. Si algo no sigue, cualquiera de los dos puede cancelar una solicitud aceptada indicando el motivo.',
  },
  {
    titulo: 'Califica',
    quien: 'Cliente y prestador, si quieren',
    texto:
      'Con la solicitud completada, cada parte puede calificar a la otra una vez, de 1 a 5 estrellas y con un comentario opcional. No calificar no tiene penalización.',
    enlace: { etiqueta: 'Mis solicitudes', destino: RUTA_SOLICITUDES },
  },
];

export const RECORRIDO_DE_PRESTADOR: readonly PasoDeRecorrido[] = [
  {
    titulo: 'Crea tu perfil',
    quien: 'Cualquier cuenta registrada',
    texto:
      'Tu cuenta ya puede ser cliente; para ofrecer servicios agregas un perfil de prestador con tu presentación, municipio y medios de contacto. Mientras no estés verificado, el perfil es privado.',
    enlace: { etiqueta: 'Mi perfil de prestador', destino: RUTA_PRESTADOR },
  },
  {
    titulo: 'Verifica tu identidad',
    quien: 'Tú envías, una persona administradora revisa',
    texto:
      'Envías tu documento de identidad desde tu perfil y alguien del equipo lo revisa a mano; nada se aprueba en automático. La básica te permite activar servicios; para recibir solicitudes necesitas además una cuenta activa, estar disponible y tener un servicio activo. Si te la revocan, Moica cancela las pendientes que recibiste; las aceptadas siguen su curso.',
    enlace: { etiqueta: 'Ir a la verificación', destino: RUTA_PRESTADOR },
  },
  {
    titulo: 'Activa un servicio',
    quien: 'Prestador verificado y disponible',
    texto:
      'Cada servicio nace inactivo. Cuando lo activas, se muestra en el buscador y admite solicitudes; puedes desactivarlo cuando quieras.',
    enlace: { etiqueta: 'Mis servicios', destino: RUTA_SERVICIOS },
  },
  {
    titulo: 'Atiende las solicitudes',
    quien: 'Prestador destinatario',
    texto:
      'Decides si aceptas o rechazas, y antes de decidir puedes ver la reputación como cliente de quien pide. Al aceptar se abre el chat y esa persona ve tus medios de contacto.',
    enlace: { etiqueta: 'Mis solicitudes', destino: RUTA_SOLICITUDES },
  },
  {
    titulo: 'Cierra el trabajo',
    quien: 'Prestador, y luego ambas partes',
    texto:
      'Marcas la solicitud como completada cuando termina el servicio. Si no puedes continuar, la cancelas con un motivo. Solo si la solicitud quedó completada, no cancelada, pueden calificarse, sin obligación.',
    enlace: { etiqueta: 'Mis solicitudes', destino: RUTA_SOLICITUDES },
  },
];
