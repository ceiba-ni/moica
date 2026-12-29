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

/** Las unidades como se ofrecen en un selector, al publicar y al ofertar. */
export const UNIDADES_PARA_ELEGIR = [
  { valor: 'TRABAJO', etiqueta: 'Por trabajo' },
  { valor: 'HORA', etiqueta: 'Por hora' },
  { valor: 'DIA', etiqueta: 'Por día' },
  { valor: 'UNIDAD', etiqueta: 'Por unidad' },
  { valor: 'METRO_CUADRADO', etiqueta: 'Por metro cuadrado (m²)' },
  { valor: 'OTRA', etiqueta: 'Otra' },
] as const;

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

/** Solo los datos del precio, para guardar qué tenía delante quien envía una solicitud. */
export function soloPrecio(origen: PrecioPublicado): PrecioPublicado {
  return {
    precioReferencia: origen.precioReferencia,
    moneda: origen.moneda,
    modalidadPrecio: origen.modalidadPrecio,
    unidadPrecio: origen.unidadPrecio,
    unidadPersonalizada: origen.unidadPersonalizada,
    precioNegociable: origen.precioNegociable,
  };
}

/** C$800 fijo, desde C$800 y C$800 por hora no son el mismo precio. */
export function esElMismoPrecio(uno: PrecioPublicado, otro: PrecioPublicado): boolean {
  return JSON.stringify(soloPrecio(uno)) === JSON.stringify(soloPrecio(otro));
}

const SIMBOLOS: Record<PrecioPublicado['moneda'], string> = { NIO: 'C$' };

type UnidadDeLaLista = Exclude<UnidadPrecio, 'OTRA'>;

const NOMBRES_DE_UNIDAD: Record<UnidadDeLaLista, string> = {
  TRABAJO: 'trabajo',
  HORA: 'hora',
  DIA: 'día',
  UNIDAD: 'unidad',
  METRO_CUADRADO: 'm²',
};

/** Las mismas listas que `UnidadPrecio.equivalenteA` en la API. */
const EQUIVALENTES: Record<UnidadDeLaLista, string[]> = {
  TRABAJO: ['trabajo', 'trabajos'],
  HORA: ['hora', 'horas', 'h', 'hr', 'hrs'],
  DIA: ['dia', 'dias'],
  UNIDAD: ['unidad', 'unidades', 'ud', 'uds', 'und', 'unds'],
  METRO_CUADRADO: [
    'm2',
    'mt2',
    'mts2',
    'metro2',
    'metros2',
    'mcuadrado',
    'metrocuadrado',
    'metroscuadrados',
  ],
};
const ANTES = ['por', 'cada', 'el', 'la', 'un', 'una', 'al', 'x', '1'];
const DESPUES = ['completo', 'completa', 'entero', 'entera', 'total'];

/**
 * La unidad de la lista que ya dice ese nombre, o `null` si es propio, como «persona».
 *
 * No mira mayúsculas, tildes, espacios, plural ni artículos: «por trabajo» escrito a mano se
 * leería igual que el total por trabajo y sin embargo sería una tarifa.
 */
export function unidadEquivalente(nombre: string): UnidadDeLaLista | null {
  const palabras = nombre
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((palabra) => palabra !== '');
  while (palabras.length > 1 && ANTES.includes(palabras[0] ?? '')) {
    palabras.shift();
  }
  while (palabras.length > 1 && DESPUES.includes(palabras.at(-1) ?? '')) {
    palabras.pop();
  }
  const junto = palabras.join('');
  const unidades = Object.keys(EQUIVALENTES) as UnidadDeLaLista[];
  return unidades.find((unidad) => EQUIVALENTES[unidad].includes(junto)) ?? null;
}

/**
 * Un importe escrito con decimales exactos, entre 0.01 y 9999999999.99, o `null`.
 *
 * Mira el texto y no el número ya convertido: `Number` acepta `0x100` y mostrar `499.999` lo
 * redondea, así que se leería un importe distinto del que se compara.
 */
