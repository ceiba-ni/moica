import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { cuerpoDeError, instalarApiFalsa, sesionDeEjemplo } from '../../../pruebas/apiFalsa';
import { renderizarConProveedores } from '../../../pruebas/utilidades';
import { fijarSesion } from '../cacheDeSesion';
import ConSesionConfirmada from './ConSesionConfirmada';

describe('contenido que solo se muestra con la sesión confirmada', () => {
  let otraPestania: BroadcastChannel;

  beforeEach(() => {
    otraPestania = new BroadcastChannel('moica-sesion');
  });
  afterEach(() => {
    otraPestania.close();
    vi.unstubAllGlobals();
  });

  it('desaparece en cuanto otra pestaña avisa de que la sesión terminó, sin recuperar el foco', async () => {
    const api = instalarApiFalsa();
    api.responder('GET /api/auth/sesion', { estado: 200, cuerpo: sesionDeEjemplo() });
    renderizarConProveedores(<ConSesionConfirmada>Borrador de Ana</ConSesionConfirmada>);
    expect(await screen.findByText('Borrador de Ana')).toBeVisible();

    api.responder('GET /api/auth/sesion', {
      estado: 401,
      cuerpo: cuerpoDeError(401, 'NO_AUTENTICADO', 'Tu sesión no está activa.'),
    });
    otraPestania.postMessage(null);

    await expect.poll(() => screen.queryByText('Borrador de Ana')).toBeNull();
  });

  it('avisa a las demás pestañas cuando aquí cambia la sesión', async () => {
    instalarApiFalsa().responder('GET /api/auth/sesion', {
      estado: 200,
      cuerpo: sesionDeEjemplo(),
    });
    const aviso = new Promise((resolver) => {
      otraPestania.onmessage = resolver;
    });
    const { cliente } = renderizarConProveedores(<ConSesionConfirmada>Algo</ConSesionConfirmada>);

    fijarSesion(cliente, null);

    await expect(aviso).resolves.toBeDefined();
  });
});
