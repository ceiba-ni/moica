import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { act, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '../../../App';
import {
  cuerpoDeError,
  estadoDeCalificacionDeEjemplo,
  estadoDeReporteDeEjemplo,
  instalarApiFalsa,
  ofertaDeEjemplo,
  peticionDeContactoDeEjemplo,
  sesionDeEjemplo,
  solicitudConHiloDeEjemplo,
  solicitudDeServicioDeEjemplo,
  type ApiFalsa,
} from '../../../pruebas/apiFalsa';
import { renderizarConProveedores } from '../../../pruebas/utilidades';
import { crearClienteDeConsultas } from '../../auth';
import { fijarSesion, olvidarDatosPrivados } from '../../auth/cacheDeSesion';
import { useCancelacionDeSolicitud, useNegociacion } from '../hooks/useSolicitudes';
import type { DatosDeSolicitudServicio } from '../tipos';

const ID_PRESTADOR = 1;
const ID_CLIENTE = 2;
const DETALLE = 'GET /api/solicitudes/21';
const FALLO = { estado: 500, cuerpo: cuerpoDeError(500, 'ERROR_INTERNO', 'Algo falló en Moica.') };

/** Una solicitud admite una orden a la vez, y el primer gesto ya la ocupa. */
describe('Órdenes sobre una solicitud', () => {
  let api: ApiFalsa;

  beforeEach(() => {
    api = instalarApiFalsa();
    document.cookie = 'XSRF-TOKEN=token-de-prueba';
    for (const lista of ['enviadas', 'recibidas', '21/mensajes', '21/contactos']) {
      api.responder(`GET /api/solicitudes/${lista}`, { estado: 200, cuerpo: [] });
    }
    api.responder('GET /api/solicitudes/21/calificacion', {
      estado: 200,
      cuerpo: estadoDeCalificacionDeEjemplo({ puedeCalificar: false, solicitudCompletada: false }),
    });
    api.responder('GET /api/solicitudes/21/caso-moderacion', {
      estado: 200,
      cuerpo: estadoDeReporteDeEjemplo(),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function abrirComo(idUsuario: number, solicitud: ReturnType<typeof pendiente>) {
    api.responder('GET /api/auth/sesion', {
      estado: 200,
      cuerpo: sesionDeEjemplo({ idUsuario }),
    });
    api.responder(DETALLE, { estado: 200, cuerpo: solicitud });
    renderizarConProveedores(<App />, '/solicitudes/21');
  }

  const pendiente = (cambios: Parameters<typeof solicitudDeServicioDeEjemplo>[0] = {}) =>
    solicitudDeServicioDeEjemplo({ oferta: ofertaDeEjemplo(), ...cambios });
  const boton = (name: string) => screen.getByRole('button', { name });
  const ordenes = () =>
    api.peticiones
      .filter(({ metodo }) => metodo !== 'GET')
      .map(({ ruta }) => ruta.replace('/api/solicitudes/21/', ''));

  /** Todos en el mismo turno: React no llega a pintar entre uno y otro, como en un doble clic. */
  const pulsar = (...botones: HTMLElement[]) =>
    act(async () => botones.forEach((elemento) => elemento.click()));

  const porResponder = {
    peticionContacto: peticionDeContactoDeEjemplo(ID_CLIENTE),
    puedePedirContacto: false,
  };

  it.each([
    ['Sí, contratar', 'Aceptar oferta', ID_CLIENTE, 'aceptacion', pendiente()],
    ['Sí, rechazar la oferta', 'Rechazar oferta', ID_CLIENTE, 'oferta/rechazo', pendiente()],
    ['Sí, rechazar', 'Rechazar solicitud', ID_PRESTADOR, 'rechazo', pendiente()],
    ['Sí, cancelar', 'Cancelar solicitud', ID_CLIENTE, 'cancelacion', pendiente()],
    [
      'Sí, completar',
      'Marcar como completada',
      ID_PRESTADOR,
      'completado',
      solicitudConHiloDeEjemplo(),
    ],
    [
      'Confirmar cancelación',
      'Cancelar con motivo',
      ID_CLIENTE,
      'cancelacion',
      solicitudConHiloDeEjemplo(),
    ],
    ['Enviar oferta', 'Proponer otras condiciones', ID_PRESTADOR, 'oferta', pendiente()],
    ['Pedir conversar', null, ID_CLIENTE, 'contacto', pendiente()],
    ['Abrir el chat', null, ID_PRESTADOR, 'contacto/7/autorizacion', pendiente(porResponder)],
    ['Ahora no', null, ID_PRESTADOR, 'contacto/7/rechazo', pendiente(porResponder)],
  ])(
    '«%s» repetido sin pausa envía una sola petición, y tras el error se puede reintentar',
    async (accion, abre, idUsuario, ruta, solicitud) => {
      const persona = userEvent.setup();
      api.responder(`POST /api/solicitudes/21/${ruta}`, FALLO);
      abrirComo(idUsuario, solicitud);
      await screen.findByRole('heading', { name: 'Historial de la solicitud' });
      if (abre !== null) {
        await persona.click(boton(abre));
      }
      if (accion === 'Confirmar cancelación') {
        await persona.type(screen.getByLabelText('Motivo'), 'Ya no hace falta.');
      }

      await pulsar(boton(accion), boton(accion), boton(accion));
      expect(await screen.findByText('Algo falló en Moica.')).toBeVisible();
      expect(ordenes()).toEqual([ruta]);

      await pulsar(boton(accion));
      await waitFor(() => expect(ordenes()).toEqual([ruta, ruta]));
    }
  );

  it.each([
    ['Sí, contratar', 'aceptacion', 'Sí, cancelar', 'cancelacion'],
    ['Sí, cancelar', 'cancelacion', 'Sí, contratar', 'aceptacion'],
  ])('«%s» deja fuera cualquier otra orden hasta que responda', async (...caso) => {
    const [primera, rutaPrimera, segunda, rutaSegunda] = caso;
    const persona = userEvent.setup();
    abrirComo(ID_CLIENTE, pendiente());
    await persona.click(await screen.findByRole('button', { name: 'Aceptar oferta' }));
    await persona.click(boton('Cancelar solicitud'));

    api.responder(`POST /api/solicitudes/21/${rutaPrimera}`, FALLO);
    api.responder(`POST /api/solicitudes/21/${rutaSegunda}`, FALLO);
    await pulsar(boton(primera), boton(segunda), boton('Pedir conversar'));
    expect(await screen.findByText('Algo falló en Moica.')).toBeVisible();
    expect(ordenes()).toEqual([rutaPrimera]);

    // Ahora sin responder, con la pantalla ya enterada de que hay una orden en curso.
    api.colgar(`POST /api/solicitudes/21/${rutaPrimera}`);
    await persona.click(boton(primera));
    expect(await screen.findByRole('button', { name: 'Guardando…' })).toHaveFocus();
    expect(boton(segunda)).toHaveAttribute('aria-disabled', 'true');
    screen.getAllByRole('button', { name: 'Volver' }).forEach((volver) => {
      expect(volver).toBeDisabled();
    });
    expect(boton('Pedir conversar')).toBeDisabled();
    await persona.click(boton(segunda));
    await persona.keyboard('{Enter} ');
    expect(ordenes()).toEqual([rutaPrimera, rutaPrimera]);
  });

  it('mientras contrata no se abre la cancelación, y si falla vuelve a estar disponible', async () => {
    const persona = userEvent.setup();
    abrirComo(ID_CLIENTE, pendiente());
    await persona.click(await screen.findByRole('button', { name: 'Aceptar oferta' }));
    let fallar = () => {};
    const falso = fetch;
    vi.stubGlobal('fetch', async (ruta: string, opciones?: RequestInit) => {
      if (opciones?.method === 'POST') {
        await new Promise<void>((resolver) => (fallar = resolver));
      }
      return falso(ruta, opciones);
    });
    await persona.click(boton('Sí, contratar'));
    expect(boton('Cancelar solicitud')).toBeDisabled();
    expect(boton('Pedir conversar')).toBeDisabled();

    await act(async () => fallar());
    await waitFor(() => expect(boton('Cancelar solicitud')).toBeEnabled());
    expect(boton('Pedir conversar')).toBeEnabled();
    expect(boton('Sí, contratar')).toHaveFocus();
  });

  it('al cancelar, lo que ya no vale desaparece sin esperar a que se vuelva a pedir', async () => {
    const persona = userEvent.setup();
    abrirComo(ID_CLIENTE, pendiente());
    await persona.click(await screen.findByRole('button', { name: 'Cancelar solicitud' }));
    api.responder('POST /api/solicitudes/21/cancelacion', {
      estado: 200,
      cuerpo: pendiente({ estadoActual: 'CANCELADA' }),
    });
    api.colgar(DETALLE);
    await persona.click(boton('Sí, cancelar'));

    expect(await screen.findByText(/ya está cerrada/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Aceptar oferta' })).not.toBeInTheDocument();
  });

  // --- Hasta dónde llega la exclusión ---------------------------------------

  describe('solo alcanza a esa solicitud y a esa cuenta', () => {
    let cliente: QueryClient;
    let responder: (detalle: DatosDeSolicitudServicio) => void;
    const enVuelo = () =>
      new Promise<DatosDeSolicitudServicio>((resolver) => (responder = resolver));
    const envoltorio = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={cliente}>{children}</QueryClientProvider>
    );
    const negociar = (idSolicitud: number) =>
      renderHook(() => useNegociacion(idSolicitud), { wrapper: envoltorio });

    beforeEach(() => {
      cliente = crearClienteDeConsultas();
      fijarSesion(cliente, sesionDeEjemplo({ idUsuario: ID_CLIENTE }));
    });

    it('otra solicitud sigue libre', async () => {
      const una = negociar(21);
      const otra = renderHook(() => useCancelacionDeSolicitud(22), { wrapper: envoltorio });
      await act(async () => una.result.current.mutate(enVuelo));
      await waitFor(() => expect(una.result.current.ocupada).toBe(true));
      expect(otra.result.current.ocupada).toBe(false);

      await act(async () => otra.result.current.mutate(undefined));
      expect(api.ultima('POST /api/solicitudes/22/cancelacion')).toBeDefined();
    });

    it('salir de la pantalla no la libera antes de tiempo ni la deja ocupada después', async () => {
      const antes = negociar(21);
      await act(async () => antes.result.current.mutate(enVuelo));
      antes.unmount();

      const despues = negociar(21);
      const repetida = vi.fn(enVuelo);
      expect(despues.result.current.ocupada).toBe(true);
      await act(async () => despues.result.current.mutate(repetida));
      expect(repetida).not.toHaveBeenCalled();

      await act(async () => responder(pendiente() as DatosDeSolicitudServicio));
      await waitFor(() => expect(despues.result.current.ocupada).toBe(false));
      await act(async () => despues.result.current.mutate(repetida));
      expect(repetida).toHaveBeenCalledOnce();
    });

    it.each([
      ['otra cuenta', ID_PRESTADOR],
      ['la misma, que volvió a entrar', ID_CLIENTE],
    ])('%s no hereda la orden de la sesión anterior', async (_, idUsuario) => {
      const { result } = negociar(21);
      await act(async () => result.current.mutate(enVuelo));

      await act(async () => {
        olvidarDatosPrivados(cliente);
        fijarSesion(cliente, sesionDeEjemplo({ idUsuario }));
      });
      await waitFor(() => expect(result.current.ocupada).toBe(false));
      const propia = vi.fn(enVuelo);
      await act(async () => result.current.mutate(propia));
      expect(propia).toHaveBeenCalledOnce();
    });
  });
});
