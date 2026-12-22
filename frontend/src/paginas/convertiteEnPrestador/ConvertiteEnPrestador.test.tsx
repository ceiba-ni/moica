import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '../../App';
import { cuerpoDeError, instalarApiFalsa, sesionDeEjemplo } from '../../pruebas/apiFalsa';
import { renderizarConProveedores } from '../../pruebas/utilidades';

const TITULO = 'Convertite en prestador';

describe('página Convertite en prestador', () => {
  let api: ReturnType<typeof instalarApiFalsa>;

  beforeEach(() => {
    api = instalarApiFalsa();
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

  it('separa perfil, servicio y activación, y dice qué se revisa en cada uno', () => {
    renderizarConProveedores(<App />, '/convertite-en-prestador');

    expect(screen.getByRole('heading', { level: 1, name: TITULO })).toBeVisible();
    const pasos = screen.getByRole('region', { name: 'De tu cuenta a una oferta visible' });
    expect(
      within(pasos)
        .getAllByRole('heading', { level: 3 })
        .map((titulo) => titulo.textContent)
    ).toEqual(['Creá tu perfil', 'Preparate el servicio', 'Activalo']);
    expect(within(pasos).getAllByText('Qué se revisa')).toHaveLength(3);
    expect(within(pasos).getAllByText('Siguiente paso')).toHaveLength(3);
  });

  it('explica los niveles sin prometer calidad y marca la profesional como opcional', () => {
    renderizarConProveedores(<App />, '/convertite-en-prestador');

    const niveles = screen.getByRole('region', { name: 'Qué se revisa en cada nivel' });
    expect(within(niveles).getAllByRole('heading', { level: 3 })).toHaveLength(3);
    expect(within(niveles).getByText(/Necesitás la básica vigente/)).toBeVisible();
    expect(within(niveles).getByText(/Es opcional: no hace falta para publicar/)).toBeVisible();
    expect(within(niveles).getByText(/Tampoco garantiza la calidad del trabajo/)).toBeVisible();
  });

  it('lleva al registro a quien no tiene sesión', async () => {
    renderizarConProveedores(<App />, '/convertite-en-prestador');

    const hero = screen.getByRole('region', { name: TITULO });
    expect(await within(hero).findByRole('link', { name: 'Creá tu cuenta' })).toHaveAttribute(
      'href',
      '/registro'
    );
  });

  it('lleva al perfil de prestador a quien ya tiene sesión', async () => {
    api.responder('GET /api/auth/sesion', { estado: 200, cuerpo: sesionDeEjemplo() });
    renderizarConProveedores(<App />, '/convertite-en-prestador');

    const hero = screen.getByRole('region', { name: TITULO });
    expect(
      await within(hero).findByRole('link', { name: 'Ir a mi perfil de prestador' })
    ).toHaveAttribute('href', '/prestador');
    expect(screen.queryByRole('link', { name: 'Creá tu cuenta' })).not.toBeInTheDocument();
  });

  it('se abre desde «Convertite en prestador» en el pie y empieza arriba', async () => {
    const persona = userEvent.setup();
    renderizarConProveedores(<App />);

    await persona.click(screen.getByRole('link', { name: 'Convertite en prestador' }));

    expect(screen.getByRole('heading', { level: 1, name: TITULO })).toBeVisible();
    expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
  });
});
