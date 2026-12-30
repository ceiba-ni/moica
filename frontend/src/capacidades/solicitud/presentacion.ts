import { importeVisible, precioVisible, textosDelCambio } from '../../comun/precio';
import type { EstadoCuenta } from '../auth';
import type {
  CondicionesDeServicio,
  DatosDeSolicitudServicio,
  EstadoCasoModeracion,
  EstadoSolicitud,
  ResumenDeSolicitudServicio,
  RolCalificado,
  VisibilidadComentario,
} from './tipos';

/** Enviar, ofertar, contratar, rechazar y completar exigen cuenta activa. Cancelar no. */
export function cuentaEstaActiva(estadoCuenta: EstadoCuenta | undefined): boolean {
  return estadoCuenta === 'ACTIVA';
}

const ESTADOS: Record<EstadoSolicitud, string> = {
  PENDIENTE: 'Pendiente',
  ACEPTADA: 'Aceptada',
  RECHAZADA: 'Rechazada',
  CANCELADA: 'Cancelada',
  COMPLETADA: 'Completada',
};

export function nombreDelEstado(estado: EstadoSolicitud): string {
  return ESTADOS[estado];
}

export function fechaVisible(valor: string): string {
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) {
    return valor;
  }
  return new Intl.DateTimeFormat('es-NI', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(fecha);
}

export function diaVisible(valor: string): string {
  const [anioTexto, mesTexto, diaTexto] = valor.split('-');
  const anio = Number(anioTexto);
  const mes = Number(mesTexto ?? '1');
  const dia = Number(diaTexto ?? '1');
  const fecha = new Date(anio, mes - 1, dia);
  if (Number.isNaN(fecha.getTime())) {
    return valor;
  }
  return new Intl.DateTimeFormat('es-NI', { dateStyle: 'medium' }).format(fecha);
}

/** Si alguna vez se contrató: una `CANCELADA` puede venir de antes o de después de contratar. */
export function seContrato(solicitud: DatosDeSolicitudServicio): boolean {
  return (
    solicitud.estadoActual === 'ACEPTADA' ||
    solicitud.historial.some((cambio) => cambio.estadoNuevo === 'ACEPTADA')
  );
}

/**
 * La revelación de contactos pertenece al cliente que contrató, nunca al prestador.
 *
 * Haber autorizado el chat antes de contratar no los revela: son permisos distintos.
 */
export function puedeVerContactos(
  solicitud: DatosDeSolicitudServicio,
  idUsuario: number | undefined
): boolean {
  return idUsuario === solicitud.idCliente && seContrato(solicitud);
}

const ZONA = 'America/Managua';

/** El horario del servicio, siempre en hora de Nicaragua y no en la del dispositivo. */
export function horarioVisible(valor: string): string {
  return new Intl.DateTimeFormat('es-NI', {
    dateStyle: 'full',
    timeStyle: 'short',
    timeZone: ZONA,
  }).format(new Date(valor));
}

/**
 * Cuándo se aceptó un acuerdo, también en hora de Nicaragua: es la misma que imprime la constancia.
 *
 * Con la del dispositivo, quien compara una copia desde otro país vería dos horas distintas.
 */
export function momentoDelAcuerdo(valor: string): string {
  return new Intl.DateTimeFormat('es-NI', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: ZONA,
  }).format(new Date(valor));
}

/** El mismo instante como lo espera un `<input type="datetime-local">`. */
export function horarioParaElCampo(valor: string): string {
  // Nicaragua no cambia de hora: siempre UTC-6.
  return new Date(new Date(valor).getTime() - 6 * 3_600_000).toISOString().slice(0, 16);
}

/** «C$350 por hora», con la misma escritura que los precios publicados. */
export function precioDeCondiciones(condiciones: CondicionesDeServicio): string {
  return precioVisible({
    precioReferencia: condiciones.importe,
    moneda: condiciones.moneda,
    modalidadPrecio: 'FIJO',
    unidadPrecio: condiciones.unidadPrecio,
    unidadPersonalizada: condiciones.unidadPersonalizada,
    precioNegociable: null,
  });
}

/** Qué cambió en el anuncio desde que se envió el caso, o `null` si nada o no se sabe. */
export function cambioDelPublicado({
  precioCambio,
  precioVisto,
  precioVigente,
}: DatosDeSolicitudServicio) {
  return precioCambio && precioVisto !== null ? textosDelCambio(precioVisto, precioVigente) : null;
}

/** Si el siguiente paso es de esta persona: ofertar por primera vez o responder a la otra parte. */
export function esperaTuRespuesta(
  solicitud: ResumenDeSolicitudServicio,
  idUsuario: number | undefined
): boolean {
  const { oferta } = solicitud;
  return (
    solicitud.estadoActual === 'PENDIENTE' &&
    (oferta === null
      ? idUsuario === solicitud.idPrestador
      : oferta.estado === 'VIGENTE' && oferta.idAutor !== idUsuario)
  );
}

/** Una línea con lo acordado o lo ofertado para la bandeja, o `null` si no hay nada que decir. */
export function resumenDeOferta(
  solicitud: ResumenDeSolicitudServicio,
  idUsuario: number | undefined
): string | null {
  const { oferta, acuerdo, estadoActual } = solicitud;
  if (acuerdo !== null) {
    return `Acordado: ${enUnaLinea(acuerdo)}`;
  }
  if (estadoActual !== 'PENDIENTE') {
    return null;
  }
  if (oferta === null) {
    return 'Sin oferta todavía';
  }
  if (oferta.estado === 'RECHAZADA') {
    return `Oferta rechazada: ${enUnaLinea(oferta)}`;
  }
  return oferta.idAutor === idUsuario
    ? `Tu oferta, sin respuesta: ${enUnaLinea(oferta)}`
    : `Oferta por responder: ${enUnaLinea(oferta)}`;
}

