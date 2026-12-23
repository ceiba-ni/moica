import { describe, expect, it } from 'vitest';

import {
  esTotalDelTrabajo,
  explicacionDelPrecio,
  importeVisible,
  negociacionVisible,
  precioVisible,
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
  ])('conserva los centavos de %s', (importe, texto) => {
    expect(importeVisible(importe)).toBe(texto);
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
