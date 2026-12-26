import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '../../../App';
import {
  catalogoDeCategoriasDeEjemplo,
  cuerpoDeError,
  instalarApiFalsa,
  servicioPropioDeEjemplo,
  sesionDeEjemplo,
  type ApiFalsa,
} from '../../../pruebas/apiFalsa';
import { renderizarConProveedores } from '../../../pruebas/utilidades';

const CATALOGO = 'GET /api/catalogos/categorias';
const AVISO = /No pudimos cargar las categorías/;

describe('Clasificación comprobable y foco al publicar o editar', () => {
  let api: ApiFalsa;

  const catalogoCaido = () =>
    api.responder(CATALOGO, { estado: 503, cuerpo: cuerpoDeError(503, 'NO_DISPONIBLE', 'Caído') });
  const catalogoSano = () =>
    api.responder(CATALOGO, { estado: 200, cuerpo: catalogoDeCategoriasDeEjemplo() });

  beforeEach(() => {
    api = instalarApiFalsa();
    document.cookie = 'XSRF-TOKEN=token-de-prueba';
    api.responder('GET /api/auth/sesion', { estado: 200, cuerpo: sesionDeEjemplo() });
    catalogoSano();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('alta: explica el fallo, conserva el borrador y se recupera con el teclado', async () => {
    const persona = userEvent.setup();
    catalogoCaido();
    renderizarConProveedores(<App />, '/prestador/servicios/nuevo');

    expect(await screen.findByText(AVISO)).toBeVisible();
    expect(screen.getByLabelText('Categoría')).toBeDisabled();
    expect(screen.getByLabelText('Subcategoría')).toBeDisabled();
    expect(screen.getByLabelText('Categoría secundaria (opcional)')).toBeDisabled();
    await persona.type(screen.getByLabelText('Título del servicio'), 'Borrador');
    await persona.click(screen.getByRole('button', { name: 'Siguiente' }));
    const reintentar = screen.getByRole('button', { name: 'Reintentar' });
    expect(reintentar).toHaveFocus();
    expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent('Información');

    catalogoSano();
    await persona.keyboard('{Enter}');

    await waitFor(() => expect(screen.getByLabelText('Categoría')).toHaveFocus());
    expect(screen.queryByText(AVISO)).not.toBeInTheDocument();
    expect(screen.getByLabelText('Título del servicio')).toHaveValue('Borrador');
  });

  it('edición: no guarda sin catálogo y guarda lo mismo al recuperarlo', async () => {
    const persona = userEvent.setup();
    const servicio = servicioPropioDeEjemplo();
    api.responder('GET /api/prestador/servicios/10', { estado: 200, cuerpo: servicio });
    api.responder('PUT /api/prestador/servicios/10', { estado: 200, cuerpo: servicio });
    catalogoCaido();
    renderizarConProveedores(<App />, '/prestador/servicios/10');

    expect(await screen.findByText(AVISO)).toBeVisible();
    const nombre = screen.getByLabelText('Nombre del servicio');
    await persona.clear(nombre);
    await persona.type(nombre, 'Nombre nuevo{Enter}');
    expect(screen.getByRole('button', { name: 'Guardar cambios generales' })).toBeDisabled();
    expect(api.ultima('PUT /api/prestador/servicios/10')).toBeUndefined();

    catalogoSano();
    await persona.click(screen.getByRole('button', { name: 'Reintentar' }));
    await waitFor(() => expect(screen.getByLabelText('Subcategoría')).toHaveValue('1'));
    expect(screen.getByLabelText('Categoría')).toHaveFocus();
    expect(nombre).toHaveValue('Nombre nuevo');
    await persona.click(screen.getByRole('button', { name: 'Guardar cambios generales' }));

    await waitFor(() =>
      expect(api.ultima('PUT /api/prestador/servicios/10')?.cuerpo).toMatchObject({
        nombre: 'Nombre nuevo',
        idSubcategoriaServicio: 1,
        idCategoriaSecundaria: null,
      })
    );
  });

  it.each([
    ['Subcategoría', { idSubcategoriaServicio: 99 }],
    ['Categoría secundaria (opcional)', { idCategoriaSecundaria: 99 }],
  ])('edición: no envía una opción que no está en pantalla (%s)', async (campo, cambios) => {
    const persona = userEvent.setup();
    api.responder('GET /api/prestador/servicios/10', {
      estado: 200,
      cuerpo: { ...servicioPropioDeEjemplo(), ...cambios },
    });
    renderizarConProveedores(<App />, '/prestador/servicios/10');
    const boton = await screen.findByRole('button', { name: 'Guardar cambios generales' });
    await waitFor(() => expect(boton).toBeEnabled());

    await persona.click(boton);

    expect(await screen.findByText('Esa opción ya no está disponible: elegí otra.')).toBeVisible();
    expect(screen.getByLabelText(campo)).toHaveFocus();
    expect(api.ultima('PUT /api/prestador/servicios/10')).toBeUndefined();
  });

  it('el foco acompaña cada paso, los errores y el alta', async () => {
    const persona = userEvent.setup();
    const creado = servicioPropioDeEjemplo();
    api.responder('POST /api/prestador/servicios', { estado: 201, cuerpo: creado });
    renderizarConProveedores(<App />, '/prestador/servicios/nuevo');
    await waitFor(() => expect(screen.getByLabelText('Categoría')).toBeEnabled());
    const siguiente = () => persona.click(screen.getByRole('button', { name: 'Siguiente' }));
    const titulo = (name: string) => screen.getByRole('heading', { level: 2, name });

    await siguiente();
    await waitFor(() => expect(screen.getByLabelText('Título del servicio')).toHaveFocus());
    await persona.type(screen.getByLabelText('Título del servicio'), 'Fugas');
    await siguiente();
    await waitFor(() => expect(screen.getByLabelText('Categoría')).toHaveFocus());
    await persona.selectOptions(screen.getByLabelText('Categoría'), '1');
    await siguiente();
    await waitFor(() => expect(screen.getByLabelText('Subcategoría')).toHaveFocus());
    await persona.selectOptions(screen.getByLabelText('Subcategoría'), '1');
    await siguiente();

    await waitFor(() => expect(titulo('Detalles')).toHaveFocus());
    await persona.tab();
    expect(screen.getByLabelText('Descripción')).toHaveFocus();
    await siguiente();
    await waitFor(() => expect(screen.getByLabelText('Descripción')).toHaveFocus());
    await persona.type(screen.getByLabelText('Descripción'), 'Reparo tuberías.');
    await siguiente();
    await waitFor(() => expect(titulo('Precio')).toHaveFocus());
    await persona.click(screen.getByRole('radio', { name: /A convenir/ }));
    await siguiente();
    await waitFor(() => expect(titulo('Revisión y confirmación')).toHaveFocus());

    await persona.click(screen.getByRole('button', { name: 'Publicar servicio' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveFocus());
    expect(screen.getByRole('button', { name: 'Administrar servicio' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Publicar servicio' })).not.toBeInTheDocument();
  });

  it('un rechazo del servidor lleva el foco al campo de su paso', async () => {
    const persona = userEvent.setup();
    api.responder('POST /api/prestador/servicios', {
      estado: 400,
      cuerpo: {
        ...cuerpoDeError(400, 'VALIDACION', 'Revisá los datos.'),
        errores: [{ campo: 'descripcion', mensaje: 'La descripción no sirve.' }],
      },
    });
    renderizarConProveedores(<App />, '/prestador/servicios/nuevo');
    await waitFor(() => expect(screen.getByLabelText('Categoría')).toBeEnabled());
    const siguiente = () => persona.click(screen.getByRole('button', { name: 'Siguiente' }));
    await persona.type(screen.getByLabelText('Título del servicio'), 'Fugas');
    await persona.selectOptions(screen.getByLabelText('Categoría'), '1');
    await persona.selectOptions(screen.getByLabelText('Subcategoría'), '1');
    await siguiente();
    await persona.type(await screen.findByLabelText('Descripción'), 'Reparo tuberías.');
    await siguiente();
    await persona.click(await screen.findByRole('radio', { name: /A convenir/ }));
    await siguiente();
    await persona.click(await screen.findByRole('button', { name: 'Publicar servicio' }));

    expect(await screen.findByText('La descripción no sirve.')).toBeVisible();
    await waitFor(() => expect(screen.getByLabelText('Descripción')).toHaveFocus());
  });
});
