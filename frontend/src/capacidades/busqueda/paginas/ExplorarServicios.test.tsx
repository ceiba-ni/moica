import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '../../../App';
import {
  catalogoDeCategoriasDeEjemplo,
  catalogoDeEjemplo,
  cuerpoDeError,
  detallePublicoDeServicioDeEjemplo,
  instalarApiFalsa,
  precioDeEjemplo,
  reputacionVaciaDeEjemplo,
  servicioPublicoDeEjemplo,
  sesionDeEjemplo,
  type ApiFalsa,
} from '../../../pruebas/apiFalsa';
import type { PrecioPublicado } from '../../../comun/precio';
import { renderizarConProveedores } from '../../../pruebas/utilidades';

const FIJO_POR_TRABAJO = {
  modalidadPrecio: 'FIJO' as const,
  unidadPrecio: 'TRABAJO' as const,
  precioReferencia: 500,
};

/** La dirección que quedaría al copiar el enlace. */
function Ubicacion() {
  const { pathname, search } = useLocation();
  return <output data-testid="ubicacion">{pathname + search}</output>;
}

describe('Explorar servicios', () => {
  let api: ApiFalsa;

  beforeEach(() => {
    api = instalarApiFalsa();
    api.responder('GET /api/auth/sesion', {
      estado: 401,
      cuerpo: cuerpoDeError(401, 'NO_AUTENTICADO', 'Tu sesión no está activa.'),
    });
    api.responder('GET /api/catalogos/categorias', {
      estado: 200,
      cuerpo: catalogoDeCategoriasDeEjemplo(),
    });
    api.responder('GET /api/catalogos/departamentos', {
      estado: 200,
      cuerpo: catalogoDeEjemplo(),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('muestra el estado de carga mientras llega el listado', () => {
    api.colgar('GET /api/servicios');
    renderizarConProveedores(<App />, '/explorar');

    expect(screen.getByText('Buscando servicios…')).toBeVisible();
  });

  it('muestra el error y permite reintentar', async () => {
    const persona = userEvent.setup();
    api.responder('GET /api/servicios', {
      estado: 500,
      cuerpo: cuerpoDeError(500, 'ERROR_INTERNO', 'Algo falló en Moica.'),
    });

    renderizarConProveedores(<App />, '/explorar');

    expect(await screen.findByRole('alert')).toHaveTextContent('Algo falló en Moica.');

    api.responder('GET /api/servicios', { estado: 200, cuerpo: [] });
    await persona.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByText(/No hay servicios que coincidan/)).toBeVisible();
  });

  it('muestra el vacío cuando no hay resultados', async () => {
    api.responder('GET /api/servicios', { estado: 200, cuerpo: [] });
    renderizarConProveedores(<App />, '/explorar');

    expect(await screen.findByText(/No hay servicios que coincidan/)).toBeVisible();
  });

  it('pulsar una etiqueta del detalle conserva los filtros de la búsqueda', async () => {
    const persona = userEvent.setup();
    const filtros = 'idCategoria=1&idMunicipio=3&precioMaximo=900';
    api.responder('GET /api/servicios?idCategoria=1&idMunicipio=3', {
      estado: 200,
      cuerpo: [servicioPublicoDeEjemplo({ ...FIJO_POR_TRABAJO })],
    });
    api.responder('GET /api/servicios/10', {
      estado: 200,
      cuerpo: detallePublicoDeServicioDeEjemplo({ etiquetas: ['Lenovo'] }),
    });
    api.responder('GET /api/servicios?idCategoria=1&idMunicipio=3&etiqueta=Lenovo', {
      estado: 200,
      cuerpo: [servicioPublicoDeEjemplo({ ...FIJO_POR_TRABAJO, etiquetaCoincidente: 'Lenovo' })],
    });
    renderizarConProveedores(
      <>
        <App />
        <Ubicacion />
      </>,
      `/explorar?${filtros}`
    );

    await persona.click(await screen.findByRole('link', { name: /Reparación de fugas/ }));
    await persona.click(await screen.findByRole('link', { name: 'Lenovo' }));

    expect(await screen.findByText('Etiqueta: Lenovo', { selector: 'p' })).toBeVisible();
    expect(screen.getByTestId('ubicacion')).toHaveTextContent(
      `/explorar?${filtros}&etiqueta=Lenovo`
    );
  });

  it('texto y etiqueta se quitan por separado y el foco no se pierde', async () => {
    const persona = userEvent.setup();
    ['texto=laptops&etiqueta=Lenovo', 'texto=laptops', 'etiqueta=Lenovo'].forEach((consulta) =>
      api.responder(`GET /api/servicios?${consulta}`, { estado: 200, cuerpo: [] })
    );
    renderizarConProveedores(
      <>
        <App />
        <Ubicacion />
      </>,
      '/explorar?texto=laptops&etiqueta=Lenovo'
    );

    expect(
      await screen.findByText(/No hay servicios con la etiqueta «Lenovo» y esos filtros/)
    ).toBeVisible();
    await persona.click(screen.getByRole('button', { name: 'Quitar texto: laptops' }));

    expect(screen.getByTestId('ubicacion')).toHaveTextContent('/explorar?etiqueta=Lenovo');
    expect(screen.getByRole('searchbox', { name: 'Buscar servicios' })).toHaveValue('');
    expect(screen.getByRole('heading', { name: 'Explorar servicios' })).toHaveFocus();
    expect(await screen.findByText('No hay servicios con la etiqueta «Lenovo».')).toBeVisible();

    await persona.click(screen.getByRole('button', { name: 'Quitar etiqueta: Lenovo' }));

    expect(screen.getByTestId('ubicacion')).toHaveTextContent(/^\/explorar$/);
    expect(screen.queryByRole('list', { name: 'Búsqueda actual' })).not.toBeInTheDocument();
  });

  it('buscar otro texto conserva la etiqueta activa', async () => {
    const persona = userEvent.setup();
    api.responder('GET /api/servicios?etiqueta=Lenovo', { estado: 200, cuerpo: [] });
    renderizarConProveedores(
      <>
        <App />
        <Ubicacion />
      </>,
      '/explorar?etiqueta=Lenovo'
    );

    await persona.type(
      await screen.findByRole('searchbox', { name: 'Buscar servicios' }),
      'pantallas{Enter}'
    );

    expect(screen.getByTestId('ubicacion')).toHaveTextContent(
      '/explorar?texto=pantallas&etiqueta=Lenovo'
    );
  });

  it('presenta un precio nulo como A convenir y no muestra contactos', async () => {
    api.responder('GET /api/servicios', {
      estado: 200,
      cuerpo: [
        servicioPublicoDeEjemplo(),
        servicioPublicoDeEjemplo({
          idServicioPublicado: 11,
          nombre: 'Instalación eléctrica',
          modalidadPrecio: 'FIJO',
          unidadPrecio: 'HORA',
          precioReferencia: 499.99,
          nombreSubcategoria: 'Electricidad',
        }),
      ],
    });

    renderizarConProveedores(<App />, '/explorar');

    expect(await screen.findByRole('heading', { name: 'Reparación de fugas' })).toBeVisible();
    expect(screen.getByText('A convenir')).toBeVisible();
    expect(screen.getByText('C$499.99').parentElement).toHaveTextContent(/^C\$499\.99 por hora$/);
    expect(screen.getAllByText('Verificado').length).toBeGreaterThan(0);
    expect(screen.queryByText(/@moica\.test/)).not.toBeInTheDocument();
    expect(screen.queryByText(/correo/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/teléfono/i)).not.toBeInTheDocument();
  });

  it('el tope compara solo totales y avisa lo que deja fuera', async () => {
    const persona = userEvent.setup();
    const publicado = (id: number, nombre: string, precio: Partial<PrecioPublicado>) =>
      servicioPublicoDeEjemplo({
        idServicioPublicado: id,
        nombre,
        ...precioDeEjemplo({ modalidadPrecio: 'FIJO', unidadPrecio: 'TRABAJO', ...precio }),
      });
    api.responder('GET /api/servicios', {
      estado: 200,
      cuerpo: [
        publicado(1, 'Total justo', { precioReferencia: 500 }),
        publicado(2, 'Total mayor', { precioReferencia: 500.01 }),
        publicado(3, 'Tarifa por hora', { precioReferencia: 150, unidadPrecio: 'HORA' }),
        publicado(4, 'Mínimo', { precioReferencia: 450, modalidadPrecio: 'DESDE' }),
        publicado(5, 'Referencia', {
          precioReferencia: 100,
          modalidadPrecio: 'REFERENCIA',
          unidadPrecio: null,
          precioNegociable: null,
        }),
        servicioPublicoDeEjemplo({ idServicioPublicado: 6, nombre: 'Sin importe' }),
      ],
    });

    renderizarConProveedores(<App />, '/explorar?precioMaximo=500');

    expect(await screen.findByRole('heading', { name: 'Total justo' })).toBeVisible();
    for (const fuera of ['Total mayor', 'Tarifa por hora', 'Mínimo', 'Referencia', 'Sin importe']) {
      expect(screen.queryByRole('heading', { name: fuera })).not.toBeInTheDocument();
    }
    expect(screen.getByText(/Fuera de la comparación: 4 servicios sin precio fijo/)).toBeVisible();

    await persona.click(screen.getByRole('button', { name: 'Quitar el tope' }));

    expect(await screen.findByRole('heading', { name: 'Sin importe' })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Tarifa por hora' })).toBeVisible();
    expect(screen.queryByText(/Fuera de la comparación/)).not.toBeInTheDocument();
  });

  it.each([
    ['300', '300', 'C$300'],
    ['0.01', '0.01', 'C$0.01'],
    ['499.90', '499.9', 'C$499.90'],
    ['0500', '500', 'C$500'],
    ['9999999999.99', '9999999999.99', 'C$9,999,999,999.99'],
  ])('un enlace con precioMaximo=%s aplica lo que muestra', async (enlace, valor, texto) => {
    const importe = Number(enlace);
    api.responder('GET /api/servicios', {
      estado: 200,
      cuerpo: [
        servicioPublicoDeEjemplo({
          ...precioDeEjemplo({
            modalidadPrecio: 'FIJO',
            unidadPrecio: 'TRABAJO',
            precioReferencia: importe,
          }),
          nombre: 'Justo en el tope',
        }),
      ],
    });

    renderizarConProveedores(<App />, `/explorar?precioMaximo=${enlace}`);

    const selector = await screen.findByLabelText('Total del trabajo');
    expect(selector).toHaveValue(valor);
    expect(within(selector).getByRole('option', { selected: true })).toHaveTextContent(texto);
    expect(await screen.findByRole('heading', { name: 'Justo en el tope' })).toBeVisible();
    expect(screen.queryByText(/no es un importe válido/)).not.toBeInTheDocument();
  });

  it.each(['499.999', '0.001', '0x100', '1e3', '0', '-5', '10000000000', 'cualquiera'])(
    'un enlace con precioMaximo=%s no filtra, lo avisa y conserva lo demás',
    async (enlace) => {
      const persona = userEvent.setup();
      api.responder('GET /api/servicios?texto=pared&idMunicipio=1', {
        estado: 200,
        cuerpo: [servicioPublicoDeEjemplo({ nombre: 'Sin importe' })],
      });

      renderizarConProveedores(
        <>
          <App />
          <Ubicacion />
        </>,
        `/explorar?texto=pared&precioMaximo=${enlace}&idMunicipio=1`
      );

      expect(
        await screen.findByText(/no es un importe válido, así que no se aplicó/)
      ).toBeVisible();
      expect(screen.getByLabelText('Total del trabajo')).toHaveValue('');
      expect(await screen.findByRole('heading', { name: 'Sin importe' })).toBeVisible();
      expect(screen.getByLabelText('Buscar servicios')).toHaveValue('pared');
      expect(screen.queryByText(/Fuera de la comparación/)).not.toBeInTheDocument();
      expect(screen.getByTestId('ubicacion')).toHaveTextContent(
        '/explorar?texto=pared&idMunicipio=1'
      );

      await persona.selectOptions(screen.getByLabelText('Total del trabajo'), '500');
      expect(screen.queryByText(/no es un importe válido/)).not.toBeInTheDocument();
      expect(screen.getByTestId('ubicacion')).toHaveTextContent('precioMaximo=500');
    }
  );

  it('lee el texto inicial desde la dirección y pide ese filtro', async () => {
    api.responder('GET /api/servicios?texto=fuga', { estado: 200, cuerpo: [] });
    renderizarConProveedores(<App />, '/explorar?texto=fuga');

    expect(await screen.findByLabelText('Buscar servicios')).toHaveValue('fuga');
    expect(api.ultima('GET /api/servicios?texto=fuga')).toBeDefined();
  });

  it('limpia la dirección al quitar filtros', async () => {
    const persona = userEvent.setup();
    api.responder('GET /api/servicios?texto=fuga', { estado: 200, cuerpo: [] });
    api.responder('GET /api/servicios', { estado: 200, cuerpo: [] });
    renderizarConProveedores(<App />, '/explorar?texto=fuga');
    expect(await screen.findByLabelText('Buscar servicios')).toHaveValue('fuga');

    await persona.click(screen.getByRole('button', { name: 'Quitar filtros' }));

    expect(screen.getByLabelText('Buscar servicios')).toHaveValue('');
    expect(api.ultima('GET /api/servicios')).toBeDefined();
  });

  it('combina texto, categoría y municipio al buscar', async () => {
    const persona = userEvent.setup();
    api.responder('GET /api/servicios', { estado: 200, cuerpo: [] });
    api.responder('GET /api/servicios?texto=fuga&idCategoria=1&idMunicipio=3', {
      estado: 200,
      cuerpo: [servicioPublicoDeEjemplo()],
    });

    renderizarConProveedores(<App />, '/explorar');
    await screen.findByText(/No hay servicios que coincidan/);

    await persona.type(screen.getByLabelText('Buscar servicios'), 'fuga');
    await persona.click(screen.getByRole('button', { name: 'Hogar y mantenimiento' }));
    await persona.selectOptions(screen.getByLabelText('Ubicación'), '3');
    await persona.click(screen.getByRole('button', { name: 'Buscar' }));

    expect(await screen.findByRole('heading', { name: 'Reparación de fugas' })).toBeVisible();
    expect(api.ultima('GET /api/servicios?texto=fuga&idCategoria=1&idMunicipio=3')).toBeDefined();
  });

  it('filtra por una subcategoría de la categoría elegida', async () => {
    const persona = userEvent.setup();
    api.responder('GET /api/servicios', { estado: 200, cuerpo: [] });
    api.responder('GET /api/servicios?idCategoria=1', { estado: 200, cuerpo: [] });
    api.responder('GET /api/servicios?idCategoria=1&idSubcategoria=1', {
      estado: 200,
      cuerpo: [servicioPublicoDeEjemplo()],
    });
    renderizarConProveedores(<App />, '/explorar');
    expect(screen.queryByLabelText('Subcategoría')).not.toBeInTheDocument();

    await persona.click(await screen.findByRole('button', { name: 'Hogar y mantenimiento' }));
    await persona.selectOptions(screen.getByLabelText('Subcategoría'), '1');

    expect(await screen.findByRole('heading', { name: 'Reparación de fugas' })).toBeVisible();
  });

  it('lista solo las categorías del catálogo, sin lista de respaldo', async () => {
    api.responder('GET /api/servicios', { estado: 200, cuerpo: [] });

    renderizarConProveedores(<App />, '/explorar');

    expect(await screen.findByRole('button', { name: 'Belleza y cuidado personal' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Construcción' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Más categorías' })).not.toBeInTheDocument();
  });

  it('avisa si el catálogo de categorías falla y no inventa ninguna', async () => {
    api.responder('GET /api/catalogos/categorias', {
      estado: 500,
      cuerpo: cuerpoDeError(500, 'ERROR_INTERNO', 'Algo falló en Moica.'),
    });
    api.responder('GET /api/servicios', { estado: 200, cuerpo: [] });

    renderizarConProveedores(<App />, '/explorar');

    expect(await screen.findByText(/No pudimos cargar las categorías/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Hogar' })).not.toBeInTheDocument();
  });

  it('abre el detalle con la advertencia de la insignia', async () => {
    const persona = userEvent.setup();
    api.responder('GET /api/servicios', {
      estado: 200,
      cuerpo: [servicioPublicoDeEjemplo()],
    });
    api.responder('GET /api/servicios/10', {
      estado: 200,
      cuerpo: detallePublicoDeServicioDeEjemplo(),
    });

    renderizarConProveedores(<App />, '/explorar');
    await persona.click(await screen.findByRole('link', { name: /Reparación de fugas/ }));

    expect(await screen.findByRole('heading', { name: 'Reparación de fugas' })).toBeVisible();
    expect(screen.getByText('A convenir')).toBeVisible();
    await persona.hover(screen.getByRole('button', { name: /Insignia/i }));
    expect(screen.getByText(/No garantiza la calidad futura del trabajo/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Iniciar sesión para solicitar' })).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Solicitar este servicio' })).not.toBeInTheDocument();
  });
  it('la tarjeta muestra la reputación real del prestador', async () => {
    api.responder('GET /api/servicios', {
      estado: 200,
      cuerpo: [servicioPublicoDeEjemplo()],
    });

    renderizarConProveedores(<App />, '/explorar');

    expect(await screen.findByRole('heading', { name: 'Reparación de fugas' })).toBeVisible();
    expect(screen.getByLabelText('Calificación 4.3 de 5, 3 calificaciones')).toBeVisible();
    expect(screen.getByText('4.3')).toBeVisible();
    expect(screen.getByText('(3)')).toBeVisible();
  });

  it('una tarjeta sin calificaciones lo dice y no inventa un cero', async () => {
    api.responder('GET /api/servicios', {
      estado: 200,
      cuerpo: [
        servicioPublicoDeEjemplo({
          nombre: 'Cambio de tomacorrientes',
          reputacionPrestador: reputacionVaciaDeEjemplo(),
        }),
      ],
    });

    renderizarConProveedores(<App />, '/explorar');

    expect(await screen.findByRole('heading', { name: 'Cambio de tomacorrientes' })).toBeVisible();
    expect(screen.getByLabelText('Sin calificaciones todavía')).toBeVisible();
    expect(screen.getByText('Sin calificaciones')).toBeVisible();
    expect(screen.queryByText('0.0')).not.toBeInTheDocument();
  });

  it('dos servicios del mismo prestador comparten la misma reputación', async () => {
    api.responder('GET /api/servicios', {
      estado: 200,
      cuerpo: [
        servicioPublicoDeEjemplo(),
        servicioPublicoDeEjemplo({ idServicioPublicado: 11, nombre: 'Destape de drenajes' }),
      ],
    });

    renderizarConProveedores(<App />, '/explorar');

    expect(await screen.findByRole('heading', { name: 'Destape de drenajes' })).toBeVisible();
    expect(screen.getAllByLabelText('Calificación 4.3 de 5, 3 calificaciones')).toHaveLength(2);
  });

  it('no queda ninguna cifra ficticia de la maqueta anterior', async () => {
    api.responder('GET /api/servicios', {
      estado: 200,
      cuerpo: [servicioPublicoDeEjemplo()],
    });

    renderizarConProveedores(<App />, '/explorar');

    await screen.findByRole('heading', { name: 'Reparación de fugas' });
    expect(screen.queryByText('4.8')).not.toBeInTheDocument();
    expect(screen.queryByText('(102)')).not.toBeInTheDocument();
  });

  it('avisa fuera del menú cuando el cierre de sesión falla', async () => {
    const persona = userEvent.setup();
    api.responder('GET /api/auth/sesion', { estado: 200, cuerpo: sesionDeEjemplo() });
    api.responder('GET /api/servicios', { estado: 200, cuerpo: [] });
    api.responder('DELETE /api/auth/sesion', {
      estado: 403,
      cuerpo: cuerpoDeError(
        403,
        'ACCESO_DENEGADO',
        'No se pudo validar la petición. Recarga la página e inténtalo otra vez.'
      ),
    });

    renderizarConProveedores(<App />, '/explorar');

    await persona.click(await screen.findByRole('button', { name: 'Cuenta de Erving Miranda' }));
    await persona.click(screen.getByRole('button', { name: 'Cerrar sesión' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudo validar la petición. Recarga la página e inténtalo otra vez.'
    );
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cuenta de Erving Miranda' })).toBeVisible();
  });
});
