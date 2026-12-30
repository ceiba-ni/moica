import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '../../../App';
import {
  cuerpoDeError,
  detallePublicoDeServicioDeEjemplo,
  instalarApiFalsa,
  precioDeEjemplo,
  prestadorPublicoDeEjemplo,
  reputacionDeEjemplo,
  servicioPublicoDeEjemplo,
  sesionDeEjemplo,
  type ApiFalsa,
} from '../../../pruebas/apiFalsa';
import type { PrecioPublicado } from '../../../comun/precio';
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

    expect(await screen.findByText(/No pudimos actualizar tus guardados/)).toBeVisible();
    expect(screen.getAllByRole('alert')).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Guardar servicio' })).toBeEnabled();
  });

  it('sin red, quitar desde la lista explica los dos fallos y la recupera al reintentar', async () => {
    const persona = userEvent.setup();
    lista(CON_SERVICIO);
    renderizarConProveedores(<App />, '/guardados');
    const quitar = await screen.findByRole('button', {
      name: 'Quitar Reparación de fugas de guardados',
    });

    api.rechazar('DELETE /api/guardados/servicios/10');
    api.rechazar('GET /api/guardados');
    await persona.click(quitar);

    expect(await screen.findByText(/No pudimos consultar tus guardados/)).toBeVisible();
    expect(screen.getAllByRole('alert')).toHaveLength(2);
    expect(screen.queryByRole('link', { name: 'Reparación de fugas' })).not.toBeInTheDocument();

    lista(CON_SERVICIO);
    await persona.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('link', { name: 'Reparación de fugas' })).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it.each([
    ['servicios', 'Reparación de fugas', 'DELETE /api/guardados/servicios/10'],
    ['prestadores', 'Taller La Esperanza', 'DELETE /api/guardados/prestadores/1'],
  ])(
    'quitar confirmado sin relectura no deja la tarjeta de %s ni oculta el fallo',
    async (tipo, nombre, borrado) => {
      const persona = userEvent.setup();
      lista(CON_AMBOS);
      sinContenido(borrado);
      const { cliente } = renderizarConProveedores(<App />, `/guardados?tipo=${tipo}`);
      const quitar = await screen.findByRole('button', { name: `Quitar ${nombre} de guardados` });

      api.rechazar('GET /api/guardados');
      await persona.click(quitar);

      expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos consultar');
      expect(screen.getByText(`Quitaste ${nombre} de tus guardados.`)).toBeVisible();
      expect(screen.queryByRole('link', { name: nombre })).not.toBeInTheDocument();
      const enCache = cliente.getQueryData<typeof CON_AMBOS>(['guardados', 1])!;
      expect([enCache.servicios.length, enCache.prestadores.length]).toEqual(
        tipo === 'servicios' ? [0, 1] : [1, 0]
      );

      lista(VACIA);
      await persona.click(screen.getByRole('button', { name: 'Reintentar' }));
      expect(await screen.findByText(/Todavía no guardaste/)).toBeVisible();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    }
  );

  it.each([
    ['servicio', DETALLE, '/api/guardados/servicios/10'],
    ['prestador', '/explorar/prestadores/1', '/api/guardados/prestadores/1'],
  ])(
    'conserva lo confirmado de un %s aunque falle la relectura tras guardar y quitar',
    async (tipo, pantalla, ruta) => {
      const persona = userEvent.setup();
      api.responder('GET /api/prestadores/1', {
        estado: 200,
        cuerpo: {
          prestador: prestadorPublicoDeEjemplo(),
          portafolio: [],
          servicios: [],
          admiteContratacion: true,
          reputacionPrestador: reputacionDeEjemplo(),
          trabajosCompletados: 0,
          contactos: null,
        },
      });
      api.responder('GET /api/prestadores/1/comentarios?pagina=0', {
        estado: 200,
        cuerpo: { comentarios: [], hayMas: false },
      });
      sinContenido(`PUT ${ruta}`);
      sinContenido(`DELETE ${ruta}`);
      renderizarConProveedores(<App />, pantalla);
      const guardar = await screen.findByRole('button', { name: `Guardar ${tipo}` });

      api.rechazar('GET /api/guardados');
      await persona.click(guardar);
      const quitar = await screen.findByRole('button', { name: 'Quitar de guardados' });
      expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos actualizar');
      expect(screen.getByRole('button', { name: 'Reintentar' })).toBeEnabled();

      await persona.click(quitar);
      expect(await screen.findByRole('button', { name: `Guardar ${tipo}` })).toBeEnabled();
      expect(screen.getByRole('alert')).toHaveTextContent('No pudimos actualizar');
    }
  );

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

  it('muestra cada precio completo y lo conserva al quitar otro y al releer', async () => {
    const persona = userEvent.setup();
    const precios: [string, Partial<PrecioPublicado>][] = [
      ['C$499.99 por trabajo', { precioReferencia: 499.99, unidadPrecio: 'TRABAJO' }],
      [
        'Desde C$450 por trabajo',
        { precioReferencia: 450, modalidadPrecio: 'DESDE', unidadPrecio: 'TRABAJO' },
      ],
      ['C$150 por hora', { precioReferencia: 150, unidadPrecio: 'HORA' }],
      [
        'C$900 por persona',
        { precioReferencia: 900, unidadPrecio: 'OTRA', unidadPersonalizada: 'persona' },
      ],
      ['A convenir', { modalidadPrecio: 'A_CONVENIR' }],
      ['C$500 de referencia', { precioReferencia: 500, modalidadPrecio: 'REFERENCIA' }],
    ];
    const servicios = precios.map(([, precio], indice) => ({
      idServicioPublicado: indice + 1,
      servicio: servicioPublicoDeEjemplo({
        idServicioPublicado: indice + 1,
        nombre: `Servicio ${indice + 1}`,
        ...precioDeEjemplo({ modalidadPrecio: 'FIJO', ...precio }),
      }),
    }));
    lista({ servicios, prestadores: [] });
    sinContenido('DELETE /api/guardados/servicios/1');
    const { cliente } = renderizarConProveedores(<App />, '/guardados');

    await screen.findByRole('link', { name: 'Servicio 1' });
    for (const [texto] of precios) {
      expect(screen.getByText(`Taller La Esperanza · ${texto}`)).toBeVisible();
    }

    lista({ servicios: servicios.slice(1), prestadores: [] });
    await persona.click(screen.getByRole('button', { name: 'Quitar Servicio 1 de guardados' }));
    await waitFor(() =>
      expect(screen.queryByRole('link', { name: 'Servicio 1' })).not.toBeInTheDocument()
    );
    await cliente.refetchQueries();
    for (const [texto] of precios.slice(1)) {
      expect(screen.getByText(`Taller La Esperanza · ${texto}`)).toBeVisible();
    }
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

  const entraBruno = () =>
    api.responder('GET /api/auth/sesion', {
      estado: 200,
      cuerpo: sesionDeEjemplo({ idUsuario: 2 }),
    });
  const cuentaCambiada = (clave: string) =>
    api.responder(clave, {
      estado: 409,
      cuerpo: cuerpoDeError(409, 'CUENTA_CAMBIADA', 'La cuenta abierta cambió.'),
    });

  it('declara la cuenta en cada lectura y cambio', async () => {
    const persona = userEvent.setup();
    sinContenido('PUT /api/guardados/servicios/10');
    renderizarConProveedores(<App />, DETALLE);
    await persona.click(await screen.findByRole('button', { name: 'Guardar servicio' }));

    for (const clave of ['GET /api/guardados', 'PUT /api/guardados/servicios/10']) {
      expect(api.ultima(clave)?.cabeceras['X-Moica-Cuenta']).toBe('1');
    }
  });

  it('pulsar antes de revalidar no afecta a la otra cuenta: se rechaza y se reconcilia', async () => {
    const persona = userEvent.setup();
    lista(CON_SERVICIO);
    const { cliente } = renderizarConProveedores(<App />, '/guardados');
    const quitar = await screen.findByRole('button', {
      name: 'Quitar Reparación de fugas de guardados',
    });

    // Bruno entró en otra pestaña; esta todavía no lo sabe.
    entraBruno();
    cuentaCambiada('DELETE /api/guardados/servicios/10');
    lista(VACIA);
    await persona.click(quitar);

    expect(await screen.findByText(/Todavía no guardaste servicios/)).toBeVisible();
    expect(api.ultima('DELETE /api/guardados/servicios/10')?.cabeceras['X-Moica-Cuenta']).toBe('1');
    expect(api.ultima('GET /api/guardados')?.cabeceras['X-Moica-Cuenta']).toBe('2');
    expect(screen.queryByText('Reparación de fugas')).not.toBeInTheDocument();
    expect(screen.queryByText(/Quitaste/)).not.toBeInTheDocument();
    // La API falsa no mira la cabecera; el servidor real respondería 409 a una relectura de Ana.
    expect(cliente.getQueryData(['guardados', 1]) ?? VACIA).toEqual(VACIA);
  });

  it('revalida la identidad al recuperar el foco aunque la sesión sea reciente', async () => {
    lista(CON_SERVICIO);
    renderizarConProveedores(<App />, '/guardados');
    expect(await screen.findByRole('link', { name: 'Reparación de fugas' })).toBeVisible();

    entraBruno();
    lista(VACIA);
    window.dispatchEvent(new Event('focus'));

    expect(await screen.findByText(/Todavía no guardaste servicios/)).toBeVisible();
  });

  it('oculta lo privado mientras revalida y si falla, hasta una confirmación efectiva', async () => {
    const persona = userEvent.setup();
    lista(CON_SERVICIO);
    renderizarConProveedores(<App />, '/guardados');
    expect(await screen.findByRole('link', { name: 'Reparación de fugas' })).toBeVisible();

    api.rechazar('GET /api/auth/sesion');
    window.dispatchEvent(new Event('focus'));

    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos comprobar tu sesión');
    expect(screen.queryByText('Reparación de fugas')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Quitar/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();

    api.responder('GET /api/auth/sesion', { estado: 200, cuerpo: sesionDeEjemplo() });
    await persona.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('link', { name: 'Reparación de fugas' })).toBeVisible();
  });

  it('descarta la respuesta en vuelo de la cuenta anterior', async () => {
    const falso = fetch;
    let soltar = () => {};
    let retenida = false;
    vi.stubGlobal('fetch', async (entrada: string, opciones?: RequestInit) => {
      const respuesta = await falso(entrada, opciones);
      if (String(entrada) === '/api/guardados' && !retenida) {
        retenida = true;
        await new Promise<void>((resolver) => (soltar = resolver));
      }
      return respuesta;
    });
    lista(CON_SERVICIO);
    const { cliente } = renderizarConProveedores(<App />, '/guardados');
    await waitFor(() => expect(retenida).toBe(true));

    entraBruno();
    lista(VACIA);
    window.dispatchEvent(new Event('focus'));
    expect(await screen.findByText(/Todavía no guardaste servicios/)).toBeVisible();

    soltar();
    await new Promise((resolver) => setTimeout(resolver, 50));
    expect(screen.queryByText('Reparación de fugas')).not.toBeInTheDocument();
    expect(cliente.getQueryData(['guardados', 1])).toBeUndefined();
  });

  it('el aviso de una eliminación no pasa a la cuenta siguiente', async () => {
    const persona = userEvent.setup();
    lista(CON_SERVICIO);
    sinContenido('DELETE /api/guardados/servicios/10');
    renderizarConProveedores(<App />, '/guardados');
    const quitar = await screen.findByRole('button', {
      name: 'Quitar Reparación de fugas de guardados',
    });
    lista(VACIA);
    await persona.click(quitar);
    expect(await screen.findByText(/Quitaste Reparación de fugas/)).toBeVisible();

    entraBruno();
    window.dispatchEvent(new Event('focus'));

    await waitFor(() => expect(screen.queryByText(/Quitaste/)).not.toBeInTheDocument());
  });
});
