import { defaultScheduler, notifyManager } from '@tanstack/react-query';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useNavigate, type NavigateFunction } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '../../../App';
import {
  cuerpoDeError,
  estadoDeCalificacionDeEjemplo,
  estadoDeReporteDeEjemplo,
  historialConAceptacion,
  instalarApiFalsa,
  ofertaDeEjemplo,
  peticionDeContactoDeEjemplo,
  precioDeEjemplo,
  sesionDeEjemplo,
  solicitudConHiloDeEjemplo,
  solicitudDeServicioDeEjemplo,
  type ApiFalsa,
} from '../../../pruebas/apiFalsa';
import { renderizarConProveedores } from '../../../pruebas/utilidades';

const DETALLE = 'GET /api/solicitudes/21';
const OFERTA = 'POST /api/solicitudes/21/oferta';
const ACEPTACION = 'POST /api/solicitudes/21/aceptacion';
const RECHAZO = 'POST /api/solicitudes/21/oferta/rechazo';
const CONTACTO = 'POST /api/solicitudes/21/contacto';

const ACCIONES = {
  aceptar: {
    endpoint: ACEPTACION,
    sufijo: '/aceptacion',
    boton: 'Aceptar oferta',
    confirmar: 'Sí, contratar',
  },
  rechazar: {
    endpoint: RECHAZO,
    sufijo: '/oferta/rechazo',
    boton: 'Rechazar oferta',
    confirmar: 'Sí, rechazar la oferta',
  },
} as const;

type Accion = keyof typeof ACCIONES;
const ID_PRESTADOR = 1;
const ID_CLIENTE = 2;

/** Cuándo se entró. `fechaInicio` identifica la sesión: salir y volver a entrar la cambia. */
const INICIO = '2026-08-24T11:02:10-06:00';
function sesionDesde(opciones: Parameters<typeof sesionDeEjemplo>[0], fechaInicio = INICIO) {
  const base = sesionDeEjemplo(opciones);
  return { estado: 200, cuerpo: { ...base, sesion: { ...base.sesion, fechaInicio } } };
}

const fijo = (precioReferencia: number) =>
  precioDeEjemplo({ modalidadPrecio: 'FIJO', precioReferencia, unidadPrecio: 'TRABAJO' });

