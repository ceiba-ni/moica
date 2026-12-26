import { z } from 'zod';

import {
  importeVisible,
  MAXIMO_DE_UNIDAD,
  MODALIDADES_DE_PRECIO,
  unidadEquivalente,
  UNIDADES_DE_PRECIO,
  type PrecioPublicado,
} from '../../comun/precio';

const MAXIMO_DE_IMPORTE = 9999999999.99;

const textoObligatorio = (maximo: number, vacio: string, largo: string) =>
  z.string().trim().min(1, vacio).max(maximo, largo);

/** Un grupo de radios sin elegir llega como `null`; un `<select>` sin elegir, como cadena vacía. */
const sinElegir = z.union([z.literal(''), z.null()]);

const camposDePrecio = {
  modalidadPrecio: z.union([z.enum(MODALIDADES_DE_PRECIO), sinElegir]),
  precioReferencia: z.string(),
  unidadPrecio: z.union([z.enum(UNIDADES_DE_PRECIO), sinElegir]),
  unidadPersonalizada: z.string(),
  precioNegociable: z.boolean(),
};

export const CAMPOS_DE_PRECIO = [
  'modalidadPrecio',
  'precioReferencia',
  'unidadPrecio',
  'unidadPersonalizada',
  'precioNegociable',
] as const;

type CamposDePrecio = z.input<z.ZodObject<typeof camposDePrecio>>;
type ErroresDePrecio = Partial<Record<keyof CamposDePrecio, string>>;

/**
 * El precio que se enviaría con lo escrito hasta ahora, o qué falta para poder enviarlo.
 *
 * Lo usan la validación y la vista previa, así que lo que se promete es lo que se guarda.
 */
export function leerPrecio(
  campos: CamposDePrecio
): { precio: PrecioPublicado } | { errores: ErroresDePrecio } {
  const base = { moneda: 'NIO', unidadPrecio: null, unidadPersonalizada: null } as const;
  const { modalidadPrecio, unidadPrecio } = campos;

  if (!modalidadPrecio) {
    return { errores: { modalidadPrecio: 'Elegí cómo cobrás este servicio.' } };
  }
  if (modalidadPrecio === 'A_CONVENIR') {
    return {
      precio: { ...base, modalidadPrecio, precioReferencia: null, precioNegociable: true },
    };
  }
  if (modalidadPrecio === 'REFERENCIA') {
    const precioReferencia = Number(campos.precioReferencia);
    return { precio: { ...base, modalidadPrecio, precioReferencia, precioNegociable: null } };
  }

  // Los invisibles se tratan como espacios, igual que en la API.
  const unidad = campos.unidadPersonalizada.replace(/[\s\p{Z}\p{C}]+/gu, ' ').trim();
  const errores: ErroresDePrecio = {};
  const errorDeImporte = revisarImporte(campos.precioReferencia.trim());
  if (errorDeImporte !== undefined) {
    errores.precioReferencia = errorDeImporte;
  }
  if (!unidadPrecio) {
    errores.unidadPrecio = 'Elegí por qué unidad cobrás.';
  } else if (unidadPrecio === 'OTRA' && unidad === '') {
    errores.unidadPersonalizada = 'Escribí el nombre de la unidad.';
  } else if (unidadPrecio === 'OTRA' && unidad.length > MAXIMO_DE_UNIDAD) {
    errores.unidadPersonalizada = `El nombre no puede pasar de ${MAXIMO_DE_UNIDAD} caracteres.`;
  } else if (unidadPrecio === 'OTRA' && unidadEquivalente(unidad) !== null) {
    errores.unidadPersonalizada = 'Esa unidad ya está en la lista: elegila ahí.';
  }
  if (Object.keys(errores).length > 0 || !unidadPrecio) {
    return { errores };
  }
  return {
    precio: {
      ...base,
      modalidadPrecio,
      precioReferencia: Number(campos.precioReferencia),
      unidadPrecio,
      unidadPersonalizada: unidadPrecio === 'OTRA' ? unidad : null,
      precioNegociable: campos.precioNegociable,
    },
  };
}

/** Mira lo escrito y no el número ya convertido: convertir puede redondear en silencio. */
function revisarImporte(escrito: string): string | undefined {
  if (escrito === '') {
    return 'Escribí el importe en córdobas.';
  }
  if (!/^-?\d*\.?\d+$/.test(escrito)) {
    return 'Escribí el importe solo con números.';
  }
  if ((escrito.split('.')[1] ?? '').length > 2) {
    return 'El importe admite como máximo dos decimales.';
  }
  if (Number(escrito) <= 0) {
    return 'El importe debe ser mayor que cero.';
  }
  if (Number(escrito) > MAXIMO_DE_IMPORTE) {
    return `El importe no puede pasar de ${importeVisible(MAXIMO_DE_IMPORTE)}.`;
  }
  return undefined;
}

export const esquemaDeServicio = z
  .object({
    nombre: textoObligatorio(
      150,
      'Escribe el nombre del servicio.',
      'El nombre no puede pasar de 150 caracteres.'
    ),
    descripcion: textoObligatorio(
      3000,
      'Describe el servicio.',
      'La descripción no puede pasar de 3000 caracteres.'
    ),
    idSubcategoriaServicio: z
      .string()
      .trim()
      .min(1, 'Elige una subcategoría.')
      .transform((valor) => Number(valor))
      .refine((valor) => Number.isInteger(valor) && valor > 0, 'Elige una subcategoría.'),
    idCategoriaSecundaria: z.string().transform((valor) => (valor === '' ? null : Number(valor))),
    ...camposDePrecio,
  })
  .transform((datos, contexto) => {
    const lectura = leerPrecio(datos);
    if ('errores' in lectura) {
      for (const [campo, message] of Object.entries(lectura.errores)) {
        contexto.addIssue({ code: 'custom', message, path: [campo] });
      }
      return z.NEVER;
    }
    return {
      nombre: datos.nombre,
      descripcion: datos.descripcion,
      idSubcategoriaServicio: datos.idSubcategoriaServicio,
      idCategoriaSecundaria: datos.idCategoriaSecundaria,
      ...lectura.precio,
    };
  });

export type CamposDeServicio = z.input<typeof esquemaDeServicio>;
export type DatosValidadosDeServicio = z.output<typeof esquemaDeServicio>;
