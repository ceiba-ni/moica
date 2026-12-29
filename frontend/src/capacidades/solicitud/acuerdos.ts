import { importeVisible } from '../../comun/precio';
import { momentoDelAcuerdo, nombreDeContraparte, precioDeCondiciones } from './presentacion';
import type {
  Acuerdo,
  Ajuste,
  CondicionesDeServicio,
  DatosDeSolicitudServicio,
  PrecioAProponer,
} from './tipos';

/**
 * Cómo se leen un acuerdo y lo que lo separa de otro.
 *
 * Son las mismas frases que imprime la constancia: quien la compara con la pantalla no debería
 * encontrar dos maneras de decir lo mismo.
 */

/** Lo que se paga en una palabra: el total o, si no hay cantidad, la tarifa. */
export function montoDe(condiciones: CondicionesDeServicio): string {
  return condiciones.total === null
    ? precioDeCondiciones(condiciones)
    : importeVisible(condiciones.total);
}

/** Una tarifa no se presenta como un total, y lo de una solicitud cerrada ya no se paga después. */
export function nombreDelMonto(condiciones: CondicionesDeServicio, abierta: boolean): string {
  if (condiciones.total === null) {
    return abierta ? 'Tarifa acordada' : 'Última tarifa acordada';
  }
  return abierta ? 'Total acordado' : 'Último total acordado';
}

/** De dónde sale ese monto. */
export function desgloseDe(condiciones: CondicionesDeServicio): string {
  if (condiciones.unidadPrecio === 'TRABAJO') {
    return 'por trabajo';
  }
  return condiciones.total === null
    ? 'Es una tarifa: el total depende de la cantidad.'
    : `${precioDeCondiciones(condiciones)}, por una cantidad de ${condiciones.cantidad}`;
}

/**
 * Cómo se cobra un acuerdo, o `null` si el monto y su diferencia con el anterior ya lo dicen.
 *
 * Pasar de C$200 por hora, 4 horas, a C$100 por hora, 8 horas, deja el mismo total: sin esto, en el
 * historial parecería que no cambió nada.
 */
export function comoSeCobra(
  previo: CondicionesDeServicio | undefined,
  acuerdo: CondicionesDeServicio
): string | null {
  const siemprePorTrabajo =
    acuerdo.unidadPrecio === 'TRABAJO' && (previo ?? acuerdo).unidadPrecio === 'TRABAJO';
  const sigueIgual = previo !== undefined && !cambiaPrecio(previo, acuerdo);
  if (acuerdo.total === null || siemprePorTrabajo || sigueIgual) {
    return null;
  }
  return acuerdo.unidadPrecio === 'TRABAJO' ? precioDeCondiciones(acuerdo) : desgloseDe(acuerdo);
}

/** El cambio que todavía espera respuesta, si hay uno. */
export function cambioPendiente(solicitud: { ajuste: Ajuste | null }): Ajuste | null {
  return solicitud.ajuste?.estado === 'VIGENTE' ? solicitud.ajuste : null;
}

/** Si hay un cambio que le toca responder a esta persona. */
export function tieneCambioPorResponder(
  solicitud: { ajuste: Ajuste | null },
  idUsuario: number | undefined
): boolean {
  const pendiente = cambioPendiente(solicitud);
  return pendiente !== null && pendiente.idAutor !== idUsuario;
}

/** La marca de una solicitud con un cambio pendiente, para verla sin abrirla. */
export function marcaDeCambio(
  { acuerdo, ajuste }: Pick<DatosDeSolicitudServicio, 'acuerdo' | 'ajuste'>,
  idUsuario: number | undefined
): string | null {
  const pendiente = cambioPendiente({ ajuste });
  if (pendiente === null || acuerdo === null) {
    return null;
  }
  const deQue =
    !cambiaPrecio(acuerdo, pendiente) && cambiaHorario(acuerdo, pendiente) ? ' de horario' : '';
  const monto = cambiaPrecio(acuerdo, pendiente) ? `: ${montoDe(pendiente)}` : '';
  return pendiente.idAutor === idUsuario
    ? `Tu cambio${deQue}, sin respuesta${monto}`
    : `Cambio${deQue} por responder${monto}`;
}