describe('Negociar y contratar una solicitud', () => {
  let api: ApiFalsa;
  let cliente: ReturnType<typeof renderizarConProveedores>['cliente'];

  beforeEach(() => {
    api = instalarApiFalsa();
    document.cookie = 'XSRF-TOKEN=token-de-prueba';
    api.responder('GET /api/solicitudes/enviadas', { estado: 200, cuerpo: [] });
    api.responder('GET /api/solicitudes/recibidas', { estado: 200, cuerpo: [] });
    api.responder('GET /api/solicitudes/21/mensajes', { estado: 200, cuerpo: [] });
    api.responder('GET /api/solicitudes/21/contactos', { estado: 200, cuerpo: [] });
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
    notifyManager.setScheduler(defaultScheduler);
    vi.unstubAllGlobals();
  });

  function abrirComo(
    idUsuario: number,
    cambios: Parameters<typeof solicitudDeServicioDeEjemplo>[0] = {},
    estadoCuenta?: 'RESTRINGIDA_TEMPORAL'
  ) {
    api.responder('GET /api/auth/sesion', sesionDesde({ idUsuario, estadoCuenta }));
    api.responder(DETALLE, { estado: 200, cuerpo: solicitudDeServicioDeEjemplo(cambios) });
    ({ cliente } = renderizarConProveedores(<App />, '/solicitudes/21'));
  }

  /** Abre la aplicación y devuelve cómo cambiar de pantalla sin recargarla. */
  function abrirConNavegador(ruta: string): (destino: string) => void {
    let ir: NavigateFunction = () => {};
    function Navegador() {
      ir = useNavigate();
      return null;
    }
    ({ cliente } = renderizarConProveedores(
      <>
        <App />
        <Navegador />
      </>,
      ruta
    ));
    return (destino) => void ir(destino);
  }

  // --- Precio --------------------------------------------------------------

  it('conserva el precio que vio el cliente junto al publicado ahora', async () => {
    abrirComo(ID_CLIENTE, {
      precioVisto: fijo(800),
      precioVigente: fijo(1000),
      precioCambio: true,
    });

    const oferta = await screen.findByRole('region', { name: 'Oferta' });
    expect(oferta).toHaveTextContent('Precio al enviar la solicitudC$800');
    expect(oferta).toHaveTextContent('Precio publicado ahoraC$1,000');
  });

  it('una solicitud anterior no inventa el precio que no se guardó', async () => {
    abrirComo(ID_CLIENTE, { precioVisto: null });

    expect(await screen.findByText('No quedó registrado')).toBeVisible();
    expect(screen.queryByText('Precio publicado ahora')).not.toBeInTheDocument();
  });

  // --- Ofertar -------------------------------------------------------------

  it('el prestador oferta sin necesidad de chat, partiendo del precio visto', async () => {
    const persona = userEvent.setup();
    const conOferta = solicitudDeServicioDeEjemplo({ oferta: ofertaDeEjemplo() });
    abrirComo(ID_PRESTADOR, { precioVisto: fijo(800) });

    await persona.click(await screen.findByRole('button', { name: 'Enviar una oferta' }));
    const importe = screen.getByLabelText('Importe en córdobas');
    expect(importe).toHaveFocus();
    expect(importe).toHaveValue('800');

    await persona.click(screen.getByRole('button', { name: 'Enviar oferta' }));
    expect(await screen.findByText('Indicá la fecha y la hora.')).toBeVisible();
    expect(screen.getByText('Escribí qué incluye el trabajo.')).toBeVisible();
    expect(api.ultima(OFERTA)).toBeUndefined();

    await persona.clear(importe);
    await persona.type(importe, '750.50');
    await persona.type(screen.getByLabelText('Fecha y hora del servicio'), '2099-01-20T09:00');
    await persona.type(screen.getByLabelText('Qué incluye'), 'Cambiar el sifón.');
    api.responder(OFERTA, { estado: 200, cuerpo: conOferta });
    api.responder(DETALLE, { estado: 200, cuerpo: conOferta });
    await persona.click(screen.getByRole('button', { name: 'Enviar oferta' }));

    expect(await screen.findByText('Tu oferta espera la respuesta de Ana Cliente.')).toBeVisible();
    expect(api.ultima(OFERTA)?.cuerpo).toEqual({
      revisionVista: 0,
      importe: 750.5,
      unidadPrecio: 'TRABAJO',
      unidadPersonalizada: null,
      cantidad: null,
      alcance: 'Cambiar el sifón.',
      fechaServicio: '2099-01-20T09:00:00-06:00',
    });
    // Quien la envió no puede aceptarse a sí mismo.
    expect(screen.queryByRole('button', { name: 'Aceptar oferta' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Proponer otras condiciones' })).toBeVisible();
  });

  it('si el envío falla conserva lo escrito y se puede reintentar', async () => {
    const persona = userEvent.setup();
    abrirComo(ID_CLIENTE, { oferta: ofertaDeEjemplo() });
    api.rechazar(OFERTA);

    await persona.click(await screen.findByRole('button', { name: 'Contraofertar' }));
    const importe = screen.getByLabelText('Importe en córdobas');
    await persona.clear(importe);
    await persona.type(importe, '700');
    await persona.click(screen.getByRole('button', { name: 'Enviar oferta' }));

    expect(await screen.findByRole('alert')).toBeVisible();
    expect(screen.getByLabelText('Importe en córdobas')).toHaveValue('700');
    expect(screen.getByRole('button', { name: 'Enviar oferta' })).toBeEnabled();
    expect(api.ultima(OFERTA)?.cuerpo).toMatchObject({ revisionVista: 1, importe: 700 });
  });

  it('una tarifa sin cantidad no promete un total', async () => {
    abrirComo(ID_CLIENTE, {
      oferta: ofertaDeEjemplo({ unidadPrecio: 'HORA', importe: 200, total: null }),
    });

    expect(await screen.findByText('C$200 por hora')).toBeVisible();
    expect(screen.getByText(/Sin total: es una tarifa/)).toBeVisible();
  });

  // --- Contratar -----------------------------------------------------------

  it('contrata solo tras confirmar y muestra el acuerdo con su horario', async () => {
    const persona = userEvent.setup();
    abrirComo(ID_CLIENTE, {
      oferta: ofertaDeEjemplo({ revision: 3 }),
      precioVisto: fijo(800),
      precioVigente: fijo(1000),
      precioCambio: true,
    });

    await persona.click(await screen.findByRole('button', { name: 'Aceptar oferta' }));
    const confirmacion = screen.getByRole('group', { name: '¿Contratar con estas condiciones?' });
    expect(confirmacion).toHaveFocus();
    expect(confirmacion).toHaveTextContent('C$750');
    expect(confirmacion).toHaveTextContent('era C$800 por trabajo y ahora es C$1,000 por trabajo');
    expect(api.ultima(ACEPTACION)).toBeUndefined();

    const contratada = solicitudConHiloDeEjemplo();
    api.responder(ACEPTACION, { estado: 200, cuerpo: contratada });
    api.responder(DETALLE, { estado: 200, cuerpo: contratada });
    await persona.click(within(confirmacion).getByRole('button', { name: 'Sí, contratar' }));

    const acuerdo = await screen.findByRole('region', { name: 'Acuerdo' });
    expect(within(acuerdo).getByRole('heading', { name: 'Acuerdo' })).toHaveFocus();
    expect(acuerdo).toHaveTextContent('C$750');
    expect(acuerdo).toHaveTextContent(/20 de enero de 2099.*9:00/);
    expect(api.ultima(ACEPTACION)?.cuerpo).toEqual({ revision: 3 });
    expect(screen.getByRole('button', { name: 'Cancelar con motivo' })).toBeVisible();
  });

  it('con el teclado, el foco sigue en «Acuerdo» y no vuelve a saltar', async () => {
    const persona = userEvent.setup();
    abrirComo(ID_CLIENTE, { oferta: ofertaDeEjemplo() });
    (await screen.findByRole('button', { name: 'Aceptar oferta' })).focus();
    await persona.keyboard('{Enter}');
    await persona.tab();
    expect(screen.getByRole('button', { name: 'Sí, contratar' })).toHaveFocus();

    const contratada = solicitudConHiloDeEjemplo();
    api.responder(ACEPTACION, { estado: 200, cuerpo: contratada });
    api.responder(DETALLE, { estado: 200, cuerpo: contratada });
    await persona.keyboard('{Enter}');
    const titulo = await screen.findByRole('heading', { name: 'Acuerdo' });
    expect(titulo).toHaveFocus();
    // Se enfoca por código: no agrega una parada al recorrer la página con Tab.
    expect(titulo).toHaveAttribute('tabindex', '-1');

    // La revalidación que sigue a contratar no se lo quita a quien ya siguió.
    await persona.tab();
    const siguiente = document.activeElement;
    expect(siguiente).not.toBe(titulo);
    await act(() => cliente.refetchQueries({ queryKey: ['solicitud'] }));
    expect(siguiente).toHaveFocus();
  });

  it('si contratar falla, el foco no se va al acuerdo y se puede reintentar', async () => {
    const persona = userEvent.setup();
    abrirComo(ID_CLIENTE, { oferta: ofertaDeEjemplo() });
    await persona.click(await screen.findByRole('button', { name: 'Aceptar oferta' }));
    api.responder(ACEPTACION, {
      estado: 500,
      cuerpo: cuerpoDeError(500, 'ERROR_INTERNO', 'Algo falló en Moica.'),
    });
    const contratar = screen.getByRole('button', { name: 'Sí, contratar' });
    await persona.click(contratar);

    expect(await screen.findByText('Algo falló en Moica.')).toBeVisible();
    expect(contratar).toHaveFocus();
    expect(screen.queryByRole('heading', { name: 'Acuerdo' })).not.toBeInTheDocument();

    // Tras el fallo contrata la otra persona: el acuerdo aparece sin llevarse el foco.
    api.responder(DETALLE, { estado: 200, cuerpo: solicitudConHiloDeEjemplo() });
    await act(() => cliente.refetchQueries({ queryKey: ['solicitud'] }));
    expect(await screen.findByRole('heading', { name: 'Acuerdo' })).not.toHaveFocus();
  });

  it('mientras contrata no se deshabilita, que soltaría el foco, y repetir no envía otra', async () => {
    const persona = userEvent.setup();
    abrirComo(ID_CLIENTE, { oferta: ofertaDeEjemplo() });
    await persona.click(await screen.findByRole('button', { name: 'Aceptar oferta' }));
    api.colgar(ACEPTACION);
    await persona.click(screen.getByRole('button', { name: 'Sí, contratar' }));

    const guardando = await screen.findByRole('button', { name: 'Guardando…' });
    expect(guardando).toHaveAttribute('aria-disabled', 'true');
    expect(guardando).toBeEnabled();
    expect(guardando).toHaveFocus();
    await persona.click(guardando);
    await persona.keyboard('{Enter}');
    const envios = api.peticiones.filter(({ metodo, ruta }) => `${metodo} ${ruta}` === ACEPTACION);
    expect(envios).toHaveLength(1);
  });

  it('abrir una solicitud ya contratada no mueve el foco', async () => {
    abrirComo(ID_CLIENTE, solicitudConHiloDeEjemplo());

    expect(await screen.findByRole('heading', { name: 'Acuerdo' })).toBeVisible();
    expect(document.body).toHaveFocus();
  });

  it('si solo cambió la preferencia de negociar, se ve antes de contratar', async () => {
    const persona = userEvent.setup();
    abrirComo(ID_CLIENTE, {
      oferta: ofertaDeEjemplo(),
      precioVisto: { ...fijo(800), precioNegociable: false },
      precioVigente: { ...fijo(800), precioNegociable: true },
      precioCambio: true,
    });

    await persona.click(await screen.findByRole('button', { name: 'Aceptar oferta' }));

    const [antes, ahora] = [
      'C$800 por trabajo (precio no negociable)',
      'C$800 por trabajo (precio negociable)',
    ];
    expect(screen.getByText(antes)).toBeVisible();
    expect(screen.getByText(ahora)).toBeVisible();
    expect(
      screen.getByRole('group', { name: '¿Contratar con estas condiciones?' })
    ).toHaveTextContent(`era ${antes} y ahora es ${ahora}`);
  });

  it('un total enorme se lee completo, con sus centavos', async () => {
    abrirComo(ID_CLIENTE, {
      oferta: ofertaDeEjemplo({
        unidadPrecio: 'METRO_CUADRADO',
        importe: 9999999999.99,
        cantidad: 1234567.89,
        total: '12345678899987654.32',
      }),
    });

    expect(
      await screen.findByText('C$12,345,678,899,987,654.32 por una cantidad de 1234567.89')
    ).toBeVisible();
  });

  it('si la oferta cambia mientras decide, descarta la confirmación y muestra la nueva', async () => {
    const persona = userEvent.setup();
    abrirComo(ID_CLIENTE, { oferta: ofertaDeEjemplo() });
    await persona.click(await screen.findByRole('button', { name: 'Aceptar oferta' }));

    api.responder(ACEPTACION, {
      estado: 409,
      cuerpo: cuerpoDeError(409, 'OFERTA_DESACTUALIZADA', 'La oferta cambió.'),
    });
    api.responder(DETALLE, {
      estado: 200,
      cuerpo: solicitudDeServicioDeEjemplo({
        oferta: ofertaDeEjemplo({ revision: 2, importe: 900, total: '900.00' }),
      }),
    });
    await persona.click(screen.getByRole('button', { name: 'Sí, contratar' }));

    expect(await screen.findByText(/La oferta cambió mientras la revisabas/)).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Acuerdo' })).not.toBeInTheDocument();
    expect(screen.getByText('C$900 por trabajo')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Sí, contratar' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Aceptar oferta' })).toBeVisible();
  });

  // --- Foco cuando la oferta cambia mientras se decide (#157) --------------

  type Cambios = Parameters<typeof solicitudDeServicioDeEjemplo>[0];

  const cambiada = (cambios: Cambios = {}) =>
    solicitudDeServicioDeEjemplo({
      oferta: ofertaDeEjemplo({ revision: 2, importe: 900, total: '900.00' }),
      ...cambios,
    });

  /** La decisión llega tarde y la rechaza el servidor: la oferta que se miraba ya no vale. */
  function rechazarPorRevisionVieja(accion: Accion = 'aceptar', cambios: Cambios = {}): () => void {
    const { endpoint, sufijo } = ACCIONES[accion];
    api.responder(endpoint, {
      estado: 409,
      cuerpo: cuerpoDeError(409, 'OFERTA_DESACTUALIZADA', 'La oferta cambió.'),
    });
    let soltar = () => {};
    const compuerta = new Promise<void>((resolver) => (soltar = resolver));
    const servidor = globalThis.fetch;
    vi.stubGlobal('fetch', async (ruta: RequestInfo, opciones?: RequestInit) => {
      const respuesta = await servidor(ruta, opciones);
      if (String(ruta).endsWith(sufijo)) {
        await compuerta;
        api.responder(DETALLE, { estado: 200, cuerpo: cambiada(cambios) });
      }
      return respuesta;
    });
    return soltar;
  }

  const avisoDeCambio = () => screen.findByText(/La oferta cambió mientras la revisabas/);

  async function confirmarConTeclado(
    persona: ReturnType<typeof userEvent.setup>,
    accion: Accion = 'aceptar'
  ) {
    (await screen.findByRole('button', { name: ACCIONES[accion].boton })).focus();
    await persona.keyboard('{Enter}');
    await persona.tab();
    await persona.keyboard('{Enter}');
    await screen.findByRole('button', { name: 'Guardando…' });
  }

  it.each([
    {
      accion: 'aceptar',
      titulo:
        'tras el 409 por oferta cambiada, el foco pasa al aviso y Tab sigue en la oferta nueva',
    },
    {
      accion: 'rechazar',
      titulo:
        'tras el 409 por oferta cambiada al rechazar, el foco pasa al aviso y Tab sigue en la oferta nueva',
    },
  ] as const)('$titulo', async ({ accion }) => {
    const persona = userEvent.setup();
    abrirComo(ID_CLIENTE, { oferta: ofertaDeEjemplo() });
    const responder = rechazarPorRevisionVieja(accion);
    await confirmarConTeclado(persona, accion);
    await act(async () => responder());

    const aviso = await avisoDeCambio();
    expect(aviso).toHaveFocus();
    expect(aviso).toHaveAttribute('tabindex', '-1');
    expect(screen.getByText('C$900 por trabajo')).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Acuerdo' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: ACCIONES[accion].confirmar })
    ).not.toBeInTheDocument();
    expect(
      api.peticiones.filter(({ ruta }) => ruta.endsWith(ACCIONES[accion].sufijo))
    ).toHaveLength(1);
    expect(api.ultima(ACCIONES[accion].endpoint)?.cuerpo).toEqual({ revision: 1 });
    await persona.tab();
    expect(screen.getByRole('button', { name: 'Aceptar oferta' })).toHaveFocus();

    // Otra actualización no vuelve a traer el foco al aviso.
    await act(() => cliente.refetchQueries({ queryKey: ['solicitud'] }));
    expect(screen.getByRole('button', { name: 'Aceptar oferta' })).toHaveFocus();
  });

  it.each([
    {
      accion: 'aceptar',
      titulo: 'si la oferta nueva llega antes de confirmar, el foco también pasa al aviso',
    },
    {
      accion: 'rechazar',
      titulo:
        'si la oferta nueva llega antes de confirmar al rechazar, el foco también pasa al aviso',
    },
  ] as const)('$titulo', async ({ accion }) => {
    const persona = userEvent.setup();
    abrirComo(ID_CLIENTE, { oferta: ofertaDeEjemplo() });
    await persona.click(await screen.findByRole('button', { name: ACCIONES[accion].boton }));

    api.responder(DETALLE, { estado: 200, cuerpo: cambiada() });
    await act(() => cliente.refetchQueries({ queryKey: ['solicitud'] }));

    expect(await avisoDeCambio()).toHaveFocus();
    expect(api.ultima(ACCIONES[accion].endpoint)).toBeUndefined();
  });

  it.each([
    {
      accion: 'aceptar',
      titulo: 'si ya se pasó a otro control, el rechazo tardío no le quita el foco',
    },
    {
      accion: 'rechazar',
      titulo: 'si ya se pasó a otro control al rechazar, el rechazo tardío no le quita el foco',
    },
  ] as const)('$titulo', async ({ accion }) => {
    const persona = userEvent.setup();
    abrirComo(ID_CLIENTE, { oferta: ofertaDeEjemplo() });
    const responder = rechazarPorRevisionVieja(accion);
    await confirmarConTeclado(persona, accion);
    const volver = screen.getByRole('link', { name: 'Volver a mis solicitudes' });
    volver.focus();
    await act(async () => responder());

    expect(await avisoDeCambio()).not.toHaveFocus();
    expect(volver).toHaveFocus();
  });

  it('tras un descarte anterior, otro posterior no mueve el foco de donde esté', async () => {
    const persona = userEvent.setup();
    const actualizar = async (revision: number) => {
      api.responder(DETALLE, {
        estado: 200,
        cuerpo: solicitudDeServicioDeEjemplo({ oferta: ofertaDeEjemplo({ revision }) }),
      });
      await act(() => cliente.refetchQueries({ queryKey: ['solicitud'] }));
    };
    abrirComo(ID_CLIENTE, { oferta: ofertaDeEjemplo() });
    await persona.click(await screen.findByRole('button', { name: 'Aceptar oferta' }));
    await actualizar(2);
    expect(await avisoDeCambio()).toHaveFocus();

    await persona.click(screen.getByRole('button', { name: 'Rechazar oferta' }));
    const enlace = screen.getByRole('link', { name: 'Volver a mis solicitudes' });
    enlace.focus();
    await actualizar(3);

    expect(await avisoDeCambio()).not.toHaveFocus();
    expect(enlace).toHaveFocus();
  });

  it.each([
    {
      accion: 'aceptar',
      titulo: 'al pasar a otra solicitud no arrastra la confirmación ni su aviso',
    },
    {
      accion: 'rechazar',
      titulo: 'al pasar a otra solicitud no arrastra la confirmación de rechazo ni su aviso',
    },
  ] as const)('$titulo', async ({ accion }) => {
    const persona = userEvent.setup();
    api.responder('GET /api/auth/sesion', {
      estado: 200,
      cuerpo: sesionDeEjemplo({ idUsuario: ID_CLIENTE }),
    });
    api.responder(DETALLE, {
      estado: 200,
      cuerpo: solicitudDeServicioDeEjemplo({ oferta: ofertaDeEjemplo() }),
    });
    api.responder('GET /api/solicitudes/22', {
      estado: 200,
      cuerpo: { ...cambiada(), idSolicitudServicio: 22 },
    });
    const ir = abrirConNavegador('/solicitudes/22');
    // La otra queda en caché: al volver a ella la pantalla no pasa por «Cargando».
    expect(await screen.findByText('C$900 por trabajo')).toBeVisible();
    await act(async () => ir('/solicitudes/21'));
    await persona.click(await screen.findByRole('button', { name: ACCIONES[accion].boton }));
    await act(async () => ir('/solicitudes/22'));

    expect(screen.getByText('C$900 por trabajo')).toBeVisible();
    expect(screen.queryByText(/La oferta cambió mientras/)).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: ACCIONES[accion].confirmar })
    ).not.toBeInTheDocument();
  });

  // --- Foco y sesión que abrió la pregunta (#157) ---------------------------

  /** Al volver a la pestaña, la vigilancia real vuelve a preguntar quién está. */
  async function volverALaPestana(respuesta: ReturnType<typeof sesionDesde>) {
    api.responder('GET /api/auth/sesion', respuesta);
    await act(async () => {
      window.dispatchEvent(new Event('focus'));
    });
    await waitFor(() => expect(cliente.getQueryData(['auth', 'sesion'])).toEqual(respuesta.cuerpo));
  }

  /**
   * Al volver a la pestaña la sesión ya se leyó, pero la pantalla que tapa el detalle todavía no se
   * enteró. Es un instante real: React Query avisa después de guardar. Devuelve cómo destaparla.
   */
  async function leerLaSesionSinDestapar(respuesta: ReturnType<typeof sesionDesde>) {
    const soltar = api.demorar('GET /api/auth/sesion', respuesta);
    await act(async () => {
      window.dispatchEvent(new Event('focus'));
      // Que salga antes el aviso de que se empezó a preguntar.
      await new Promise((seguir) => setTimeout(seguir));
    });
    const avisos: (() => void)[] = [];
    notifyManager.setScheduler((avisar) => void avisos.push(avisar));
    soltar();
    await waitFor(() =>
      expect(cliente.isFetching({ queryKey: ['auth', 'sesion'], exact: true })).toBe(0)
    );
    notifyManager.setScheduler(defaultScheduler);
    return () => act(async () => avisos.forEach((avisar) => avisar()));
  }

  const otraEntrada = () => sesionDesde({ idUsuario: ID_CLIENTE }, '2026-08-24T11:05:00-06:00');

  it.each([
    {
      accion: 'aceptar',
      titulo:
        'si ya se entró de nuevo con la misma cuenta, el 409 anterior no mueve el foco al aviso',
    },
    {
      accion: 'rechazar',
      titulo:
        'si ya se entró de nuevo con la misma cuenta al rechazar, el 409 anterior no mueve el foco al aviso',
    },
  ] as const)('$titulo', async ({ accion }) => {
    const persona = userEvent.setup();
    abrirComo(ID_CLIENTE, { oferta: ofertaDeEjemplo() });
    const responder = rechazarPorRevisionVieja(accion);
    await confirmarConTeclado(persona, accion);
    await volverALaPestana(otraEntrada());
    expect(screen.getByRole('button', { name: 'Guardando…' })).toHaveFocus();
    await act(async () => responder());

    expect(await avisoDeCambio()).not.toHaveFocus();
    expect(document.body).toHaveFocus();
    expect(screen.getByText('C$900 por trabajo')).toBeVisible();
  });

  it('con otra entrada y el foco en el chat, el 409 anterior lo deja ahí', async () => {
    const persona = userEvent.setup();
    const conChat = { tieneChat: true, admiteMensajes: true, puedePedirContacto: false };
    abrirComo(ID_CLIENTE, {
      oferta: ofertaDeEjemplo(),
      peticionContacto: peticionDeContactoDeEjemplo(ID_PRESTADOR, 'AUTORIZADA'),
      ...conChat,
    });
    const responder = rechazarPorRevisionVieja('aceptar', {
      peticionContacto: peticionDeContactoDeEjemplo(ID_PRESTADOR, 'AUTORIZADA'),
      ...conChat,
    });
    await confirmarConTeclado(persona);
    const mensaje = screen.getByLabelText('Mensaje');
    mensaje.focus();
    await volverALaPestana(otraEntrada());
    await act(async () => responder());

    expect(await avisoDeCambio()).not.toHaveFocus();
    expect(mensaje).toHaveFocus();
  });

  it('releer la misma entrada conserva la recuperación del foco', async () => {
    const persona = userEvent.setup();
    abrirComo(ID_CLIENTE, { oferta: ofertaDeEjemplo() });
    const responder = rechazarPorRevisionVieja();
    await confirmarConTeclado(persona);
    // El mismo instante escrito con otro desfase, en un objeto de sesión nuevo.
    await volverALaPestana(sesionDesde({ idUsuario: ID_CLIENTE }, '2026-08-24T17:02:10Z'));
    await act(async () => responder());

    expect(await avisoDeCambio()).toHaveFocus();
  });

  it('una pregunta de la entrada anterior no gobierna el foco, y la siguiente sí', async () => {
    const persona = userEvent.setup();
    abrirComo(ID_CLIENTE, { oferta: ofertaDeEjemplo() });
    await persona.click(await screen.findByRole('button', { name: 'Aceptar oferta' }));
    await volverALaPestana(otraEntrada());
    api.responder(DETALLE, { estado: 200, cuerpo: cambiada() });
    await act(() => cliente.refetchQueries({ queryKey: ['solicitud'] }));
    expect(await avisoDeCambio()).not.toHaveFocus();

    await persona.click(screen.getByRole('button', { name: 'Aceptar oferta' }));
    api.responder(DETALLE, {
      estado: 200,
      cuerpo: cambiada({ oferta: ofertaDeEjemplo({ revision: 3 }) }),
    });
    await act(() => cliente.refetchQueries({ queryKey: ['solicitud'] }));
    expect(await avisoDeCambio()).toHaveFocus();
  });

  it.each([
    {
      accion: 'aceptar',
      titulo: 'confirmar ya con la entrada nueva vuelve a recoger el foco',
    },
    {
      accion: 'rechazar',
      titulo: 'confirmar ya con la entrada nueva al rechazar vuelve a recoger el foco',
    },
  ] as const)('$titulo', async ({ accion }) => {
    const persona = userEvent.setup();
    abrirComo(ID_CLIENTE, { oferta: ofertaDeEjemplo() });
    await persona.click(await screen.findByRole('button', { name: ACCIONES[accion].boton }));
    await volverALaPestana(otraEntrada());
    const responder = rechazarPorRevisionVieja(accion);
    await persona.click(screen.getByRole('button', { name: ACCIONES[accion].confirmar }));
    await act(async () => responder());

    expect(await avisoDeCambio()).toHaveFocus();
  });

  it.each([
    {
      titulo: 'con otra cuenta, la respuesta tardía no trae el aviso',
      accion: 'aceptar',
      respuesta: sesionDesde({ idUsuario: 3 }),
    },
    {
      titulo: 'con la sesión cerrada, la respuesta tardía no trae el aviso',
      accion: 'aceptar',
      respuesta: { estado: 401, cuerpo: cuerpoDeError(401, 'NO_AUTENTICADO', 'Entrá.') },
    },
    {
      titulo: 'con otra cuenta al rechazar, la respuesta tardía no trae el aviso',
      accion: 'rechazar',
      respuesta: sesionDesde({ idUsuario: 3 }),
    },
    {
      titulo: 'con la sesión cerrada al rechazar, la respuesta tardía no trae el aviso',
      accion: 'rechazar',
      respuesta: { estado: 401, cuerpo: cuerpoDeError(401, 'NO_AUTENTICADO', 'Entrá.') },
    },
  ] as const)('$titulo', async ({ accion, respuesta }) => {
    const persona = userEvent.setup();
    abrirComo(ID_CLIENTE, { oferta: ofertaDeEjemplo() });
    const responder = rechazarPorRevisionVieja(accion);
    await confirmarConTeclado(persona, accion);
    api.responder('GET /api/auth/sesion', respuesta);
    await act(async () => {
      window.dispatchEvent(new Event('focus'));
    });
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Guardando…' })).not.toBeInTheDocument()
    );
    await act(async () => responder());

    expect(screen.queryByText(/La oferta cambió mientras/)).not.toBeInTheDocument();
  });

  // La oferta nueva y la sesión llegan casi juntas: el aviso aparece con el detalle todavía tapado.
  it.each(['aceptar', 'rechazar'] as const)(
    'si la oferta cambió al %s y el detalle sigue tapado, el aviso toma el foco al destaparse',
    async (accion) => {
      const persona = userEvent.setup();
      abrirComo(ID_CLIENTE, { oferta: ofertaDeEjemplo() });
      const responder = rechazarPorRevisionVieja(accion);
      await confirmarConTeclado(persona, accion);
      const destapar = await leerLaSesionSinDestapar(sesionDesde({ idUsuario: ID_CLIENTE }));
      await act(async () => responder());
      const aviso = await avisoDeCambio();
      expect(aviso.closest('[inert]')).not.toBeNull();
      expect(document.body).toHaveFocus();

      await destapar();
      expect(aviso).toBeVisible();
      expect(aviso).toHaveFocus();

      // Una sola vez: otra comprobación de la sesión no se lo vuelve a llevar.
      const enlace = screen.getByRole('link', { name: 'Volver a mis solicitudes' });
      enlace.focus();
      await volverALaPestana(sesionDesde({ idUsuario: ID_CLIENTE }));
      expect(enlace).toHaveFocus();
    }
  );

  it.each(['aceptar', 'rechazar'] as const)(
    'si la oferta cambió al %s y la sesión es otra, el aviso no toma el foco al destaparse',
    async (accion) => {
      const persona = userEvent.setup();
      abrirComo(ID_CLIENTE, { oferta: ofertaDeEjemplo() });
      const responder = rechazarPorRevisionVieja(accion);
      await confirmarConTeclado(persona, accion);
      const destapar = await leerLaSesionSinDestapar(otraEntrada());
      await act(async () => responder());
      const aviso = await avisoDeCambio();
      expect(aviso.closest('[inert]')).not.toBeNull();

      await destapar();
      expect(aviso).toBeVisible();
      expect(document.body).toHaveFocus();
    }
  );

  it.each(['aceptar', 'rechazar'] as const)(
    'si la oferta cambió al %s y otro control tomó el foco antes del destape, el aviso se lo deja',
    async (accion) => {
      const persona = userEvent.setup();
      abrirComo(ID_CLIENTE, { oferta: ofertaDeEjemplo() });
      const responder = rechazarPorRevisionVieja(accion);
      await confirmarConTeclado(persona, accion);
      const destapar = await leerLaSesionSinDestapar(sesionDesde({ idUsuario: ID_CLIENTE }));
      await act(async () => responder());
      const aviso = await avisoDeCambio();
      expect(aviso.closest('[inert]')).not.toBeNull();
      const deLaBarra = screen.getAllByRole('link')[0]!;
      expect(deLaBarra.closest('[inert]')).toBeNull();
      deLaBarra.focus();

      await destapar();
      expect(aviso).toBeVisible();
      expect(deLaBarra).toHaveFocus();
    }
  );

  // --- Foco cuando el 2xx es de una sesión anterior (#161) ------------------

  const conChat = {
    peticionContacto: peticionDeContactoDeEjemplo(ID_PRESTADOR, 'AUTORIZADA'),
    puedePedirContacto: false,
    tieneChat: true,
    admiteMensajes: true,
  };

  const LOGROS = {
    aceptar: {
      endpoint: ACEPTACION,
      boton: 'Aceptar oferta',
      enviar: 'Sí, contratar',
      enCurso: 'Guardando…',
      detalle: solicitudConHiloDeEjemplo(),
      resultado: /Acuerdo 1, vigente/,
      destino: () => screen.getByRole('heading', { name: 'Acuerdo' }),
    },
    rechazar: {
      endpoint: RECHAZO,
      boton: 'Rechazar oferta',
      enviar: 'Sí, rechazar la oferta',
      enCurso: 'Guardando…',
      detalle: solicitudDeServicioDeEjemplo({
        ...conChat,
        oferta: ofertaDeEjemplo({ estado: 'RECHAZADA' }),
      }),
      resultado: /Rechazaste la oferta de Taller La Esperanza/,
      destino: () => screen.getByRole('region', { name: 'Oferta' }),
    },
    ofertar: {
      endpoint: OFERTA,
      boton: 'Contraofertar',
      enviar: 'Enviar oferta',
      enCurso: 'Enviando…',
      detalle: solicitudDeServicioDeEjemplo({
        ...conChat,
        oferta: ofertaDeEjemplo({ revision: 2, idAutor: ID_CLIENTE }),
      }),
      resultado: /Tu oferta espera la respuesta de Taller La Esperanza/,
      destino: () => screen.getByRole('region', { name: 'Oferta' }),
    },
  } as const;

  type Preparada = Parameters<ApiFalsa['responder']>[1];
  type Logro = keyof typeof LOGROS;
  const TODAS = Object.keys(LOGROS) as Logro[];

  /** Con el chat ya autorizado, envía la acción solo con teclado y retiene su éxito. */
  async function enviarYRetener(accion: Logro) {
    const persona = userEvent.setup();
    abrirComo(ID_CLIENTE, { oferta: ofertaDeEjemplo(), ...conChat });
    (await screen.findByRole('button', { name: LOGROS[accion].boton })).focus();
    await persona.keyboard('{Enter}');
    return { persona, responder: await enviarLoAbierto(persona, accion) };
  }

  async function enviarLoAbierto(persona: ReturnType<typeof userEvent.setup>, accion: Logro) {
    const { endpoint, detalle, enviar, enCurso } = LOGROS[accion];
    const soltar = api.demorar(endpoint, { estado: 200, cuerpo: detalle });
    if (accion === 'ofertar') await persona.type(screen.getByLabelText('Qué incluye'), ' Hoy.');
    screen.getByRole('button', { name: enviar }).focus();
    await persona.keyboard('{Enter}');
    await screen.findByRole('button', { name: enCurso });
    return async (siguiente: Preparada = { estado: 200, cuerpo: detalle }) => {
      api.responder(DETALLE, siguiente);
      await act(async () => soltar());
    };
  }

  async function escribirEnElChat(persona: ReturnType<typeof userEvent.setup>) {
    const mensaje = screen.getByLabelText('Mensaje');
    await persona.click(mensaje);
    await persona.type(mensaje, 'Llevo la llave');
    return mensaje;
  }

  /** Se vuelve a la pestaña y el servidor todavía no contestó quién está: el detalle está tapado. */
  async function taparElDetalle(respuesta: ReturnType<typeof sesionDesde>) {
    const soltar = api.demorar('GET /api/auth/sesion', respuesta);
    await act(async () => {
      window.dispatchEvent(new Event('focus'));
    });
    expect(screen.getByText('Comprobando tu sesión…')).toBeVisible();
    return async () => {
      await act(async () => soltar());
      await waitFor(() =>
        expect(screen.queryByText('Comprobando tu sesión…')).not.toBeInTheDocument()
      );
    };
  }

  const mismaEntrada = () => sesionDesde({ idUsuario: ID_CLIENTE });

  it.each(TODAS)(
    'en la misma sesión, el éxito al %s lleva el foco al resultado',
    async (accion) => {
      const { persona, responder } = await enviarYRetener(accion);
      await escribirEnElChat(persona);
      // Releída, con el mismo instante escrito en otro desfase.
      await volverALaPestana(sesionDesde({ idUsuario: ID_CLIENTE }, '2026-08-24T17:02:10Z'));
      await responder();

      expect(await screen.findByText(LOGROS[accion].resultado)).toBeVisible();
      expect(LOGROS[accion].destino()).toHaveFocus();
    }
  );

  it.each(TODAS)(
    'si ya se entró de nuevo y se escribe en el chat, el éxito anterior al %s deja el foco ahí',
    async (accion) => {
      const { persona, responder } = await enviarYRetener(accion);
      await volverALaPestana(otraEntrada());
      const mensaje = await escribirEnElChat(persona);
      const perdidas = vi.fn();
      mensaje.addEventListener('blur', perdidas);
      await responder();

      expect(await screen.findByText(LOGROS[accion].resultado)).toBeVisible();
      expect(mensaje).toHaveFocus();
      expect(mensaje).toHaveValue('Llevo la llave');
      // Ni siquiera un instante: quien usa lector de pantalla oiría el salto.
      expect(perdidas).not.toHaveBeenCalled();
    }
  );

  it.each(TODAS)(
    'si ya se entró de nuevo y el foco seguía en el paso, el éxito anterior al %s no lo mueve',
    async (accion) => {
      const { responder } = await enviarYRetener(accion);
      await volverALaPestana(otraEntrada());
      await responder();

      expect(await screen.findByText(LOGROS[accion].resultado)).toBeVisible();
      expect(
        screen.queryByRole('button', { name: LOGROS[accion].enCurso })
      ).not.toBeInTheDocument();
      expect(document.body).toHaveFocus();
    }
  );

  it.each(TODAS)(
    'si el éxito al %s llega mientras se comprueba la sesión y es la misma, enfoca al destaparse',
    async (accion) => {
      const { responder } = await enviarYRetener(accion);
      const destapar = await taparElDetalle(mismaEntrada());
      await responder();
      expect(await screen.findByText(LOGROS[accion].resultado)).toBeInTheDocument();
      expect(document.body).toHaveFocus();
      await destapar();

      expect(LOGROS[accion].destino()).toHaveFocus();
    }
  );

  it.each(TODAS)(
    'si el éxito al %s llega mientras se comprueba la sesión, no le quita el foco a quien lo recupera',
    async (accion) => {
      const { persona, responder } = await enviarYRetener(accion);
      const mensaje = await escribirEnElChat(persona);
      const destapar = await taparElDetalle(mismaEntrada());
      await responder();
      expect(await screen.findByText(LOGROS[accion].resultado)).toBeInTheDocument();
      expect(document.body).toHaveFocus();
      await destapar();

      expect(mensaje).toHaveFocus();
      expect(mensaje).toHaveValue('Llevo la llave');
    }
  );

  it.each(TODAS)(
    'si el éxito al %s llega mientras se comprueba la sesión y es otra, no enfoca al destaparse',
    async (accion) => {
      const { responder } = await enviarYRetener(accion);
      const destapar = await taparElDetalle(otraEntrada());
      await responder();
      expect(await screen.findByText(LOGROS[accion].resultado)).toBeInTheDocument();
      expect(document.body).toHaveFocus();
      await destapar();

      expect(screen.getByText(LOGROS[accion].resultado)).toBeVisible();
      expect(document.body).toHaveFocus();
    }
  );

  it.each(TODAS)(
    'si la sesión y el éxito al %s llegan casi juntos, espera a que el detalle se destape de verdad',
    async (accion) => {
      const { responder } = await enviarYRetener(accion);
      const destapar = await leerLaSesionSinDestapar(mismaEntrada());
      await responder();
      expect(await screen.findByText(LOGROS[accion].resultado)).toBeInTheDocument();
      expect(screen.getByText(LOGROS[accion].resultado).closest('[inert]')).not.toBeNull();
      expect(document.body).toHaveFocus();

      await destapar();
      expect(screen.getByText(LOGROS[accion].resultado)).toBeVisible();
      expect(LOGROS[accion].destino()).toHaveFocus();
    }
  );

  it.each(TODAS)('abrir en una sesión y enviar ya en otra, al %s, sí enfoca', async (accion) => {
    const persona = userEvent.setup();
    abrirComo(ID_CLIENTE, { oferta: ofertaDeEjemplo(), ...conChat });
    await persona.click(await screen.findByRole('button', { name: LOGROS[accion].boton }));
    await volverALaPestana(otraEntrada());
    const responder = await enviarLoAbierto(persona, accion);
    await responder();

    expect(await screen.findByText(LOGROS[accion].resultado)).toBeVisible();
    expect(LOGROS[accion].destino()).toHaveFocus();
  });

  it('una entrada posterior al éxito no vuelve a llevar el foco al acuerdo', async () => {
    const { persona, responder } = await enviarYRetener('aceptar');
    await responder();
    expect(await screen.findByRole('heading', { name: 'Acuerdo' })).toHaveFocus();
    const mensaje = await escribirEnElChat(persona);
    await volverALaPestana(otraEntrada());
    await volverALaPestana(mismaEntrada());

    expect(mensaje).toHaveFocus();
  });

  it('límite: una entrada nueva que la pestaña no leyó cuenta como la misma sesión', async () => {
    const { persona, responder } = await enviarYRetener('aceptar');
    await escribirEnElChat(persona);
    // El servidor ya tiene otra, pero nadie volvió a preguntar.
    api.responder('GET /api/auth/sesion', otraEntrada());
    await responder();

    expect(await screen.findByRole('heading', { name: 'Acuerdo' })).toHaveFocus();
  });

  it('límite: dos entradas en el mismo segundo cuentan como la misma sesión', async () => {
    const { persona, responder } = await enviarYRetener('aceptar');
    await escribirEnElChat(persona);
    // `fechaInicio` llega con precisión de segundos: solo cambia lo demás de la sesión.
    await volverALaPestana(sesionDesde({ idUsuario: ID_CLIENTE, diasParaExpirar: 5 }));
    await responder();

    expect(await screen.findByRole('heading', { name: 'Acuerdo' })).toHaveFocus();
  });

  it('al pasar a otra solicitud contratada, el éxito tardío de la primera no mueve el foco', async () => {
    const persona = userEvent.setup();
    api.responder('GET /api/auth/sesion', mismaEntrada());
    api.responder(DETALLE, {
      estado: 200,
      cuerpo: solicitudDeServicioDeEjemplo({ oferta: ofertaDeEjemplo(), ...conChat }),
    });
    api.responder('GET /api/solicitudes/22', {
      estado: 200,
      cuerpo: { ...solicitudConHiloDeEjemplo(), idSolicitudServicio: 22 },
    });
    const ir = abrirConNavegador('/solicitudes/22');
    expect(await screen.findByRole('heading', { name: 'Acuerdo' })).toBeVisible();
    await act(async () => ir('/solicitudes/21'));
    await persona.click(await screen.findByRole('button', { name: 'Aceptar oferta' }));
    const responder = await enviarLoAbierto(persona, 'aceptar');
    await act(async () => ir('/solicitudes/22'));
    const volver = screen.getByRole('link', { name: 'Volver a mis solicitudes' });
    volver.focus();
    await responder();
    await act(() => cliente.refetchQueries({ queryKey: ['solicitud'] }));

    expect(screen.getByRole('heading', { name: 'Acuerdo' })).toBeVisible();
    expect(volver).toHaveFocus();
  });

  it.each([
    { caso: 'con otra cuenta', respuesta: sesionDesde({ idUsuario: 3 }) },
    {
      caso: 'con la sesión cerrada',
      respuesta: { estado: 401, cuerpo: cuerpoDeError(401, 'NO_AUTENTICADO', 'Entrá.') },
    },
  ])('$caso, el éxito tardío no muestra nada de la anterior', async ({ respuesta }) => {
    const { responder } = await enviarYRetener('aceptar');
    // A quien no participa, el servidor le dice que no existe.
    const ajena = {
      estado: 404,
      cuerpo: cuerpoDeError(404, 'SOLICITUD_NO_ENCONTRADA', 'Esa solicitud no existe.'),
    };
    api.responder(DETALLE, ajena);
    api.responder('GET /api/auth/sesion', respuesta);
    await act(async () => {
      window.dispatchEvent(new Event('focus'));
    });
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Guardando…' })).not.toBeInTheDocument()
    );
    await responder(ajena);
    await act(() => cliente.refetchQueries({ queryKey: ['solicitud'] }));

    expect(screen.queryByRole('heading', { name: 'Acuerdo' })).not.toBeInTheDocument();
    expect(screen.queryByText(/C\$750/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Taller La Esperanza/)).not.toBeInTheDocument();
  });

  it('un error tardío de la sesión anterior no mueve el foco y se puede reintentar', async () => {
    const persona = userEvent.setup();
    abrirComo(ID_CLIENTE, { oferta: ofertaDeEjemplo(), ...conChat });
    const fallar = api.demorar(ACEPTACION, {
      estado: 500,
      cuerpo: cuerpoDeError(500, 'ERROR_INTERNO', 'Algo falló en Moica.'),
    });
    await confirmarConTeclado(persona);
    await volverALaPestana(otraEntrada());
    const mensaje = await escribirEnElChat(persona);
    await act(async () => fallar());

    expect(await screen.findByText('Algo falló en Moica.')).toBeVisible();
    expect(mensaje).toHaveFocus();
    expect(screen.queryByRole('heading', { name: 'Acuerdo' })).not.toBeInTheDocument();

    // El reintento ya es de la sesión nueva: contrata y enfoca.
    const responder = await enviarLoAbierto(persona, 'aceptar');
    await responder();
    expect(await screen.findByRole('heading', { name: 'Acuerdo' })).toHaveFocus();
  });

  it('«Volver» enfoca la sección aunque la pregunta sea de una sesión anterior', async () => {
    const persona = userEvent.setup();
    abrirComo(ID_CLIENTE, { oferta: ofertaDeEjemplo() });
    await persona.click(await screen.findByRole('button', { name: 'Aceptar oferta' }));
    await volverALaPestana(otraEntrada());
    await persona.click(screen.getByRole('button', { name: 'Volver' }));

    expect(screen.getByRole('region', { name: 'Oferta' })).toHaveFocus();
  });

  it('rechazar la oferta no cierra el caso y deja el foco en la sección «Oferta»', async () => {
    const persona = userEvent.setup();
    abrirComo(ID_CLIENTE, { oferta: ofertaDeEjemplo() });
    const rechazada = solicitudDeServicioDeEjemplo({
      oferta: ofertaDeEjemplo({ estado: 'RECHAZADA' }),
    });

    await persona.click(await screen.findByRole('button', { name: 'Rechazar oferta' }));
    api.responder(RECHAZO, { estado: 200, cuerpo: rechazada });
    api.responder(DETALLE, { estado: 200, cuerpo: rechazada });
    await persona.click(screen.getByRole('button', { name: 'Sí, rechazar la oferta' }));

    expect(await screen.findByText(/Rechazaste la oferta de Taller La Esperanza/)).toBeVisible();
    const oferta = screen.getByRole('region', { name: 'Oferta' });
    expect(oferta).toHaveFocus();
    expect(oferta).toHaveAttribute('tabindex', '-1');
    expect(screen.getByRole('button', { name: 'Proponer otras condiciones' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Aceptar oferta' })).not.toBeInTheDocument();
  });

  it('si rechazar falla, el foco sigue en «Sí, rechazar la oferta» y se puede reintentar', async () => {
    const persona = userEvent.setup();
    abrirComo(ID_CLIENTE, { oferta: ofertaDeEjemplo() });
    await persona.click(await screen.findByRole('button', { name: 'Rechazar oferta' }));
    api.responder(RECHAZO, {
      estado: 500,
      cuerpo: cuerpoDeError(500, 'ERROR_INTERNO', 'Algo falló en Moica.'),
    });
    const rechazar = screen.getByRole('button', { name: 'Sí, rechazar la oferta' });
    await persona.click(rechazar);

    expect(await screen.findByText('Algo falló en Moica.')).toBeVisible();
    expect(rechazar).toHaveFocus();
    expect(screen.queryByText(/Rechazaste la oferta/)).not.toBeInTheDocument();

    const rechazada = solicitudDeServicioDeEjemplo({
      oferta: ofertaDeEjemplo({ estado: 'RECHAZADA' }),
    });
    api.responder(RECHAZO, { estado: 200, cuerpo: rechazada });
    api.responder(DETALLE, { estado: 200, cuerpo: rechazada });
    await persona.keyboard('{Enter}');

    expect(await screen.findByText(/Rechazaste la oferta de Taller La Esperanza/)).toBeVisible();
    expect(screen.getByRole('region', { name: 'Oferta' })).toHaveFocus();
  });

  it('mientras rechaza no se deshabilita y repetir Enter envía un solo rechazo', async () => {
    const persona = userEvent.setup();
    abrirComo(ID_CLIENTE, { oferta: ofertaDeEjemplo() });
    api.colgar(RECHAZO);
    await confirmarConTeclado(persona, 'rechazar');

    const guardando = await screen.findByRole('button', { name: 'Guardando…' });
    expect(guardando).toHaveAttribute('aria-disabled', 'true');
    expect(guardando).toBeEnabled();
    expect(guardando).toHaveFocus();
    await persona.keyboard('{Enter}');
    await persona.keyboard('{Enter}');
    const envios = api.peticiones.filter(({ metodo, ruta }) => `${metodo} ${ruta}` === RECHAZO);
    expect(envios).toHaveLength(1);
  });

  it('una contratación anterior a los acuerdos no inventa condiciones', async () => {
    abrirComo(ID_CLIENTE, {
      estadoActual: 'ACEPTADA',
      historial: historialConAceptacion(),
      precioVisto: null,
      tieneChat: true,
      admiteMensajes: true,
    });

    expect(await screen.findByText(/antes de que Moica guardara los acuerdos/)).toBeVisible();
    expect(screen.getByLabelText('Mensaje')).toBeVisible();
  });

  it('una cuenta restringida ve la oferta pero no puede responderla', async () => {
    abrirComo(ID_CLIENTE, { oferta: ofertaDeEjemplo() }, 'RESTRINGIDA_TEMPORAL');

    expect(await screen.findByText('C$750 por trabajo')).toBeVisible();
    expect(screen.getByText(/no puede negociar ni contratar/)).toBeVisible();
    expect(screen.queryByRole('button', { name: /oferta/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Pedir conversar' })).not.toBeInTheDocument();
  });

  // --- Contacto previo -----------------------------------------------------

  it.each([
    [ID_PRESTADOR, 'Ana Cliente'],
    [ID_CLIENTE, 'Taller La Esperanza'],
  ])('la cuenta %i puede pedir conversar y queda a la espera', async (idUsuario, contraparte) => {
    const persona = userEvent.setup();
    abrirComo(idUsuario);
    const pedida = solicitudDeServicioDeEjemplo({
      peticionContacto: peticionDeContactoDeEjemplo(idUsuario),
      puedePedirContacto: false,
    });

    const pedir = await screen.findByRole('button', { name: 'Pedir conversar' });
    api.responder(CONTACTO, { estado: 200, cuerpo: pedida });
    api.responder(DETALLE, { estado: 200, cuerpo: pedida });
    await persona.click(pedir);

    expect(
      await screen.findByText(new RegExp(`Le pediste conversar a ${contraparte}`))
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Abrir el chat' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Mensaje')).not.toBeInTheDocument();
  });

  it('autorizar abre el chat sin contratar', async () => {
    const persona = userEvent.setup();
    abrirComo(ID_CLIENTE, {
      peticionContacto: peticionDeContactoDeEjemplo(ID_PRESTADOR),
      puedePedirContacto: false,
    });
    const autorizada = solicitudDeServicioDeEjemplo({
      peticionContacto: peticionDeContactoDeEjemplo(ID_PRESTADOR, 'AUTORIZADA'),
      puedePedirContacto: false,
      tieneChat: true,
      admiteMensajes: true,
    });

    const abrir = await screen.findByRole('button', { name: 'Abrir el chat' });
    api.responder(`${CONTACTO}/7/autorizacion`, { estado: 200, cuerpo: autorizada });
    api.responder(DETALLE, { estado: 200, cuerpo: autorizada });
    await persona.click(abrir);

    expect(await screen.findByLabelText('Mensaje')).toBeVisible();
    expect(screen.getByRole('region', { name: 'Oferta' })).toBeVisible();
    expect(screen.queryByRole('region', { name: 'Acuerdo' })).not.toBeInTheDocument();
  });

  it('negarse a conversar deja la oferta disponible', async () => {
    const persona = userEvent.setup();
    abrirComo(ID_CLIENTE, {
      oferta: ofertaDeEjemplo(),
      peticionContacto: peticionDeContactoDeEjemplo(ID_PRESTADOR),
      puedePedirContacto: false,
    });
    const rechazada = solicitudDeServicioDeEjemplo({
      oferta: ofertaDeEjemplo(),
      peticionContacto: peticionDeContactoDeEjemplo(ID_PRESTADOR, 'RECHAZADA'),
      puedePedirContacto: true,
    });

    const negar = await screen.findByRole('button', { name: 'Ahora no' });
    api.responder(`${CONTACTO}/7/rechazo`, { estado: 200, cuerpo: rechazada });
    api.responder(DETALLE, { estado: 200, cuerpo: rechazada });
    await persona.click(negar);

    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Ahora no' })).not.toBeInTheDocument()
    );
    expect(screen.getByRole('button', { name: 'Aceptar oferta' })).toBeVisible();
  });

  it('quien recibió la negativa lo sabe y no puede insistir', async () => {
    abrirComo(ID_PRESTADOR, {
      peticionContacto: peticionDeContactoDeEjemplo(ID_PRESTADOR, 'RECHAZADA'),
      puedePedirContacto: false,
    });

    expect(
      await screen.findByText(
        /Ana Cliente prefirió no conversar todavía.*cuando te envíe una nueva oferta; cambiar la tuya no lo habilita/
      )
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Pedir conversar' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Enviar una oferta' })).toBeVisible();
  });

  it('su propia oferta no le devuelve el permiso y la de la otra persona sí', async () => {
    const persona = userEvent.setup();
    const rechazada = peticionDeContactoDeEjemplo(ID_CLIENTE, 'RECHAZADA');
    const propia = { idAutor: ID_CLIENTE, revision: 2 };
    abrirComo(ID_CLIENTE, {
      oferta: ofertaDeEjemplo(propia),
      peticionContacto: rechazada,
      puedePedirContacto: false,
    });
    expect(
      await screen.findByText('Tu oferta espera la respuesta de Taller La Esperanza.')
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Pedir conversar' })).not.toBeInTheDocument();

    api.responder(DETALLE, {
      estado: 200,
      cuerpo: solicitudDeServicioDeEjemplo({
        oferta: ofertaDeEjemplo({ revision: 3 }),
        peticionContacto: rechazada,
        puedePedirContacto: true,
      }),
    });
    await act(() => cliente.refetchQueries({ queryKey: ['solicitud'] }));
    expect(await screen.findByRole('button', { name: 'Pedir conversar' })).toBeEnabled();
    expect(screen.queryByText(/prefirió no conversar/)).not.toBeInTheDocument();

    // Si mientras tanto dejó de valer, manda el servidor y se explica por qué.
    const motivo = 'La otra persona prefirió no conversar todavía.';
    api.responder(CONTACTO, {
      estado: 409,
      cuerpo: cuerpoDeError(409, 'CONTACTO_RECHAZADO', motivo),
    });
    await persona.click(screen.getByRole('button', { name: 'Pedir conversar' }));
    expect(await screen.findByText(motivo)).toBeVisible();
  });
});
