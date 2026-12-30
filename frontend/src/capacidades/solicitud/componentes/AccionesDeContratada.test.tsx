import { defaultScheduler, notifyManager } from '@tanstack/react-query';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '../../../App';
import {
  acuerdoDeEjemplo,
  ajusteDeEjemplo,
  cuerpoDeError,
  estadoDeCalificacionDeEjemplo,
  estadoDeReporteDeEjemplo,
  instalarApiFalsa,
  sesionDeEjemplo,
  solicitudConHiloDeEjemplo,
  type ApiFalsa,
} from '../../../pruebas/apiFalsa';
import { renderizarConProveedores } from '../../../pruebas/utilidades';

const DETALLE = 'GET /api/solicitudes/21';
const COMPLETADO = 'POST /api/solicitudes/21/completado';
const ID_PRESTADOR = 1;
const ID_CLIENTE = 2;
const DESCARTAR = 'Descartar cambio y continuar con C$750';

type Detalle = ReturnType<typeof solicitudConHiloDeEjemplo>;

describe('Completar o cancelar lo contratado', () => {
  let api: ApiFalsa;
  let cliente: ReturnType<typeof renderizarConProveedores>['cliente'];

  beforeEach(() => {
    api = instalarApiFalsa();
    document.cookie = 'XSRF-TOKEN=token-de-prueba';
    for (const ruta of ['enviadas', 'recibidas', '21/mensajes', '21/contactos']) {
      api.responder(`GET /api/solicitudes/${ruta}`, { estado: 200, cuerpo: [] });
    }
    api.responder('GET /api/solicitudes/21/calificacion', {
      estado: 200,
      cuerpo: estadoDeCalificacionDeEjemplo({ puedeCalificar: false }),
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

  const detalle = (cambios: Partial<Detalle> = {}) => ({
    estado: 200,
    cuerpo: { ...solicitudConHiloDeEjemplo(), ...cambios },
  });
  const boton = (name: string) => screen.getByRole('button', { name });

  async function abrirComo(idUsuario: number, cambios: Partial<Detalle> = {}) {
    api.responder('GET /api/auth/sesion', { estado: 200, cuerpo: sesionDeEjemplo({ idUsuario }) });
    api.responder(DETALLE, detalle(cambios));
    ({ cliente } = renderizarConProveedores(<App />, '/solicitudes/21'));
    await screen.findByRole('button', { name: 'Cancelar con motivo' });
  }

  it('sin nada pendiente, dice por cuánto se completa y cierra ese acuerdo', async () => {
    const persona = userEvent.setup();
    await abrirComo(ID_PRESTADOR);
    await persona.click(boton('Marcar como completada'));
    expect(screen.getByRole('group', { name: '¿Marcar como completada?' })).toHaveTextContent(
      'el servicio ya se realizó, por el acuerdo de C$750'
    );

    api.responder(COMPLETADO, detalle({ estadoActual: 'COMPLETADA' }));
    api.responder(DETALLE, detalle({ estadoActual: 'COMPLETADA' }));
    await persona.click(boton('Sí, completar'));
    expect(await screen.findByText(/se marcó como completado/)).toBeVisible();
    expect(api.ultima(COMPLETADO)?.cuerpo).toEqual({ acuerdoVisto: 1, cambioADescartar: null });
  });

  it('con un cambio sin responder lo advierte; volver lo conserva y confirmar lo descarta', async () => {
    const persona = userEvent.setup();
    await abrirComo(ID_PRESTADOR, {
      ajuste: ajusteDeEjemplo({ revision: 3, idAutor: ID_CLIENTE }),
    });
    await persona.click(boton('Marcar como completada'));
    const pregunta = screen.getByRole('group', {
      name: '¿Completar con C$750 y descartar el cambio?',
    });
    expect(pregunta).toHaveFocus();
    expect(pregunta).toHaveTextContent(
      'Si continuás, se descartará la propuesta de C$950 y seguirá vigente el acuerdo de C$750.'
    );

    await persona.click(boton('Volver'));
    expect(api.ultima(COMPLETADO)).toBeUndefined();
    expect(boton('Aceptar el cambio')).toBeVisible();

    await persona.click(boton('Marcar como completada'));
    api.responder(COMPLETADO, detalle({ estadoActual: 'COMPLETADA' }));
    await persona.click(boton(DESCARTAR));
    await waitFor(() => expect(api.ultima(COMPLETADO)).toBeDefined());
    expect(api.ultima(COMPLETADO)?.cuerpo).toEqual({ acuerdoVisto: 1, cambioADescartar: 3 });
  });

  it.each([
    ['completar', 'Marcar como completada', null],
    ['completar con un cambio sin responder', 'Marcar como completada', ajusteDeEjemplo()],
    ['cancelar', 'Cancelar con motivo', null],
  ])(
    'al volver de %s, el foco regresa al botón que abrió la pregunta',
    async (_, nombre, ajuste) => {
      const persona = userEvent.setup();
      await abrirComo(ID_PRESTADOR, { ajuste });
      boton(nombre).focus();
      await persona.keyboard('{Enter}');
      expect(screen.queryByRole('button', { name: nombre })).not.toBeInTheDocument();

      boton('Volver').focus();
      await persona.keyboard('{Enter}');

      expect(boton(nombre)).toHaveFocus();
      expect(api.peticiones.filter(({ metodo }) => metodo === 'POST')).toEqual([]);
    }
  );

  it('si aceptan el cambio mientras confirma, no completa y muestra el importe vigente', async () => {
    const persona = userEvent.setup();
    await abrirComo(ID_PRESTADOR, { ajuste: ajusteDeEjemplo() });
    await persona.click(boton('Marcar como completada'));

    api.responder(COMPLETADO, {
      estado: 409,
      cuerpo: cuerpoDeError(409, 'ACUERDO_DESACTUALIZADO', 'El acuerdo cambió.'),
    });
    api.responder(
      DETALLE,
      detalle({
        acuerdo: acuerdoDeEjemplo({ numero: 2, importe: 950, total: '950.00' }),
        acuerdosAnteriores: [acuerdoDeEjemplo()],
        ajuste: ajusteDeEjemplo({ estado: 'ACEPTADO' }),
      })
    );
    await persona.click(boton(DESCARTAR));

    const aviso = await screen.findByText(/Algo cambió mientras confirmabas y no se completó/);
    expect(aviso).toHaveTextContent('El acuerdo vigente es de C$950.');
    expect(aviso).toHaveFocus();
    await persona.click(boton('Marcar como completada'));
    expect(screen.getByRole('group', { name: '¿Marcar como completada?' })).toHaveTextContent(
      'por el acuerdo de C$950'
    );
  });

  it('si llega un cambio mientras confirma, primero hay que verlo', async () => {
    const persona = userEvent.setup();
    await abrirComo(ID_PRESTADOR);
    await persona.click(boton('Marcar como completada'));

    api.responder(DETALLE, detalle({ ajuste: ajusteDeEjemplo({ idAutor: ID_CLIENTE }) }));
    await act(() => cliente.refetchQueries({ queryKey: ['solicitud'] }));

    expect(await screen.findByText(/Algo cambió mientras confirmabas/)).toHaveTextContent(
      'El acuerdo vigente es de C$750 y el cambio a C$950 espera respuesta.'
    );
    expect(screen.queryByRole('button', { name: 'Sí, completar' })).not.toBeInTheDocument();
    expect(screen.getByText(/Algo cambió mientras confirmabas/)).toHaveFocus();
  });

  it('si la pregunta se cierra sola, no le quita el foco a quien ya pasó a otro control', async () => {
    const persona = userEvent.setup();
    await abrirComo(ID_PRESTADOR);
    // Haber vuelto antes no cuenta: esta vez nadie pulsó «Volver».
    await persona.click(boton('Marcar como completada'));
    await persona.click(boton('Volver'));
    await persona.click(boton('Marcar como completada'));
    const enlace = screen.getByRole('link', { name: 'Volver a mis solicitudes' });
    enlace.focus();

    api.responder(DETALLE, detalle({ ajuste: ajusteDeEjemplo({ idAutor: ID_CLIENTE }) }));
    await act(() => cliente.refetchQueries({ queryKey: ['solicitud'] }));

    expect(await screen.findByText(/Algo cambió mientras confirmabas/)).not.toHaveFocus();
    expect(enlace).toHaveFocus();
  });

  describe('si llega un cambio mientras se comprueba la sesión al volver a la ventana', () => {
    /** Vuelve a la ventana con la pregunta abierta; el cambio llega con la pantalla tapada. */
    async function volverYQueCambie() {
      // La misma sesión, con su misma hora de entrada: con otra sería haber vuelto a entrar.
      const cuerpo = cliente.getQueryData(['auth', 'sesion']);
      const soltar = api.demorar('GET /api/auth/sesion', { estado: 200, cuerpo });
      act(() => window.dispatchEvent(new Event('focus')));
      await screen.findByText('Comprobando tu sesión…');
      api.responder(DETALLE, detalle({ ajuste: ajusteDeEjemplo({ idAutor: ID_CLIENTE }) }));
      await act(() => cliente.refetchQueries({ queryKey: ['solicitud'] }));
      return async () => {
        soltar();
        const aviso = await screen.findByText(/Algo cambió mientras confirmabas/);
        await waitFor(() => expect(aviso).toBeVisible());
        return aviso;
      };
    }

    it('el foco que estaba en la pregunta pasa al aviso cuando se destapa', async () => {
      const persona = userEvent.setup();
      await abrirComo(ID_PRESTADOR);
      await persona.click(boton('Marcar como completada'));
      const confirmar = await volverYQueCambie();
      expect(document.body).toHaveFocus();

      expect(await confirmar()).toHaveFocus();
    });

    it('si el foco estaba en otro control, vuelve a ese control', async () => {
      const persona = userEvent.setup();
      await abrirComo(ID_PRESTADOR);
      await persona.click(boton('Marcar como completada'));
      const enlace = screen.getByRole('link', { name: 'Volver a mis solicitudes' });
      enlace.focus();
      const confirmar = await volverYQueCambie();

      expect(await confirmar()).not.toHaveFocus();
      expect(enlace).toHaveFocus();
    });

    it('si mientras tanto se pasó a algo de afuera, no se lo quita', async () => {
      const persona = userEvent.setup();
      await abrirComo(ID_PRESTADOR);
      await persona.click(boton('Marcar como completada'));
      const confirmar = await volverYQueCambie();
      const deLaBarra = screen.getAllByRole('link')[0]!;
      deLaBarra.focus();

      expect(await confirmar()).not.toHaveFocus();
      expect(deLaBarra).toHaveFocus();
    });
  });

  /**
   * Al volver a la ventana la sesión ya se leyó, pero la pantalla que tapa el detalle todavía no se
   * enteró. Es un instante real: React Query avisa después de guardar. Devuelve cómo destaparla.
   */
  async function leerLaSesionSinDestapar() {
    const cuerpo = cliente.getQueryData(['auth', 'sesion']);
    const soltar = api.demorar('GET /api/auth/sesion', { estado: 200, cuerpo });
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

  it('si el cambio llega con la sesión ya leída y el detalle aún tapado, el aviso toma el foco al destaparse', async () => {
    const persona = userEvent.setup();
    await abrirComo(ID_PRESTADOR);
    await persona.click(boton('Marcar como completada'));
    const destapar = await leerLaSesionSinDestapar();
    api.responder(DETALLE, detalle({ ajuste: ajusteDeEjemplo({ idAutor: ID_CLIENTE }) }));
    await act(() => cliente.refetchQueries({ queryKey: ['solicitud'] }));
    const aviso = await screen.findByText(/Algo cambió mientras confirmabas/);
    expect(aviso.closest('[inert]')).not.toBeNull();
    expect(document.body).toHaveFocus();

    await destapar();
    expect(aviso).toBeVisible();
    expect(aviso).toHaveFocus();
  });

  it('al cancelar avisa que el cambio también se pierde, y si llega otro conserva el motivo', async () => {
    const persona = userEvent.setup();
    await abrirComo(ID_CLIENTE);
    await persona.click(boton('Cancelar con motivo'));
    expect(screen.queryByText(/También se descarta/)).not.toBeInTheDocument();
    await persona.type(screen.getByLabelText('Motivo'), 'Ya no hace falta.');

    api.responder(DETALLE, detalle({ ajuste: ajusteDeEjemplo() }));
    await act(() => cliente.refetchQueries({ queryKey: ['solicitud'] }));

    expect(await screen.findByText(/También se descarta el cambio a C\$950\./)).toBeVisible();
    expect(screen.getByLabelText('Motivo')).toHaveValue('Ya no hace falta.');
  });

  it('el cliente no puede completar', async () => {
    await abrirComo(ID_CLIENTE);
    expect(screen.queryByRole('button', { name: 'Marcar como completada' })).toBeNull();
  });
});
