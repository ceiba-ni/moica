import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '../../../App';
import {
  casoAdministrativoDeEjemplo,
  cuerpoDeError,
  instalarApiFalsa,
  sesionDeEjemplo,
  type ApiFalsa,
} from '../../../pruebas/apiFalsa';
import { aLaVista, renderizarConProveedores } from '../../../pruebas/utilidades';
import BandejaDeCasos from './BandejaDeCasos';

/**
 * La bandeja administrativa: qué se ve y cómo se acota.
 *
 * Nada de lo que se comprueba aquí es un control de seguridad —eso lo aplica el backend en cada
 * petición—, sino que la pantalla pida lo que dice pedir y que un error se explique en lugar de
 * dejar la tabla vacía sin motivo.
 */

const RUTA_SESION = 'GET /api/auth/sesion';
const RUTA_PENDIENTES = 'GET /api/admin/casos?estado=ABIERTO&estado=EN_REVISION&estado=REABIERTO';
const RUTA_CERRADOS = 'GET /api/admin/casos?estado=CERRADO';
const RUTA_MIOS =
  'GET /api/admin/casos?estado=ABIERTO&estado=EN_REVISION&estado=REABIERTO&mios=true';

describe('bandeja de casos de moderación', () => {
  let api: ApiFalsa;

  beforeEach(() => {
    api = instalarApiFalsa();
    document.cookie = 'XSRF-TOKEN=token-de-prueba';
    api.responder(RUTA_SESION, {
      estado: 200,
      cuerpo: sesionDeEjemplo({
        esAdministrador: true,
        segundoFactorRequerido: true,
        segundoFactorVerificado: true,
      }),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('pide lo que espera decisión y muestra quién reportó a quién', async () => {
    api.responder(RUTA_PENDIENTES, {
      estado: 200,
      cuerpo: [
        casoAdministrativoDeEjemplo(),
        casoAdministrativoDeEjemplo({
          idCasoModeracion: 6,
          motivo: 'Insultos',
          sobreComentario: true,
        }),
      ],
    });

    renderizarConProveedores(<BandejaDeCasos />);

    expect(await screen.findByText('Trato irrespetuoso')).toBeInTheDocument();
    expect(screen.getByText(/Ana Cliente reportó a Taller La Esperanza · /)).toBeInTheDocument();
    expect(
      screen.getByText(/Ana Cliente reportó a Taller La Esperanza por un comentario publicado/)
    ).toBeInTheDocument();
    expect(screen.getAllByText('Abierto')).toHaveLength(2);
    expect(screen.getAllByText('Sin asignar')).toHaveLength(2);
  });

  it('el enlace del caso lleva a su expediente', async () => {
    api.responder(RUTA_PENDIENTES, {
      estado: 200,
      cuerpo: [casoAdministrativoDeEjemplo({ idCasoModeracion: 12 })],
    });

    renderizarConProveedores(<BandejaDeCasos />);

    const enlace = await screen.findByRole('link', { name: 'Trato irrespetuoso' });
    expect(enlace).toHaveAttribute('href', '/admin/casos/12');
  });

  it('muestra el responsable y el resultado cuando el caso ya se resolvió', async () => {
    api.responder(RUTA_PENDIENTES, { estado: 200, cuerpo: [] });
    api.responder(RUTA_CERRADOS, {
      estado: 200,
      cuerpo: [
        casoAdministrativoDeEjemplo({
          estadoActual: 'CERRADO',
          resultadoActual: 'DESESTIMADO',
          idAdministradorResponsable: 9,
          nombreAdministradorResponsable: 'Lucía Moderadora',
        }),
      ],
    });

    renderizarConProveedores(<BandejaDeCasos />);
    await screen.findByText('No hay casos con estos filtros.');

    await userEvent.click(screen.getByRole('button', { name: 'Cerrados' }));

    expect(await screen.findByText('Cerrado')).toBeInTheDocument();
    expect(screen.getByText('Desestimado')).toBeInTheDocument();
    expect(screen.getByText('Lucía Moderadora')).toBeInTheDocument();
  });

  it('el filtro de los propios añade el parámetro «mios»', async () => {
    api.responder(RUTA_PENDIENTES, { estado: 200, cuerpo: [casoAdministrativoDeEjemplo()] });
    api.responder(RUTA_MIOS, { estado: 200, cuerpo: [] });

    renderizarConProveedores(<BandejaDeCasos />);
    await screen.findByText('Trato irrespetuoso');

    await userEvent.click(screen.getByRole('button', { name: 'Solo los míos' }));

    await waitFor(() => expect(api.ultima(RUTA_MIOS)).toBeDefined());
    expect(await screen.findByText('No hay casos con estos filtros.')).toBeInTheDocument();
  });

  it('los filtros dicen cuál está activo a quien no ve el estilo', async () => {
    api.responder(RUTA_PENDIENTES, { estado: 200, cuerpo: [] });

    renderizarConProveedores(<BandejaDeCasos />);
    await screen.findByText('No hay casos con estos filtros.');

    expect(screen.getByRole('button', { name: 'Esperando decisión' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(screen.getByRole('button', { name: 'Cerrados' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
    expect(screen.getByRole('button', { name: 'Solo los míos' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
  });

  it('explica el error de la API y deja reintentar', async () => {
    api.responder(RUTA_PENDIENTES, {
      estado: 403,
      cuerpo: cuerpoDeError(403, 'ACCESO_DENEGADO', 'Esta cuenta no tiene permisos.'),
    });

    renderizarConProveedores(<BandejaDeCasos />);

    const aviso = await screen.findByRole('alert');
    expect(aviso).toHaveTextContent('Esta cuenta no tiene permisos.');
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });

  describe('con un caso de comentario, que nombra a quien lo escribió', () => {
    const administradora = {
      estado: 200,
      cuerpo: sesionDeEjemplo({
        esAdministrador: true,
        segundoFactorRequerido: true,
        segundoFactorVerificado: true,
      }),
    };
    const conElCaso = {
      estado: 200,
      cuerpo: [casoAdministrativoDeEjemplo({ motivo: 'Insultos', sobreComentario: true })],
    };
    const nombres = () => aLaVista(screen.queryByText(/reportó a Taller La Esperanza/));
    const enlace = () => screen.queryByRole('link', { name: 'Insultos' });

    async function abrir() {
      api.responder(RUTA_PENDIENTES, conElCaso);
      renderizarConProveedores(<App />, '/admin/casos');
      expect(await screen.findByRole('link', { name: 'Insultos' })).toBeVisible();
    }

    async function sigueOculta() {
      await expect(waitFor(() => expect(nombres()).toBe(true), { timeout: 300 })).rejects.toThrow();
      expect(enlace()).toBeNull();
    }

    it('se tapa y se bloquea mientras entra otra cuenta, y no vuelve para quien no tiene rol', async () => {
      await abrir();
      const soltar = api.demorar(RUTA_SESION, {
        estado: 200,
        cuerpo: sesionDeEjemplo({ idUsuario: 9 }),
      });
      api.responder(RUTA_PENDIENTES, {
        estado: 403,
        cuerpo: cuerpoDeError(403, 'SIN_PERMISO', 'No puedes ver los casos.'),
      });
      window.dispatchEvent(new Event('focus'));

      await waitFor(() => expect(nombres()).toBe(false));
      await sigueOculta();
      soltar();
      await sigueOculta();
      expect(screen.queryByText(/reportó a/)).not.toBeInTheDocument();
    });

    it.each(['la sesión', 'la lista'] as const)(
      'vuelve para la misma cuenta cuando se confirman las dos cosas, aunque conteste antes %s',
      async (primero) => {
        await abrir();
        const soltarSesion = api.demorar(RUTA_SESION, administradora);
        const soltarLista = api.demorar(RUTA_PENDIENTES, conElCaso);
        window.dispatchEvent(new Event('focus'));
        await waitFor(() => expect(nombres()).toBe(false));

        (primero === 'la sesión' ? soltarSesion : soltarLista)();
        await sigueOculta();
        (primero === 'la sesión' ? soltarLista : soltarSesion)();
        await waitFor(() => expect(nombres()).toBe(true));
        expect(enlace()).toBeVisible();
      }
    );

    it('si no se puede releer sigue tapada, y Reintentar la recupera', async () => {
      const persona = userEvent.setup();
      await abrir();
      api.responder(RUTA_PENDIENTES, {
        estado: 503,
        cuerpo: cuerpoDeError(503, 'SERVICIO_NO_DISPONIBLE', 'Moica no responde ahora.'),
      });
      window.dispatchEvent(new Event('focus'));
      expect(await screen.findByText(/Moica no responde ahora/)).toBeVisible();
      expect(nombres()).toBe(false);

      api.responder(RUTA_PENDIENTES, conElCaso);
      await persona.click(screen.getByRole('button', { name: 'Reintentar' }));
      await waitFor(() => expect(nombres()).toBe(true));
    });

    it('al regresar desde el expediente no enseña la copia anterior', async () => {
      const persona = userEvent.setup();
      await abrir();
      await persona.click(screen.getByRole('link', { name: 'Insultos' }));
      await screen.findByText(/no existe/);

      // Reportó ese comentario: el caso ya no está en su bandeja.
      const soltar = api.demorar(RUTA_PENDIENTES, { estado: 200, cuerpo: [] });
      await persona.click(screen.getByRole('link', { name: 'Casos de moderación' }));
      expect(await screen.findByRole('heading', { name: 'Casos de moderación' })).toBeVisible();
      await sigueOculta();
      soltar();
      expect(await screen.findByText('No hay casos con estos filtros.')).toBeVisible();
    });
  });
});
