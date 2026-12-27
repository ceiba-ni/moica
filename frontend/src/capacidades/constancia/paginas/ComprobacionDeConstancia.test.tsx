import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '../../../App';
import { cuerpoDeError, instalarApiFalsa, type ApiFalsa } from '../../../pruebas/apiFalsa';
import { renderizarConProveedores } from '../../../pruebas/utilidades';

const CODIGO = 'MOI-7K4Q-9XPD-2M3T';
const PEDIDO = 'GET /api/constancias/MOI7K4Q9XPD2M3T';

describe('Comprobar el código de una constancia', () => {
  let api: ApiFalsa;

  beforeEach(() => {
    api = instalarApiFalsa();
    api.responder('GET /api/auth/sesion', {
      estado: 401,
      cuerpo: cuerpoDeError(401, 'NO_AUTENTICADO', 'Tu sesión no está activa.'),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function reconocer(cambios: { hayUnoPosterior?: boolean } = {}) {
    api.responder(PEDIDO, {
      estado: 200,
      cuerpo: {
        codigo: CODIGO,
        fechaAcuerdo: '2027-01-16T16:52:00Z',
        hayUnoPosterior: false,
        ...cambios,
      },
    });
  }

  it('sin cuenta dice que Moica la emitió, cuándo se acordó y qué no prueba', async () => {
    reconocer();
    renderizarConProveedores(<App />, `/verificar/${CODIGO}`);

    const titulo = await screen.findByRole('heading', { name: 'El código es auténtico' });
    expect(titulo).toHaveFocus();
    expect(screen.getByText(CODIGO)).toBeVisible();
    // En hora de Nicaragua, no en la del servidor.
    expect(screen.getByText(/16 ene 2027, 10:52/)).toBeVisible();
    expect(screen.getByText('Sí. No hay un acuerdo posterior.')).toBeVisible();
    expect(
      screen.getByRole('region', { name: 'Esto no confirma lo que dice el papel' })
    ).toHaveTextContent('Alguien pudo cambiar un número en la copia y dejar el mismo código.');
    expect(screen.getByText(/no es una factura/)).toHaveTextContent('Moica no verifica el pago');
  });

  it('avisa que después se aceptó otro acuerdo', async () => {
    reconocer({ hayUnoPosterior: true });
    renderizarConProveedores(<App />, `/verificar/${CODIGO}`);

    expect(
      await screen.findByText('No. Después de esta constancia se aceptó otro acuerdo.')
    ).toBeVisible();
  });

  it('un código que no existe se puede corregir ahí mismo', async () => {
    const persona = userEvent.setup();
    reconocer();
    renderizarConProveedores(<App />, '/verificar/MOI-7K4Q-9XPD-2M3X');

    expect(await screen.findByRole('heading', { name: 'No encontramos ese código' })).toHaveFocus();
    const campo = screen.getByLabelText('Código de la constancia');
    expect(campo).toHaveValue('MOI-7K4Q-9XPD-2M3X');

    await persona.clear(campo);
    await persona.type(campo, 'MOI 7K4Q 9XPD 2M3T{Enter}');
    expect(await screen.findByRole('heading', { name: 'El código es auténtico' })).toHaveFocus();
  });

  it('se puede escribir el código a mano y no deja comprobar uno vacío', async () => {
    const persona = userEvent.setup();
    reconocer();
    renderizarConProveedores(<App />, '/verificar');

    const boton = await screen.findByRole('button', { name: 'Comprobar el código' });
    await persona.click(boton);
    expect(screen.getByRole('alert')).toHaveTextContent('Escribí el código');

    await persona.type(screen.getByLabelText('Código de la constancia'), ` ${CODIGO} `);
    await persona.click(boton);
    expect(await screen.findByRole('heading', { name: 'El código es auténtico' })).toBeVisible();
  });

  it.each(['../auth/sesion', '%', 'á/é?x=1'])(
    'lo que se escriba no cambia a qué recurso se pregunta: %s',
    async (escrito) => {
      renderizarConProveedores(<App />, `/verificar/${encodeURIComponent(escrito)}`);

      await screen.findByRole('heading', { name: 'No encontramos ese código' });
      const pedidos = api.peticiones
        .map(({ ruta }) => ruta)
        .filter((ruta) => ruta.includes('const'));
      expect(pedidos).toHaveLength(1);
      expect(pedidos[0]).toMatch(/^\/api\/constancias\/[a-z0-9-]+$/i);
    }
  );

  it('un fallo no se confunde con un código falso y deja reintentar', async () => {
    const persona = userEvent.setup();
    api.rechazar(PEDIDO);
    renderizarConProveedores(<App />, `/verificar/${CODIGO}`);

    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos comprobar el código.');
    expect(screen.queryByText('No encontramos ese código')).not.toBeInTheDocument();

    reconocer();
    await persona.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('heading', { name: 'El código es auténtico' })).toBeVisible();
  });
});
