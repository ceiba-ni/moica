import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation, useNavigate } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '../../../App';
import {
  catalogoDeCategoriasDeEjemplo,
  catalogoDeEjemplo,
  cuerpoDeError,
  detallePublicoDeServicioDeEjemplo,
  instalarApiFalsa,
  paginaDeBusquedaDeEjemplo,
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

/** El «Atrás» del navegador. */
function Atras() {
  const navegar = useNavigate();
  return <button onClick={() => navegar(-1)}>Atrás</button>;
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
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('muestra el estado de carga mientras llega el listado', () => {
    api.colgar('GET /api/servicios/busqueda');
    renderizarConProveedores(<App />, '/explorar');

    expect(screen.getByText('Buscando servicios…')).toBeVisible();
  });

  it('muestra el error y permite reintentar', async () => {
    const persona = userEvent.setup();
    api.responder('GET /api/servicios/busqueda', {
      estado: 500,
      cuerpo: cuerpoDeError(500, 'ERROR_INTERNO', 'Algo falló en Moica.'),
    });

    renderizarConProveedores(<App />, '/explorar');

    expect(await screen.findByRole('alert')).toHaveTextContent('Algo falló en Moica.');

    api.responder('GET /api/servicios/busqueda', {
      estado: 200,
      cuerpo: paginaDeBusquedaDeEjemplo(),
    });
    await persona.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByText(/Todavía no hay servicios publicados/)).toBeVisible();
  });

  it('un fallo recibe el foco si nadie lo tiene, y reintentar no lo pierde', async () => {
    const persona = userEvent.setup();
    const fallo = { estado: 503, cuerpo: cuerpoDeError(503, 'BUSQUEDA_DEMORADA', 'Tardó mucho.') };
    api.responder('GET /api/servicios/busqueda', fallo);
    renderizarConProveedores(<App />, '/explorar');

    expect(await screen.findByRole('alert')).toHaveFocus();
    await persona.tab();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toHaveFocus();

    // Mientras pregunta, el botón ya no está: el foco espera en lo que lo reemplaza.
    const soltar = api.demorar('GET /api/servicios/busqueda', fallo);
    await persona.keyboard('{Enter}');
    expect(await screen.findByText('Buscando servicios…')).toHaveFocus();
    soltar();
    expect(await screen.findByRole('alert')).toHaveFocus();

    api.responder('GET /api/servicios/busqueda', {
      estado: 200,
      cuerpo: paginaDeBusquedaDeEjemplo(),
    });
    await persona.click(screen.getByRole('button', { name: 'Reintentar' }));
    await screen.findByText(/Todavía no hay servicios publicados/);
    expect(screen.getByRole('heading', { name: 'Explorar servicios' })).toHaveFocus();
  });

  it('al recuperarse a media lista, el foco sigue en lo que se ve y no en el título', async () => {
    const persona = userEvent.setup();
    // En jsdom nada tiene medidas: el título quedó arriba y la barra tapa parte de la primera.
    const lugares: Record<string, [number, number]> = { Primera: [-10, 280], Segunda: [300, 590] };
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(30);
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element
    ) {
      const nombre = Object.keys(lugares).find((clave) => this.textContent?.includes(clave));
      const [arriba, abajo] =
        this.tagName === 'HEADER' && this.querySelector('form') !== null
          ? [0, 66]
          : this.tagName === 'A' && nombre !== undefined
            ? (lugares[nombre] ?? [0, 0])
            : [-5000, -4970];
      return new DOMRect(0, arriba, 300, abajo - arriba);
    });
    api.responder('GET /api/servicios/busqueda', { estado: 503, cuerpo: {} });
    renderizarConProveedores(<App />, '/explorar');
    expect(await screen.findByRole('alert')).toHaveFocus();
    api.responder('GET /api/servicios/busqueda', {
      estado: 200,
      cuerpo: paginaDeBusquedaDeEjemplo([
        servicioPublicoDeEjemplo({ idServicioPublicado: 1, nombre: 'Primera' }),
        servicioPublicoDeEjemplo({ idServicioPublicado: 2, nombre: 'Segunda' }),
      ]),
    });

    await persona.keyboard('{Tab}{Enter}');

    expect(await screen.findByRole('link', { name: /Segunda/ })).toHaveFocus();
  });

  it('un fallo no le quita el foco a quien está escribiendo', async () => {
    const persona = userEvent.setup();
    const soltar = api.demorar('GET /api/servicios/busqueda', { estado: 503, cuerpo: {} });
    renderizarConProveedores(<App />, '/explorar');
    await persona.click(screen.getByLabelText('Buscar servicios'));
    soltar();

    await screen.findByRole('alert');
    expect(screen.getByLabelText('Buscar servicios')).toHaveFocus();
  });

  it('si el texto no se admite dice por qué y lleva a editarlo, sin reintentar', async () => {
    const persona = userEvent.setup();
    const largo = 'a'.repeat(151);
    const motivo = 'La búsqueda es muy larga: usá hasta 150 caracteres.';
    api.responder(`GET /api/servicios/busqueda?texto=${largo}`, {
      estado: 400,
      cuerpo: cuerpoDeError(400, 'VALIDACION', 'Revisa los datos enviados.', [
        { campo: 'texto', mensaje: motivo },
      ]),
    });
    api.responder(`GET /api/servicios/busqueda?texto=${'a'.repeat(150)}`, {
      estado: 200,
      cuerpo: paginaDeBusquedaDeEjemplo([servicioPublicoDeEjemplo({ nombre: 'Encontrado' })]),
    });
    renderizarConProveedores(<App />, `/explorar?texto=${largo}`);

    expect(await screen.findByRole('alert')).toHaveTextContent(motivo);
    expect(screen.queryByText(/Revisa los datos enviados/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reintentar' })).not.toBeInTheDocument();

    await persona.click(screen.getByRole('button', { name: 'Editar la búsqueda' }));
    const campo = screen.getByLabelText('Buscar servicios');
    expect(campo).toHaveFocus();
    // Se conserva entero: nada se recorta sin avisar.
    expect(campo).toHaveValue(largo);
    expect(campo).toHaveAccessibleDescription(expect.stringContaining(motivo) as string);

    await persona.keyboard('{End}{Backspace}{Enter}');
    expect(await screen.findByRole('heading', { name: 'Encontrado' })).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('otro filtro que la API no admite tampoco ofrece reintentar', async () => {
    api.responder('GET /api/servicios/busqueda?idSubcategoria=abc', {
      estado: 400,
      cuerpo: cuerpoDeError(400, 'SOLICITUD_INVALIDA', 'No pudimos leer la solicitud.'),
    });
    renderizarConProveedores(<App />, '/explorar?idSubcategoria=abc');

    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos leer la solicitud.');
    expect(screen.queryByRole('button', { name: 'Reintentar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Editar la búsqueda' })).not.toBeInTheDocument();
  });

  it('muestra el vacío cuando no hay resultados', async () => {
    api.responder('GET /api/servicios/busqueda', {
      estado: 200,
      cuerpo: paginaDeBusquedaDeEjemplo(),
    });
    renderizarConProveedores(<App />, '/explorar');

    expect(await screen.findByText(/Todavía no hay servicios publicados/)).toBeVisible();
  });

  it('pulsar una etiqueta del detalle conserva los filtros de la búsqueda', async () => {
    const persona = userEvent.setup();
    const filtros = 'idCategoria=1&idMunicipio=3&precioMaximo=900';
    api.responder('GET /api/servicios/busqueda?idCategoria=1&idMunicipio=3&precioMaximo=900', {
      estado: 200,
      cuerpo: paginaDeBusquedaDeEjemplo([servicioPublicoDeEjemplo({ ...FIJO_POR_TRABAJO })]),
    });
    api.responder('GET /api/servicios/10', {
      estado: 200,
      cuerpo: detallePublicoDeServicioDeEjemplo({ etiquetas: ['Lenovo'] }),
    });
    api.responder(
      'GET /api/servicios/busqueda?idCategoria=1&idMunicipio=3&etiqueta=Lenovo&precioMaximo=900',
      {
        estado: 200,
        cuerpo: paginaDeBusquedaDeEjemplo([
          servicioPublicoDeEjemplo({ ...FIJO_POR_TRABAJO, etiquetaCoincidente: 'Lenovo' }),
        ]),
      }
    );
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
      api.responder(`GET /api/servicios/busqueda?${consulta}`, {
        estado: 200,
        cuerpo: paginaDeBusquedaDeEjemplo(),
      })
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
    api.responder('GET /api/servicios/busqueda?etiqueta=Lenovo', {
      estado: 200,
      cuerpo: paginaDeBusquedaDeEjemplo(),
    });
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
    api.responder('GET /api/servicios/busqueda', {
      estado: 200,
      cuerpo: paginaDeBusquedaDeEjemplo([
        servicioPublicoDeEjemplo(),
        servicioPublicoDeEjemplo({
          idServicioPublicado: 11,
          nombre: 'Instalación eléctrica',
          modalidadPrecio: 'FIJO',
          unidadPrecio: 'HORA',
          precioReferencia: 499.99,
          nombreSubcategoria: 'Electricidad',
        }),
      ]),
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

  it('el tope lo aplica la API y la pantalla avisa lo que deja fuera', async () => {
    const persona = userEvent.setup();
    api.responder('GET /api/servicios/busqueda?precioMaximo=500', {
      estado: 200,
      cuerpo: paginaDeBusquedaDeEjemplo(
        [servicioPublicoDeEjemplo({ ...FIJO_POR_TRABAJO, nombre: 'Total justo' })],
        { sinTotalComparable: 4 }
      ),
    });
    api.responder('GET /api/servicios/busqueda', {
      estado: 200,
      cuerpo: paginaDeBusquedaDeEjemplo([servicioPublicoDeEjemplo({ nombre: 'Sin importe' })]),
    });

    renderizarConProveedores(<App />, '/explorar?precioMaximo=500');

    expect(await screen.findByRole('heading', { name: 'Total justo' })).toBeVisible();
    expect(screen.getByText(/Fuera de la comparación: 4 servicios sin precio fijo/)).toBeVisible();

    await persona.click(screen.getByRole('button', { name: 'Quitar el tope' }));

    expect(await screen.findByRole('heading', { name: 'Sin importe' })).toBeVisible();
    expect(screen.queryByText(/Fuera de la comparación/)).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Explorar servicios' })).toHaveFocus();
  });

  describe('orden, bloques y páginas', () => {
    const conUbicacion = (
      <>
        <App />
        <Ubicacion />
      </>
    );
    const servicio = (
      idServicioPublicado: number,
      nombre: string,
      precio: Partial<PrecioPublicado> = {}
    ) => servicioPublicoDeEjemplo({ idServicioPublicado, nombre, ...precio });
    const responder = (consulta: string, pagina: ReturnType<typeof paginaDeBusquedaDeEjemplo>) =>
      api.responder(`GET /api/servicios/busqueda${consulta}`, { estado: 200, cuerpo: pagina });

    it('separa los que cumplen solo una parte y explica por qué están', async () => {
      responder(
        '?texto=mec%C3%A1nico+Toyota',
        paginaDeBusquedaDeEjemplo([servicio(1, 'Mecánica para Toyota')], {
          orden: 'RELEVANCIA',
          parciales: [servicio(2, 'Mecánica general'), servicio(3, 'Repuestos Toyota')],
        })
      );
      renderizarConProveedores(<App />, '/explorar?texto=mecánico+Toyota');

      const parciales = await screen.findByRole('region', {
        name: 'Otros resultados relacionados',
      });
      expect(
        within(parciales)
          .getAllByRole('heading', { level: 3 })
          .map((titulo) => titulo.textContent)
      ).toEqual(['Mecánica general', 'Repuestos Toyota']);
      expect(within(parciales).getByText(/Cumplen solo una parte/)).toBeVisible();
      expect(screen.getByRole('heading', { level: 2, name: 'Mecánica para Toyota' })).toBeVisible();
      expect(
        screen.getByText('1 servicio cumple todo lo que escribiste y 2 cumplen una parte.')
      ).toBeVisible();
    });

    it('si nadie cumple todo lo dice antes de mostrar los parciales', async () => {
      responder(
        '?texto=mec%C3%A1nico+Tesla',
        paginaDeBusquedaDeEjemplo([], { parciales: [servicio(2, 'Mecánica general')] })
      );
      renderizarConProveedores(<App />, '/explorar?texto=mecánico+Tesla');

      expect(
        await screen.findByText(
          'Ningún servicio cumple todo lo que escribiste. Hay 1 que cumple una parte.'
        )
      ).toBeVisible();
      expect(screen.getByRole('heading', { name: 'Mecánica general' })).toBeVisible();
    });

    it('sin texto no ofrece relevancia y empieza por lo más reciente', async () => {
      responder('', paginaDeBusquedaDeEjemplo());
      renderizarConProveedores(<App />, '/explorar?orden=RELEVANCIA');

      const orden = await screen.findByLabelText('Ordenar por');
      expect(orden).toHaveValue('RECIENTES');
      expect(within(orden).queryByRole('option', { name: 'Relevancia' })).not.toBeInTheDocument();
      expect(await screen.findByText(/Todavía no hay servicios publicados/)).toBeVisible();
    });

    it('cambiar el orden vuelve a la primera página y conserva la consulta', async () => {
      const persona = userEvent.setup();
      const dos = { totalCompletos: 40 };
      responder('?texto=fuga&pagina=2', paginaDeBusquedaDeEjemplo([servicio(1, 'A')], dos));
      responder(
        '?texto=fuga&orden=CALIFICACION',
        paginaDeBusquedaDeEjemplo([servicio(2, 'Mejor')], { ...dos, orden: 'CALIFICACION' })
      );
      renderizarConProveedores(conUbicacion, '/explorar?texto=fuga&pagina=2');
      await screen.findByRole('heading', { name: 'A' });

      await persona.selectOptions(screen.getByLabelText('Ordenar por'), 'CALIFICACION');

      expect(await screen.findByRole('heading', { name: 'Mejor' })).toBeVisible();
      expect(screen.getByTestId('ubicacion')).toHaveTextContent(
        /^\/explorar\?texto=fuga&orden=CALIFICACION$/
      );
      expect(screen.getByText(/También cuenta cuántas calificaciones/)).toBeVisible();

      // El habitual no se escribe: el enlace queda igual que antes de elegir.
      responder('?texto=fuga', paginaDeBusquedaDeEjemplo());
      await persona.selectOptions(screen.getByLabelText('Ordenar por'), 'RELEVANCIA');
      expect(screen.getByTestId('ubicacion')).toHaveTextContent(/^\/explorar\?texto=fuga$/);
    });

    it('por precio nombra cada grupo y no mezcla los que no se comparan', async () => {
      const fijo = { modalidadPrecio: 'FIJO', unidadPrecio: 'TRABAJO' } as const;
      const persona = { modalidadPrecio: 'FIJO', unidadPrecio: 'OTRA' } as const;
      responder(
        '?orden=PRECIO_ASC',
        paginaDeBusquedaDeEjemplo(
          [
            servicio(1, 'Fijo', { ...fijo, precioReferencia: 500 }),
            servicio(2, 'Mínimo', { ...fijo, modalidadPrecio: 'DESDE', precioReferencia: 100 }),
            servicio(3, 'Tarifa', { ...fijo, unidadPrecio: 'HORA', precioReferencia: 80 }),
            servicio(4, 'Una', {
              ...persona,
              unidadPersonalizada: 'persona',
              precioReferencia: 50,
            }),
            servicio(5, 'Otra', {
              ...persona,
              unidadPersonalizada: 'Persona',
              precioReferencia: 60,
            }),
            servicio(6, 'Referencia', { modalidadPrecio: 'REFERENCIA', precioReferencia: 10 }),
            servicio(7, 'Sin importe'),
          ],
          { orden: 'PRECIO_ASC' }
        )
      );
      renderizarConProveedores(<App />, '/explorar?orden=PRECIO_ASC');

      await screen.findByRole('heading', { name: 'Fijo' });
      const principal = screen.getByRole('main');
      expect(
        within(principal)
          .getAllByRole('heading', { level: 2 })
          .map((titulo) => titulo.textContent)
      ).toEqual([
        'Total fijo por trabajo',
        'Desde, por trabajo',
        'Por hora',
        'Por persona',
        'Importe de referencia',
        'A convenir',
      ]);
      expect(within(principal).getAllByRole('heading', { level: 3 })).toHaveLength(7);
    });

    it('las unidades propias que se leen distinto forman grupos distintos', async () => {
      const errores = vi.spyOn(console, 'error').mockImplementation(() => {});
      const por = (id: number, unidadPersonalizada: string) =>
        servicio(id, `Servicio ${id}`, {
          modalidadPrecio: 'FIJO',
          unidadPrecio: 'OTRA',
          unidadPersonalizada,
          precioReferencia: id * 10,
        });
      responder(
        '?orden=PRECIO_ASC',
        paginaDeBusquedaDeEjemplo(
          [
            por(1, '1-2 kg'),
            por(2, '1/2 kg'),
            por(3, '1/2  KG'),
            por(4, 'Sesión'),
            por(5, 'sesion'),
            por(6, 'caña'),
            por(7, 'cana'),
            // La API ya no la separa de las suyas; si llegara así, tampoco se pierde nada.
            por(8, '1-2 kg'),
          ],
          { orden: 'PRECIO_ASC' }
        )
      );
      renderizarConProveedores(<App />, '/explorar?orden=PRECIO_ASC');

      await screen.findByRole('heading', { name: 'Servicio 1' });
      expect(
        within(screen.getByRole('main'))
          .getAllByRole('heading', { level: 2 })
          .map((titulo) => titulo.textContent)
      ).toEqual(['Por 1-2 kg', 'Por 1/2 kg', 'Por Sesión', 'Por caña', 'Por cana', 'Por 1-2 kg']);
      // React avisa por aquí de las claves repetidas, que pierden o duplican tarjetas.
      expect(errores).not.toHaveBeenCalled();
      errores.mockRestore();
    });

    describe('al volver a una búsqueda anterior', () => {
      const conAtras = (
        <>
          <App />
          <Ubicacion />
          <Atras />
        </>
      );
      const LENOVO = '?idMunicipio=3&etiqueta=Lenovo&orden=CALIFICACION';

      /** Ve Lenovo, pasa a su relacionada y deja lista la vuelta. */
      async function irAHpDesdeLenovo() {
        const persona = userEvent.setup();
        responder(
          LENOVO,
          paginaDeBusquedaDeEjemplo([servicio(1, 'Soporte Lenovo')], {
            etiquetasRelacionadas: ['HP'],
          })
        );
        responder(
          '?idMunicipio=3&etiqueta=HP&orden=CALIFICACION',
          paginaDeBusquedaDeEjemplo([servicio(2, 'Soporte HP')])
        );
        renderizarConProveedores(conAtras, `/explorar${LENOVO}`);
        await persona.click(await screen.findByRole('link', { name: 'HP' }));
        await screen.findByRole('heading', { name: 'Soporte HP' });
        return persona;
      }

      function nadaDeAntes() {
        expect(screen.queryByRole('heading', { name: 'Soporte Lenovo' })).not.toBeInTheDocument();
        expect(screen.queryByRole('heading', { name: 'Soporte HP' })).not.toBeInTheDocument();
        expect(screen.queryByRole('link', { name: 'HP' })).not.toBeInTheDocument();
        expect(screen.queryByText('1 servicio')).not.toBeInTheDocument();
      }

      it('si falla no muestra lo que había visto, y reintentar conserva la búsqueda', async () => {
        const persona = await irAHpDesdeLenovo();
        api.responder(`GET /api/servicios/busqueda${LENOVO}`, { estado: 503, cuerpo: {} });

        await persona.click(screen.getByRole('button', { name: 'Atrás' }));

        expect(await screen.findByRole('alert')).toBeVisible();
        nadaDeAntes();
        expect(screen.getByTestId('ubicacion')).toHaveTextContent(`/explorar${LENOVO}`);
        expect(screen.getByLabelText('Ordenar por')).toHaveValue('CALIFICACION');

        const soltar = api.demorar(`GET /api/servicios/busqueda${LENOVO}`, {
          estado: 200,
          cuerpo: paginaDeBusquedaDeEjemplo([servicio(3, 'Lo que hay ahora')]),
        });
        await persona.click(screen.getByRole('button', { name: 'Reintentar' }));
        expect(await screen.findByText('Buscando servicios…')).toBeVisible();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
        soltar();
        expect(await screen.findByRole('heading', { name: 'Lo que hay ahora' })).toBeVisible();
        expect(screen.getByTestId('ubicacion')).toHaveTextContent(`/explorar${LENOVO}`);
      });

      it('mientras vuelve a preguntar tampoco lo muestra', async () => {
        const persona = await irAHpDesdeLenovo();
        const soltar = api.demorar(`GET /api/servicios/busqueda${LENOVO}`, {
          estado: 200,
          cuerpo: paginaDeBusquedaDeEjemplo(),
        });

        await persona.click(screen.getByRole('button', { name: 'Atrás' }));

        expect(await screen.findByText('Buscando servicios…')).toBeVisible();
        nadaDeAntes();
        soltar();
        expect(await screen.findByText(/No hay servicios con la etiqueta «Lenovo»/)).toBeVisible();
      });

      it('desde el detalle también pregunta de nuevo', async () => {
        const persona = userEvent.setup();
        responder('?texto=fuga', paginaDeBusquedaDeEjemplo([servicio(1, 'Ya retirado')]));
        api.responder('GET /api/servicios/1', {
          estado: 404,
          cuerpo: cuerpoDeError(404, 'RECURSO_NO_ENCONTRADO', 'No existe.'),
        });
        renderizarConProveedores(conAtras, '/explorar?texto=fuga');
        await persona.click(await screen.findByRole('link', { name: /Ya retirado/ }));
        await screen.findByRole('alert');
        api.responder('GET /api/servicios/busqueda?texto=fuga', { estado: 503, cuerpo: {} });

        await persona.click(screen.getByRole('button', { name: 'Atrás' }));

        expect(await screen.findByRole('button', { name: 'Reintentar' })).toBeVisible();
        expect(screen.queryByRole('heading', { name: 'Ya retirado' })).not.toBeInTheDocument();
        expect(screen.getByLabelText('Buscar servicios')).toHaveValue('fuga');
      });

      it('la petición que ya no interesa se cancela', async () => {
        const persona = userEvent.setup();
        api.colgar('GET /api/servicios/busqueda?orden=PRECIO_DESC');
        responder('?orden=CALIFICACION', paginaDeBusquedaDeEjemplo([servicio(2, 'Vigente')]));
        renderizarConProveedores(conAtras, '/explorar?orden=PRECIO_DESC');

        await persona.selectOptions(screen.getByLabelText('Ordenar por'), 'CALIFICACION');
        await screen.findByRole('heading', { name: 'Vigente' });

        const colgada = vi
          .mocked(fetch)
          .mock.calls.find(([ruta]) => String(ruta).endsWith('orden=PRECIO_DESC'));
        expect(colgada?.[1]?.signal?.aborted).toBe(true);
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      });
    });

    it('pasa de página en la dirección, lleva el foco al título y atrás vuelve', async () => {
      const persona = userEvent.setup();
      const total = { totalCompletos: 30 };
      responder('?texto=fuga', paginaDeBusquedaDeEjemplo([servicio(1, 'Primera')], total));
      responder(
        '?texto=fuga&pagina=2',
        paginaDeBusquedaDeEjemplo([servicio(2, 'Segunda')], { ...total, pagina: 2 })
      );
      renderizarConProveedores(conUbicacion, '/explorar?texto=fuga');

      await screen.findByText('Página 1 de 2');
      expect(screen.queryByRole('link', { name: 'Anterior' })).not.toBeInTheDocument();
      await persona.click(screen.getByRole('link', { name: 'Siguiente' }));

      expect(await screen.findByRole('heading', { name: 'Segunda' })).toBeVisible();
      expect(screen.getByRole('heading', { name: 'Explorar servicios' })).toHaveFocus();
      expect(screen.getByTestId('ubicacion')).toHaveTextContent('/explorar?texto=fuga&pagina=2');
      expect(screen.queryByRole('link', { name: 'Siguiente' })).not.toBeInTheDocument();

      await persona.click(screen.getByRole('link', { name: 'Anterior' }));
      expect(await screen.findByRole('heading', { name: 'Primera' })).toBeVisible();
      expect(screen.getByTestId('ubicacion')).toHaveTextContent(/^\/explorar\?texto=fuga$/);
    });

    it('una página que ya no existe ofrece volver a la primera', async () => {
      const persona = userEvent.setup();
      responder('?pagina=9', paginaDeBusquedaDeEjemplo([], { totalCompletos: 3, pagina: 9 }));
      responder('', paginaDeBusquedaDeEjemplo([servicio(1, 'Primera')]));
      renderizarConProveedores(<App />, '/explorar?pagina=9');

      await screen.findByText(/Esta página ya no tiene resultados/);
      await persona.click(screen.getByRole('link', { name: 'Ir a la primera' }));
      expect(await screen.findByRole('heading', { name: 'Primera' })).toBeVisible();
    });

    it('una etiqueta relacionada reemplaza la activa, conserva lo demás y vuelve al inicio', async () => {
      const persona = userEvent.setup();
      responder(
        '?idMunicipio=3&etiqueta=Bodas&orden=CALIFICACION&pagina=2',
        paginaDeBusquedaDeEjemplo([servicio(1, 'Fotos de boda')], {
          totalCompletos: 30,
          pagina: 2,
          etiquetasRelacionadas: ['Quinceaños'],
        })
      );
      responder(
        '?idMunicipio=3&etiqueta=Quincea%C3%B1os&orden=CALIFICACION',
        paginaDeBusquedaDeEjemplo([servicio(2, 'Fotos de quince')])
      );
      renderizarConProveedores(
        conUbicacion,
        '/explorar?idMunicipio=3&etiqueta=Bodas&orden=CALIFICACION&pagina=2'
      );

      const relacionadas = await screen.findByRole('navigation', {
        name: 'Etiquetas relacionadas',
      });
      await persona.click(within(relacionadas).getByRole('link', { name: 'Quinceaños' }));

      expect(await screen.findByRole('heading', { name: 'Fotos de quince' })).toBeVisible();
      expect(screen.getByRole('button', { name: 'Quitar etiqueta: Quinceaños' })).toBeVisible();
      expect(screen.getByRole('heading', { name: 'Explorar servicios' })).toHaveFocus();
      expect(screen.getByTestId('ubicacion')).toHaveTextContent(
        '/explorar?idMunicipio=3&etiqueta=Quincea%C3%B1os&orden=CALIFICACION'
      );
      expect(
        screen.queryByRole('navigation', { name: 'Etiquetas relacionadas' })
      ).not.toBeInTheDocument();
    });

    it('una respuesta que llega tarde no reemplaza a la búsqueda vigente', async () => {
      const persona = userEvent.setup();
      const soltar = api.demorar('GET /api/servicios/busqueda?orden=PRECIO_DESC', {
        estado: 200,
        cuerpo: paginaDeBusquedaDeEjemplo([servicio(1, 'Tardía')]),
      });
      responder('?orden=CALIFICACION', paginaDeBusquedaDeEjemplo([servicio(2, 'Vigente')]));
      renderizarConProveedores(<App />, '/explorar?orden=PRECIO_DESC');

      await persona.selectOptions(screen.getByLabelText('Ordenar por'), 'CALIFICACION');
      expect(await screen.findByRole('heading', { name: 'Vigente' })).toBeVisible();
      soltar();
      await new Promise((resolver) => setTimeout(resolver, 20));

      expect(screen.getByRole('heading', { name: 'Vigente' })).toBeVisible();
      expect(screen.queryByRole('heading', { name: 'Tardía' })).not.toBeInTheDocument();
    });
  });

  it.each([
    ['300', '300', 'C$300'],
    ['0.01', '0.01', 'C$0.01'],
    ['499.90', '499.9', 'C$499.90'],
    ['0500', '500', 'C$500'],
    ['9999999999.99', '9999999999.99', 'C$9,999,999,999.99'],
  ])('un enlace con precioMaximo=%s aplica lo que muestra', async (enlace, valor, texto) => {
    const importe = Number(enlace);
    api.responder(`GET /api/servicios/busqueda?precioMaximo=${valor}`, {
      estado: 200,
      cuerpo: paginaDeBusquedaDeEjemplo([
        servicioPublicoDeEjemplo({
          ...precioDeEjemplo({
            modalidadPrecio: 'FIJO',
            unidadPrecio: 'TRABAJO',
            precioReferencia: importe,
          }),
          nombre: 'Justo en el tope',
        }),
      ]),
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
      api.responder('GET /api/servicios/busqueda?texto=pared&idMunicipio=1', {
        estado: 200,
        cuerpo: paginaDeBusquedaDeEjemplo([servicioPublicoDeEjemplo({ nombre: 'Sin importe' })]),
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
    api.responder('GET /api/servicios/busqueda?texto=fuga', {
      estado: 200,
      cuerpo: paginaDeBusquedaDeEjemplo(),
    });
    renderizarConProveedores(<App />, '/explorar?texto=fuga');

    expect(await screen.findByLabelText('Buscar servicios')).toHaveValue('fuga');
    expect(api.ultima('GET /api/servicios/busqueda?texto=fuga')).toBeDefined();
  });

  it('limpia la dirección al quitar filtros', async () => {
    const persona = userEvent.setup();
    api.responder('GET /api/servicios/busqueda?texto=fuga', {
      estado: 200,
      cuerpo: paginaDeBusquedaDeEjemplo(),
    });
    api.responder('GET /api/servicios/busqueda', {
      estado: 200,
      cuerpo: paginaDeBusquedaDeEjemplo(),
    });
    renderizarConProveedores(<App />, '/explorar?texto=fuga');
    expect(await screen.findByLabelText('Buscar servicios')).toHaveValue('fuga');

    await persona.click(screen.getByRole('button', { name: 'Quitar filtros' }));

    expect(screen.getByLabelText('Buscar servicios')).toHaveValue('');
    expect(api.ultima('GET /api/servicios/busqueda')).toBeDefined();
  });

  it('combina texto, categoría y municipio al buscar', async () => {
    const persona = userEvent.setup();
    api.responder('GET /api/servicios/busqueda', {
      estado: 200,
      cuerpo: paginaDeBusquedaDeEjemplo(),
    });
    api.responder('GET /api/servicios/busqueda?texto=fuga&idCategoria=1&idMunicipio=3', {
      estado: 200,
      cuerpo: paginaDeBusquedaDeEjemplo([servicioPublicoDeEjemplo()]),
    });

    renderizarConProveedores(<App />, '/explorar');
    await screen.findByText(/Todavía no hay servicios publicados/);

    await persona.type(screen.getByLabelText('Buscar servicios'), 'fuga');
    await persona.click(screen.getByRole('button', { name: 'Hogar y mantenimiento' }));
    await persona.selectOptions(screen.getByLabelText('Ubicación'), '3');
    await persona.click(screen.getByRole('button', { name: 'Buscar' }));

    expect(await screen.findByRole('heading', { name: 'Reparación de fugas' })).toBeVisible();
    expect(
      api.ultima('GET /api/servicios/busqueda?texto=fuga&idCategoria=1&idMunicipio=3')
    ).toBeDefined();
  });

  it('filtra por una subcategoría de la categoría elegida', async () => {
    const persona = userEvent.setup();
    api.responder('GET /api/servicios/busqueda', {
      estado: 200,
      cuerpo: paginaDeBusquedaDeEjemplo(),
    });
    api.responder('GET /api/servicios/busqueda?idCategoria=1', {
      estado: 200,
      cuerpo: paginaDeBusquedaDeEjemplo(),
    });
    api.responder('GET /api/servicios/busqueda?idCategoria=1&idSubcategoria=1', {
      estado: 200,
      cuerpo: paginaDeBusquedaDeEjemplo([servicioPublicoDeEjemplo()]),
    });
    renderizarConProveedores(<App />, '/explorar');
    expect(screen.queryByLabelText('Subcategoría')).not.toBeInTheDocument();

    await persona.click(await screen.findByRole('button', { name: 'Hogar y mantenimiento' }));
    await persona.selectOptions(screen.getByLabelText('Subcategoría'), '1');

    expect(await screen.findByRole('heading', { name: 'Reparación de fugas' })).toBeVisible();
  });

  it('dice qué subcategoría filtra aunque sea de otra categoría, y permite cambiarla', async () => {
    const persona = userEvent.setup();
    const combinada = '?idCategoria=2&idSubcategoria=1';
    // Categoría secundaria y subcategoría de la principal: la API las combina (#114).
    for (const consulta of [combinada, '?idCategoria=2&idSubcategoria=4', '?idCategoria=2']) {
      api.responder(`GET /api/servicios/busqueda${consulta}`, {
        estado: 200,
        cuerpo: paginaDeBusquedaDeEjemplo([servicioPublicoDeEjemplo()]),
      });
    }
    renderizarConProveedores(
      <>
        <App />
        <Ubicacion />
      </>,
      `/explorar${combinada}`
    );

    const selector = await screen.findByLabelText('Subcategoría');
    expect(selector).toHaveDisplayValue('Plomería (Hogar y mantenimiento)');
    expect(screen.getByTestId('ubicacion')).toHaveTextContent(`/explorar${combinada}`);

    await persona.selectOptions(selector, 'Maquillaje');
    expect(screen.getByTestId('ubicacion')).toHaveTextContent(
      '/explorar?idCategoria=2&idSubcategoria=4'
    );
    // Ya no filtra, así que deja de ofrecerse entre las de Belleza.
    expect(within(selector).queryByRole('option', { name: /Plomería/ })).not.toBeInTheDocument();

    await persona.selectOptions(selector, 'Todas');
    expect(screen.getByTestId('ubicacion')).toHaveTextContent(/\/explorar\?idCategoria=2$/);
  });

  it.each([
    ['1', 'Plomería (Hogar y mantenimiento)'],
    ['999', 'Una que ya no existe'],
  ])('una subcategoría sin categoría (%s) también se ve y se quita', async (id, nombre) => {
    const persona = userEvent.setup();
    for (const consulta of [`?idSubcategoria=${id}`, '']) {
      api.responder(`GET /api/servicios/busqueda${consulta}`, {
        estado: 200,
        cuerpo: paginaDeBusquedaDeEjemplo(),
      });
    }
    renderizarConProveedores(
      <>
        <App />
        <Ubicacion />
      </>,
      `/explorar?idSubcategoria=${id}`
    );

    await screen.findByRole('option', { name: nombre });
    const selector = screen.getByLabelText('Subcategoría');
    expect(selector).toHaveDisplayValue(nombre);

    await persona.selectOptions(selector, 'Todas');
    expect(screen.getByTestId('ubicacion')).toHaveTextContent(/^\/explorar$/);
    expect(screen.queryByLabelText('Subcategoría')).not.toBeInTheDocument();
  });

  it('lista solo las categorías del catálogo, sin lista de respaldo', async () => {
    api.responder('GET /api/servicios/busqueda', {
      estado: 200,
      cuerpo: paginaDeBusquedaDeEjemplo(),
    });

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
    api.responder('GET /api/servicios/busqueda', {
      estado: 200,
      cuerpo: paginaDeBusquedaDeEjemplo(),
    });

    renderizarConProveedores(<App />, '/explorar');

    expect(await screen.findByText(/No pudimos cargar las categorías/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Hogar' })).not.toBeInTheDocument();
  });

  it('abre el detalle con la advertencia de la insignia', async () => {
    const persona = userEvent.setup();
    api.responder('GET /api/servicios/busqueda', {
      estado: 200,
      cuerpo: paginaDeBusquedaDeEjemplo([servicioPublicoDeEjemplo()]),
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
    api.responder('GET /api/servicios/busqueda', {
      estado: 200,
      cuerpo: paginaDeBusquedaDeEjemplo([servicioPublicoDeEjemplo()]),
    });

    renderizarConProveedores(<App />, '/explorar');

    expect(await screen.findByRole('heading', { name: 'Reparación de fugas' })).toBeVisible();
    expect(screen.getByLabelText('Calificación 4.3 de 5, 3 calificaciones')).toBeVisible();
    expect(screen.getByText('4.3')).toBeVisible();
    expect(screen.getByText('(3)')).toBeVisible();
  });

  it('una tarjeta sin calificaciones lo dice y no inventa un cero', async () => {
    api.responder('GET /api/servicios/busqueda', {
      estado: 200,
      cuerpo: paginaDeBusquedaDeEjemplo([
        servicioPublicoDeEjemplo({
          nombre: 'Cambio de tomacorrientes',
          reputacionPrestador: reputacionVaciaDeEjemplo(),
        }),
      ]),
    });

    renderizarConProveedores(<App />, '/explorar');

    expect(await screen.findByRole('heading', { name: 'Cambio de tomacorrientes' })).toBeVisible();
    expect(screen.getByLabelText('Sin calificaciones todavía')).toBeVisible();
    expect(screen.getByText('Sin calificaciones')).toBeVisible();
    expect(screen.queryByText('0.0')).not.toBeInTheDocument();
  });

  it('dos servicios del mismo prestador comparten la misma reputación', async () => {
    api.responder('GET /api/servicios/busqueda', {
      estado: 200,
      cuerpo: paginaDeBusquedaDeEjemplo([
        servicioPublicoDeEjemplo(),
        servicioPublicoDeEjemplo({ idServicioPublicado: 11, nombre: 'Destape de drenajes' }),
      ]),
    });

    renderizarConProveedores(<App />, '/explorar');

    expect(await screen.findByRole('heading', { name: 'Destape de drenajes' })).toBeVisible();
    expect(screen.getAllByLabelText('Calificación 4.3 de 5, 3 calificaciones')).toHaveLength(2);
  });

  it('no queda ninguna cifra ficticia de la maqueta anterior', async () => {
    api.responder('GET /api/servicios/busqueda', {
      estado: 200,
      cuerpo: paginaDeBusquedaDeEjemplo([servicioPublicoDeEjemplo()]),
    });

    renderizarConProveedores(<App />, '/explorar');

    await screen.findByRole('heading', { name: 'Reparación de fugas' });
    expect(screen.queryByText('4.8')).not.toBeInTheDocument();
    expect(screen.queryByText('(102)')).not.toBeInTheDocument();
  });

  it('avisa fuera del menú cuando el cierre de sesión falla', async () => {
    const persona = userEvent.setup();
    api.responder('GET /api/auth/sesion', { estado: 200, cuerpo: sesionDeEjemplo() });
    api.responder('GET /api/servicios/busqueda', {
      estado: 200,
      cuerpo: paginaDeBusquedaDeEjemplo(),
    });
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
