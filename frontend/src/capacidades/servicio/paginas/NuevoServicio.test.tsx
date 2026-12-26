import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '../../../App';
import {
  catalogoDeCategoriasDeEjemplo,
  cuerpoDeError,
  instalarApiFalsa,
  sesionDeEjemplo,
  servicioPropioDeEjemplo,
  type ApiFalsa,
} from '../../../pruebas/apiFalsa';
import { renderizarConProveedores } from '../../../pruebas/utilidades';

const RUTA_NUEVO = '/prestador/servicios/nuevo';

describe('Asistente de nuevo servicio', () => {
  let api: ApiFalsa;

  beforeEach(() => {
    api = instalarApiFalsa();
    document.cookie = 'XSRF-TOKEN=token-de-prueba';
    api.responder('GET /api/auth/sesion', { estado: 200, cuerpo: sesionDeEjemplo() });
    api.responder('GET /api/catalogos/categorias', {
      estado: 200,
      cuerpo: catalogoDeCategoriasDeEjemplo(),
    });
    api.responder('GET /api/prestador/servicios', { estado: 200, cuerpo: [] });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('muestra el indicador con Información como paso actual', async () => {
    renderizarConProveedores(<App />, RUTA_NUEVO);

    expect(await screen.findByRole('heading', { name: 'Publicar un servicio' })).toBeVisible();
    const pasos = screen.getByRole('list', { name: 'Pasos de publicación' });
    expect(pasos).toHaveTextContent('Información');
    expect(pasos).toHaveTextContent('Detalles');
    expect(pasos).toHaveTextContent('Precio');
    expect(pasos).toHaveTextContent('Publicar');
    expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent('Información');
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Siguiente' })).toBeVisible();
  });

  it('no avanza ni publica si el paso de información está incompleto', async () => {
    const persona = userEvent.setup();
    renderizarConProveedores(<App />, RUTA_NUEVO);

    await persona.click(await screen.findByRole('button', { name: 'Siguiente' }));

    expect(await screen.findByText('Escribe el nombre del servicio.')).toBeVisible();
    expect(screen.getByText('Elige una categoría.')).toBeVisible();
    expect(screen.getByText('Elige una subcategoría.')).toBeVisible();
    expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent('Información');
    expect(screen.queryByLabelText('Descripción')).not.toBeInTheDocument();
    expect(api.ultima('POST /api/prestador/servicios')).toBeUndefined();
  });

  it('vuelve al listado al cancelar desde el primer paso', async () => {
    const persona = userEvent.setup();
    renderizarConProveedores(<App />, RUTA_NUEVO);

    await persona.click(await screen.findByRole('button', { name: 'Cancelar' }));

    expect(await screen.findByRole('heading', { name: 'Mis servicios' })).toBeVisible();
  });

  it('exige una descripción antes de dejar el paso de detalles', async () => {
    const persona = userEvent.setup();
    renderizarConProveedores(<App />, RUTA_NUEVO);

    await completarInformacion(persona);
    await persona.click(screen.getByRole('button', { name: 'Siguiente' }));

    expect(await screen.findByLabelText('Descripción')).toBeVisible();
    expect(screen.getByText('Subir fotos')).toBeVisible();
    expect(screen.getByText(/Arrastra tus imágenes aquí o haz clic para buscarlas/i)).toBeVisible();
    expect(screen.getByText('0/3000')).toBeVisible();

    await persona.click(screen.getByRole('button', { name: 'Siguiente' }));

    expect(await screen.findByText('Describe el servicio.')).toBeVisible();
    expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent('Detalles');
    expect(api.ultima('POST /api/prestador/servicios')).toBeUndefined();
  });

  it('la zona de fotos tiene una sola parada de teclado y visible', async () => {
    const persona = userEvent.setup();
    renderizarConProveedores(<App />, RUTA_NUEVO);

    await completarInformacion(persona);
    await persona.click(screen.getByRole('button', { name: 'Siguiente' }));
    await persona.click(await screen.findByLabelText('Descripción'));
    await persona.tab();

    const explorar = screen.getByRole('button', { name: 'Explorar archivos' });
    expect(explorar).toHaveFocus();
    expect(screen.queryByRole('button', { name: /Subir fotos/ })).not.toBeInTheDocument();

    await persona.tab();
    expect(explorar.parentElement).not.toContainElement(document.activeElement as HTMLElement);
  });

  it('permite adjuntar fotos en el paso de detalles y las sube al publicar', async () => {
    const persona = userEvent.setup();
    const creado = servicioPropioDeEjemplo();
    api.responder('POST /api/prestador/servicios', { estado: 201, cuerpo: creado });
    api.responder('POST /api/prestador/servicios/10/imagenes', {
      estado: 201,
      cuerpo: {
        idImagenServicioPublicado: 101,
        urlImagen: 'https://ejemplo.com/foto.jpg',
        textoAlternativo: null,
        orden: 1,
      },
    });
    api.responder('GET /api/prestador/servicios/10', { estado: 200, cuerpo: creado });

    renderizarConProveedores(<App />, RUTA_NUEVO);

    await completarInformacion(persona);
    await persona.click(screen.getByRole('button', { name: 'Siguiente' }));
    await persona.type(
      await screen.findByLabelText('Descripción'),
      'Reparo tuberías y fugas en el hogar.'
    );

    const archivo = new File(['contenido-imagen'], 'foto-tuberias.jpg', { type: 'image/jpeg' });
    const entradaArchivo = screen.getByLabelText(/Fotos del servicio/i);
    await persona.upload(entradaArchivo, archivo);

    expect(await screen.findByText('1 foto seleccionada')).toBeVisible();
    expect(screen.getByText('foto-tuberias.jpg')).toBeVisible();

    await persona.click(screen.getByRole('button', { name: 'Siguiente' }));
    await persona.click(await screen.findByRole('radio', { name: /A convenir/ }));
    await persona.click(screen.getByRole('button', { name: 'Siguiente' }));

    expect(await screen.findByText('1 foto lista para subir')).toBeVisible();
    await persona.click(screen.getByRole('button', { name: 'Publicar servicio' }));

    await waitFor(() => {
      expect(api.ultima('POST /api/prestador/servicios/10/imagenes')).toBeDefined();
    });

    expect(await screen.findByText('¡Fotos subidas y servicio listo!')).toBeVisible();
    await persona.click(screen.getByRole('button', { name: 'Administrar servicio' }));

    expect(await screen.findByRole('heading', { name: 'Reparación de fugas' })).toBeVisible();
    expect(
      screen.getByRole('switch', { name: 'Publicación de Reparación de fugas' })
    ).toBeVisible();
  });

  it('avisa de las fotos que no se guardaron en lugar de darlas por subidas', async () => {
    const persona = userEvent.setup();
    api.responder('POST /api/prestador/servicios', {
      estado: 201,
      cuerpo: servicioPropioDeEjemplo(),
    });
    api.responder('POST /api/prestador/servicios/10/imagenes', {
      estado: 400,
      cuerpo: cuerpoDeError(
        400,
        'VALIDACION',
        'El contenido del archivo no corresponde con una imagen JPEG, PNG o WebP.'
      ),
    });

    renderizarConProveedores(<App />, RUTA_NUEVO);

    await completarInformacion(persona);
    await persona.click(screen.getByRole('button', { name: 'Siguiente' }));
    await persona.type(
      await screen.findByLabelText('Descripción'),
      'Reparo tuberías y fugas en el hogar.'
    );
    await persona.upload(
      screen.getByLabelText(/Fotos del servicio/i),
      new File(['no-es-imagen'], 'foto.jpg', { type: 'image/jpeg' })
    );
    await persona.click(screen.getByRole('button', { name: 'Siguiente' }));
    await persona.click(await screen.findByRole('radio', { name: /A convenir/ }));
    await persona.click(screen.getByRole('button', { name: 'Siguiente' }));
    await persona.click(await screen.findByRole('button', { name: 'Publicar servicio' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Una foto no se pudo guardar: puedes subirla desde la edición del servicio.'
    );
    expect(screen.getByText('¡Servicio listo para publicarse!')).toBeVisible();
    expect(screen.queryByText('¡Fotos subidas y servicio listo!')).not.toBeInTheDocument();
  });

  it('no asume una modalidad: exige elegirla antes de seguir', async () => {
    const persona = userEvent.setup();
    renderizarConProveedores(<App />, RUTA_NUEVO);
    await llegarAlPrecio(persona);

    await persona.click(screen.getByRole('button', { name: 'Siguiente' }));

    expect(await screen.findByText('Elegí cómo cobrás este servicio.')).toBeVisible();
    expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent('Precio');

    await persona.click(screen.getByRole('radio', { name: /A convenir/ }));
    expect(screen.queryByLabelText('Importe en córdobas')).not.toBeInTheDocument();
    await persona.click(screen.getByRole('button', { name: 'Siguiente' }));

    expect(await screen.findByRole('heading', { name: 'Revisión y confirmación' })).toBeVisible();
    expect(screen.getByText('A convenir')).toBeVisible();
    expect(screen.getByText('Reparación de fugas')).toBeVisible();
    expect(screen.getByText('Hogar y mantenimiento · Plomería')).toBeVisible();
    expect(screen.getByText('Reparo tuberías.')).toBeVisible();
  });

  it('pide importe y unidad junto a su campo, y muestra cómo se va a leer', async () => {
    const persona = userEvent.setup();
    renderizarConProveedores(<App />, RUTA_NUEVO);
    await llegarAlPrecio(persona);

    await persona.click(screen.getByRole('radio', { name: /Desde/ }));
    await persona.click(screen.getByRole('button', { name: 'Siguiente' }));

    expect(await screen.findByText('Escribí el importe en córdobas.')).toBeVisible();
    expect(screen.getByLabelText('Importe mínimo en córdobas')).toBeInvalid();
    expect(screen.getByText('Elegí por qué unidad cobrás.')).toBeVisible();
    expect(screen.getByLabelText('Unidad')).toBeInvalid();

    await persona.type(screen.getByLabelText('Importe mínimo en córdobas'), '900');
    await persona.selectOptions(screen.getByLabelText('Unidad'), 'OTRA');
    await persona.type(screen.getByLabelText('Nombre de la unidad'), 'persona');
    expect(screen.getByText('Desde C$900 por persona', { ignore: 'strong' })).toBeVisible();
    expect(screen.getByText(/Precio no negociable$/)).toBeVisible();

    await persona.click(screen.getByRole('checkbox', { name: /negociable/ }));
    expect(screen.getByText(/Precio negociable$/)).toBeVisible();
  });

  it('«Otra» con el nombre de una unidad de la lista no avanza ni se previsualiza', async () => {
    const persona = userEvent.setup();
    renderizarConProveedores(<App />, RUTA_NUEVO);
    await llegarAlPrecio(persona);

    await persona.click(screen.getByRole('radio', { name: /Precio fijo/ }));
    await persona.type(screen.getByLabelText('Importe en córdobas'), '499.99');
    await persona.selectOptions(screen.getByLabelText('Unidad'), 'OTRA');
    await persona.type(screen.getByLabelText('Nombre de la unidad'), 'Trabajo');
    expect(screen.queryByText(/C\$499\.99 por/)).not.toBeInTheDocument();
    await persona.click(screen.getByRole('button', { name: 'Siguiente' }));

    expect(await screen.findByText('Esa unidad ya está en la lista: elegila ahí.')).toBeVisible();
    expect(screen.getByLabelText('Nombre de la unidad')).toBeInvalid();
    expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent('Precio');
  });

  it('borra el nombre de la unidad y el importe cuando dejan de aplicar', async () => {
    const persona = userEvent.setup();
    renderizarConProveedores(<App />, RUTA_NUEVO);
    await llegarAlPrecio(persona);

    await persona.click(screen.getByRole('radio', { name: /Precio fijo/ }));
    await persona.type(screen.getByLabelText('Importe en córdobas'), '900');
    await persona.selectOptions(screen.getByLabelText('Unidad'), 'OTRA');
    await persona.type(screen.getByLabelText('Nombre de la unidad'), 'persona');
    await persona.selectOptions(screen.getByLabelText('Unidad'), 'HORA');
    expect(screen.queryByLabelText('Nombre de la unidad')).not.toBeInTheDocument();
    await persona.selectOptions(screen.getByLabelText('Unidad'), 'OTRA');
    expect(screen.getByLabelText('Nombre de la unidad')).toHaveValue('');

    await persona.click(screen.getByRole('radio', { name: /A convenir/ }));
    await persona.click(screen.getByRole('radio', { name: /Precio fijo/ }));
    expect(screen.getByLabelText('Importe en córdobas')).toHaveValue(null);
    expect(screen.getByLabelText('Unidad')).toHaveValue('');
  });

  it('crea un servicio inactivo con su precio completo', async () => {
    const persona = userEvent.setup();
    const creado = servicioPropioDeEjemplo();
    api.responder('POST /api/prestador/servicios', { estado: 201, cuerpo: creado });
    api.responder('GET /api/prestador/servicios/10', { estado: 200, cuerpo: creado });

    renderizarConProveedores(<App />, RUTA_NUEVO);

    await completarInformacion(persona);
    await persona.click(screen.getByRole('button', { name: 'Siguiente' }));
    await persona.type(
      await screen.findByLabelText('Descripción'),
      'Reparo tuberías y fugas en el hogar.'
    );
    expect(screen.getByText('36/3000')).toBeVisible();
    await persona.click(screen.getByRole('button', { name: 'Siguiente' }));
    await persona.click(await screen.findByRole('radio', { name: /Desde/ }));
    await persona.type(screen.getByLabelText('Importe mínimo en córdobas'), '499.99');
    await persona.selectOptions(screen.getByLabelText('Unidad'), 'HORA');
    await persona.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(await screen.findByText('Desde C$499.99 por hora')).toBeVisible();
    await persona.click(await screen.findByRole('button', { name: 'Publicar servicio' }));

    await waitFor(() => {
      expect(api.ultima('POST /api/prestador/servicios')?.cuerpo).toEqual({
        nombre: 'Reparación de fugas',
        descripcion: 'Reparo tuberías y fugas en el hogar.',
        idSubcategoriaServicio: 1,
        idCategoriaSecundaria: null,
        precioReferencia: 499.99,
        moneda: 'NIO',
        modalidadPrecio: 'DESDE',
        unidadPrecio: 'HORA',
        unidadPersonalizada: null,
        precioNegociable: false,
      });
    });

    expect(await screen.findByText('¡Servicio listo para publicarse!')).toBeVisible();
    await persona.click(screen.getByRole('button', { name: 'Administrar servicio' }));

    expect(await screen.findByRole('heading', { name: 'Reparación de fugas' })).toBeVisible();
    expect(
      screen.getByRole('switch', { name: 'Publicación de Reparación de fugas' })
    ).toBeVisible();
  });

  it('ofrece una secundaria distinta de la principal y la retira si pasa a ser principal', async () => {
    const persona = userEvent.setup();
    renderizarConProveedores(<App />, RUTA_NUEVO);
    await completarInformacion(persona);
    const secundaria = screen.getByLabelText('Categoría secundaria (opcional)');

    expect(
      within(secundaria).queryByRole('option', { name: 'Hogar y mantenimiento' })
    ).not.toBeInTheDocument();
    await persona.selectOptions(secundaria, '2');
    await persona.selectOptions(screen.getByLabelText('Categoría'), '2');

    expect(secundaria).toHaveValue('');
    expect(screen.getByLabelText('Subcategoría')).toHaveValue('');
  });

  it('conserva los datos al volver atrás y no publica hasta el último paso', async () => {
    const persona = userEvent.setup();
    renderizarConProveedores(<App />, RUTA_NUEVO);

    await completarInformacion(persona);
    await persona.click(screen.getByRole('button', { name: 'Siguiente' }));
    await persona.type(await screen.findByLabelText('Descripción'), 'Reparo tuberías.');
    await persona.click(screen.getByRole('button', { name: 'Atrás' }));

    expect(await screen.findByLabelText('Título del servicio')).toHaveValue('Reparación de fugas');
    expect(screen.getByLabelText('Categoría')).toHaveValue('1');
    expect(screen.getByLabelText('Subcategoría')).toHaveValue('1');
    expect(api.ultima('POST /api/prestador/servicios')).toBeUndefined();
  });
});

async function completarInformacion(persona: ReturnType<typeof userEvent.setup>) {
  await persona.type(await screen.findByLabelText('Título del servicio'), 'Reparación de fugas');
  const categoria = screen.getByLabelText('Categoría');
  await waitFor(() => {
    expect(categoria).toBeEnabled();
  });
  await persona.selectOptions(categoria, '1');
  await persona.selectOptions(screen.getByLabelText('Subcategoría'), '1');
}

async function llegarAlPrecio(persona: ReturnType<typeof userEvent.setup>) {
  await completarInformacion(persona);
  await persona.click(screen.getByRole('button', { name: 'Siguiente' }));
  await persona.type(await screen.findByLabelText('Descripción'), 'Reparo tuberías.');
  await persona.click(screen.getByRole('button', { name: 'Siguiente' }));
  await screen.findByRole('group', { name: '¿Cómo cobrás este servicio?' });
}