export function leerImporte(escrito: string): number | null {
  const importe = /^\d{1,10}(\.\d{1,2})?$/.test(escrito) ? Number(escrito) : 0;
  return importe > 0 ? importe : null;
}

/**
 * «C$500», «C$499.99» o «C$1,000»: los centavos aparecen solo si existen.
 *
 * Un total llega como texto decimal, porque puede tener más cifras de las que un `number` conserva:
 * se muestra tal cual, sin convertirlo.
 */
export function importeVisible(
  importe: number | string,
  moneda: PrecioPublicado['moneda'] = 'NIO'
): string {
  const exacto = typeof importe === 'number' ? importe.toFixed(2) : importe;
  const [entero = '0', centavos = '00'] = exacto.split('.');
  const cifra = BigInt(entero).toLocaleString('es-NI');
  return `${SIMBOLOS[moneda]}${cifra}${centavos === '00' ? '' : `.${centavos}`}`;
}

function nombreDeUnidad(precio: PrecioPublicado): string {
  if (precio.unidadPrecio === null || precio.unidadPrecio === 'OTRA') {
    const propia = precio.unidadPersonalizada ?? '';
    // Ya no se puede guardar, pero una fila anterior no debe pasar por la unidad de la lista.
    return unidadEquivalente(propia) === null ? propia : `«${propia}» (unidad propia)`;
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

/**
 * El precio de antes y el de ahora, escritos para que se note qué cambió.
 *
 * Si cambió la preferencia de negociar se dice en los dos: con el mismo importe, «C$800 por
 * trabajo» se leería dos veces igual.
 */
export function textosDelCambio(
  antes: PrecioPublicado,
  ahora: PrecioPublicado
): { antes: string; ahora: string } {
  if (antes.precioNegociable === ahora.precioNegociable) {
    return { antes: precioVisible(antes), ahora: precioVisible(ahora) };
  }
  const conPreferencia = (precio: PrecioPublicado) =>
    `${precioVisible(precio)} (${negociacionVisible(precio)?.toLowerCase() ?? 'sin indicar si se negocia'})`;
  return { antes: conPreferencia(antes), ahora: conPreferencia(ahora) };
}

/** Solo un precio fijo por trabajo se puede comparar con un presupuesto total. */
export function esTotalDelTrabajo(precio: PrecioPublicado): boolean {
  return precio.modalidadPrecio === 'FIJO' && precio.unidadPrecio === 'TRABAJO';
}

/**
 * Con qué otros precios se puede comparar este, para separar los que no son comparables.
 *
 * Los servicios ordenados por precio llegan ya agrupados: aquí solo se decide cómo se llama el
 * grupo de cada uno.
 */
export function grupoDePrecio(precio: PrecioPublicado): string {
  if (precio.precioReferencia === null) {
    return 'A convenir';
  }
  if (precio.modalidadPrecio === 'REFERENCIA') {
    return 'Importe de referencia';
  }
  const esDesde = precio.modalidadPrecio === 'DESDE';
  if (precio.unidadPrecio === 'TRABAJO') {
    return esDesde ? 'Desde, por trabajo' : 'Total fijo por trabajo';
  }
  return `${esDesde ? 'Desde, por' : 'Por'} ${nombreDeUnidad(precio)}`;
}

/**
 * «Persona» y «persona» son la misma unidad propia; «1/2 kg» y «1-2 kg», no.
 *
 * No miran mayúsculas, tildes ni espacios de más. Es la regla con la que la API ordena
 * (`BusquedaDeServiciosRepository`): si cambia una, cambia la otra.
 */
export function mismoGrupoDePrecio(uno: string, otro: string): boolean {
  return claveDeGrupo(uno) === claveDeGrupo(otro);
}

function claveDeGrupo(nombre: string): string {
  return nombre
    .normalize('NFKD')
    .toLowerCase()
    .replaceAll('n\u0303', 'ñ')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
