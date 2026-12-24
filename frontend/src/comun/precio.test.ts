import { describe, expect, it } from 'vitest';

import {
  esTotalDelTrabajo,
  explicacionDelPrecio,
  importeVisible,
  leerImporte,
  negociacionVisible,
  precioVisible,
  textosDelCambio,
  unidadEquivalente,
  type PrecioPublicado,
} from './precio';

function precio(cambios: Partial<PrecioPublicado> = {}): PrecioPublicado {
  return {
    precioReferencia: 500,
    moneda: 'NIO',
    modalidadPrecio: 'FIJO',
    unidadPrecio: 'TRABAJO',
    unidadPersonalizada: null,
    precioNegociable: false,
    ...cambios,
  };
}

const aConvenir = precio({
  precioReferencia: null,
  modalidadPrecio: 'A_CONVENIR',
  unidadPrecio: null,
  precioNegociable: true,
});
const referencia = precio({
  modalidadPrecio: 'REFERENCIA',
  unidadPrecio: null,
  precioNegociable: null,
});

describe('precio de un servicio', () => {
  it.each([
    ['C$250 por trabajo', precio({ precioReferencia: 250 })],
    ['Desde C$450 por trabajo', precio({ precioReferencia: 450, modalidadPrecio: 'DESDE' })],
    ['C$150 por hora', precio({ precioReferencia: 150, unidadPrecio: 'HORA' })],
    ['C$500 por día', precio({ unidadPrecio: 'DIA' })],
    ['C$500 por unidad', precio({ unidadPrecio: 'UNIDAD' })],
    ['C$500 por m²', precio({ unidadPrecio: 'METRO_CUADRADO' })],
    [
      'Desde C$900 por persona',
      precio({
        precioReferencia: 900,
        modalidadPrecio: 'DESDE',
        unidadPrecio: 'OTRA',
        unidadPersonalizada: 'persona',
      }),
    ],
    ['A convenir', aConvenir],
    ['C$500 de referencia', referencia],
  ])('se lee «%s»', (texto, publicado) => {
    expect(precioVisible(publicado)).toBe(texto);
  });

  it.each([
    [0.01, 'C$0.01'],
    [499.99, 'C$499.99'],
    [499.9, 'C$499.90'],
    [1000, 'C$1,000'],
    [9999999999.99, 'C$9,999,999,999.99'],
    ['12345678899987654.32', 'C$12,345,678,899,987,654.32'],
    ['600.00', 'C$600'],
  ])('conserva los centavos de %s', (importe, texto) => {
    expect(importeVisible(importe)).toBe(texto);
  });

  it.each([
    'trabajo',
    'TRABAJO',
    ' Por  el trabajo ',
    'tra\u200bbajo',
    'Trabajos',
    'trabajo completo',
    'ｔｒａｂａｊｏ',
    'hora(s)',
    'Día',
    'unidad',
    'm²',
    'Metros cuadrados',
  ])('«%s» ya es una unidad de la lista', (nombre) => {
    expect(unidadEquivalente(nombre)).not.toBeNull();
  });

  it.each(['persona', 'sesión', 'metro', 'medio día', 'hora y media', 'trabajador', 'm3', 'por'])(
    '«%s» es un nombre propio',
    (nombre) => {
      expect(unidadEquivalente(nombre)).toBeNull();
    }
  );

  it('una fila anterior con un nombre de la lista no se lee como el total', () => {
    const ambiguo = precio({
      precioReferencia: 499.99,
      unidadPrecio: 'OTRA',
      unidadPersonalizada: 'trabajo',
    });
    expect(precioVisible(ambiguo)).toBe('C$499.99 por «trabajo» (unidad propia)');
    expect(precioVisible(ambiguo)).not.toBe(precioVisible(precio({ precioReferencia: 499.99 })));
    expect(esTotalDelTrabajo(ambiguo)).toBe(false);
  });

  it.each([
    ['0.01', 0.01],
    ['500', 500],
    ['500.0', 500],
    ['499.99', 499.99],
    ['9999999999.99', 9999999999.99],
  ])('lee el importe exacto «%s»', (escrito, importe) => {
    expect(leerImporte(escrito)).toBe(importe);
  });

  it.each([
    '',
    '0',
    '0.00',
    '0.001',
    '499.999',
    '10000000000',
    '9999999999.991',
    '0x100',
    '1e3',
    '-5',
    '+5',
    ' 500',
    '500.',
    '.5',
    '1,000',
    'Infinity',
    '٥٠٠',
  ])('no redondea ni adivina «%s»', (escrito) => {
    expect(leerImporte(escrito)).toBeNull();
  });

  it('un cambio que solo toca la negociación también se nota', () => {
    const cerrado = precio({ precioReferencia: 800, precioNegociable: false });

    expect(textosDelCambio(cerrado, { ...cerrado, precioNegociable: true })).toEqual({
      antes: 'C$800 por trabajo (precio no negociable)',
      ahora: 'C$800 por trabajo (precio negociable)',
    });
    expect(textosDelCambio({ ...cerrado, precioNegociable: null }, cerrado).antes).toBe(
      'C$800 por trabajo (sin indicar si se negocia)'
    );
    expect(textosDelCambio(cerrado, { ...cerrado, precioReferencia: 900 })).toEqual({
      antes: 'C$800 por trabajo',
      ahora: 'C$900 por trabajo',
    });
  });

  it('solo un fijo por trabajo es un total', () => {
    expect(esTotalDelTrabajo(precio())).toBe(true);
    expect(esTotalDelTrabajo(precio({ modalidadPrecio: 'DESDE' }))).toBe(false);
    expect(esTotalDelTrabajo(precio({ unidadPrecio: 'HORA' }))).toBe(false);
    expect(esTotalDelTrabajo(referencia)).toBe(false);
    expect(esTotalDelTrabajo(aConvenir)).toBe(false);
  });

  it('explica cada modalidad y no inventa una preferencia que nadie indicó', () => {
    expect(explicacionDelPrecio(precio())).toMatch(/total por el trabajo/);
    expect(explicacionDelPrecio(precio({ unidadPrecio: 'HORA' }))).toMatch(/tarifa/);
    expect(explicacionDelPrecio(precio({ modalidadPrecio: 'DESDE' }))).toMatch(/mínimo/);
    expect(explicacionDelPrecio(referencia)).toMatch(/todavía no indicó/);
    expect(negociacionVisible(precio({ precioNegociable: true }))).toBe('Precio negociable');
    expect(negociacionVisible(precio())).toBe('Precio no negociable');
    expect(negociacionVisible(aConvenir)).toBe('Precio negociable');
    expect(negociacionVisible(referencia)).toBeNull();
  });
});
