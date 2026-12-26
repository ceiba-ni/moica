import { screen, waitFor, within } from '@testing-library/react';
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

const PUBLICAR = 'POST /api/prestador/servicios';
const GUARDAR = 'PUT /api/prestador/servicios/10';
const EQUIVALENCIAS = 'GET /api/catalogos/etiquetas/equivalencias';

type Persona = ReturnType<typeof userEvent.setup>;
type Etiquetas = ReturnType<typeof servicioPropioDeEjemplo>['etiquetas'];

const propias = (...textos: string[]) =>
  textos.map((texto) => ({ texto, tambienEscritas: [] as string[] }));
const entrada = () => screen.getByRole('combobox', { name: 'Nueva etiqueta' });
const agregadas = () =>
  screen
    .queryAllByRole('button', { name: /^Quitar etiqueta / })
    .map((boton) => boton.getAttribute('aria-label')?.replace('Quitar etiqueta ', ''));

describe('Etiquetas de un servicio', () => {
  let api: ApiFalsa;

  beforeEach(() => {
    api = instalarApiFalsa();
    document.cookie = 'XSRF-TOKEN=token-de-prueba';
    api.responder('GET /api/auth/sesion', { estado: 200, cuerpo: sesionDeEjemplo() });
    api.responder('GET /api/catalogos/categorias', {
      estado: 200,
      cuerpo: catalogoDeCategoriasDeEjemplo(),
    });
    api.responder(EQUIVALENCIAS, { estado: 200, cuerpo: { boda: 'bodas' } });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  async function editar(etiquetas: Etiquetas): Promise<Persona> {
    const persona = userEvent.setup();
    api.responder('GET /api/prestador/servicios/10', {
      estado: 200,
      cuerpo: servicioPropioDeEjemplo({ etiquetas }),
    });
    renderizarConProveedores(<App />, '/prestador/servicios/10');
    await waitFor(() => expect(screen.getByLabelText('Subcategoría')).toHaveValue('1'));
    return persona;
  }

  async function guardar(persona: Persona) {
    await persona.click(screen.getByRole('button', { name: 'Guardar cambios generales' }));
    await waitFor(() => expect(api.ultima(GUARDAR)).toBeDefined());
  }

  describe('al editar', () => {
    it('guardar otra cosa no envía las etiquetas', async () => {
      const persona = await editar(propias('Lenovo'));
      api.responder(GUARDAR, {
        estado: 200,
        cuerpo: servicioPropioDeEjemplo({ etiquetas: propias('Lenovo') }),
      });

      await persona.type(screen.getByLabelText('Nombre del servicio'), ' y más');
      await guardar(persona);

      expect(api.ultima(GUARDAR)?.cuerpo).not.toHaveProperty('etiquetas');
      expect(await screen.findByText('Los cambios se guardaron.')).toBeVisible();
    });

    it('agrega, quita y envía la lista en el orden elegido', async () => {
      const persona = await editar(propias('Lenovo', 'HP'));
      const guardado = {
        estado: 200,
        cuerpo: servicioPropioDeEjemplo({ etiquetas: propias('HP', 'Samsung') }),
      };
      api.responder(GUARDAR, guardado);
      // Guardar también recarga el servicio.
      api.responder('GET /api/prestador/servicios/10', guardado);

      await persona.type(entrada(), '  #Samsung {Enter}');
      expect(entrada()).toHaveFocus();
      expect(entrada()).toHaveValue('');
      expect(screen.getByText('Etiqueta «Samsung» agregada.')).toBeInTheDocument();
      await persona.click(screen.getByRole('button', { name: 'Quitar etiqueta Lenovo' }));
      expect(screen.getByRole('button', { name: 'Quitar etiqueta HP' })).toHaveFocus();
      await guardar(persona);

      expect(api.ultima(GUARDAR)?.cuerpo).toMatchObject({ etiquetas: ['HP', 'Samsung'] });
      expect(await screen.findByText('Los cambios se guardaron.')).toBeVisible();
      expect(agregadas()).toEqual(['HP', 'Samsung']);
    });

    it('quitar la última envía una lista vacía y lleva el foco a la entrada', async () => {
      const persona = await editar(propias('Lenovo'));
      await persona.click(screen.getByRole('button', { name: 'Quitar etiqueta Lenovo' }));
      expect(entrada()).toHaveFocus();
      await guardar(persona);

      expect(api.ultima(GUARDAR)?.cuerpo).toMatchObject({ etiquetas: [] });
    });

    it('un rechazo del servidor conserva lo elegido y lleva el foco al campo', async () => {
      const persona = await editar([]);
      api.responder(GUARDAR, {
        estado: 400,
        cuerpo: cuerpoDeError(400, 'VALIDACION', 'Revisá los datos.', [
          { campo: 'etiquetas', mensaje: 'Una etiqueta no puede llevar enlaces.' },
        ]),
      });
      const bloque = screen.getByText('Etiquetas (opcional)');
      await persona.click(bloque);
      await persona.type(entrada(), 'moica.com{Enter}');
      await persona.click(bloque);
      await guardar(persona);

      expect(await screen.findByText('Una etiqueta no puede llevar enlaces.')).toBeVisible();
      expect(entrada()).toBeInvalid();
      await waitFor(() => expect(entrada()).toHaveFocus());
      expect(agregadas()).toEqual(['moica.com']);
      expect(screen.queryByText('Los cambios se guardaron.')).not.toBeInTheDocument();
    });

    it('con una API anterior avisa que las etiquetas no quedaron y no las pierde', async () => {
      const persona = await editar(undefined);
      api.responder(GUARDAR, {
        estado: 200,
        cuerpo: servicioPropioDeEjemplo({ etiquetas: undefined }),
      });
      await persona.click(screen.getByText('Etiquetas (opcional)'));
      await persona.type(entrada(), 'Lenovo{Enter}');
      await guardar(persona);

      expect(
        await screen.findByText(/Guardamos los demás cambios, pero las etiquetas no/)
      ).toBeVisible();
      expect(agregadas()).toEqual(['Lenovo']);
    });

    it('explica las grafías que hoy cuentan como la misma', async () => {
      await editar([{ texto: 'Bodas', tambienEscritas: ['Boda'] }]);

      expect(agregadas()).toEqual(['Bodas']);
      expect(screen.getByText(/También escribiste «Boda»/)).toHaveTextContent(
        'quedará solo «Bodas»'
      );
    });

    it('no gasta cupo en equivalentes ni pasa de cinco', async () => {
      const persona = await editar(propias('Bodas', 'HP', 'Samsung', 'Toyota'));
      await waitFor(() => expect(api.ultima(EQUIVALENCIAS)).toBeDefined());

      await persona.type(entrada(), 'boda{Enter}');
      expect(
        await screen.findByText('Ya agregaste «Bodas», que cuenta como la misma etiqueta.')
      ).toBeVisible();
      await persona.clear(entrada());
      await persona.type(entrada(), 'Frenos{Enter}');
      await persona.type(entrada(), 'Inglés{Enter}');

      expect(
        screen.getByText('Ya tenés cinco etiquetas: quitá una para agregar otra.')
      ).toBeVisible();
      expect(agregadas()).toEqual(['Bodas', 'HP', 'Samsung', 'Toyota', 'Frenos']);
      expect(entrada()).toHaveValue('Inglés');
    });
  });

  describe('sugerencias', () => {
    it('se eligen con el teclado y Escape las cierra sin borrar lo escrito', async () => {
      const persona = await editar(propias('HP'));
      api.responder('GET /api/catalogos/etiquetas?texto=bod', {
        estado: 200,
        cuerpo: ['Bodas', 'Bodegas'],
      });

      await persona.type(entrada(), 'Bod');
      const lista = await screen.findByRole('listbox', { name: 'Sugerencias de etiquetas' });
      expect(within(lista).getAllByRole('option')).toHaveLength(2);
      await persona.keyboard('{Escape}');
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
      expect(entrada()).toHaveValue('Bod');

      await persona.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
      expect(entrada()).toHaveAttribute('aria-activedescendant', 'sugerencia-de-etiqueta-1');
      expect(screen.getByRole('option', { name: 'Bodegas' })).toHaveAttribute(
        'aria-selected',
        'true'
      );
      await persona.keyboard('{Enter}');

      expect(agregadas()).toEqual(['HP', 'Bodegas']);
      expect(api.ultima(GUARDAR)).toBeUndefined();
    });

    it('se eligen con un toque', async () => {
      const persona = await editar(propias('HP'));
      api.responder('GET /api/catalogos/etiquetas?texto=bod', { estado: 200, cuerpo: ['Bodas'] });

      await persona.type(entrada(), 'bod');
      await persona.click(await screen.findByRole('option', { name: 'Bodas' }));

      expect(agregadas()).toEqual(['HP', 'Bodas']);
      expect(entrada()).toHaveFocus();
    });

    it('si fallan, un término nuevo se agrega igual y sin mensajes de error', async () => {
      const ruta = 'GET /api/catalogos/etiquetas?texto=lenovo';
      api.rechazar(EQUIVALENCIAS);
      const persona = await editar(propias('HP'));
      api.rechazar(ruta);

      await persona.type(entrada(), 'Lenovo');
      await waitFor(() => expect(api.ultima(ruta)).toBeDefined());
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      await persona.click(screen.getByRole('button', { name: 'Agregar' }));

      expect(agregadas()).toEqual(['HP', 'Lenovo']);
    });

    it('no pregunta por menos de dos caracteres', async () => {
      const persona = await editar(propias('HP'));
      await persona.type(entrada(), 'b');
      await new Promise((resolver) => setTimeout(resolver, 400));

      expect(api.peticiones.some(({ ruta }) => ruta.includes('texto='))).toBe(false);
    });
  });

  describe('al publicar', () => {
    async function llegarADetalles(): Promise<Persona> {
      const persona = userEvent.setup();
      renderizarConProveedores(<App />, '/prestador/servicios/nuevo');
      await persona.type(await screen.findByLabelText('Título del servicio'), 'Laptops');
      await waitFor(() => expect(screen.getByLabelText('Categoría')).toBeEnabled());
      await persona.selectOptions(screen.getByLabelText('Categoría'), '1');
      await persona.selectOptions(screen.getByLabelText('Subcategoría'), '1');
      await persona.click(screen.getByRole('button', { name: 'Siguiente' }));
      await persona.type(await screen.findByLabelText('Descripción'), 'Reparo laptops.');
      return persona;
    }

    async function seguirHastaElResumen(persona: Persona) {
      await persona.click(screen.getByRole('button', { name: 'Siguiente' }));
      await persona.click(await screen.findByRole('radio', { name: /A convenir/ }));
      await persona.click(screen.getByRole('button', { name: 'Siguiente' }));
      await screen.findByRole('heading', { name: 'Revisión y confirmación' });
    }

    it('son opcionales: el bloque llega plegado y no se envían', async () => {
      const persona = await llegarADetalles();
      expect(screen.getByText('Etiquetas (opcional)').closest('details')).not.toHaveAttribute(
        'open'
      );
      await seguirHastaElResumen(persona);
      expect(screen.queryByText('Etiquetas')).not.toBeInTheDocument();
      await persona.click(screen.getByRole('button', { name: 'Publicar servicio' }));

      await waitFor(() => expect(api.ultima(PUBLICAR)).toBeDefined());
      expect(api.ultima(PUBLICAR)?.cuerpo).not.toHaveProperty('etiquetas');
    });

    it('sobreviven al cambio de paso y el borrador se puede agregar desde el resumen', async () => {
      const persona = await llegarADetalles();
      await persona.click(screen.getByText('Etiquetas (opcional)'));
      await persona.type(entrada(), 'Lenovo{Enter}');
      await persona.type(entrada(), 'HP');
      await seguirHastaElResumen(persona);

      expect(screen.getByText('Lenovo')).toBeVisible();
      expect(screen.getByText(/«HP» quedó escrita sin agregar/)).toBeVisible();
      await persona.click(screen.getByRole('button', { name: 'Agregar etiqueta' }));
      expect(screen.getByText('Lenovo, HP')).toBeVisible();
      expect(screen.getByRole('heading', { name: 'Revisión y confirmación' })).toHaveFocus();
      await persona.click(screen.getByRole('button', { name: 'Publicar servicio' }));

      await waitFor(() =>
        expect(api.ultima(PUBLICAR)?.cuerpo).toMatchObject({ etiquetas: ['Lenovo', 'HP'] })
      );
    });

    it('un rechazo del servidor vuelve al paso de detalles, al campo', async () => {
      api.responder(PUBLICAR, {
        estado: 400,
        cuerpo: cuerpoDeError(400, 'VALIDACION', 'Revisá los datos.', [
          { campo: 'etiquetas', mensaje: 'Una etiqueta no puede llevar teléfonos.' },
        ]),
      });
      const persona = await llegarADetalles();
      await persona.click(screen.getByText('Etiquetas (opcional)'));
      await persona.type(entrada(), '8888 7777{Enter}');
      await seguirHastaElResumen(persona);
      await persona.click(screen.getByRole('button', { name: 'Publicar servicio' }));

      expect(await screen.findByText('Una etiqueta no puede llevar teléfonos.')).toBeVisible();
      expect(entrada()).toHaveFocus();
      expect(agregadas()).toEqual(['8888 7777']);
      expect(screen.getByLabelText('Descripción')).toHaveValue('Reparo laptops.');
    });

    it('con una API anterior avisa que el servicio quedó sin etiquetas', async () => {
      api.responder(PUBLICAR, {
        estado: 201,
        cuerpo: servicioPropioDeEjemplo({ etiquetas: undefined }),
      });
      const persona = await llegarADetalles();
      await persona.click(screen.getByText('Etiquetas (opcional)'));
      await persona.type(entrada(), 'Lenovo{Enter}');
      await seguirHastaElResumen(persona);
      await persona.click(screen.getByRole('button', { name: 'Publicar servicio' }));

      expect(await screen.findByText('¡Servicio listo para publicarse!')).toBeVisible();
      expect(screen.getByRole('alert')).toHaveTextContent('Tus etiquetas no se guardaron');
    });
  });
});
