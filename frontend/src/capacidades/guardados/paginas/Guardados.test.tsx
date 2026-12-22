import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '../../../App';
import {
  cuerpoDeError,
  detallePublicoDeServicioDeEjemplo,
  instalarApiFalsa,
  prestadorPublicoDeEjemplo,
  servicioPublicoDeEjemplo,
  sesionDeEjemplo,
  type ApiFalsa,
} from '../../../pruebas/apiFalsa';
import { renderizarConProveedores } from '../../../pruebas/utilidades';

const DETALLE = '/explorar/servicios/10';
const VACIA = { servicios: [], prestadores: [] };
const CON_SERVICIO = {
  servicios: [{ idServicioPublicado: 10, servicio: servicioPublicoDeEjemplo() }],
  prestadores: [],
};
const CON_AMBOS = {
  ...CON_SERVICIO,
  prestadores: [{ idPrestador: 1, prestador: prestadorPublicoDeEjemplo() }],
};

describe('Guardados', () => {
  let api: ApiFalsa;

  const lista = (cuerpo: unknown) => api.responder('GET /api/guardados', { estado: 200, cuerpo });
  const sinContenido = (clave: string) => api.responder(clave, { estado: 204 });

  beforeEach(() => {
    api = instalarApiFalsa();
    document.cookie = 'XSRF-TOKEN=prueba';
    api.responder('GET /api/auth/sesion', { estado: 200, cuerpo: sesionDeEjemplo() });
    api.responder('GET /api/servicios/10', {
      estado: 200,
      cuerpo: detallePublicoDeServicioDeEjemplo(),
    });
    lista(VACIA);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('guarda y quita un servicio, y solo lo afirma cuando el servidor confirma', async () => {
    const persona = userEvent.setup();
    sinContenido('PUT /api/guardados/servicios/10');
    sinContenido('DELETE /api/guardados/servicios/10');
    renderizarConProveedores(<App />, DETALLE);

    const guardar = await screen.findByRole('button', { name: 'Guardar servicio' });
    expect(screen.queryByText(/Guardado en tu cuenta/)).not.toBeInTheDocument();

    lista(CON_SERVICIO);
    await persona.click(guardar);
    const quitar = await screen.findByRole('button', { name: 'Quitar de guardados' });
    expect(screen.getByText(/Guardado en tu cuenta/)).toBeVisible();

    lista(VACIA);
    await persona.click(quitar);
    expect(await screen.findByRole('button', { name: 'Guardar servicio' })).toBeEnabled();
    expect(api.ultima('DELETE /api/guardados/servicios/10')).toBeDefined();
  });

  it('ante un fallo de red no simula éxito y permite reintentar', async () => {
    const persona = userEvent.setup();
    api.rechazar('PUT /api/guardados/servicios/10');
    renderizarConProveedores(<App />, DETALLE);

    await persona.click(await screen.findByRole('button', { name: 'Guardar servicio' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos comunicarnos');
    expect(screen.queryByText(/Guardado en tu cuenta/)).not.toBeInTheDocument();

    sinContenido('PUT /api/guardados/servicios/10');
    lista(CON_SERVICIO);
    await persona.click(screen.getByRole('button', { name: 'Guardar servicio' }));
    expect(await screen.findByRole('button', { name: 'Quitar de guardados' })).toBeVisible();
  });

  it('sin red, el fallo al releer la lista no tapa el botón ni el error de la acción', async () => {
    const persona = userEvent.setup();
    renderizarConProveedores(<App />, DETALLE);
    const guardar = await screen.findByRole('button', { name: 'Guardar servicio' });

    api.rechazar('PUT /api/guardados/servicios/10');
    api.rechazar('GET /api/guardados');
    await persona.click(guardar);

    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos comunicarnos');
    expect(screen.getByRole('button', { name: 'Guardar servicio' })).toBeEnabled();
  });

  it('sin red, quitar desde la lista la conserva y muestra el error', async () => {
    const persona = userEvent.setup();
    lista(CON_SERVICIO);
    renderizarConProveedores(<App />, '/guardados');
    const quitar = await screen.findByRole('button', {
      name: 'Quitar Reparación de fugas de guardados',
    });

    api.rechazar('DELETE /api/guardados/servicios/10');
    api.rechazar('GET /api/guardados');
    await persona.click(quitar);

    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos comunicarnos');
    expect(screen.getByRole('link', { name: 'Reparación de fugas' })).toBeVisible();
  });

  it('mientras guarda deshabilita el botón para no repetir la acción', async () => {
    const persona = userEvent.setup();
    api.colgar('PUT /api/guardados/servicios/10');
    renderizarConProveedores(<App />, DETALLE);

    await persona.dblClick(await screen.findByRole('button', { name: 'Guardar servicio' }));

    expect(screen.getByRole('button', { name: 'Guardando…' })).toBeDisabled();
    expect(api.peticiones.filter((p) => p.metodo === 'PUT')).toHaveLength(1);
  });

  it('sin sesión ofrece iniciar sesión en lugar de guardar', async () => {
    api.responder('GET /api/auth/sesion', {
      estado: 401,
      cuerpo: cuerpoDeError(401, 'NO_AUTENTICADO', 'Tu sesión no está activa.'),
    });
    renderizarConProveedores(<App />, DETALLE);

    expect(await screen.findByRole('link', { name: 'Iniciá sesión para guardar' })).toHaveAttribute(
      'href',
      '/iniciar-sesion'
    );
    expect(screen.queryByRole('button', { name: 'Guardar servicio' })).not.toBeInTheDocument();
    expect(api.ultima('GET /api/guardados')).toBeUndefined();
  });

  it('separa las dos listas en pestañas que se recorren con el teclado', async () => {
    const persona = userEvent.setup();
    lista(CON_SERVICIO);
    renderizarConProveedores(<App />, '/guardados');

    expect(await screen.findByRole('link', { name: 'Reparación de fugas' })).toHaveAttribute(
      'href',
      DETALLE
    );

    screen.getByRole('tab', { name: 'Servicios' }).focus();
    await persona.keyboard('{ArrowRight}');

    expect(screen.getByRole('tab', { name: 'Prestadores' })).toHaveFocus();
    expect(screen.getByRole('tab', { name: 'Prestadores' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    expect(screen.getByText(/Todavía no guardaste prestadores/)).toBeVisible();
  });

  it('quitar un servicio conserva al prestador', async () => {
    const persona = userEvent.setup();
    lista(CON_AMBOS);
    sinContenido('DELETE /api/guardados/servicios/10');
    renderizarConProveedores(<App />, '/guardados');

    const quitar = await screen.findByRole('button', {
      name: 'Quitar Reparación de fugas de guardados',
    });
    lista({ ...CON_AMBOS, servicios: [] });
    await persona.click(quitar);

    expect(await screen.findByText(/Todavía no guardaste servicios/)).toBeVisible();
    expect(screen.getByText('Quitaste Reparación de fugas de tus guardados.')).toBeVisible();
    await persona.click(screen.getByRole('tab', { name: 'Prestadores' }));
    expect(screen.getByRole('link', { name: 'Taller La Esperanza' })).toBeVisible();
  });

  it('un elemento retirado no muestra datos ni enlace y se puede quitar', async () => {
    lista({ servicios: [{ idServicioPublicado: 10, servicio: null }], prestadores: [] });
    renderizarConProveedores(<App />, '/guardados');

    expect(await screen.findByText('Este servicio ya no está disponible.')).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Reparación de fugas' })).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Quitar servicio no disponible de guardados' })
    ).toBeEnabled();
  });

  it('distingue el error de la lista vacía y permite reintentar', async () => {
    const persona = userEvent.setup();
    api.responder('GET /api/guardados', {
      estado: 500,
      cuerpo: cuerpoDeError(500, 'ERROR_INTERNO', 'Algo falló en Moica.'),
    });
    renderizarConProveedores(<App />, '/guardados');

    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos consultar');
    expect(screen.queryByText(/Todavía no guardaste/)).not.toBeInTheDocument();

    lista(VACIA);
    await persona.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText(/Todavía no guardaste servicios/)).toBeVisible();
  });

  it('al cambiar de cuenta no queda nada de la lista anterior', async () => {
    lista(CON_SERVICIO);
    const { cliente } = renderizarConProveedores(<App />, '/guardados');
    expect(await screen.findByRole('link', { name: 'Reparación de fugas' })).toBeVisible();

    api.responder('GET /api/auth/sesion', {
      estado: 200,
      cuerpo: sesionDeEjemplo({ idUsuario: 2 }),
    });
    lista(VACIA);
    await cliente.refetchQueries({ queryKey: ['auth', 'sesion'] });

    expect(await screen.findByText(/Todavía no guardaste servicios/)).toBeVisible();
    await waitFor(() => expect(screen.queryByText('Reparación de fugas')).not.toBeInTheDocument());
    expect(cliente.getQueryData(['guardados', 1])).toBeUndefined();
  });
});