/** «el cambio a C$950», para nombrar una propuesta dentro de una frase. */
export function nombreDelCambio(
  vigente: CondicionesDeServicio,
  propuesto: CondicionesDeServicio
): string {
  if (cambiaPrecio(vigente, propuesto)) {
    return `el cambio a ${montoDe(propuesto)}`;
  }
  return cambiaHorario(vigente, propuesto) ? 'el cambio de horario' : 'el cambio propuesto';
}

/** «El acuerdo vigente es de C$750 y el cambio a C$950 espera respuesta.» */
export function comoEstaAhora(vigente: CondicionesDeServicio, pendiente: Ajuste | null): string {
  const acuerdo = `El acuerdo vigente es de ${montoDe(vigente)}`;
  return pendiente === null
    ? `${acuerdo}.`
    : `${acuerdo} y ${nombreDelCambio(vigente, pendiente)} espera respuesta.`;
}

/** Cambia si otra persona acepta, propone, responde o retira algo: lo que se veía ya no vale. */
export function versionDelAcuerdo({
  acuerdo,
  ajuste,
}: Pick<DatosDeSolicitudServicio, 'acuerdo' | 'ajuste'>): string {
  return `${acuerdo?.numero ?? 0}/${ajuste?.revision ?? 0}/${ajuste?.estado ?? ''}`;
}

/**
 * Qué pasó con una propuesta que nadie aceptó y qué vale ahora, o `null` si no hay nada que decir.
 *
 * No entra en el historial ni en la constancia: es solo para quien vuelve a la pantalla.
 */
export function desenlaceDelCambio(
  solicitud: DatosDeSolicitudServicio,
  vigente: Acuerdo,
  idUsuario: number | undefined
): string | null {
  const { ajuste } = solicitud;
  if (ajuste === null) {
    return null;
  }
  const cambio = nombreDelCambio(vigente, ajuste);
  const contraparte = nombreDeContraparte(solicitud, idUsuario);
  const esPropio = ajuste.idAutor === idUsuario;
  if (ajuste.estado === 'DESCARTADO') {
    return `Se cerró la solicitud sin respuesta y se descartó ${cambio}. Quedó el acuerdo de ${montoDe(vigente)}.`;
  }
  if (solicitud.estadoActual !== 'ACEPTADA') {
    return null;
  }
  const sigue = `Sigue vigente el acuerdo de ${montoDe(vigente)}.`;
  switch (ajuste.estado) {
    case 'RECHAZADO':
      return `${esPropio ? `${contraparte} rechazó` : 'Rechazaste'} ${cambio}. ${sigue}`;
    case 'RETIRADO':
      return `${esPropio ? 'Retiraste' : `${contraparte} retiró`} ${cambio}. ${sigue}`;
    case 'VIGENTE':
    case 'ACEPTADO':
      return null;
  }
}

/** Las condiciones con otro precio, con su total calculado igual que en el servidor. */
export function conElPrecio(
  condiciones: CondicionesDeServicio,
  precio: PrecioAProponer
): CondicionesDeServicio {
  return { ...condiciones, ...precio, total: totalDe(precio) };
}

function totalDe({ importe, unidadPrecio, cantidad }: PrecioAProponer): string | null {
  if (unidadPrecio === 'TRABAJO') {
    return importe.toFixed(2);
  }
  // Centavos por centésimas: sobran dos cifras, que se redondean hacia arriba desde la mitad.
  return cantidad === null
    ? null
    : deCentavos((centavosDe(importe) * centavosDe(cantidad) + 50n) / 100n);
}

export function cambiaPrecio(antes: CondicionesDeServicio, despues: CondicionesDeServicio) {
  return (
    antes.importe !== despues.importe ||
    antes.unidadPrecio !== despues.unidadPrecio ||
    antes.unidadPersonalizada !== despues.unidadPersonalizada ||
    antes.cantidad !== despues.cantidad
  );
}

