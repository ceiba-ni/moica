import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  cuerpoDeError,
  instalarApiFalsa,
  sesionDeEjemplo,
  type ApiFalsa,
  type RespuestaPreparada,
} from '../pruebas/apiFalsa';
import {
  renderizarConProveedores,
  seguirLaPregunta,
  SIN_EXPONER_NADA,
} from '../pruebas/utilidades';
import { ConSesionConfirmada, useSesionActual } from './auth';
import { useVigilanciaDeSesion } from './auth/hooks/useVigilanciaDeSesion';
import { useCambioDeGuardado, useGuardados } from './guardados/hooks/useGuardados';

const SESION = 'GET /api/auth/sesion';
const LISTA = 'GET /api/guardados';
const GUARDAR = 'PUT /api/guardados/servicios/10';
const VACIA = { servicios: [], prestadores: [] };

const de = (idUsuario: number) => ({ estado: 200, cuerpo: sesionDeEjemplo({ idUsuario }) });
const error = (estado: number, codigo: string): RespuestaPreparada => ({
  estado,
  cuerpo: cuerpoDeError(estado, codigo, `Falló con ${codigo}.`),
});
const NADIE = error(401, 'NO_AUTENTICADO');
const CUENTA_CAMBIADA = error(409, 'CUENTA_CAMBIADA');

/** Un borrador tapado con la sesión, y la lectura y la escritura reales que declaran la cuenta. */
function Pantalla() {
  useVigilanciaDeSesion();
  const quien = useSesionActual().data?.usuario.idUsuario;
  const lista = useGuardados(quien);
  const guardar = useCambioDeGuardado(quien ?? 0, 'servicio', 10);
  return (
    <>
      <button type="button" onClick={() => void lista.refetch()}>
        Leer
      </button>
      <button type="button" disabled={guardar.isPending} onClick={() => guardar.mutate('guardar')}>
        Escribir
      </button>
      <ConSesionConfirmada>
        <textarea aria-label="Borrador" />
      </ConSesionConfirmada>
    </>
  );
}

