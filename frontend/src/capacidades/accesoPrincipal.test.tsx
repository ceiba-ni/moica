import { screen, waitFor, within } from '@testing-library/react';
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

const PERFIL = 'GET /api/prestador/perfil';
const SESION = 'GET /api/auth/sesion';
const SIN_PERFIL = {
  estado: 404,
  cuerpo: cuerpoDeError(404, 'PERFIL_NO_ENCONTRADO', 'Todavía no creaste tu perfil.'),
};
const CON_PERFIL = { estado: 200, cuerpo: perfilDeEjemplo() };
const SIN_SESION = {
  estado: 401,
  cuerpo: cuerpoDeError(401, 'NO_AUTENTICADO', 'Tu sesión no está activa.'),
};
const FALLO = { estado: 500, cuerpo: cuerpoDeError(500, 'ERROR_INTERNO', 'Algo falló en Moica.') };
const ETIQUETAS_DE_CTA = /^(Creá tu cuenta|Explorar servicios|Ir a mi panel)/;

const cierre = () => screen.getByRole('region', { name: /tu cuenta|una cuenta|siguiente paso/ });
const banner = () => screen.getByText(/Bienvenido de nuevo/);

describe('acceso principal según sesión y perfil de prestador', () => {
  let api: ReturnType<typeof instalarApiFalsa>;

  beforeEach(() => {
    api = instalarApiFalsa();
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it.each([
    {
      caso: 'sin sesión',
      sesion: SIN_SESION,
      perfil: SIN_PERFIL,
      cta: 'Creá tu cuenta',
      destino: '/registro',
      texto: 'El registro es el mismo para contratar y para ofrecer.',
    },
    {
      caso: 'con sesión sin perfil',
      sesion: { estado: 200, cuerpo: sesionDeEjemplo() },
      perfil: SIN_PERFIL,
      cta: 'Explorar servicios',
      destino: '/explorar',
      texto: 'Explorá los servicios publicados y enviá una solicitud a quien te convenga.',
    },
    {
      caso: 'con perfil de prestador',
      sesion: { estado: 200, cuerpo: sesionDeEjemplo() },
      perfil: CON_PERFIL,
      cta: 'Ir a mi panel',
      destino: '/panel',
      texto: 'Desde tu panel gestionás tu actividad como prestador.',
    },
  ])('Para empresas, $caso: $cta', async ({ sesion, perfil, cta, destino, texto }) => {
    api.responder(SESION, sesion);
    api.responder(PERFIL, perfil);
    renderizarConProveedores(<App />, '/para-empresas');

    const enlace = await screen.findByRole('link', { name: cta });
    expect(cierre()).toContainElement(enlace);
    expect(enlace).toHaveAttribute('href', destino);
    expect(within(cierre()).getByText(texto)).toBeVisible();
    expect(within(cierre()).getAllByRole('link')).toHaveLength(1);
    if (sesion === SIN_SESION) {
      expect(api.ultima(PERFIL)).toBeUndefined();
    }
  });

  it.each([
    { caso: 'cliente', perfil: SIN_PERFIL, cta: 'Explorar servicios', destino: '/explorar' },
    { caso: 'prestador', perfil: CON_PERFIL, cta: 'Ir a mi panel', destino: '/panel' },
  ])('portada y menú llevan directo al $caso', async ({ perfil, cta, destino }) => {
    const persona = userEvent.setup();
    api.responder(SESION, { estado: 200, cuerpo: sesionDeEjemplo() });
    api.responder(PERFIL, perfil);
    renderizarConProveedores(<App />);

    await persona.click(await screen.findByRole('button', { name: 'Hola, Erving' }));
    expect(await within(banner()).findByRole('link', { name: `${cta} →` })).toHaveAttribute(
      'href',
      destino
    );
    expect(screen.getByRole('link', { name: cta })).toHaveAttribute('href', destino);
  });

  it('«Inicio» de la barra lateral lleva a un cliente directo a explorar', async () => {
    api.responder(SESION, { estado: 200, cuerpo: sesionDeEjemplo() });
    api.responder(PERFIL, SIN_PERFIL);
    renderizarConProveedores(<App />, '/mensajes');

    const inicio = await screen.findByRole('link', { name: 'Inicio' });
    await waitFor(() => expect(inicio).toHaveAttribute('href', '/explorar'));
  });

  it('no ofrece ningún acceso mientras la sesión o el perfil se resuelven', async () => {
    api.responder(SESION, { estado: 200, cuerpo: sesionDeEjemplo() });
    api.colgar(PERFIL);
    renderizarConProveedores(<App />, '/para-empresas');

    expect(await screen.findByRole('button', { name: 'Hola, Erving' })).toBeVisible();
    await waitFor(() => expect(api.ultima(PERFIL)).toBeDefined());
    expect(within(cierre()).getByRole('status')).toHaveTextContent('Comprobando tu cuenta…');
    expect(within(cierre()).queryByRole('link')).not.toBeInTheDocument();
    expect(within(banner()).queryByRole('link')).not.toBeInTheDocument();
  });

  it.each([
    { caso: 'la sesión', clave: SESION },
    { caso: 'el perfil', clave: PERFIL },
  ])('si falla $caso no adivina el acceso y deja reintentar', async ({ clave }) => {
    const persona = userEvent.setup();
    api.responder(SESION, { estado: 200, cuerpo: sesionDeEjemplo() });
    api.responder(PERFIL, CON_PERFIL);
    api.responder(clave, FALLO);
    renderizarConProveedores(<App />, '/para-empresas');

    const reintentar = await screen.findByRole('button', { name: 'Reintentar' });
    expect(
      within(cierre()).queryByRole('link', { name: ETIQUETAS_DE_CTA })
    ).not.toBeInTheDocument();

    api.responder(
      clave,
      clave === SESION ? { estado: 200, cuerpo: sesionDeEjemplo() } : CON_PERFIL
    );
    await persona.click(reintentar);
    expect(await within(cierre()).findByRole('link', { name: 'Ir a mi panel' })).toBeVisible();
  });

  it('con el segundo factor pendiente solo ofrece verificarlo, sin pedir el perfil', async () => {
    api.responder(SESION, {
      estado: 200,
      cuerpo: sesionDeEjemplo({ segundoFactorRequerido: true }),
    });
    renderizarConProveedores(<App />, '/para-empresas');

    const enlace = await screen.findByRole('link', { name: 'Verificar segundo factor' });
    expect(enlace).toHaveAttribute('href', '/verificar-segundo-factor');
    expect(within(cierre()).getAllByRole('link')).toHaveLength(1);
    expect(api.ultima(PERFIL)).toBeUndefined();
  });

  it('al cambiar de cuenta no conserva el acceso de la anterior', async () => {
    api.responder(SESION, { estado: 200, cuerpo: sesionDeEjemplo({ idUsuario: 1 }) });
    api.responder(PERFIL, CON_PERFIL);
    const { cliente } = renderizarConProveedores(<App />, '/para-empresas');
    expect(await within(cierre()).findByRole('link', { name: 'Ir a mi panel' })).toBeVisible();

    // Otra pestaña cambió la cookie: la nueva cuenta no tiene perfil y su respuesta tarda.
    api.responder(SESION, { estado: 200, cuerpo: sesionDeEjemplo({ idUsuario: 2 }) });
    api.colgar(PERFIL);
    await cliente.refetchQueries({ queryKey: CLAVE_DE_SESION });
    await waitFor(() =>
      expect(screen.queryByRole('link', { name: ETIQUETAS_DE_CTA })).not.toBeInTheDocument()
    );
  });

  it('una sesión que termina vuelve a ofrecer el registro', async () => {
    api.responder(SESION, { estado: 200, cuerpo: sesionDeEjemplo() });
    api.responder(PERFIL, CON_PERFIL);
    const persona = userEvent.setup();
    api.responder('DELETE /api/auth/sesion', { estado: 204 });
    renderizarConProveedores(<App />, '/para-empresas');
    await within(await screen.findByRole('region', { name: 'Ya tenés tu cuenta' })).findByRole(
      'link',
      { name: 'Ir a mi panel' }
    );

    api.responder(SESION, SIN_SESION);
    await persona.click(screen.getByRole('button', { name: 'Hola, Erving' }));
    await persona.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();
    await persona.click(screen.getByRole('link', { name: 'Regístrate' }));
    expect(screen.getByRole('heading', { name: 'Crear cuenta' })).toBeVisible();
  });
});
