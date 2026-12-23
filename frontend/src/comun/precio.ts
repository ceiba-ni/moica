/**
 * Cómo se lee el precio de un servicio en toda la aplicación.
 *
 * Es el único lugar que decide el texto: tarjetas, detalle, perfil, gestión propia y solicitud
 * muestran lo mismo para el mismo precio.
 */

export const MODALIDADES_DE_PRECIO = ['FIJO', 'DESDE', 'A_CONVENIR', 'REFERENCIA'] as const;
export type ModalidadPrecio = (typeof MODALIDADES_DE_PRECIO)[number];

export const UNIDADES_DE_PRECIO = [
  'TRABAJO',
  'HORA',
  'DIA',
  'UNIDAD',
  'METRO_CUADRADO',
  'OTRA',
] as const;
export type UnidadPrecio = (typeof UNIDADES_DE_PRECIO)[number];

/** El mismo tope que la API y la columna `unidad_personalizada`. */
export const MAXIMO_DE_UNIDAD = 30;

export interface PrecioPublicado {
  precioReferencia: number | null;
  moneda: 'NIO';
  modalidadPrecio: ModalidadPrecio;
  unidadPrecio: UnidadPrecio | null;
  /** Solo con `OTRA`. */
  unidadPersonalizada: string | null;
  /** `null` en una `REFERENCIA`: nadie lo indicó. */
  precioNegociable: boolean | null;
}

const SIMBOLOS: Record<PrecioPublicado['moneda'], string> = { NIO: 'C$' };

const NOMBRES_DE_UNIDAD: Record<Exclude<UnidadPrecio, 'OTRA'>, string> = {
  TRABAJO: 'trabajo',
  HORA: 'hora',
  DIA: 'día',
  UNIDAD: 'unidad',
  METRO_CUADRADO: 'm²',
};

/** «C$500», «C$499.99» o «C$1,000»: los centavos aparecen solo si existen. */
export function importeVisible(importe: number, moneda: PrecioPublicado['moneda'] = 'NIO'): string {
  const cifra = importe.toLocaleString('es-NI', {
    minimumFractionDigits: Number.isInteger(importe) ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${SIMBOLOS[moneda]}${cifra}`;
}

function nombreDeUnidad(precio: PrecioPublicado): string {
  if (precio.unidadPrecio === null || precio.unidadPrecio === 'OTRA') {
    return precio.unidadPersonalizada ?? '';
  }
  return NOMBRES_DE_UNIDAD[precio.unidadPrecio];
}

/** Las tres partes del texto, para que una vista pueda destacar el importe. */
export function partesDelPrecio(precio: PrecioPublicado): {
  prefijo: string;
  valor: string;
  sufijo: string;
} {
  if (precio.precioReferencia === null) {
    return { prefijo: '', valor: 'A convenir', sufijo: '' };
  }
  const valor = importeVisible(precio.precioReferencia, precio.moneda);
  if (precio.modalidadPrecio === 'REFERENCIA') {
    return { prefijo: '', valor, sufijo: ' de referencia' };
  }
  return {
    prefijo: precio.modalidadPrecio === 'DESDE' ? 'Desde ' : '',
    valor,
    sufijo: ` por ${nombreDeUnidad(precio)}`,
  };
}

/** «Desde C$900 por persona», en una sola cadena. */
export function precioVisible(precio: PrecioPublicado): string {
  const { prefijo, valor, sufijo } = partesDelPrecio(precio);
  return `${prefijo}${valor}${sufijo}`;
}

/** Qué se puede esperar del importe antes de solicitar. */
export function explicacionDelPrecio(precio: PrecioPublicado): string {
  switch (precio.modalidadPrecio) {
    case 'A_CONVENIR':
      return 'Lo acordás con el prestador según lo que necesités.';
    case 'REFERENCIA':
      return 'El prestador todavía no indicó si es un total, un mínimo o una tarifa.';
    case 'DESDE':
      return 'Es un mínimo: el total puede ser mayor.';
    case 'FIJO':
      return esTotalDelTrabajo(precio)
        ? 'Es el total por el trabajo publicado.'
        : 'Es una tarifa: el total depende de la cantidad.';
  }
}

/** La preferencia de quien publica, o `null` si nunca la indicó. */
export function negociacionVisible(precio: PrecioPublicado): string | null {
  if (precio.precioNegociable === null) {
    return null;
  }
  return precio.precioNegociable ? 'Precio negociable' : 'Precio no negociable';
}

/** Solo un precio fijo por trabajo se puede comparar con un presupuesto total. */
export function esTotalDelTrabajo(precio: PrecioPublicado): boolean {
  return precio.modalidadPrecio === 'FIJO' && precio.unidadPrecio === 'TRABAJO';
}