describe('cuando el servidor contesta que la cuenta abierta es otra', () => {
  let api: ApiFalsa;

  beforeEach(() => {
    document.cookie = 'XSRF-TOKEN=token-de-prueba';
    api = instalarApiFalsa();
    api.responder(SESION, de(1));
    api.responder(LISTA, { estado: 200, cuerpo: VACIA });
  });
  afterEach(() => vi.unstubAllGlobals());

  async function escribir() {
    const { cliente } = renderizarConProveedores(<Pantalla />);
    const borrador = await screen.findByRole('textbox', { name: 'Borrador' });
    await waitFor(() => expect(api.ultima(LISTA)).toBeDefined());
    fireEvent.change(borrador, { target: { value: 'Texto de Ana' } });
    act(() => borrador.focus());
    expect(borrador).toBeVisible();
    expect(borrador).toHaveFocus();
    return { cliente, borrador, ...seguirLaPregunta(borrador) };
  }

  const cuantas = (clave: string) =>
    api.peticiones.filter(({ metodo, ruta }) => `${metodo} ${ruta}` === clave).length;
  /** Con `fireEvent` el foco sigue en el borrador, como con un atajo o una respuesta que tarda. */
  const pulsar = (nombre: string) => fireEvent.click(screen.getByRole('button', { name: nombre }));
  const cuadro = () => act(() => new Promise((listo) => requestAnimationFrame(() => listo(null))));

  const ORIGENES = [
    ['una lectura', 'Leer', LISTA],
    ['una escritura', 'Escribir', GUARDAR],
  ] as const;

  describe.each(ORIGENES)('en %s', (_, boton, clave) => {
    /** Provoca el 409 y deja la pregunta sin contestar. */
    async function preguntar(respuesta: RespuestaPreparada) {
      const pantalla = await escribir();
      const soltar = api.demorar(SESION, respuesta);
      api.responder(clave, CUENTA_CAMBIADA);
      pulsar(boton);
      await waitFor(() => expect(pantalla.muestras).toHaveLength(3));
      return { ...pantalla, soltar };
    }

    it('tapa y suelta el foco antes de preguntar, y sigue así mientras espera', async () => {
      const { muestras, anotar, borrador, soltar } = await preguntar(de(1));

      expect(muestras).toEqual(SIN_EXPONER_NADA);
      await cuadro();
      anotar('espera');
      expect(muestras.at(-1)).toEqual({ cuando: 'espera', expuesto: [] });
      expect(screen.getByRole('status')).toHaveTextContent('Comprobando tu sesión…');

      soltar();
      await waitFor(() => expect(borrador).toHaveFocus());
      expect(borrador).toBeVisible();
      expect(borrador).toHaveValue('Texto de Ana');
    });

    it.each([
      ['otra persona', de(2)],
      ['nadie', NADIE],
    ])('si ahora está %s, no vuelve nada de la anterior', async (_quien, respuesta) => {
      const { muestras, borrador, cliente, soltar } = await preguntar(respuesta);
      cliente.setQueryData(['privado', 'de Ana'], 'secreto');
      api.responder(LISTA, { estado: 200, cuerpo: VACIA });
      soltar();

      await waitFor(() => expect(borrador).not.toBeInTheDocument());
      expect(muestras).toEqual(SIN_EXPONER_NADA);
      expect(screen.queryByDisplayValue('Texto de Ana')).not.toBeInTheDocument();
      await waitFor(() => expect(cliente.getQueryData(['privado', 'de Ana'])).toBeUndefined());
    });

    it('si no se puede saber, sigue tapado y Reintentar lo recupera sin repetir el envío', async () => {
      const { borrador, soltar } = await preguntar(error(503, 'SERVICIO_NO_DISPONIBLE'));
      soltar();
      expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos comprobar tu sesión');
      expect(borrador).not.toBeVisible();
      const enviados = cuantas(GUARDAR);

      api.responder(SESION, de(1));
      pulsar('Reintentar');

      await waitFor(() => expect(borrador).toBeVisible());
      expect(borrador).toHaveValue('Texto de Ana');
      expect(cuantas(GUARDAR)).toBe(enviados);
    });

    it('una respuesta anterior que llega tarde no destapa ni identifica a nadie', async () => {
      const pantalla = await escribir();
      const soltarLaVieja = api.demorar(SESION, de(1));
      act(() => void window.dispatchEvent(new Event('focus')));
      await waitFor(() => expect(cuantas(SESION)).toBe(2));
      const soltarLaNueva = api.demorar(SESION, de(2));
      api.responder(clave, CUENTA_CAMBIADA);
      pulsar(boton);
      await waitFor(() => expect(cuantas(SESION)).toBe(3));

      soltarLaVieja();
      await cuadro();
      pantalla.anotar('llegó la vieja');
      expect(pantalla.muestras.every(({ expuesto }) => expuesto.length === 0)).toBe(true);

      soltarLaNueva();
      await waitFor(() => expect(pantalla.borrador).not.toBeInTheDocument());
      expect(pantalla.cliente.getQueryData(['auth', 'sesion'])).toMatchObject({
        usuario: { idUsuario: 2 },
      });
    });
  });

  it('dos avisos seguidos se resuelven con la última pregunta y un solo envío', async () => {
    const { muestras, borrador } = await escribir();
    const soltar = api.demorar(SESION, de(1));
    api.responder(LISTA, CUENTA_CAMBIADA);
    const soltarEnvio = api.demorar(GUARDAR, CUENTA_CAMBIADA);
    pulsar('Leer');
    pulsar('Escribir');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Escribir' })).toBeDisabled());
    pulsar('Escribir');
    soltarEnvio();
    await waitFor(() => expect(muestras.length).toBeGreaterThanOrEqual(6));

    expect(muestras.flatMap(({ expuesto }) => expuesto)).toEqual([]);
    soltar();
    await waitFor(() => expect(borrador).toHaveFocus());
    expect(borrador).toHaveValue('Texto de Ana');
    expect(cuantas(GUARDAR)).toBe(1);
  });

  it('quien salió y vuelve a entrar empieza sin lo que se descartó al salir', async () => {
    const { borrador, cliente } = await escribir();
    api.responder(SESION, NADIE);
    api.responder(GUARDAR, CUENTA_CAMBIADA);
    pulsar('Escribir');
    await waitFor(() => expect(borrador).not.toBeInTheDocument());

    api.responder(SESION, de(1));
    await act(() => cliente.refetchQueries({ queryKey: ['auth', 'sesion'], exact: true }));
    expect(await screen.findByRole('textbox', { name: 'Borrador' })).toHaveValue('');
  });
});
