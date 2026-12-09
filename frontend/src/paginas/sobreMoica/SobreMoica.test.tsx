import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '../../App';
import { cuerpoDeError, instalarApiFalsa } from '../../pruebas/apiFalsa';
import { renderizarConProveedores } from '../../pruebas/utilidades';

const TITULO = 'La confianza se construye entre todos';

describe('página Sobre Moica', () => {
  let desplazamiento: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    const api = instalarApiFalsa();
    api.responder('GET /api/auth/sesion', {
      estado: 401,
      cuerpo: cuerpoDeError(401, 'NO_AUTENTICADO', 'Tu sesión no está activa.'),
    });
    // jsdom no implementa el desplazamiento; basta con saber que se pidió.
    desplazamiento = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('cuenta el origen, los compromisos, los valores y el equipo', () => {
    renderizarConProveedores(<App />, '/sobre-moica');

    expect(screen.getByRole('heading', { level: 1, name: TITULO })).toBeVisible();
    for (const seccion of [
      'Por qué nació Moica',
      'Un nombre hecho de piezas',
      'Cómo cuidamos la confianza',
      'Lo que nos mueve',
      'Hecho en Nicaragua',
      'Forma parte del mosaico',
    ]) {
      expect(screen.getByRole('heading', { level: 2, name: seccion })).toBeVisible();
    }

    const compromisos = screen.getByRole('region', { name: 'Cómo cuidamos la confianza' });
    expect(within(compromisos).getAllByRole('heading', { level: 3 })).toHaveLength(4);
    const valores = screen.getByRole('region', { name: 'Lo que nos mueve' });
    expect(within(valores).getAllByRole('heading', { level: 3 })).toHaveLength(5);
    expect(
      within(screen.getByRole('list', { name: 'Integrantes de Nova Studios' })).getAllByRole(
        'listitem'
      )
    ).toHaveLength(5);
    expect(screen.getByRole('contentinfo')).toBeVisible();
  });

  it('cuenta en texto lo que las piezas animadas solo dibujan', () => {
    renderizarConProveedores(<App />, '/sobre-moica');

    expect(screen.getByText('De «mosaico» nace «Moica».')).toBeInTheDocument();
    expect(screen.getByText(/En Moica caben todos los oficios: Electricidad/)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Ver de nuevo cómo nace el nombre' })
    ).toBeInTheDocument();
    const origen = screen.getByRole('region', { name: 'Por qué nació Moica' });
    expect(within(origen).getByRole('heading', { level: 3, name: 'Hasta ahora' })).toBeVisible();
    expect(within(origen).getByRole('heading', { level: 3, name: 'Con Moica' })).toBeVisible();
  });

  it('marca Sobre Moica como la página abierta en el encabezado', () => {
    renderizarConProveedores(<App />, '/sobre-moica');

    const navegacion = screen.getByRole('navigation', { name: 'Navegación principal' });
    expect(within(navegacion).getByRole('link', { name: 'Sobre Moica' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(within(navegacion).getByRole('link', { name: 'Explorar' })).not.toHaveAttribute(
      'aria-current'
    );
  });

  it('se abre desde el encabezado de la portada y empieza arriba', async () => {
    const persona = userEvent.setup();
    renderizarConProveedores(<App />);

    const navegacion = screen.getByRole('navigation', { name: 'Navegación principal' });
    await persona.click(within(navegacion).getByRole('link', { name: 'Sobre Moica' }));

    expect(screen.getByRole('heading', { level: 1, name: TITULO })).toBeVisible();
    expect(desplazamiento).toHaveBeenCalledWith(0, 0);
  });

  it('se abre desde «Sobre nosotros» en el pie de página', async () => {
    const persona = userEvent.setup();
    renderizarConProveedores(<App />);

    await persona.click(screen.getByRole('link', { name: 'Sobre nosotros' }));

    expect(screen.getByRole('heading', { level: 1, name: TITULO })).toBeVisible();
  });

  it('invita a explorar servicios y a registrarse para ofrecerlos', () => {
    renderizarConProveedores(<App />, '/sobre-moica');

    const invitacion = screen.getByRole('region', { name: 'Forma parte del mosaico' });
    expect(within(invitacion).getByRole('link', { name: 'Explorar servicios' })).toHaveAttribute(
      'href',
      '/explorar'
    );
    expect(within(invitacion).getByRole('link', { name: 'Ofrecer mis servicios' })).toHaveAttribute(
      'href',
      '/registro'
    );
  });
});
