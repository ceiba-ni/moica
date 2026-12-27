import { z } from 'zod';

import {
  leerImporte,
  MAXIMO_DE_UNIDAD,
  unidadEquivalente,
  UNIDADES_DE_PRECIO,
} from '../../comun/precio';
import type { PrecioAProponer } from './tipos';

const textoObligatorio = (maximo: number, vacio: string, largo: string) =>
  z.string().trim().min(1, vacio).max(maximo, largo);

export const esquemaDeContratacion = z.object({
  descripcionNecesidad: textoObligatorio(
    3000,
    'Describe lo que necesitas.',
    'La descripción no puede pasar de 3000 caracteres.'
  ),
  idMunicipio: z
    .string()
    .trim()
    .min(1, 'Elige el municipio.')
    .transform((valor) => Number(valor))
    .refine((valor) => Number.isInteger(valor) && valor > 0, 'Elige el municipio.'),
  indicacionUbicacion: textoObligatorio(
    2000,
    'Indica la dirección, el sector o una referencia.',
    'La ubicación no puede pasar de 2000 caracteres.'
  ),
  fechaPreferida: z
    .string()
    .trim()
    .transform((valor) => (valor === '' ? null : valor))
    .refine(
      (valor) => valor === null || /^\d{4}-\d{2}-\d{2}$/.test(valor),
      'Si indicas una fecha, usa el formato de calendario.'
    ),
});

export type CamposDeContratacion = z.input<typeof esquemaDeContratacion>;
export type DatosValidadosDeContratacion = z.output<typeof esquemaDeContratacion>;

const camposDelPrecio = {
  importe: z.string().trim(),
  unidadPrecio: z.enum(UNIDADES_DE_PRECIO),
  unidadPersonalizada: z.string(),
  cantidad: z.string().trim(),
};

export type CamposDelPrecio = z.input<z.ZodObject<typeof camposDelPrecio>>;

type Fallar = (campo: string, mensaje: string) => void;

/**
 * El precio de una oferta o de un cambio, o `null` si algo no se puede leer.
 *
 * El importe y la cantidad se leen del texto, igual que al publicar: `Number` redondearía en
 * silencio y se ofertaría una cifra distinta de la escrita.
 */
function leerPrecio(campos: CamposDelPrecio, fallar: Fallar): PrecioAProponer | null {
  const propia = campos.unidadPrecio === 'OTRA';
  const unidad = campos.unidadPersonalizada.replace(/[\s\p{Z}\p{C}]+/gu, ' ').trim();
  const importe = leerImporte(campos.importe);
  const cantidad = campos.cantidad === '' ? null : leerImporte(campos.cantidad);

  if (importe === null) {
    fallar('importe', 'Escribí un importe mayor que cero, con hasta dos decimales.');
  }
  if (campos.cantidad !== '' && (cantidad === null || cantidad > 99_999_999.99)) {
    fallar('cantidad', 'Escribí una cantidad mayor que cero, con hasta dos decimales.');
  }
  if (propia && unidad === '') {
    fallar('unidadPersonalizada', 'Escribí el nombre de la unidad.');
  } else if (propia && unidad.length > MAXIMO_DE_UNIDAD) {
    fallar('unidadPersonalizada', `El nombre no puede pasar de ${MAXIMO_DE_UNIDAD} caracteres.`);
  } else if (propia && unidadEquivalente(unidad) !== null) {
    fallar('unidadPersonalizada', 'Esa unidad ya está en la lista: elegila ahí.');
  }
  return importe === null
    ? null
    : {
        importe,
        unidadPrecio: campos.unidadPrecio,
        unidadPersonalizada: propia ? unidad : null,
        cantidad: campos.unidadPrecio === 'TRABAJO' ? null : cantidad,
      };
}

/** El horario escrito en el campo, como instante. Nicaragua no cambia de hora: siempre UTC-6. */
function leerHorario(horario: string, fallar: Fallar): string {
  const fechaServicio = `${horario.slice(0, 16)}:00-06:00`;
  const instante = new Date(fechaServicio).getTime();
  if (Number.isNaN(instante) || instante <= Date.now()) {
    fallar('horario', 'La fecha y la hora deben ser futuras.');
  }
  return fechaServicio;
}

/** Una propuesta tal como se escribe y como viaja. */
export const esquemaDeOferta = z
  .object({
    ...camposDelPrecio,
    alcance: textoObligatorio(
      3000,
      'Escribí qué incluye el trabajo.',
      'El alcance no puede pasar de 3000 caracteres.'
    ),
    horario: z.string().trim().min(1, 'Indicá la fecha y la hora.'),
  })
  .transform((campos, contexto) => {
    const fallar: Fallar = (campo, message) =>
      contexto.addIssue({ code: 'custom', message, path: [campo] });
    const precio = leerPrecio(campos, fallar);
    const fechaServicio = leerHorario(campos.horario, fallar);
    if (contexto.issues.length > 0 || precio === null) {
      return z.NEVER;
    }
    return { ...precio, alcance: campos.alcance, fechaServicio };
  });

export type CamposDeOferta = z.input<typeof esquemaDeOferta>;
export type DatosValidadosDeOferta = z.output<typeof esquemaDeOferta>;

export const esquemaDeCancelacion = z.object({
  motivo: textoObligatorio(
    2000,
    'Indica el motivo de la cancelación.',
    'El motivo no puede pasar de 2000 caracteres.'
  ),
});

export type CamposDeCancelacion = z.input<typeof esquemaDeCancelacion>;

/**
 * El reporte que abre un caso de moderación.
 *
 * Los dos topes son los mismos que valida `ReporteAPresentar` en el backend: el motivo
 * respeta el ancho de la columna `varchar(120)` y la descripción usa el límite de
 * aplicación de 3000 caracteres, el mismo que la descripción de una solicitud.
 */
export const esquemaDeReporte = z.object({
  motivo: textoObligatorio(
    120,
    'Indica el motivo del reporte.',
    'El motivo no puede pasar de 120 caracteres.'
  ),
  descripcion: textoObligatorio(
    3000,
    'Describe lo que ocurrió.',
    'La descripción no puede pasar de 3000 caracteres.'
  ),
});

export type CamposDeReporte = z.input<typeof esquemaDeReporte>;
