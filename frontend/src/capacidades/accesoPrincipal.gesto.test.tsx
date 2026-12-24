import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation, useNavigationType } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '../App';
import {
  cuerpoDeError,
  instalarApiFalsa,
  perfilDeEjemplo,
  sesionDeEjemplo,
} from '../pruebas/apiFalsa';
import { renderizarConProveedores } from '../pruebas/utilidades';
import { CLAVE_DE_PERFIL } from './prestador/hooks/usePerfilPrestador';

const PERFIL = 'GET /api/prestador/perfil';
const SESION = 'GET /api/auth/sesion';
const SIN_PERFIL = {
  estado: 404,
  cuerpo: cuerpoDeError(404, 'PERFIL_NO_ENCONTRADO', 'Todavía no creaste tu perfil.'),
};
const CON_PERFIL = { estado: 200, cuerpo: perfilDeEjemplo() };
const FALLO = { estado: 500, cuerpo: cuerpoDeError(500, 'ERROR_INTERNO', 'Algo falló en Moica.') };
const PRESTADOR = { estado: 200, cuerpo: sesionDeEjemplo({ idUsuario: 1 }) };
const OTRA_CUENTA = { estado: 200, cuerpo: sesionDeEjemplo({ idUsuario: 2 }) };

/** Dónde quedó la navegación y cómo llegó: un solo «PUSH» por gesto. */
function Ubicacion() {
  const { pathname } = useLocation();
  return <output data-testid="ubicacion">{`${useNavigationType()} ${pathname}`}</output>;
}

const ubicacion = () => screen.getByTestId('ubicacion').textContent;
const cierre = () => screen.getByRole('region', { name: /tu cuenta|siguiente paso/ });
const barra = () => screen.getByRole('navigation', { name: 'Navegación principal' });
const recuperarElFoco = () => fireEvent.focus(window);

