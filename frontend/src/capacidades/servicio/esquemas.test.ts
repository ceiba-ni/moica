import { describe, expect, it } from 'vitest';

import { leerPrecio } from './esquemas';

const campos = {
  modalidadPrecio: 'FIJO',
  precioReferencia: '500',
  unidadPrecio: 'TRABAJO',
  unidadPersonalizada: '',
  precioNegociable: false,
} as const;

describe('leerPrecio', () => {
  it.each([
    ['0.01', 0.01],
    ['499.99', 499.99],
    ['9999999999.99', 9999999999.99],
  ])('acepta %s sin cambiarlo', (escrito, precioReferencia) => {
    expect(leerPrecio({ ...campos, precioReferencia: escrito })).toMatchObject({
      precio: { precioReferencia, moneda: 'NIO' },
    });
  });

  it.each([
    ['', /Escribí el importe/],
    ['0', /mayor que cero/],
    ['0.00', /mayor que cero/],
    ['-5', /mayor que cero/],
    ['0.001', /dos decimales/],
    ['499.999', /dos decimales/],
    ['10000000000', /no puede pasar/],
    ['9999999999.991', /dos decimales/],
    ['1e3', /solo con números/],
  ])('rechaza «%s» sin redondear', (escrito, precioReferencia) => {
    expect(leerPrecio({ ...campos, precioReferencia: escrito })).toEqual({
      errores: { precioReferencia: expect.stringMatching(precioReferencia) as string },
    });
  });

  it('exige un nombre visible de hasta 30 caracteres para otra unidad', () => {
    const otra = { ...campos, unidadPrecio: 'OTRA' } as const;
    for (const unidadPersonalizada of ['', '   ', '\u200b\u00a0', 'a'.repeat(31)]) {
      expect(leerPrecio({ ...otra, unidadPersonalizada })).toHaveProperty(
        'errores.unidadPersonalizada'
      );
    }
    expect(leerPrecio({ ...otra, unidadPersonalizada: ' a   b ' })).toHaveProperty(
      'precio.unidadPersonalizada',
      'a b'
    );
    expect(leerPrecio({ ...otra, unidadPersonalizada: 'a'.repeat(30) })).toHaveProperty('precio');
  });

  it('no deja escribir a mano una unidad de la lista', () => {
    const otra = { ...campos, unidadPrecio: 'OTRA' } as const;
    for (const unidadPersonalizada of ['trabajo', ' TRABAJO ', 'por trabajo', 'Día', 'm²']) {
      expect(leerPrecio({ ...otra, unidadPersonalizada })).toEqual({
        errores: { unidadPersonalizada: 'Esa unidad ya está en la lista: elegila ahí.' },
      });
    }
    expect(leerPrecio({ ...otra, unidadPersonalizada: 'persona' })).toHaveProperty('precio');
  });

  it('no arrastra datos que la modalidad o la unidad no usan', () => {
    const sobrantes = { ...campos, unidadPersonalizada: 'persona', precioNegociable: true };
    expect(leerPrecio(sobrantes)).toHaveProperty('precio.unidadPersonalizada', null);
    expect(leerPrecio({ ...sobrantes, modalidadPrecio: 'A_CONVENIR' })).toEqual({
      precio: {
        moneda: 'NIO',
        modalidadPrecio: 'A_CONVENIR',
        precioReferencia: null,
        unidadPrecio: null,
        unidadPersonalizada: null,
        precioNegociable: true,
      },
    });
  });
});
