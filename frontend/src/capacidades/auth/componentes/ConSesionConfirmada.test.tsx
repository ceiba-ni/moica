import { act, screen } from '@testing-library/react';
import type { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { cuerpoDeError, instalarApiFalsa, sesionDeEjemplo } from '../../../pruebas/apiFalsa';
import { renderizarConProveedores } from '../../../pruebas/utilidades';
import { confirmarSesion, fijarSesion, revalidarSesion } from '../cacheDeSesion';
import ConSesionConfirmada from './ConSesionConfirmada';

const SESION = 'GET /api/auth/sesion';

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
    api.responder(SESION, { estado: 200, cuerpo: sesionDeEjemplo() });
    renderizarConProveedores(<ConSesionConfirmada>Borrador de Ana</ConSesionConfirmada>);
    expect(await screen.findByText('Borrador de Ana')).toBeVisible();

    api.responder(SESION, {
      estado: 401,
      cuerpo: cuerpoDeError(401, 'NO_AUTENTICADO', 'Tu sesión no está activa.'),
    });
    otraPestania.postMessage(null);

    await expect.poll(() => screen.queryByText('Borrador de Ana')).toBeNull();
  });

  it('avisa a las demás pestañas cuando aquí cambia la sesión', async () => {
    instalarApiFalsa().responder(SESION, {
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

  it.each([
    ['al volver a preguntar', (cliente: QueryClient) => revalidarSesion(cliente)],
    [
      'al confirmar antes de entregar algo',
      (cliente: QueryClient) => void confirmarSesion(cliente),
    ],
  ])('%s se tapa y suelta el foco antes de pedir la sesión', async (_caso, preguntar) => {
    const api = instalarApiFalsa();
    api.responder(SESION, { estado: 200, cuerpo: sesionDeEjemplo() });
    const { cliente } = renderizarConProveedores(
      <ConSesionConfirmada>
        <textarea aria-label="Mensaje" />
      </ConSesionConfirmada>
    );
    const mensaje = await screen.findByLabelText('Mensaje');
    act(() => mensaje.focus());

    const responder = api.demorar(SESION, { estado: 200, cuerpo: sesionDeEjemplo() });
    const alPedir: { visible: boolean; conFoco: boolean }[] = [];
    const pedir = window.fetch;
    vi.stubGlobal('fetch', (...pedido: Parameters<typeof fetch>) => {
      alPedir.push({
        visible: mensaje.closest('[inert]') === null,
        conFoco: document.activeElement === mensaje,
      });
      return pedir(...pedido);
    });
    preguntar(cliente);

    // Sin esperar nada: ni una respuesta ni el próximo pintado.
    expect(alPedir).toEqual([{ visible: false, conFoco: false }]);
    expect(mensaje).not.toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent('Comprobando tu sesión…');

    responder();
    await expect.poll(() => document.activeElement).toBe(mensaje);
    expect(mensaje).toBeVisible();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('se destapa aunque la respuesta llegue en el acto', async () => {
    const api = instalarApiFalsa();
    api.responder(SESION, { estado: 200, cuerpo: sesionDeEjemplo() });
    const { cliente } = renderizarConProveedores(<ConSesionConfirmada>Algo</ConSesionConfirmada>);
    const contenido = await screen.findByText('Algo');

    revalidarSesion(cliente);
    revalidarSesion(cliente);

    expect(contenido).not.toBeVisible();
    await expect.poll(() => contenido.closest('[inert]')).toBeNull();
    expect(contenido).toBeVisible();
  });
});
