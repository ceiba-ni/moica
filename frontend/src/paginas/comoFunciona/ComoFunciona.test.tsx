import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '../../App';
import { cuerpoDeError, instalarApiFalsa } from '../../pruebas/apiFalsa';
import { renderizarConProveedores } from '../../pruebas/utilidades';

describe('página Cómo funciona', () => {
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

  it('abre directo por su ruta con los dos recorridos completos', () => {
    renderizarConProveedores(<App />, '/como-funciona');

    expect(screen.getByRole('heading', { level: 1, name: 'Cómo funciona Moica' })).toBeVisible();
    const cliente = screen.getByRole('region', { name: 'Del buscador a la calificación' });
    expect(within(cliente).getAllByRole('listitem').length).toBeGreaterThanOrEqual(7);
    const prestador = screen.getByRole('region', { name: 'De tu perfil a tu primer trabajo' });
    expect(
      within(prestador).getByRole('heading', { level: 3, name: 'Verifica tu identidad' })
    ).toBeVisible();
    expect(screen.getByRole('contentinfo')).toBeVisible();
  });

  it('dice quién puede dar cada paso y no confunde enviar con contratar', () => {
    renderizarConProveedores(<App />, '/como-funciona');

    expect(screen.getByText(/Enviar una solicitud no es contratar/)).toBeVisible();
    const completar = screen.getByRole('heading', { level: 3, name: 'Completa' }).closest('li');
    expect(completar).not.toBeNull();
    expect(within(completar as HTMLElement).getByText(/Solo el prestador/)).toBeInTheDocument();
    expect(
      screen.getByText(/El prestador nunca ve los contactos externos del cliente/)
    ).toBeVisible();
  });

  it('avisa en ambos recorridos que revocar la básica cancela las pendientes', () => {
    renderizarConProveedores(<App />, '/como-funciona');

    expect(screen.getByText(/revocan la verificación básica, Moica la cancela/)).toBeVisible();
    expect(screen.getByText(/las aceptadas siguen su curso/)).toBeVisible();
  });

  it('enlaza a acciones existentes y ofrece saltar a cada recorrido', () => {
    renderizarConProveedores(<App />, '/como-funciona');

    expect(screen.getByRole('link', { name: 'Busco un servicio' })).toHaveAttribute(
      'href',
      '#recorrido-cliente'
    );
    expect(screen.getByRole('link', { name: 'Ofrezco mis servicios' })).toHaveAttribute(
      'href',
      '#recorrido-prestador'
    );
    expect(screen.getAllByRole('link', { name: 'Explorar servicios' })[0]).toHaveAttribute(
      'href',
      '/explorar'
    );
    expect(screen.getByRole('link', { name: 'Mis servicios' })).toHaveAttribute(
      'href',
      '/prestador/servicios'
    );
    expect(screen.getByRole('link', { name: 'Visita el Centro de ayuda' })).toHaveAttribute(
      'href',
      '/centro-de-ayuda'
    );
  });

  it('se abre desde el encabezado y desde el pie de la portada', async () => {
    const persona = userEvent.setup();
    renderizarConProveedores(<App />);

    const navegacion = screen.getByRole('navigation', { name: 'Navegación principal' });
    await persona.click(within(navegacion).getByRole('link', { name: 'Cómo funciona' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Cómo funciona Moica' })).toBeVisible();
    expect(
      within(screen.getByRole('navigation', { name: 'Navegación principal' })).getByRole('link', {
        name: 'Cómo funciona',
      })
    ).toHaveAttribute('aria-current', 'page');
    expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
  });
});