/** Con el mismo instante escrito con otro desfase, el horario es el mismo. */
export function cambiaHorario(antes: CondicionesDeServicio, despues: CondicionesDeServicio) {
  return new Date(antes.fechaServicio).getTime() !== new Date(despues.fechaServicio).getTime();
}

export function cambiaAlcance(antes: CondicionesDeServicio, despues: CondicionesDeServicio) {
  const comoSeLee = (texto: string) => texto.replace(/\s+/g, ' ').trim();
  return comoSeLee(antes.alcance) !== comoSeLee(despues.alcance);
}

/** «+C$150», «−C$20 por hora», «mismo total», o que ya no se puede restar. */
export function diferenciaDe(antes: CondicionesDeServicio, despues: CondicionesDeServicio): string {
  const unidad = precioDeCondiciones(despues).slice(importeVisible(despues.importe).length);
  if (antes.total !== null && despues.total !== null) {
    return conSigno(antes.total, despues.total) ?? 'mismo total';
  }
  const seCobraIgual =
    antes.total === null &&
    despues.total === null &&
    antes.unidadPrecio === despues.unidadPrecio &&
    antes.unidadPersonalizada === despues.unidadPersonalizada;
  if (!seCobraIgual) {
    return 'otra forma de cobro';
  }
  const resta = conSigno(antes.importe, despues.importe);
  return resta === null ? 'misma tarifa' : `${resta}${unidad}`;
}

/** «C$150 más», para leer la diferencia de corrido. Lo que no se resta queda igual. */
export function diferenciaEnPalabras(
  antes: CondicionesDeServicio,
  despues: CondicionesDeServicio
): string {
  const diferencia = diferenciaDe(antes, despues);
  const cifra = diferencia.slice(1);
  if (diferencia.startsWith('+')) {
    return `${cifra} más`;
  }
  return diferencia.startsWith('−') ? `${cifra} menos` : diferencia;
}

function conSigno(antes: number | string, despues: number | string): string | null {
  const resta = centavosDe(despues) - centavosDe(antes);
  if (resta === 0n) {
    return null;
  }
  return `${resta > 0n ? '+' : '−'}${importeVisible(deCentavos(resta > 0n ? resta : -resta))}`;
}

/** En centavos exactos: un total puede tener más cifras de las que un `number` conserva. */
function centavosDe(valor: number | string): bigint {
  const [entero = '0', decimales = ''] = (
    typeof valor === 'number' ? valor.toFixed(2) : valor
  ).split('.');
  return BigInt(entero + decimales.padEnd(2, '0'));
}

function deCentavos(centavos: bigint): string {
  return `${centavos / 100n}.${String(centavos % 100n).padStart(2, '0')}`;
}

/**
 * Quién lo propuso, quién lo aceptó y cuándo cada cosa, dicho a quien lo lee.
 *
 * Usa el nombre que quedó en el acuerdo. Si no se guardó, lo dice y pone el papel que tuvo: el que
 * usa hoy pudo cambiar, y sería atribuirle al acuerdo algo que no consta.
 */
export function firmasDe(acuerdo: Acuerdo, idUsuario: number | undefined): string {
  const [registrado, papel] =
    idUsuario === acuerdo.idCliente
      ? [acuerdo.nombrePrestador, 'el prestador']
      : [acuerdo.nombreCliente, 'el cliente'];
  const nombre = registrado ?? papel;
  const [propuso, acepto] =
    acuerdo.idAutor === idUsuario
      ? ['Lo propusiste vos', `lo aceptó ${nombre}`]
      : [`Lo propuso ${nombre}`, 'lo aceptaste vos'];
  const propuesta = momentoDelAcuerdo(acuerdo.fechaPropuesta);
  const aceptacion = momentoDelAcuerdo(acuerdo.fechaAceptacion);
  const frase = `${propuso} el ${propuesta} y ${acepto} el ${aceptacion}`;
  const cerrada = frase.endsWith('.') ? frase : `${frase}.`;
  return registrado === null ? `${cerrada} No quedó registrado su nombre.` : cerrada;
}
