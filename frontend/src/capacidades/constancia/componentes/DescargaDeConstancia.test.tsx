import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { cuerpoDeError } from '../../../pruebas/apiFalsa';
import { renderizarConProveedores } from '../../../pruebas/utilidades';
import DescargaDeConstancia from './DescargaDeConstancia';

describe('Descargar la constancia', () => {
  const crearOriginal = URL.createObjectURL;
  const revocarOriginal = URL.revokeObjectURL;
  let descargas: string[];
  let servidor: ReturnType<typeof vi.fn<() => Promise<Response>>>;

  beforeEach(() => {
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
    expect(servidor).toHaveBeenCalledWith('/api/solicitudes/21/constancia', expect.anything());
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
});
