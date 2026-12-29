import { describe, expect, it } from 'vitest';

import { acuerdoDeEjemplo, ajusteDeEjemplo } from '../../pruebas/apiFalsa';
import {
  cambiaAlcance,
  cambiaHorario,
  cambiaPrecio,
  comoSeCobra,
  conElPrecio,
  desgloseDe,
  diferenciaDe,
  firmasDe,
  marcaDeCambio,
  montoDe,
  nombreDelCambio,
  nombreDelMonto,
  tieneCambioPorResponder,
} from './acuerdos';

const total = (importe: number) =>
  acuerdoDeEjemplo({ importe, total: importe.toFixed(2), unidadPrecio: 'TRABAJO' });
const tarifa = (importe: number, cambios: Parameters<typeof acuerdoDeEjemplo>[0] = {}) =>
  acuerdoDeEjemplo({ importe, total: null, unidadPrecio: 'HORA', ...cambios });

describe('cómo se lee un acuerdo', () => {
  it('distingue un total de una tarifa, y uno vigente de uno que ya no se puede cambiar', () => {
    const porHoras = tarifa(200, { cantidad: 2.5, total: '500.00' });

    expect([montoDe(total(750)), desgloseDe(total(750))]).toEqual(['C$750', 'por trabajo']);
    expect([montoDe(porHoras), desgloseDe(porHoras)]).toEqual([
      'C$500',
      'C$200 por hora, por una cantidad de 2.5',
    ]);
    expect(montoDe(tarifa(200))).toBe('C$200 por hora');
    expect(desgloseDe(tarifa(200))).toMatch(/Es una tarifa/);
    expect(nombreDelMonto(total(750), true)).toBe('Total acordado');
    expect(nombreDelMonto(total(750), false)).toBe('Último total acordado');
    expect(nombreDelMonto(tarifa(200), true)).toBe('Tarifa acordada');
  });

  it.each([
    [total(750), total(900), '+C$150'],
    [total(900), total(750.5), '−C$149.50'],
    [total(750), total(750), 'mismo total'],
    [tarifa(200), tarifa(180), '−C$20 por hora'],
    [tarifa(200), tarifa(200), 'misma tarifa'],
    [tarifa(200), total(900), 'otra forma de cobro'],
    [tarifa(200), tarifa(200, { unidadPrecio: 'DIA' }), 'otra forma de cobro'],
  ])('dice la diferencia solo cuando se puede restar', (antes, despues, texto) => {
    expect(diferenciaDe(antes, despues)).toBe(texto);
  });

  const cuatroHoras = tarifa(200, { cantidad: 4, total: '800.00' });
  const ochoHoras = tarifa(100, { cantidad: 8, total: '800.00' });

  it.each([
    [undefined, total(750), null],
    [total(750), total(900), null],
    [undefined, tarifa(200), null],
    [undefined, cuatroHoras, 'C$200 por hora, por una cantidad de 4'],
    [cuatroHoras, cuatroHoras, null],
    [cuatroHoras, ochoHoras, 'C$100 por hora, por una cantidad de 8'],
    [cuatroHoras, total(800), 'C$800 por trabajo'],
  ])('dice cómo se cobra solo si el monto no alcanza para entenderlo', (previo, acuerdo, texto) => {
    expect(comoSeCobra(previo, acuerdo)).toBe(texto);
  });

  it('resta totales enormes sin perder un centavo', () => {
    const antes = tarifa(1, { cantidad: 1, total: '999999999899999999.99' });
    const despues = tarifa(1, { cantidad: 1, total: '999999999900000000.00' });
    expect(diferenciaDe(antes, despues)).toBe('+C$0.01');
  });

  it.each([
    ['TRABAJO', 900, null, '900.00'],
    ['HORA', 200, null, null],
    ['HORA', 200, 2.5, '500.00'],
    // 0.15 × 0.10 = 0.015: la mitad se redondea hacia arriba, igual que en el servidor.
    ['HORA', 0.15, 0.1, '0.02'],
    ['METRO_CUADRADO', 9999999999.99, 99999999.99, '999999999899000000.00'],
  ] as const)('calcula el total de %s a %d por %s', (unidadPrecio, importe, cantidad, total) => {
    const condiciones = conElPrecio(acuerdoDeEjemplo(), {
      importe,
      unidadPrecio,
      unidadPersonalizada: null,
      cantidad,
    });
    expect(condiciones.total).toBe(total);
  });

  it('nombra un cambio por el monto nuevo y, si no cambia el precio, por lo que cambia', () => {
    const base = total(750);

    expect(nombreDelCambio(base, total(950))).toBe('el cambio a C$950');
    expect(nombreDelCambio(base, { ...base, fechaServicio: '2099-02-01T15:00:00Z' })).toBe(
      'el cambio de horario'
    );
    expect(nombreDelCambio(base, { ...base, alcance: 'Otra cosa' })).toBe('el cambio propuesto');
  });

  it('solo cuenta como cambio lo que alguien notaría', () => {
    const base = acuerdoDeEjemplo();

    expect(cambiaHorario(base, { ...base, fechaServicio: '2099-01-20T09:00:00-06:00' })).toBe(
      false
    );
    expect(cambiaHorario(base, { ...base, fechaServicio: '2099-01-20T09:01:00-06:00' })).toBe(true);
    expect(cambiaAlcance(base, { ...base, alcance: `  ${base.alcance}\n` })).toBe(false);
    expect(cambiaAlcance(base, { ...base, alcance: 'Otra cosa' })).toBe(true);
    expect(cambiaPrecio(base, { ...base })).toBe(false);
    expect(cambiaPrecio(base, { ...base, cantidad: 2 })).toBe(true);
  });

  it('marca un cambio pendiente según a quién le toca responder', () => {
    const conAjuste = (cambios: Parameters<typeof ajusteDeEjemplo>[0]) => ({
      acuerdo: acuerdoDeEjemplo(),
      ajuste: ajusteDeEjemplo(cambios),
    });
    const soloHorario = conAjuste({
      importe: 750,
      total: '750.00',
      fechaServicio: '2099-02-01T15:00:00Z',
    });
    const marcas = (solicitud: ReturnType<typeof conAjuste>) =>
      [1, 2].map((idUsuario) => marcaDeCambio(solicitud, idUsuario));

    expect(marcas(conAjuste({}))).toEqual([
      'Tu cambio, sin respuesta: C$950',
      'Cambio por responder: C$950',
    ]);
    expect(marcas(soloHorario)).toEqual([
      'Tu cambio de horario, sin respuesta',
      'Cambio de horario por responder',
    ]);
    expect(marcas(conAjuste({ estado: 'RECHAZADO' }))).toEqual([null, null]);
    expect([1, 2].map((id) => tieneCambioPorResponder(soloHorario, id))).toEqual([false, true]);
    expect(tieneCambioPorResponder(conAjuste({ estado: 'RETIRADO' }), 2)).toBe(false);
  });

  it('nombra a cada parte como se llamaba al aceptar, y si no se guardó lo dice', () => {
    const acuerdo = acuerdoDeEjemplo();

    expect(firmasDe(acuerdo, 2)).toMatch(
      /^Lo propuso Taller La Esperanza el .* y lo aceptaste vos el .*[^.]\.$/
    );
    expect(firmasDe(acuerdo, 1)).toMatch(
      /^Lo propusiste vos el .* y lo aceptó Ana Cliente el .*[^.]\.$/
    );
    const sinNombres = { ...acuerdo, nombreCliente: null, nombrePrestador: null };
    expect(firmasDe(sinNombres, 1)).toMatch(
      /^Lo propusiste vos el .* y lo aceptó el cliente el .*[^.]\. No quedó registrado su nombre\.$/
    );
    expect(firmasDe(sinNombres, 2)).toMatch(
      /^Lo propuso el prestador el .* y lo aceptaste vos el .*[^.]\. No quedó registrado su nombre\.$/
    );
  });

  it('dice cuándo se propuso y cuándo se aceptó, en hora de Nicaragua', () => {
    // El dispositivo puede estar en otra hora: en UTC ya es el día siguiente.
    const acuerdo = acuerdoDeEjemplo({
      fechaPropuesta: '2027-01-16T03:29:00Z',
      fechaAceptacion: '2027-01-16T03:30:00Z',
    });

    expect(firmasDe(acuerdo, 1)).toMatch(
      /^Lo propusiste vos el 15 ene 2027, 9:29\D+ y lo aceptó Ana Cliente el 15 ene 2027, 9:30\D+$/
    );
    expect(firmasDe(acuerdo, 2)).toMatch(
      /^Lo propuso Taller La Esperanza el 15 ene 2027, 9:29\D+ y lo aceptaste vos el 15 ene 2027, 9:30\D+$/
    );
  });
});