function enUnaLinea(condiciones: CondicionesDeServicio): string {
  const total =
    condiciones.total !== null && condiciones.cantidad !== null
      ? ` (total ${importeVisible(condiciones.total)})`
      : '';
  return `${precioDeCondiciones(condiciones)}${total}, ${horarioVisible(condiciones.fechaServicio)}`;
}

/**
 * Si la solicitud admite calificación.
 *
 * Solo `COMPLETADA`, que es el único estado que cierra el servicio y además es definitivo. Antes de
 * eso no se pinta ni el formulario ni la sección: no hay nada que calificar todavía. Quién puede
 * calificar de verdad lo decide el backend; esto solo evita ofrecer una acción falsa.
 */
export function admiteCalificacion(solicitud: DatosDeSolicitudServicio): boolean {
  return solicitud.estadoActual === 'COMPLETADA';
}

/** Cómo se nombra en pantalla el rol en que quedó calificada la contraparte. */
export function nombreDelRol(rol: RolCalificado): string {
  return rol === 'PRESTADOR' ? 'prestador' : 'cliente';
}

const ESTADOS_DE_CASO: Record<EstadoCasoModeracion, string> = {
  ABIERTO: 'Abierto',
  EN_REVISION: 'En revisión',
  CERRADO: 'Cerrado',
  REABIERTO: 'Reabierto',
};

/** Cómo se nombra en pantalla la etapa vigente de un caso de moderación. */
export function nombreDelEstadoDeCaso(estado: EstadoCasoModeracion): string {
  return ESTADOS_DE_CASO[estado];
}

/** Une enviadas y recibidas con hilo, deja una por identificador y ordena por la más reciente. */
export function conversacionesDeBandeja(
  enviadas: ResumenDeSolicitudServicio[] | undefined,
  recibidas: ResumenDeSolicitudServicio[] | undefined
): ResumenDeSolicitudServicio[] {
  const porId = new Map<number, ResumenDeSolicitudServicio>();
  for (const item of [...(enviadas ?? []), ...(recibidas ?? [])]) {
    if (item.tieneChat) {
      porId.set(item.idSolicitudServicio, item);
    }
  }
  return [...porId.values()].sort(
    (izquierda, derecha) =>
      new Date(derecha.fechaCreacion).getTime() - new Date(izquierda.fechaCreacion).getTime()
  );
}

/** El otro participante: si esta persona es cliente, el prestador; si no, el cliente. */
export function nombreDeContraparte(
  solicitud: Pick<
    ResumenDeSolicitudServicio,
    'idCliente' | 'idPrestador' | 'nombreCliente' | 'nombrePublicoPrestador'
  >,
  idUsuario: number | undefined
): string {
  return idUsuario === solicitud.idCliente
    ? solicitud.nombrePublicoPrestador
    : solicitud.nombreCliente;
}

/** Iniciales de un nombre público para el avatar de respaldo. */
export function inicialesDeNombre(nombre: string): string {
  const partes = nombre
    .trim()
    .split(/\s+/)
    .filter((parte) => parte.length > 0);
  if (partes.length === 0) {
    return '';
  }
  if (partes.length === 1) {
    const unica = partes[0] ?? '';
    return unica.slice(0, Math.min(2, unica.length)).toUpperCase();
  }
  const primera = partes[0]?.[0] ?? '';
  const ultima = partes[partes.length - 1]?.[0] ?? '';
  return `${primera}${ultima}`.toUpperCase();
}

export function filtrarConversaciones(
  items: ResumenDeSolicitudServicio[],
  consulta: string,
  idUsuario: number | undefined
): ResumenDeSolicitudServicio[] {
  const texto = consulta.trim().toLocaleLowerCase('es');
  if (texto === '') {
    return items;
  }
  return items.filter((item) => {
    const nombre = nombreDeContraparte(item, idUsuario).toLocaleLowerCase('es');
    const servicio = item.nombreServicio.toLocaleLowerCase('es');
    return nombre.includes(texto) || servicio.includes(texto);
  });
}

/** En una conversación viva se lee como presencia; si ya cerró, el estado de la solicitud. */
export function estadoVisibleDeConversacion(estado: EstadoSolicitud): string {
  if (estado === 'PENDIENTE') {
    return 'Antes de contratar';
  }
  return estado === 'ACEPTADA' ? 'En línea' : nombreDelEstado(estado);
}

/** Hora corta si es hoy; si no, la fecha corta. Sirve en la fila de la bandeja. */
export function instanteDeLista(valor: string): string {
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) {
    return valor;
  }
  const hoy = new Date();
  const esHoy =
    fecha.getFullYear() === hoy.getFullYear() &&
    fecha.getMonth() === hoy.getMonth() &&
    fecha.getDate() === hoy.getDate();
  return new Intl.DateTimeFormat(
    'es-NI',
    esHoy ? { timeStyle: 'short' } : { dateStyle: 'short' }
  ).format(fecha);
}

/** Solo la hora, para el pie de cada burbuja. */
export function horaDeMensaje(valor: string): string {
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) {
    return valor;
  }
  return new Intl.DateTimeFormat('es-NI', { timeStyle: 'short' }).format(fecha);
}

/** Cómo se llama cada opción, igual al elegirla que al recordarla después. */
export const NOMBRE_DE_PRIVACIDAD: Record<VisibilidadComentario, string> = {
  PUBLICO_CON_NOMBRE: 'Público con mi nombre',
  PUBLICO_ANONIMO: 'Público y anónimo',
  PRIVADO: 'Privado',
};
