import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '../../App';
import { cuerpoDeError, instalarApiFalsa } from '../../pruebas/apiFalsa';
import { renderizarConProveedores } from '../../pruebas/utilidades';

describe('página Seguridad en Moica', () => {
  beforeEach(() => {
    const api = instalarApiFalsa();
    api.responder('GET /api/auth/sesion', {
      estado: 401,
      cuerpo: cuerpoDeError(401, 'NO_AUTENTICADO', 'Tu sesión no está activa.'),
    });
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('se abre desde el pie sin sesión', async () => {
    const persona = userEvent.setup();
    renderizarConProveedores(<App />);

    await persona.click(screen.getByRole('link', { name: 'Seguridad' }));

    expect(screen.getByRole('heading', { level: 1, name: 'Seguridad en Moica' })).toBeVisible();
  });

  it('responde primero quién ve el contacto y deja las reglas sin desplegables', () => {
    renderizarConProveedores(<App />, '/seguridad-en-moica');

    const principal = screen.getByRole('main');
    expect(within(principal).getAllByRole('heading', { level: 2 })[0]).toHaveTextContent(
      '¿Quién puede ver mi contacto?'
    );
    expect(principal.querySelector('details')).toBeNull();
    expect(principal).toHaveTextContent(
      'De entrada, solo quien lo contrata; si quiere, puede mostrarlos en su perfil público'
    );
    expect(principal).toHaveTextContent('eso no contrata nada ni muestra teléfonos o correos');
    expect(principal).toHaveTextContent('Una insignia no garantiza la calidad del trabajo');
    expect(principal).toHaveTextContent(
      'no hace falta haber conversado, recibido una oferta ni contratado'
    );
  });

  it('enlaza solo destinos reales', () => {
    renderizarConProveedores(<App />, '/seguridad-en-moica');

    const principal = within(screen.getByRole('main'));
    for (const [nombre, destino] of [
      ['Mis solicitudes', '/solicitudes'],
      ['Abrir el Centro de ayuda', '/centro-de-ayuda'],
      ['Ajustar la seguridad de mi cuenta', '/seguridad'],
      ['Explorar servicios', '/explorar'],
    ] as const) {
      expect(principal.getByRole('link', { name: nombre })).toHaveAttribute('href', destino);
    }
  });
});
