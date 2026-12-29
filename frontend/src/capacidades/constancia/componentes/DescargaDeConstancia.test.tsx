import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { cuerpoDeError, instalarApiFalsa, sesionDeEjemplo } from '../../../pruebas/apiFalsa';
import { renderizarConProveedores } from '../../../pruebas/utilidades';
import { useSesionActual, useVigilanciaDeSesion } from '../../auth';
import DescargaDeConstancia from './DescargaDeConstancia';

describe('Descargar la constancia', () => {
  const crearOriginal = URL.createObjectURL;
  const revocarOriginal = URL.revokeObjectURL;
  let descargas: string[];
  let servidor: ReturnType<typeof vi.fn<() => Promise<Response>>>;

  beforeEach(() => {
    document.cookie = 'XSRF-TOKEN=token-de-prueba';
    descargas = [];
    URL.createObjectURL = vi.fn(() => 'blob:constancia');
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement
    ) {
      descargas.push(this.download);
    });
    servidor = vi.fn<() => Promise<Response>>();
    vi.stubGlobal('fetch', servidor);
  });

  afterEach(() => {
    URL.createObjectURL = crearOriginal;
    URL.revokeObjectURL = revocarOriginal;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  const pdf = (cabeceras: HeadersInit = {}) => new Response('%PDF-1.7', { headers: cabeceras });

  it('guarda el archivo con el nombre que puso el servidor', async () => {
    const persona = userEvent.setup();
    servidor.mockResolvedValue(
      pdf({
        'Content-Disposition': 'attachment; filename="constancia-moica-solicitud-21-acuerdo-2.pdf"',
      })
    );
    renderizarConProveedores(<DescargaDeConstancia idSolicitud={21} />);
    await persona.click(screen.getByRole('button', { name: 'Descargar constancia' }));

    await waitFor(() => expect(descargas).toEqual(['constancia-moica-solicitud-21-acuerdo-2.pdf']));
    expect(servidor).toHaveBeenCalledWith(
      '/api/solicitudes/21/constancias',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ 'X-XSRF-TOKEN': 'token-de-prueba' }),
      })
    );
    // El enlace de paso no queda en la página.
    expect(document.querySelector('a[download]')).toBeNull();
  });

  it('mientras se prepara no la pide otra vez ni suelta el foco', async () => {
    const persona = userEvent.setup();
    let entregar: (respuesta: Response) => void = () => {};
    servidor.mockReturnValue(new Promise((resolver) => (entregar = resolver)));
    renderizarConProveedores(<DescargaDeConstancia idSolicitud={21} />);
    await persona.click(screen.getByRole('button', { name: 'Descargar constancia' }));

    const boton = await screen.findByRole('button', { name: 'Preparando la constancia…' });
    await persona.click(boton);
    expect(boton).toHaveFocus();
    expect(servidor).toHaveBeenCalledOnce();

    entregar(pdf());
    await waitFor(() => expect(descargas).toEqual(['constancia-moica.pdf']));
  });

  it('si no se puede entregar, dice por qué y deja reintentar', async () => {
    const persona = userEvent.setup();
    servidor.mockResolvedValueOnce(
      Response.json(
        cuerpoDeError(503, 'CONSTANCIA_NO_DISPONIBLE', 'Ahora no se pueden emitir constancias.'),
        { status: 503 }
      )
    );
    renderizarConProveedores(<DescargaDeConstancia idSolicitud={21} />);
    await persona.click(screen.getByRole('button', { name: 'Descargar constancia' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Ahora no se pueden emitir');
    expect(descargas).toEqual([]);

    servidor.mockResolvedValueOnce(pdf());
    await persona.click(screen.getByRole('button', { name: 'Descargar constancia' }));
    await waitFor(() => expect(descargas).toHaveLength(1));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  describe('antes de guardar confirma que sigue la misma cuenta', () => {
    const PDF = 'POST /api/solicitudes/21/constancias';
    const SESION = 'GET /api/auth/sesion';
    const LA_MISMA = { estado: 200, cuerpo: sesionDeEjemplo() };
    const OTRA_CUENTA = { estado: 200, cuerpo: sesionDeEjemplo({ idUsuario: 99 }) };
    const SIN_SESION = {
      estado: 401,
      cuerpo: cuerpoDeError(401, 'NO_AUTENTICADO', 'Tu sesión no está activa.'),
    };

    /** Como en la aplicación, donde la sesión se vigila en todas las pantallas. */
    function ConLaSesionVigilada() {
      useVigilanciaDeSesion();
      return useSesionActual().data ? <DescargaDeConstancia idSolicitud={21} /> : null;
    }

    /** La descarga ya se pidió y el archivo todavía no llega. */
    async function pedir() {
      const api = instalarApiFalsa();
      api.responder(SESION, LA_MISMA);
      const soltarArchivo = api.demorar(PDF, { estado: 200, cuerpo: '%PDF-1.7' });
      renderizarConProveedores(<ConLaSesionVigilada />);
      await userEvent.click(await screen.findByRole('button', { name: 'Descargar constancia' }));
      await waitFor(() => expect(api.ultima(PDF)).toBeDefined());
      return { api, soltarArchivo };
    }

    const volverALaVentana = () => act(() => window.dispatchEvent(new Event('focus')));
    const asentar = () => act(() => new Promise((listo) => setTimeout(listo, 30)));

    it.each([
      ['otra cuenta', OTRA_CUENTA, true],
      ['otra cuenta, sin volver a esta ventana', OTRA_CUENTA, false],
      ['nadie', SIN_SESION, true],
      ['nadie, sin volver a esta ventana', SIN_SESION, false],
    ])(
      'el archivo que llega antes de saber que ahora está %s no se guarda',
      async (_, despues, vuelve) => {
        const { api, soltarArchivo } = await pedir();
        const soltarSesion = api.demorar(SESION, despues);
        if (vuelve) volverALaVentana();
        soltarArchivo();
        await asentar();
        expect(descargas).toEqual([]);

        soltarSesion();
        await asentar();
        expect(descargas).toEqual([]);
        expect(URL.createObjectURL).not.toHaveBeenCalled();
      }
    );

    it.each([
      ['otra cuenta', OTRA_CUENTA],
      ['nadie', SIN_SESION],
    ])('el archivo que llega después de saber que está %s se descarta', async (_, despues) => {
      const { api, soltarArchivo } = await pedir();
      api.responder(SESION, despues);
      volverALaVentana();
      await asentar();
      soltarArchivo();
      await asentar();

      expect(descargas).toEqual([]);
      expect(URL.createObjectURL).not.toHaveBeenCalled();
    });

    it('con la misma cuenta se guarda una vez, aunque se vuelva a la ventana mientras tanto', async () => {
      const { api, soltarArchivo } = await pedir();
      const soltarSesion = api.demorar(SESION, LA_MISMA);
      soltarArchivo();
      await asentar();
      // La vigilancia cancela la confirmación en curso y empieza otra: hay que esperar esa.
      volverALaVentana();
      await asentar();
      expect(descargas).toEqual([]);

      soltarSesion();
      await waitFor(() => expect(descargas).toEqual(['constancia-moica.pdf']));
    });

    it('si no se puede confirmar quién está, no lo guarda y lo dice', async () => {
      const { api, soltarArchivo } = await pedir();
      api.rechazar(SESION);
      soltarArchivo();

      expect(await screen.findByRole('alert')).toBeVisible();
      expect(descargas).toEqual([]);
    });
  });
});
