import { describe, expect, it } from 'vitest';

import { acuerdoDeEjemplo } from '../../pruebas/apiFalsa';
import {
  cambiaAlcance,
  cambiaHorario,
  cambiaPrecio,
  desgloseDe,
  diferenciaDe,
  firmasDe,
  montoDe,
  nombreDelMonto,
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

  it('resta totales enormes sin perder un centavo', () => {
    const antes = tarifa(1, { cantidad: 1, total: '999999999899999999.99' });
    const despues = tarifa(1, { cantidad: 1, total: '999999999900000000.00' });
    expect(diferenciaDe(antes, despues)).toBe('+C$0.01');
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

  it('nombra a cada parte como se llamaba al aceptar, y si no se guardó, como hoy', () => {
    const acuerdo = acuerdoDeEjemplo();

    expect(firmasDe(acuerdo, 2, 'Nombre de hoy')).toMatch(
      /^Lo propuso Taller La Esperanza y lo aceptaste vos el .*\.$/
    );
    expect(firmasDe(acuerdo, 1, 'Nombre de hoy')).toMatch(
      /^Lo propusiste vos y lo aceptó Ana Cliente el .*[^.]\.$/
    );
    expect(firmasDe({ ...acuerdo, nombreCliente: null }, 1, 'Nombre de hoy')).toMatch(
      /lo aceptó Nombre de hoy/
    );
  });
});
