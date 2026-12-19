import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '../../App';
import { cuerpoDeError, instalarApiFalsa, sesionDeEjemplo } from '../../pruebas/apiFalsa';
import { renderizarConProveedores } from '../../pruebas/utilidades';

const TITULO = 'Contratá o ofrecé servicios con la misma cuenta';

describe('página Para empresas', () => {
  let api: ReturnType<typeof instalarApiFalsa>;

  beforeEach(() => {
    api = instalarApiFalsa();
    api.responder('GET /api/auth/sesion', {
      estado: 401,
      cuerpo: cuerpoDeError(401, 'NO_AUTENTICADO', 'Tu sesión no está activa.'),
    });
    // jsdom no implementa el desplazamiento; basta con saber que se pidió.
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('presenta los dos recorridos con su acción hacia la búsqueda y hacia ofrecer', () => {
    renderizarConProveedores(<App />, '/para-empresas');

    expect(screen.getByRole('heading', { level: 1, name: TITULO })).toBeVisible();
    const recorridos = screen.getByRole('region', { name: 'Elegí por dónde empezar' });
    expect(within(recorridos).getAllByRole('heading', { level: 3 })).toHaveLength(2);
    expect(within(recorridos).getByRole('link', { name: 'Buscá un servicio' })).toHaveAttribute(
      'href',
      '/explorar'
    );
    expect(
      within(recorridos).getByRole('link', { name: 'Convertite en prestador' })
    ).toHaveAttribute('href', '/convertite-en-prestador');
  });

  it('aclara que es la misma cuenta y deja el registro accesible sin sesión', async () => {
    renderizarConProveedores(<App />, '/para-empresas');

    expect(screen.getByText(/No hay cuenta empresarial ni planes aparte/)).toBeVisible();
    const cierre = screen.getByRole('region', { name: 'Empezá con una cuenta' });
    expect(await within(cierre).findByRole('link', { name: 'Creá tu cuenta' })).toHaveAttribute(
      'href',
      '/registro'
    );
  });

  it('lleva al panel a quien ya tiene sesión, sin pedir otra cuenta', async () => {
    api.responder('GET /api/auth/sesion', { estado: 200, cuerpo: sesionDeEjemplo() });
    renderizarConProveedores(<App />, '/para-empresas');

    const cierre = await screen.findByRole('region', { name: 'Ya tenés tu cuenta' });
    expect(within(cierre).getByRole('link', { name: 'Ir a mi panel' })).toHaveAttribute(
      'href',
      '/panel'
    );
    expect(screen.queryByRole('link', { name: 'Creá tu cuenta' })).not.toBeInTheDocument();
  });

  it('se abre desde el encabezado y desde el pie, marca la página y empieza arriba', async () => {
    const persona = userEvent.setup();
    const { unmount } = renderizarConProveedores(<App />);

    const navegacion = screen.getByRole('navigation', { name: 'Navegación principal' });
    await persona.click(within(navegacion).getByRole('link', { name: 'Para empresas' }));
    expect(screen.getByRole('heading', { level: 1, name: TITULO })).toBeVisible();
    expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
    expect(
      within(screen.getByRole('navigation', { name: 'Navegación principal' })).getByRole('link', {
        name: 'Para empresas',
      })
    ).toHaveAttribute('aria-current', 'page');
    unmount();

    renderizarConProveedores(<App />);
    const pie = screen.getByRole('navigation', { name: 'Enlaces institucionales' });
    await persona.click(within(pie).getByRole('link', { name: 'Para empresas' }));
    expect(screen.getByRole('heading', { level: 1, name: TITULO })).toBeVisible();
  });
});
