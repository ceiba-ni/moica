import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '../../../App';
import {
  contactoReveladoDeEjemplo,
  cuerpoDeError,
  estadoDeCalificacionDeEjemplo,
  estadoDeReporteDeEjemplo,
  instalarApiFalsa,
  sesionDeEjemplo,
  solicitudConHiloDeEjemplo,
  solicitudDeServicioDeEjemplo,
  type ApiFalsa,
} from '../../../pruebas/apiFalsa';
import { renderizarConProveedores } from '../../../pruebas/utilidades';

describe('Detalle de solicitud', () => {
  let api: ApiFalsa;

  beforeEach(() => {
    api = instalarApiFalsa();
    document.cookie = 'XSRF-TOKEN=token-de-prueba';
    api.responder('GET /api/solicitudes/enviadas', { estado: 200, cuerpo: [] });
    api.responder('GET /api/solicitudes/recibidas', { estado: 200, cuerpo: [] });
    // El detalle monta ahora el chat y los contactos de P7, la calificación de
    // P8 y el reporte de P9. Estas pruebas son del ciclo de P6, así que las
    // cuatro superficies se dejan neutras para que lo que se comprueba aquí
    // siga siendo el ciclo.
    api.responder('GET /api/solicitudes/21/mensajes', { estado: 200, cuerpo: [] });
    api.responder('GET /api/solicitudes/21/contactos', { estado: 200, cuerpo: [] });
    api.responder('GET /api/solicitudes/21/calificacion', {
      estado: 200,
      cuerpo: estadoDeCalificacionDeEjemplo({ puedeCalificar: false, solicitudCompletada: false }),
    });
    api.responder('GET /api/solicitudes/21/caso-moderacion', {
      estado: 200,
      cuerpo: estadoDeReporteDeEjemplo({ puedeReportar: false }),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('el prestador ve ofertar y rechazar en una pendiente, pero no contratar', async () => {
    api.responder('GET /api/auth/sesion', {
      estado: 200,
      cuerpo: sesionDeEjemplo({ idUsuario: 1 }),
    });
    api.responder('GET /api/solicitudes/21', {
      estado: 200,
      cuerpo: solicitudDeServicioDeEjemplo(),
    });

    renderizarConProveedores(<App />, '/solicitudes/21');

    expect(await screen.findByRole('button', { name: 'Enviar una oferta' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Rechazar solicitud' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Aceptar oferta' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancelar solicitud' })).not.toBeInTheDocument();
    expect(screen.getAllByText('Pendiente').length).toBeGreaterThan(0);
  });

  it('el cliente ve cancelar y espera la oferta del prestador', async () => {
    api.responder('GET /api/auth/sesion', {
      estado: 200,
      cuerpo: sesionDeEjemplo({ idUsuario: 2 }),
    });
    api.responder('GET /api/solicitudes/21', {
      estado: 200,
      cuerpo: solicitudDeServicioDeEjemplo(),
    });

    renderizarConProveedores(<App />, '/solicitudes/21');

    expect(await screen.findByRole('button', { name: 'Cancelar solicitud' })).toBeVisible();
    expect(screen.queryByRole('button', { name: /oferta/ })).not.toBeInTheDocument();
  });

  it.each([1, 2])(
    'muestra la cancelación de Moica a la parte %i sin acciones pendientes',
    async (idUsuario) => {
      const motivo = 'El prestador dejó de tener la verificación básica.';
      api.responder('GET /api/auth/sesion', {
        estado: 200,
        cuerpo: sesionDeEjemplo({ idUsuario }),
      });
      api.responder('GET /api/solicitudes/21', {
        estado: 200,
        cuerpo: solicitudDeServicioDeEjemplo({
          estadoActual: 'CANCELADA',
          historial: [
            ...solicitudDeServicioDeEjemplo().historial,
            {
              idCambioEstadoSolicitud: 2,
              estadoAnterior: 'PENDIENTE',
              estadoNuevo: 'CANCELADA',
              porRevocacionBasica: true,
              idActor: null,
              nombreActor: null,
              motivo,
              fechaCambio: '2026-08-29T11:00:00-06:00',
            },
          ],
        }),
      });

      renderizarConProveedores(<App />, '/solicitudes/21');

      expect(await screen.findByText('Solicitud cancelada por Moica')).toBeVisible();
      expect(screen.getByText(motivo)).toBeVisible();
      expect(screen.getByRole('list', { name: 'Historial' })).toHaveTextContent('Ana Cliente ·');
      expect(
        screen.queryByRole('button', { name: /oferta|Rechazar|Cancelar solicitud|conversar/ })
      ).not.toBeInTheDocument();
    }
  );

  it('rechaza y actualiza el estado', async () => {
    const persona = userEvent.setup();
    const pendiente = solicitudDeServicioDeEjemplo();
    const rechazada = solicitudDeServicioDeEjemplo({
      estadoActual: 'RECHAZADA',
      historial: [
        ...pendiente.historial,
        {
          porRevocacionBasica: false,
          idCambioEstadoSolicitud: 2,
          estadoAnterior: 'PENDIENTE',
          estadoNuevo: 'RECHAZADA',
          idActor: 1,
          nombreActor: 'Erving Miranda',
          motivo: null,
          fechaCambio: '2026-08-29T11:00:00-06:00',
        },
      ],
    });
    api.responder('GET /api/auth/sesion', {
      estado: 200,
      cuerpo: sesionDeEjemplo({ idUsuario: 1 }),
    });
    api.responder('GET /api/solicitudes/21', { estado: 200, cuerpo: pendiente });
    api.responder('POST /api/solicitudes/21/rechazo', { estado: 200, cuerpo: rechazada });

    renderizarConProveedores(<App />, '/solicitudes/21');
    await persona.click(await screen.findByRole('button', { name: 'Rechazar solicitud' }));
    api.responder('GET /api/solicitudes/21', { estado: 200, cuerpo: rechazada });
    await persona.click(screen.getByRole('button', { name: 'Sí, rechazar' }));

    await waitFor(() => {
      expect(api.ultima('POST /api/solicitudes/21/rechazo')).toBeDefined();
    });
    expect(await screen.findByText(/ya está cerrada/)).toBeVisible();
  });

  it('exige motivo al cancelar una aceptada', async () => {
    const persona = userEvent.setup();
    const aceptada = solicitudDeServicioDeEjemplo({ estadoActual: 'ACEPTADA' });
    api.responder('GET /api/auth/sesion', {
      estado: 200,
      cuerpo: sesionDeEjemplo({ idUsuario: 2 }),
    });
    api.responder('GET /api/solicitudes/21', { estado: 200, cuerpo: aceptada });

    renderizarConProveedores(<App />, '/solicitudes/21');
    await persona.click(await screen.findByRole('button', { name: 'Cancelar con motivo' }));
    await persona.click(screen.getByRole('button', { name: 'Confirmar cancelación' }));

    expect(await screen.findByText('Indica el motivo de la cancelación.')).toBeVisible();
    expect(api.ultima('POST /api/solicitudes/21/cancelacion')).toBeUndefined();

    await persona.type(screen.getByLabelText('Motivo'), 'Ya no necesito la visita.');
    const cancelada = solicitudDeServicioDeEjemplo({ estadoActual: 'CANCELADA' });
    api.responder('POST /api/solicitudes/21/cancelacion', { estado: 200, cuerpo: cancelada });
    api.responder('GET /api/solicitudes/21', { estado: 200, cuerpo: cancelada });
    await persona.click(await screen.findByRole('button', { name: 'Confirmar cancelación' }));

    await waitFor(() => {
      expect(api.ultima('POST /api/solicitudes/21/cancelacion')?.cuerpo).toEqual({
        motivo: 'Ya no necesito la visita.',
      });
    });
  });

  it('completa como prestador y presenta el historial en orden', async () => {
    const persona = userEvent.setup();
    const aceptada = solicitudDeServicioDeEjemplo({
      estadoActual: 'ACEPTADA',
      historial: [
        solicitudDeServicioDeEjemplo().historial[0] ?? {
          porRevocacionBasica: false,
          idCambioEstadoSolicitud: 1,
          estadoAnterior: null,
          estadoNuevo: 'PENDIENTE',
          idActor: 2,
          nombreActor: 'Ana Cliente',
          motivo: null,
          fechaCambio: '2026-08-29T10:00:00-06:00',
        },
        {
          porRevocacionBasica: false,
          idCambioEstadoSolicitud: 2,
          estadoAnterior: 'PENDIENTE',
          estadoNuevo: 'ACEPTADA',
          idActor: 1,
          nombreActor: 'Erving Miranda',
          motivo: null,
          fechaCambio: '2026-08-29T11:00:00-06:00',
        },
      ],
    });
    const completada = {
      ...aceptada,
      estadoActual: 'COMPLETADA' as const,
      historial: [
        ...aceptada.historial,
        {
          porRevocacionBasica: false,
          idCambioEstadoSolicitud: 3,
          estadoAnterior: 'ACEPTADA',
          estadoNuevo: 'COMPLETADA',
          idActor: 1,
          nombreActor: 'Erving Miranda',
          motivo: null,
          fechaCambio: '2026-08-29T12:00:00-06:00',
        },
      ],
    };
    api.responder('GET /api/auth/sesion', {
      estado: 200,
      cuerpo: sesionDeEjemplo({ idUsuario: 1 }),
    });
    api.responder('GET /api/solicitudes/21', { estado: 200, cuerpo: aceptada });
    api.responder('POST /api/solicitudes/21/completado', { estado: 200, cuerpo: completada });

    renderizarConProveedores(<App />, '/solicitudes/21');

    const historial = await screen.findByRole('list', { name: 'Historial' });
    const entradas = historial.querySelectorAll('li');
    expect(entradas[0]).toHaveTextContent('Pendiente');
    expect(entradas[1]).toHaveTextContent('Pendiente → Aceptada');

    await persona.click(screen.getByRole('button', { name: 'Marcar como completada' }));
    api.responder('GET /api/solicitudes/21', { estado: 200, cuerpo: completada });
    await persona.click(screen.getByRole('button', { name: 'Sí, completar' }));

    await waitFor(() => {
      expect(api.ultima('POST /api/solicitudes/21/completado')).toBeDefined();
    });
    // Se contrató antes de que se guardaran los acuerdos: no hay ninguno que señalar.
    expect(api.ultima('POST /api/solicitudes/21/completado')?.cuerpo).toEqual({
      acuerdoVisto: null,
      cambioADescartar: null,
    });
    expect(await screen.findByText(/se marcó como completado/)).toBeVisible();
  });

  it('muestra un 403 y un fallo de red', async () => {
    api.responder('GET /api/auth/sesion', { estado: 200, cuerpo: sesionDeEjemplo() });
    api.responder('GET /api/solicitudes/21', {
      estado: 403,
      cuerpo: cuerpoDeError(403, 'CUENTA_RESTRINGIDA', 'Tu cuenta está restringida.'),
    });

    renderizarConProveedores(<App />, '/solicitudes/21');
    expect(await screen.findByRole('alert')).toHaveTextContent('Tu cuenta está restringida.');

    api.rechazar('GET /api/solicitudes/22', new TypeError('Failed to fetch'));
    renderizarConProveedores(<App />, '/solicitudes/22');
    expect(await screen.findByRole('alert')).toBeVisible();
  });

  it('con un identificador que no es un número dice que no existe en vez de quedarse cargando', async () => {
    api.responder('GET /api/auth/sesion', { estado: 200, cuerpo: sesionDeEjemplo() });

    renderizarConProveedores(<App />, '/solicitudes/abc');

    expect(await screen.findByRole('alert')).toHaveTextContent('Esa solicitud no existe.');
    expect(screen.getByRole('link', { name: 'Volver a mis solicitudes' })).toBeVisible();
  });

  it('un prestador restringido no ve ofertar ni rechazar una pendiente', async () => {
    api.responder('GET /api/auth/sesion', {
      estado: 200,
      cuerpo: sesionDeEjemplo({ idUsuario: 1, estadoCuenta: 'RESTRINGIDA_TEMPORAL' }),
    });
    api.responder('GET /api/solicitudes/21', {
      estado: 200,
      cuerpo: solicitudDeServicioDeEjemplo(),
    });

    renderizarConProveedores(<App />, '/solicitudes/21');

    expect(
      await screen.findByText(
        'Tu cuenta está restringida y por ahora no puede rechazar solicitudes.'
      )
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: /oferta/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Rechazar solicitud' })).not.toBeInTheDocument();
    expect(api.ultima('POST /api/solicitudes/21/rechazo')).toBeUndefined();
    expect(api.ultima('POST /api/solicitudes/21/aceptacion')).toBeUndefined();
  });

  it('un cliente restringido conserva cancelar una pendiente', async () => {
    api.responder('GET /api/auth/sesion', {
      estado: 200,
      cuerpo: sesionDeEjemplo({ idUsuario: 2, estadoCuenta: 'RESTRINGIDA_TEMPORAL' }),
    });
    api.responder('GET /api/solicitudes/21', {
      estado: 200,
      cuerpo: solicitudDeServicioDeEjemplo(),
    });

    renderizarConProveedores(<App />, '/solicitudes/21');

    expect(await screen.findByRole('button', { name: 'Cancelar solicitud' })).toBeVisible();
    expect(screen.queryByRole('button', { name: /oferta/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Rechazar solicitud' })).not.toBeInTheDocument();
  });

  it('un prestador restringido conserva cancelar y no completa una aceptada', async () => {
    api.responder('GET /api/auth/sesion', {
      estado: 200,
      cuerpo: sesionDeEjemplo({ idUsuario: 1, estadoCuenta: 'RESTRINGIDA_TEMPORAL' }),
    });
    api.responder('GET /api/solicitudes/21', {
      estado: 200,
      cuerpo: solicitudDeServicioDeEjemplo({ estadoActual: 'ACEPTADA' }),
    });

    renderizarConProveedores(<App />, '/solicitudes/21');

    expect(
      await screen.findByText(
        'Tu cuenta está restringida y por ahora no puede completar solicitudes.'
      )
    ).toBeVisible();
    expect(screen.getByRole('button', { name: 'Cancelar con motivo' })).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Marcar como completada' })
    ).not.toBeInTheDocument();
    expect(api.ultima('POST /api/solicitudes/21/completado')).toBeUndefined();
  });

  describe('al volver a la ventana, hasta que el servidor dice quién está', () => {
    const SESION = 'GET /api/auth/sesion';
    const CLIENTE = { estado: 200, cuerpo: sesionDeEjemplo({ idUsuario: 2 }) };
    const volver = () => act(() => window.dispatchEvent(new Event('focus')));

    async function abrir() {
      api.responder(SESION, CLIENTE);
      api.responder('GET /api/solicitudes/21', {
        estado: 200,
        cuerpo: solicitudConHiloDeEjemplo(),
      });
      renderizarConProveedores(<App />, '/solicitudes/21');
      const mensaje = await screen.findByLabelText('Mensaje');
      await userEvent.type(mensaje, 'Llego a las nueve');
      return mensaje;
    }

    it('no se ve ni se puede usar nada de la solicitud, y si es la misma cuenta todo sigue igual', async () => {
      const mensaje = await abrir();
      const datos = [
        screen.getByRole('heading', { level: 1 }),
        screen.getByRole('region', { name: 'Acuerdo' }),
        screen.getByRole('region', { name: 'Necesidad' }),
        screen.getByRole('list', { name: 'Historial' }),
        mensaje,
      ];
      const soltar = api.demorar(SESION, CLIENTE);
      volver();

      expect(await screen.findByText('Comprobando tu sesión…')).toBeVisible();
      for (const dato of datos) {
        expect(dato).not.toBeVisible();
        expect(dato.closest('[inert]')).not.toBeNull();
      }
      expect(mensaje).not.toHaveFocus();

      soltar();
      await waitFor(() => expect(mensaje).toBeVisible());
      expect(mensaje).toHaveValue('Llego a las nueve');
      expect(mensaje).toHaveFocus();
      expect(mensaje.closest('[inert]')).toBeNull();
    });

    it('si es otra cuenta, no queda nada de lo que se veía', async () => {
      await abrir();
      api.responder('GET /api/solicitudes/21', {
        estado: 404,
        cuerpo: cuerpoDeError(404, 'SOLICITUD_NO_ENCONTRADA', 'Esa solicitud no existe.'),
      });
      api.responder(SESION, { estado: 200, cuerpo: sesionDeEjemplo({ idUsuario: 99 }) });
      volver();

      expect(await screen.findByText(/Esa solicitud no existe/)).toBeVisible();
      expect(screen.queryByText(/C\$750/)).not.toBeInTheDocument();
      expect(screen.queryByLabelText('Mensaje')).not.toBeInTheDocument();
    });

    it('si no se puede comprobar, sigue tapado y deja reintentar', async () => {
      const mensaje = await abrir();
      api.rechazar(SESION);
      volver();

      expect(await screen.findByText(/No pudimos comprobar tu sesión/)).toBeVisible();
      expect(mensaje).not.toBeVisible();

      api.responder(SESION, CLIENTE);
      await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
      await waitFor(() => expect(mensaje).toBeVisible());
      expect(mensaje).toHaveValue('Llego a las nueve');
    });
  });

  describe('mientras se escribe en el chat, lo que llega por encima', () => {
    const SESION = 'GET /api/auth/sesion';
    const CLIENTE = { estado: 200, cuerpo: sesionDeEjemplo({ idUsuario: 2 }) };
    const VENTANA = 700;
    let desplazamiento: number;
    let avisar: () => void;

    /** Un cuadro del navegador: jsdom no mide ni avisa. */
    const pintar = () => act(async () => avisar());
    /** El acuerdo y los contactos empujan el campo, también con el detalle tapado. */
    const arriba = () => {
      const acuerdo = document.getElementById('titulo-acuerdo');
      const contactos = document.querySelector('[aria-label^="Medios de contacto"]');
      return 300 + (acuerdo ? 386 : 0) + (contactos ? 90 : 0) - desplazamiento;
    };

    beforeEach(() => {
      desplazamiento = 0;
      avisar = () => {};
      vi.stubGlobal(
        'ResizeObserver',
        class {
          constructor(alCambiar: () => void) {
            avisar = alCambiar;
          }
          observe() {}
          unobserve() {}
          disconnect() {}
        }
      );
      vi.stubGlobal('innerHeight', VENTANA);
      vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => desplazamiento);
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
        () => new DOMRect(0, arriba(), 300, 100)
      );
      Element.prototype.scrollIntoView = () => {
        desplazamiento += arriba() + 100 - VENTANA;
      };
    });

    afterEach(() => {
      Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    });

    async function escribirAntesDeContratar() {
      api.responder(SESION, CLIENTE);
      api.responder('GET /api/solicitudes/21', {
        estado: 200,
        cuerpo: solicitudDeServicioDeEjemplo({ tieneChat: true, admiteMensajes: true }),
      });
      const { cliente } = renderizarConProveedores(<App />, '/solicitudes/21');
      const mensaje = await screen.findByLabelText('Mensaje');
      await userEvent.type(mensaje, 'Llego a las nueve');
      await pintar();
      api.responder('GET /api/solicitudes/21', {
        estado: 200,
        cuerpo: solicitudConHiloDeEjemplo(),
      });
      const contactos = api.demorar('GET /api/solicitudes/21/contactos', {
        estado: 200,
        cuerpo: [contactoReveladoDeEjemplo()],
      });
      const contratar = () =>
        act(() => cliente.refetchQueries({ queryKey: ['solicitud', 'detalle'] }));
      return { mensaje, contratar, contactos };
    }

    it('no saca el campo de la vista: ni el acuerdo ni los contactos, que llegan después', async () => {
      const { mensaje, contratar, contactos } = await escribirAntesDeContratar();
      await contratar();
      expect(await screen.findByRole('region', { name: 'Acuerdo' })).toBeVisible();
      await pintar();
      expect(arriba()).toBe(VENTANA - 100);

      contactos();
      await screen.findByRole('list', { name: /Medios de contacto/ });
      expect(arriba()).toBe(VENTANA - 10);
      await pintar();
      expect(arriba()).toBe(VENTANA - 100);
      expect(mensaje).toHaveFocus();
      expect(mensaje).toHaveValue('Llego a las nueve');
    });

    it('tampoco si llega mientras se comprueba la sesión', async () => {
      const { mensaje, contratar } = await escribirAntesDeContratar();
      const soltar = api.demorar(SESION, CLIENTE);
      act(() => window.dispatchEvent(new Event('focus')));
      expect(await screen.findByText('Comprobando tu sesión…')).toBeVisible();
      await contratar();
      await waitFor(() => expect(arriba()).toBe(686));
      await pintar();
      expect(desplazamiento).toBe(0);

      soltar();
      await waitFor(() => expect(mensaje).toHaveFocus());
      await pintar();
      expect(arriba()).toBe(VENTANA - 100);
      expect(mensaje).toHaveValue('Llego a las nueve');
    });
  });

  it('una rechazada no muestra acciones de cambio', async () => {
    api.responder('GET /api/auth/sesion', {
      estado: 200,
      cuerpo: sesionDeEjemplo({ idUsuario: 1 }),
    });
    api.responder('GET /api/solicitudes/21', {
      estado: 200,
      cuerpo: solicitudDeServicioDeEjemplo({ estadoActual: 'RECHAZADA' }),
    });

    renderizarConProveedores(<App />, '/solicitudes/21');

    expect(await screen.findByText(/ya está cerrada/)).toBeVisible();
    expect(screen.queryByRole('button', { name: /oferta/ })).not.toBeInTheDocument();
  });
});
