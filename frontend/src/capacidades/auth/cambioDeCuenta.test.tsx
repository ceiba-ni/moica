import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { act, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '../../App';
import {
  acuerdoDeEjemplo,
  cuerpoDeError,
  estadoDeReporteDeEjemplo,
  instalarApiFalsa,
  ofertaDeEjemplo,
  perfilDeEjemplo,
  segundoFactorDeEjemplo,
  sesionDeEjemplo,
  solicitudDeServicioDeEjemplo,
  type ApiFalsa,
} from '../../pruebas/apiFalsa';
import { renderizarConProveedores } from '../../pruebas/utilidades';
import { useCambioDeGuardado, useGuardados } from '../guardados/hooks/useGuardados';
import { claveDeContactosPropios, useContactos } from '../prestador/hooks/useContactos';
import {
  claveDePerfil,
  useDisponibilidad,
  usePerfilPrestador,
  useVisibilidadDeContactos,
} from '../prestador/hooks/usePerfilPrestador';
import { claveDeCalificacion, useCalificacion } from '../solicitud/hooks/useCalificacion';
import {
  claveDeContactos,
  claveDeMensajes,
  useContactosRevelados,
  useMensajes,
} from '../solicitud/hooks/useChat';
import { claveDeReporte, useReporte } from '../solicitud/hooks/useReporte';
import {
  claveDeBandeja,
  claveDeSolicitud,
  useNegociacion,
  useSolicitud,
  useSolicitudesEnviadas,
  useSolicitudesRecibidas,
} from '../solicitud/hooks/useSolicitudes';
import type { DatosDeSolicitudServicio } from '../solicitud/tipos';
import { ErrorDeApi } from './api';
import { CLAVE_DE_SESION, fijarSesion, olvidarDatosPrivados, olvidarSesion } from './cacheDeSesion';
import { crearClienteDeConsultas } from './clienteDeConsultas';
import { useInicioSesion } from './hooks/useAcceso';
import { useVerificacionDeSesion } from './hooks/useSeguridadCuenta';
import { useSesionActual } from './hooks/useSesionActual';

/**
 * Lo que pidió una cuenta y se responde cuando ya hay otra.
 *
 * Entre dos cuentas no se recarga la aplicación, así que una respuesta lenta puede llegar bajo una
 * identidad distinta de la que la pidió. Ni sus datos ni sus efectos pueden alcanzar a quien está
 * ahora.
 */

const ANA = 1;
const BRUNO = 2;
const DE_ANA = 'Casa privada de Ana';
const DETALLE_DE_ANA = claveDeSolicitud(21, ANA);
const DETALLE_DE_BRUNO = claveDeSolicitud(21, BRUNO);

const detalleDeAna = () =>
  ({
    ...solicitudDeServicioDeEjemplo({ indicacionUbicacion: DE_ANA }),
    acuerdo: { ...acuerdoDeEjemplo(), alcance: 'Acuerdo privado de Ana' },
  }) as unknown as DatosDeSolicitudServicio;

function diferida<T>() {
  let resolver!: (valor: T) => void;
  let rechazar!: (fallo: unknown) => void;
  const promesa = new Promise<T>((si, no) => {
    resolver = si;
    rechazar = no;
  });
  return { promesa, resolver, rechazar };
}

/** Todo lo que queda en memoria: consultas y mutaciones. */
function enMemoria(cliente: QueryClient): string {
  return JSON.stringify([
    cliente
      .getQueryCache()
      .getAll()
      .map((consulta) => [consulta.queryKey, consulta.state]),
    cliente
      .getMutationCache()
      .getAll()
      .map((mutacion) => mutacion.state),
  ]);
}

describe('al cambiar de cuenta', () => {
  let api: ApiFalsa;
  let cliente: QueryClient;

  beforeEach(() => {
    api = instalarApiFalsa();
    document.cookie = 'XSRF-TOKEN=token-de-prueba';
    cliente = crearClienteDeConsultas();
    fijarSesion(cliente, sesionDeEjemplo({ idUsuario: ANA }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const envoltorio = ({ children }: { children: ReactNode }) => (
    <MemoryRouter>
      <QueryClientProvider client={cliente}>{children}</QueryClientProvider>
    </MemoryRouter>
  );

  /** Las respuestas de una clave quedan retenidas hasta soltarlas; las demás siguen igual. */
  function retener(clave: string) {
    const falso = fetch;
    const { promesa, resolver } = diferida<void>();
    let retenidas = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (ruta: string, opciones?: RequestInit) => {
        const respuesta = await falso(ruta, opciones);
        if (`${opciones?.method ?? 'GET'} ${ruta}` === clave && retenidas++ === 0) {
          await promesa;
        }
        return respuesta;
      })
    );
    return { soltar: () => resolver(), pedida: () => retenidas > 0 };
  }

  const transiciones: [string, () => Promise<void> | void][] = [
    [
      'salir y entrar con otra',
      () => {
        olvidarSesion(cliente, null);
        olvidarDatosPrivados(cliente);
        fijarSesion(cliente, sesionDeEjemplo({ idUsuario: BRUNO }));
      },
    ],
    [
      'entrar con otra desde otra pestaña',
      async () => {
        api.responder('GET /api/auth/sesion', {
          estado: 200,
          cuerpo: sesionDeEjemplo({ idUsuario: BRUNO }),
        });
        await cliente.refetchQueries({ queryKey: CLAVE_DE_SESION });
      },
    ],
    ['quedar sin sesión', () => fijarSesion(cliente, null)],
  ];

  describe.each(transiciones)('%s', (_, cambiar) => {
    // `App` observa la sesión mientras Moica está abierta.
    beforeEach(() => {
      renderHook(() => useSesionActual(), { wrapper: envoltorio });
    });

    it('la respuesta tardía de una negociación no repone ubicación ni acuerdo', async () => {
      const respuesta = diferida<DatosDeSolicitudServicio>();
      const { result, unmount } = renderHook(() => useNegociacion(21), { wrapper: envoltorio });
      const alAceptar = vi.fn();
      act(() => result.current.mutate(() => respuesta.promesa, { onSuccess: alAceptar }));

      await act(async () => cambiar());
      await act(async () => respuesta.resolver(detalleDeAna()));

      expect(cliente.getQueryData(DETALLE_DE_ANA)).toBeUndefined();
      expect(cliente.getQueryData(DETALLE_DE_BRUNO)).toBeUndefined();
      expect(enMemoria(cliente)).not.toMatch(/privad[ao] de Ana/);
      expect(result.current.data).toBeUndefined();
      expect(alAceptar).not.toHaveBeenCalled();
      unmount();
    });

    it('ni sustituye el detalle que ya leyó la cuenta nueva, tampoco con la pantalla cerrada', async () => {
      const respuesta = diferida<DatosDeSolicitudServicio>();
      const { result, unmount } = renderHook(() => useNegociacion(21), { wrapper: envoltorio });
      act(() => result.current.mutate(() => respuesta.promesa));
      unmount();

      await act(async () => cambiar());
      cliente.setQueryData(DETALLE_DE_BRUNO, 'lo que ve Bruno');
      await act(async () => respuesta.resolver(detalleDeAna()));

      expect(cliente.getQueryData(DETALLE_DE_BRUNO)).toBe('lo que ve Bruno');
      expect(cliente.getQueryState(DETALLE_DE_BRUNO)?.isInvalidated).toBe(false);
    });

    it.each([
      [409, 'OFERTA_DESACTUALIZADA'],
      [401, 'NO_AUTENTICADO'],
    ])('un rechazo %i tardío no toca la caché ni la sesión nueva', async (estado, codigo) => {
      const respuesta = diferida<DatosDeSolicitudServicio>();
      const { result } = renderHook(() => useNegociacion(21), { wrapper: envoltorio });
      act(() => result.current.mutate(() => respuesta.promesa));

      await act(async () => cambiar());
      const sesion = cliente.getQueryData(CLAVE_DE_SESION);
      cliente.setQueryData(DETALLE_DE_BRUNO, 'lo que ve Bruno');
      await act(async () =>
        respuesta.rechazar(new ErrorDeApi(estado, codigo, 'Asunto privado de Ana'))
      );

      expect(cliente.getQueryState(DETALLE_DE_BRUNO)?.isInvalidated).toBe(false);
      expect(cliente.getQueryData(CLAVE_DE_SESION)).toEqual(sesion);
      expect(result.current.error?.message ?? '').not.toContain('Ana');
    });
  });

  it('las consultas en vuelo no reponen detalle, contactos, mensajes ni bandejas', async () => {
    const rutas = ['', '/contactos', '/mensajes'].map((fin) => `/api/solicitudes/21${fin}`);
    rutas.push('/api/solicitudes/enviadas', '/api/solicitudes/recibidas');
    const espera = diferida<void>();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        await espera.promesa;
        return new Response(JSON.stringify([DE_ANA]), { status: 200 });
      })
    );
    const { unmount } = renderHook(
      () => [
        useSolicitud(21),
        useContactosRevelados(21, true),
        useMensajes(21, true),
        useSolicitudesEnviadas(),
        useSolicitudesRecibidas(),
      ],
      { wrapper: envoltorio }
    );
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(rutas.length));
    unmount();

    olvidarSesion(cliente, null);
    fijarSesion(cliente, sesionDeEjemplo({ idUsuario: BRUNO }));
    await act(async () => espera.resolver());

    expect(enMemoria(cliente)).not.toContain(DE_ANA);
  });

  it('ni el perfil propio ni los guardados de la cuenta anterior vuelven', async () => {
    const perfil = perfilDeEjemplo({ descripcion: DE_ANA });
    api.responder('PUT /api/prestador/disponibilidad', { estado: 200, cuerpo: perfil });
    api.responder('PUT /api/prestador/visibilidad-contactos', { estado: 200, cuerpo: perfil });
    api.responder('PUT /api/guardados/servicios/10', { estado: 204 });
    const falso = fetch;
    const espera = diferida<void>();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (ruta: string, opciones?: RequestInit) => {
        await espera.promesa;
        return falso(ruta, opciones);
      })
    );
    const alConfirmar = vi.fn();
    const { result } = renderHook(
      () => ({
        disponibilidad: useDisponibilidad(),
        visibilidad: useVisibilidadDeContactos(),
        guardado: useCambioDeGuardado(ANA, 'servicio', 10, alConfirmar),
      }),
      { wrapper: envoltorio }
    );
    act(() => {
      result.current.disponibilidad.mutate('DISPONIBLE');
      result.current.visibilidad.mutate('SIEMPRE');
      result.current.guardado.mutate('guardar');
    });
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(3));

    olvidarSesion(cliente, null);
    fijarSesion(cliente, sesionDeEjemplo({ idUsuario: BRUNO }));
    await act(async () => espera.resolver());
    await waitFor(() => expect(result.current.guardado.isPending).toBe(false));

    expect(cliente.getQueriesData({ queryKey: ['prestador', 'perfil'] })).toEqual([]);
    expect(enMemoria(cliente)).not.toContain(DE_ANA);
    expect(alConfirmar).not.toHaveBeenCalled();
  });

  it('se olvida también el resultado de lo que ya había terminado', async () => {
    const { result, unmount } = renderHook(() => useNegociacion(21), { wrapper: envoltorio });
    await act(async () => {
      await result.current.mutateAsync(async () => detalleDeAna());
    });
    unmount();
    expect(enMemoria(cliente)).toContain(DE_ANA);

    olvidarSesion(cliente, null);

    expect(enMemoria(cliente)).not.toContain(DE_ANA);
  });

  it('un código de segundo factor rechazado tarde no cierra la sesión nueva', async () => {
    api.responder('POST /api/auth/sesion/segundo-factor', {
      estado: 401,
      cuerpo: cuerpoDeError(401, 'NO_AUTENTICADO', 'Tu sesión no está activa.'),
    });
    const { result } = renderHook(() => useVerificacionDeSesion(), { wrapper: envoltorio });
    const falso = fetch;
    const espera = diferida<void>();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (ruta: string, opciones?: RequestInit) => {
        await espera.promesa;
        return falso(ruta, opciones);
      })
    );
    act(() => result.current.mutate('123456'));
    await waitFor(() => expect(fetch).toHaveBeenCalled());

    const deBruno = sesionDeEjemplo({ idUsuario: BRUNO });
    olvidarSesion(cliente, null);
    fijarSesion(cliente, deBruno);
    await act(async () => espera.resolver());
    await waitFor(() => expect(result.current.isPending).toBe(false));

    expect(cliente.getQueryData(CLAVE_DE_SESION)).toEqual(deBruno);
  });

  it('nada de otra cuenta se pinta mientras la respuesta propia no llega', async () => {
    // Aunque la limpieza fallara: cada consulta privada lleva su cuenta en la clave.
    cliente.setQueryData(DETALLE_DE_ANA, detalleDeAna());
    for (const clave of [claveDeContactos(21, ANA), claveDeMensajes(21, ANA)]) {
      cliente.setQueryData(clave, [DE_ANA]);
    }
    cliente.setQueryData(claveDeCalificacion(21, ANA), DE_ANA);
    cliente.setQueryData(claveDeReporte(21, ANA), DE_ANA);
    cliente.setQueryData(claveDeBandeja('enviadas', ANA), [DE_ANA]);
    cliente.setQueryData(claveDeBandeja('recibidas', ANA), [DE_ANA]);
    cliente.setQueryData(claveDePerfil(ANA), DE_ANA);
    cliente.setQueryData(claveDeContactosPropios(ANA), [DE_ANA]);
    cliente.setQueryData(['guardados', ANA], DE_ANA);
    const pintado: string[] = [];
    const usePantalla = () => {
      const datos = [
        useSolicitud(21),
        useContactosRevelados(21, true),
        useMensajes(21, true),
        useCalificacion(21, true),
        useReporte(21),
        useSolicitudesEnviadas(),
        useSolicitudesRecibidas(),
        usePerfilPrestador(),
        useContactos(true),
        useGuardados(useSesionActual().data?.usuario.idUsuario),
      ].map((consulta) => consulta.data);
      pintado.push(JSON.stringify(datos));
      return datos;
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise(() => {}))
    );
    const { result } = renderHook(usePantalla, { wrapper: envoltorio });
    expect(result.current.every((dato) => dato !== undefined)).toBe(true);

    pintado.length = 0;
    act(() => fijarSesion(cliente, sesionDeEjemplo({ idUsuario: BRUNO })));

    await waitFor(() => expect(result.current).toEqual(Array(10).fill(undefined)));
    expect(pintado.join()).not.toContain('Ana');
  });

  // --- Lo que sí debe seguir ocurriendo --------------------------------------

  it('con la misma cuenta, releer la sesión no descarta el resultado', async () => {
    const respuesta = diferida<DatosDeSolicitudServicio>();
    const alAceptar = vi.fn();
    const { result } = renderHook(() => useNegociacion(21), { wrapper: envoltorio });
    act(() => result.current.mutate(() => respuesta.promesa, { onSuccess: alAceptar }));

    act(() => fijarSesion(cliente, sesionDeEjemplo({ idUsuario: ANA })));
    await act(async () => respuesta.resolver(detalleDeAna()));

    expect(cliente.getQueryData(DETALLE_DE_ANA)).toMatchObject({ indicacionUbicacion: DE_ANA });
    expect(alAceptar).toHaveBeenCalledOnce();
  });

  it('un 409 de la misma cuenta sigue pidiendo el detalle nuevo', async () => {
    cliente.setQueryData(DETALLE_DE_ANA, 'lo que ve Ana');
    const { result } = renderHook(() => useNegociacion(21), { wrapper: envoltorio });
    await act(async () =>
      result.current.mutate(() =>
        Promise.reject(new ErrorDeApi(409, 'OFERTA_DESACTUALIZADA', 'La oferta cambió.'))
      )
    );

    await waitFor(() => expect(cliente.getQueryState(DETALLE_DE_ANA)?.isInvalidated).toBe(true));
    expect(result.current.error?.message).toBe('La oferta cambió.');
  });

  it('entrar vale aunque la sesión anterior termine mientras el servidor responde', async () => {
    const deBruno = sesionDeEjemplo({ idUsuario: BRUNO });
    api.responder('POST /api/auth/sesion', { estado: 200, cuerpo: deBruno });
    const entrada = retener('POST /api/auth/sesion');
    const { result } = renderHook(() => useInicioSesion(), { wrapper: envoltorio });
    act(() =>
      result.current.mutate({ correoElectronico: 'b@moica.test', contrasena: 'x' } as never)
    );
    await waitFor(() => expect(entrada.pedida()).toBe(true));

    act(() => olvidarSesion(cliente));
    await act(async () => entrada.soltar());

    await waitFor(() => expect(cliente.getQueryData(CLAVE_DE_SESION)).toEqual(deBruno));
  });

  // --- En la aplicación ------------------------------------------------------

  function prepararDetalle(idUsuario: number, indicacionUbicacion: string) {
    api.responder('GET /api/auth/sesion', { estado: 200, cuerpo: sesionDeEjemplo({ idUsuario }) });
    api.responder('GET /api/solicitudes/21', {
      estado: 200,
      cuerpo: solicitudDeServicioDeEjemplo({ indicacionUbicacion, oferta: ofertaDeEjemplo() }),
    });
    api.responder('GET /api/solicitudes/21/caso-moderacion', {
      estado: 200,
      cuerpo: estadoDeReporteDeEjemplo(),
    });
  }

  it('contratar y cambiar de cuenta en otra pestaña deja solo lo de la cuenta nueva', async () => {
    const persona = userEvent.setup();
    prepararDetalle(BRUNO, DE_ANA);
    api.responder('POST /api/solicitudes/21/aceptacion', { estado: 200, cuerpo: detalleDeAna() });
    const aceptacion = retener('POST /api/solicitudes/21/aceptacion');
    const app = renderizarConProveedores(<App />, '/solicitudes/21');
    expect(await screen.findByText(new RegExp(DE_ANA))).toBeVisible();
    await persona.click(screen.getByRole('button', { name: 'Aceptar oferta' }));
    await persona.click(screen.getByRole('button', { name: 'Sí, contratar' }));
    await waitFor(() => expect(aceptacion.pedida()).toBe(true));

    // En otra pestaña entró quien presta el servicio; esta se entera al recuperar el foco.
    prepararDetalle(ANA, 'Lo que ve la otra cuenta');
    window.dispatchEvent(new Event('focus'));
    expect(await screen.findByText(/Lo que ve la otra cuenta/)).toBeVisible();
    await act(async () => aceptacion.soltar());

    expect(screen.queryByText(/privad[ao] de Ana/)).not.toBeInTheDocument();
    expect(screen.queryByText('¿Contratar con estas condiciones?')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(enMemoria(app.cliente)).not.toMatch(/privad[ao] de Ana/);
  });

  it('lo que una cuenta dejó a medio escribir no pasa a la siguiente', async () => {
    const persona = userEvent.setup();
    const conSesion = (idUsuario: number) =>
      api.responder('GET /api/auth/sesion', {
        estado: 200,
        cuerpo: sesionDeEjemplo({ idUsuario }),
      });
    api.responder('GET /api/auth/segundo-factor', {
      estado: 200,
      cuerpo: segundoFactorDeEjemplo(null),
    });
    conSesion(ANA);
    const app = renderizarConProveedores(<App />, '/seguridad');
    await persona.click(await screen.findByRole('button', { name: 'Cambiar' }));
    await persona.type(screen.getByLabelText('Contraseña actual'), 'Clave$de$Ana');

    conSesion(BRUNO);
    window.dispatchEvent(new Event('focus'));
    await waitFor(() =>
      expect(app.cliente.getQueryData(CLAVE_DE_SESION)).toMatchObject({
        usuario: { idUsuario: BRUNO },
      })
    );

    await waitFor(() => expect(screen.queryByDisplayValue('Clave$de$Ana')).not.toBeInTheDocument());
  });
});
