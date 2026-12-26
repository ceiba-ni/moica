import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '../App';
import {
  cuerpoDeError,
  instalarApiFalsa,
  perfilDeEjemplo,
  sesionDeEjemplo,
} from '../pruebas/apiFalsa';
import { renderizarConProveedores } from '../pruebas/utilidades';
import { CLAVE_DE_SESION } from './auth/cacheDeSesion';
import { claveDePerfil } from './prestador/hooks/usePerfilPrestador';

const PERFIL = 'GET /api/prestador/perfil';
const SESION = 'GET /api/auth/sesion';
const SIN_PERFIL = {
  estado: 404,
  cuerpo: cuerpoDeError(404, 'PERFIL_NO_ENCONTRADO', 'Todavía no creaste tu perfil.'),
};
const CON_PERFIL = { estado: 200, cuerpo: perfilDeEjemplo() };
const FALLO = { estado: 500, cuerpo: cuerpoDeError(500, 'ERROR_INTERNO', 'Algo falló en Moica.') };
const PRESTADOR = { estado: 200, cuerpo: sesionDeEjemplo({ idUsuario: 1 }) };
const CLIENTE = { estado: 200, cuerpo: sesionDeEjemplo({ idUsuario: 2 }) };
const ACCESOS = /^(Creá tu cuenta|Explorar servicios|Ir a mi panel|Verificar segundo factor)/;

const cierre = () => screen.getByRole('region', { name: /tu cuenta|una cuenta|siguiente paso/ });
const barra = () => screen.getByRole('navigation', { name: 'Navegación principal' });
const sinAcceso = () =>
  expect(screen.queryByRole('link', { name: ACCESOS })).not.toBeInTheDocument();
const recuperarElFoco = () => fireEvent.focus(window);

describe('acceso principal en estados transitorios', () => {
  let api: ReturnType<typeof instalarApiFalsa>;

  beforeEach(() => {
    api = instalarApiFalsa();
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

  async function paraEmpresasDePrestador() {
    api.responder(SESION, PRESTADOR);
    api.responder(PERFIL, CON_PERFIL);
    const montaje = renderizarConProveedores(<App />, '/para-empresas');
    await within(await screen.findByRole('region', { name: 'Ya tenés tu cuenta' })).findByRole(
      'link',
      { name: 'Ir a mi panel' }
    );
    return montaje;
  }

  it.each(['/mensajes', '/guardados', '/seguridad'])(
    'en %s «Inicio» no es un enlace mientras el perfil está pendiente o fallido',
    async (ruta) => {
      const persona = userEvent.setup();
      api.responder(SESION, CLIENTE);
      api.responder(PERFIL, FALLO);
      const soltar = retener('/api/prestador/perfil');
      renderizarConProveedores(<App />, ruta);

      const sinDestino = async () => {
        const inicio = within(barra()).getByRole('button', { name: 'Inicio' });
        await persona.click(inicio);
        expect(within(barra()).queryByRole('link', { name: 'Inicio' })).not.toBeInTheDocument();
        expect(within(barra()).getByRole('button', { name: 'Inicio' })).toBeInTheDocument();
        for (const nombre of ['Mensajes', 'Perfil', 'Configuración']) {
          expect(within(barra()).getByRole('link', { name: nombre })).toBeInTheDocument();
        }
      };

      await screen.findByRole('link', { name: 'Configuración' });
      await sinDestino();
      soltar();
      await waitFor(() => expect(api.ultima(PERFIL)).toBeDefined());
      await sinDestino();
    }
  );

  it('al recuperar el foco no ofrece el panel anterior mientras la identidad no se confirma', async () => {
    await paraEmpresasDePrestador();

    api.responder(SESION, CLIENTE);
    api.responder(PERFIL, SIN_PERFIL);
    const soltar = retener('/api/auth/sesion');
    recuperarElFoco();

    await waitFor(() => expect(cierre()).toHaveTextContent('Comprobando tu cuenta…'));
    sinAcceso();
    soltar();
    expect(await within(cierre()).findByRole('link', { name: 'Explorar servicios' })).toBeVisible();
    expect(screen.queryByRole('link', { name: /Ir a mi panel/ })).not.toBeInTheDocument();
  });

  it.each([
    { caso: 'la sesión', clave: SESION, sana: PRESTADOR },
    { caso: 'el perfil', clave: PERFIL, sana: CON_PERFIL },
  ])(
    'si falla la revalidación de $caso no decide con la caché y se recupera',
    async ({ clave, sana }) => {
      const persona = userEvent.setup();
      const { cliente } = await paraEmpresasDePrestador();

      api.responder(clave, FALLO);
      if (clave === SESION) recuperarElFoco();
      else void cliente.invalidateQueries({ queryKey: claveDePerfil(1) });

      expect(await within(cierre()).findByRole('alert')).toBeVisible();
      sinAcceso();

      api.responder(clave, sana);
      await persona.click(within(cierre()).getByRole('button', { name: 'Reintentar' }));
      expect(await within(cierre()).findByRole('link', { name: 'Ir a mi panel' })).toBeVisible();
    }
  );

  it('la respuesta tardía del perfil anterior no le da su panel a la cuenta nueva', async () => {
    api.responder(SESION, PRESTADOR);
    const real = globalThis.fetch;
    let responderAlAnterior = (_: Response) => {};
    const tardia = new Promise<Response>((resolver) => (responderAlAnterior = resolver));
    let pedidos = 0;
    vi.stubGlobal('fetch', (entrada: RequestInfo, opciones?: RequestInit) =>
      String(entrada) === '/api/prestador/perfil' && pedidos++ === 0
        ? tardia
        : real(entrada, opciones)
    );
    const { cliente } = renderizarConProveedores(<App />, '/para-empresas');
    await waitFor(() => expect(pedidos).toBe(1));

    // Otra pestaña cambió la cuenta mientras el perfil del prestador seguía en camino.
    api.responder(SESION, CLIENTE);
    api.responder(PERFIL, SIN_PERFIL);
    await act(() => cliente.refetchQueries({ queryKey: CLAVE_DE_SESION }));
    expect(await within(cierre()).findByRole('link', { name: 'Explorar servicios' })).toBeVisible();

    await act(async () => responderAlAnterior(Response.json(CON_PERFIL.cuerpo)));
    expect(within(cierre()).getByRole('link', { name: 'Explorar servicios' })).toBeVisible();
    expect(screen.queryByRole('link', { name: /Ir a mi panel/ })).not.toBeInTheDocument();
    expect(cliente.getQueryData(claveDePerfil(2))).toBeNull();
  });

  it('una revalidación que exige segundo factor deja solo esa acción', async () => {
    await paraEmpresasDePrestador();

    api.responder(SESION, {
      estado: 200,
      cuerpo: sesionDeEjemplo({ idUsuario: 1, segundoFactorRequerido: true }),
    });
    recuperarElFoco();

    expect(
      await within(cierre()).findByRole('link', { name: 'Verificar segundo factor' })
    ).toBeVisible();
    expect(screen.queryByRole('link', { name: /Ir a mi panel/ })).not.toBeInTheDocument();
  });

  it('una sesión perdida al revalidar no deja el panel a la vista', async () => {
    await paraEmpresasDePrestador();

    api.responder(SESION, {
      estado: 401,
      cuerpo: cuerpoDeError(401, 'NO_AUTENTICADO', 'Tu sesión no está activa.'),
    });
    recuperarElFoco();

    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();
    expect(screen.queryByRole('link', { name: /Ir a mi panel/ })).not.toBeInTheDocument();
  });
});
