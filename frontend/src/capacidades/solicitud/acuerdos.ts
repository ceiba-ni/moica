import { importeVisible } from '../../comun/precio';
import { fechaVisible, precioDeCondiciones } from './presentacion';
import type { Acuerdo, CondicionesDeServicio } from './tipos';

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
 * Quién lo propuso, quién lo aceptó y cuándo, dicho a quien lo lee.
 *
 * Usa el nombre que quedó en el acuerdo; si no se guardó, el que tiene hoy la otra persona.
 */
export function firmasDe(
  acuerdo: Acuerdo,
  idUsuario: number | undefined,
  contraparte: string
): string {
  const nombre =
    (idUsuario === acuerdo.idCliente ? acuerdo.nombrePrestador : acuerdo.nombreCliente) ??
    contraparte;
  const quienes =
    acuerdo.idAutor === idUsuario
      ? `Lo propusiste vos y lo aceptó ${nombre}`
      : `Lo propuso ${nombre} y lo aceptaste vos`;
  const frase = `${quienes} el ${fechaVisible(acuerdo.fechaAceptacion)}`;
  return frase.endsWith('.') ? frase : `${frase}.`;
}