describe('un clic hecho mientras se revalida la sesión', () => {
  let api: ReturnType<typeof instalarApiFalsa>;

  beforeEach(() => {
    api = instalarApiFalsa();
    api.responder(SESION, PRESTADOR);
    api.responder(PERFIL, CON_PERFIL);
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  /** Retiene las respuestas de una ruta hasta que la prueba las suelta. */
  function retener(ruta: string) {
    const real = globalThis.fetch;
    let soltar = () => {};
    const compuerta = new Promise<void>((resolver) => (soltar = resolver));
    vi.stubGlobal('fetch', async (entrada: RequestInfo, opciones?: RequestInit) => {
      if (String(entrada) === ruta) await compuerta;
      return real(entrada, opciones);
    });
    return () => soltar();
  }

  function montar(ruta: string) {
    return renderizarConProveedores(
      <>
        <App />
        <Ubicacion />
      </>,
      ruta
    );
  }

  /**
   * Vuelve a la ventana con la sesión retenida y devuelve el control que ya estaba a la vista: el
   * clic tiene que caer sobre ese mismo nodo, como el de una persona sobre el mismo punto.
   */
  async function volverConElAccesoALaVista(
    ruta = '/para-empresas',
    nombre = 'Ir a mi panel',
    contenedor = cierre
  ) {
    const montaje = montar(ruta);
    const control = await waitFor(() => within(contenedor()).getByRole('link', { name: nombre }));
    const soltar = retener('/api/auth/sesion');
    recuperarElFoco();
    await waitFor(() => expect(control).not.toHaveAttribute('href'));
    return { ...montaje, control, soltar };
  }

  /** Deja que la respuesta retenida llegue y que la pantalla termine de decidir. */
  async function esperarA(texto: () => void) {
    await waitFor(texto);
    await waitFor(() => expect(screen.queryByText('Cargando…')).not.toBeInTheDocument());
    // La navegación diferida corre después de pintar lo confirmado: sin vaciar la cola, «no
    // navegó» se cumpliría antes de que pudiera navegar.
    await act(() => new Promise<void>((resolver) => setTimeout(resolver)));
  }

  it('navega al panel cuando se confirman la misma cuenta y su perfil', async () => {
    const persona = userEvent.setup();
    const { control, soltar } = await volverConElAccesoALaVista();

    expect(control).toBeInTheDocument();
    expect(control).toHaveAccessibleName('Cargando…');
    await persona.click(control);
    expect(ubicacion()).toBe('POP /para-empresas');

    soltar();
    await waitFor(() => expect(ubicacion()).toBe('PUSH /panel'));
  });

  it.each(['{Enter}', ' '])('el teclado conserva la intención con «%s»', async (tecla) => {
    const persona = userEvent.setup();
    const { control, soltar } = await volverConElAccesoALaVista();

    control.focus();
    await persona.keyboard(tecla);
    soltar();

    await waitFor(() => expect(ubicacion()).toBe('PUSH /panel'));
  });

  it('un gesto repetido navega una sola vez', async () => {
    const persona = userEvent.setup();
    const { control, soltar } = await volverConElAccesoALaVista();
    const historial: string[] = [];
    new MutationObserver(() => historial.push(ubicacion()!)).observe(
      screen.getByTestId('ubicacion'),
      { characterData: true, childList: true, subtree: true }
    );

    await persona.dblClick(control);
    soltar();

    await waitFor(() => expect(ubicacion()).toBe('PUSH /panel'));
    await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toBeVisible());
    expect(historial).toEqual(['PUSH /panel']);
  });

  it.each([
    { ruta: '/mensajes', perfil: CON_PERFIL, destino: 'PUSH /panel' },
    { ruta: '/seguridad', perfil: CON_PERFIL, destino: 'PUSH /panel' },
    { ruta: '/guardados', perfil: SIN_PERFIL, destino: 'PUSH /explorar' },
  ])('«Inicio» desde $ruta lleva a $destino', async ({ ruta, perfil, destino }) => {
    const persona = userEvent.setup();
    api.responder(PERFIL, perfil);
    const { control, soltar } = await volverConElAccesoALaVista(ruta, 'Inicio', barra);

    expect(within(barra()).queryByRole('link', { name: 'Inicio' })).not.toBeInTheDocument();
    await persona.click(control);
    soltar();

    await waitFor(() => expect(ubicacion()).toBe(destino));
  });

  it('el aviso del encabezado conserva el clic', async () => {
    const persona = userEvent.setup();
    const aviso = () => screen.getByText(/Bienvenido de nuevo/);
    const { control, soltar } = await volverConElAccesoALaVista('/', 'Ir a mi panel →', aviso);

    await persona.click(control);
    soltar();

    await waitFor(() => expect(ubicacion()).toBe('PUSH /panel'));
  });

  it('volver dispara también la visibilidad: un segundo aviso en vuelo no pierde el clic', async () => {
    const persona = userEvent.setup();
    const { control, soltar } = await volverConElAccesoALaVista();

    await persona.click(control);
    fireEvent(window, new Event('visibilitychange'));
    recuperarElFoco();
    soltar();

    await waitFor(() => expect(ubicacion()).toBe('PUSH /panel'));
  });

  it('cambiar de cuenta cancela el clic', async () => {
    const persona = userEvent.setup();
    const { control, soltar } = await volverConElAccesoALaVista();

    await persona.click(control);
    api.responder(SESION, OTRA_CUENTA);
    api.responder(PERFIL, SIN_PERFIL);
    soltar();

    await esperarA(() =>
      expect(within(cierre()).getByRole('link', { name: 'Explorar servicios' })).toBeVisible()
    );
    expect(ubicacion()).toBe('POP /para-empresas');
  });

  it('una sesión que exige segundo factor cancela el clic', async () => {
    const persona = userEvent.setup();
    const { control, soltar } = await volverConElAccesoALaVista();

    await persona.click(control);
    api.responder(SESION, {
      estado: 200,
      cuerpo: sesionDeEjemplo({ idUsuario: 1, segundoFactorRequerido: true }),
    });
    soltar();

    await esperarA(() =>
      expect(within(cierre()).getByRole('link', { name: 'Verificar segundo factor' })).toBeVisible()
    );
    expect(ubicacion()).toBe('POP /para-empresas');
  });

  it('perder la sesión lleva a entrar, no al panel', async () => {
    const persona = userEvent.setup();
    const { control, soltar } = await volverConElAccesoALaVista();

    await persona.click(control);
    api.responder(SESION, {
      estado: 401,
      cuerpo: cuerpoDeError(401, 'NO_AUTENTICADO', 'Tu sesión no está activa.'),
    });
    soltar();

    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();
    expect(ubicacion()).toBe('PUSH /iniciar-sesion');
  });

  it('un 500 cancela el clic y reintentar no lo revive', async () => {
    const persona = userEvent.setup();
    const { control, soltar } = await volverConElAccesoALaVista();

    await persona.click(control);
    api.responder(SESION, FALLO);
    soltar();
    expect(await within(cierre()).findByRole('alert')).toBeVisible();

    api.responder(SESION, PRESTADOR);
    await persona.click(within(cierre()).getByRole('button', { name: 'Reintentar' }));
    await esperarA(() =>
      expect(within(cierre()).getByRole('link', { name: 'Ir a mi panel' })).toBeVisible()
    );
    expect(ubicacion()).toBe('POP /para-empresas');
  });

  it.each([
    { caso: 'ya no existe', respuesta: SIN_PERFIL, destino: 'PUSH /explorar' },
    { caso: 'falla', respuesta: FALLO, destino: 'POP /para-empresas' },
  ])('si el perfil que se revalida $caso, queda $destino', async ({ respuesta, destino }) => {
    const persona = userEvent.setup();
    const { cliente } = montar('/para-empresas');
    const control = await waitFor(() =>
      within(cierre()).getByRole('link', { name: 'Ir a mi panel' })
    );
    const soltar = retener('/api/prestador/perfil');
    api.responder(PERFIL, respuesta);
    void cliente.invalidateQueries({ queryKey: CLAVE_DE_PERFIL });
    await waitFor(() => expect(control).not.toHaveAttribute('href'));

    await persona.click(control);
    soltar();

    await waitFor(() => expect(screen.queryByText('Cargando…')).not.toBeInTheDocument());
    await waitFor(() => expect(ubicacion()).toBe(destino));
  });

  it('navegar por otro control cancela la intención', async () => {
    const persona = userEvent.setup();
    const { control, soltar } = await volverConElAccesoALaVista('/mensajes', 'Inicio', barra);

    await persona.click(control);
    await persona.click(within(barra()).getByRole('link', { name: 'Configuración' }));
    soltar();

    await waitFor(() =>
      expect(within(barra()).getByRole('link', { name: 'Inicio' })).toBeInTheDocument()
    );
    expect(ubicacion()).toBe('PUSH /seguridad');
  });

  it('ir a Guardados desde el menú cancela la intención', async () => {
    const persona = userEvent.setup();
    const aviso = () => screen.getByText(/Bienvenido de nuevo/);
    const { control, soltar } = await volverConElAccesoALaVista('/', 'Ir a mi panel →', aviso);

    await persona.click(control);
    await persona.click(screen.getByRole('button', { name: /^Hola, / }));
    await persona.click(screen.getByRole('link', { name: 'Guardados' }));
    soltar();

    await waitFor(() =>
      expect(within(barra()).getByRole('link', { name: 'Inicio' })).toBeInTheDocument()
    );
    expect(ubicacion()).toBe('PUSH /guardados');
  });

  /** Abrir en otra pestaña o ventana, descargar o el botón central: nada de eso es «ir». */
  const GESTOS_MODIFICADOS = [
    { gesto: 'Ctrl+clic', init: { ctrlKey: true }, tecla: 'Control' },
    { gesto: 'Shift+clic', init: { shiftKey: true }, tecla: 'Shift' },
    { gesto: 'Meta+clic', init: { metaKey: true }, tecla: 'Meta' },
    { gesto: 'Alt+clic', init: { altKey: true }, tecla: 'Alt' },
    { gesto: 'el botón central', init: { button: 1 }, tecla: null },
  ];

  it.each(GESTOS_MODIFICADOS)(
    'pendiente, $gesto no navega al confirmar ni revive un clic anterior',
    async ({ init, tecla }) => {
      const persona = userEvent.setup();
      const { control, soltar } = await volverConElAccesoALaVista();

      await persona.click(control);
      if (tecla) {
        await persona.keyboard(`{${tecla}>}`);
        await persona.click(control);
        await persona.keyboard(`{/${tecla}}`);
      } else {
        await persona.pointer({ keys: '[MouseMiddle]', target: control });
      }
      fireEvent.click(control, init);
      soltar();

      await esperarA(() => expect(control).toHaveAttribute('href', '/panel'));
      expect(ubicacion()).toBe('POP /para-empresas');
    }
  );

  it.each(GESTOS_MODIFICADOS)(
    'confirmado, $gesto queda en manos del navegador',
    async ({ init }) => {
      montar('/para-empresas');
      const control = await waitFor(() =>
        within(cierre()).getByRole('link', { name: 'Ir a mi panel' })
      );

      expect(fireEvent.click(control, init)).toBe(true);
      expect(ubicacion()).toBe('POP /para-empresas');
    }
  );

  it('confirmado, el clic ordinario navega en la misma pestaña', async () => {
    const persona = userEvent.setup();
    montar('/para-empresas');
    const control = await waitFor(() =>
      within(cierre()).getByRole('link', { name: 'Ir a mi panel' })
    );

    await persona.click(control);

    await waitFor(() => expect(ubicacion()).toBe('PUSH /panel'));
  });

  it.each(['Control', 'Shift', 'Meta', 'Alt'])(
    'pendiente, Enter o espacio con %s no dejan intención',
    async (tecla) => {
      const persona = userEvent.setup();
      const { control, soltar } = await volverConElAccesoALaVista();

      control.focus();
      await persona.keyboard(`{Enter}{${tecla}>}{Enter} {/${tecla}}`);
      soltar();

      await esperarA(() => expect(control).toHaveAttribute('href', '/panel'));
      expect(ubicacion()).toBe('POP /para-empresas');
    }
  );
});
