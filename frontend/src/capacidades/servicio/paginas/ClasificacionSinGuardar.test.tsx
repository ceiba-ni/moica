import { defaultScheduler, notifyManager, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '../../../App';
import {
  catalogoDeCategoriasDeEjemplo,
  cuerpoDeError,
  imagenDeServicioDeEjemplo,
  instalarApiFalsa,
  servicioPropioDeEjemplo,
  sesionDeEjemplo,
  type ApiFalsa,
} from '../../../pruebas/apiFalsa';
import { renderizarConProveedores } from '../../../pruebas/utilidades';
import { crearClienteDeConsultas } from '../../auth';
import FormularioDeServicio from '../componentes/FormularioDeServicio';

const CATALOGO = 'GET /api/catalogos/categorias';
const DETALLE = 'GET /api/prestador/servicios/10';
const GUARDAR = 'PUT /api/prestador/servicios/10';
const ESTADO = `${GUARDAR}/estado`;
const IMAGEN = `${GUARDAR}/imagenes`;

const fotos = () => [imagenDeServicioDeEjemplo(1), imagenDeServicioDeEjemplo(2, 'Grifo')];
type Servicio = ReturnType<typeof servicioPropioDeEjemplo>;

const subcategoria = () => screen.getByLabelText('Subcategoría');
const secundaria = () => screen.getByLabelText('Categoría secundaria (opcional)');

/** Cada acción de la misma pantalla que recarga el servicio sin tocar su clasificación. */
const ACCIONES: {
  nombre: string;
  antes?: Partial<Servicio>;
  despues: Partial<Servicio>;
  peticion: string;
  actuar: (persona: UserEvent) => Promise<unknown>;
}[] = [
  {
    nombre: 'activar',
    despues: { estado: 'ACTIVO' },
    peticion: ESTADO,
    actuar: (persona) => persona.click(screen.getByRole('switch')),
  },
  {
    nombre: 'desactivar',
    antes: { estado: 'ACTIVO' },
    despues: { estado: 'INACTIVO' },
    peticion: ESTADO,
    actuar: (persona) => persona.click(screen.getByRole('switch')),
  },
  {
    nombre: 'subir una imagen',
    despues: { imagenes: [imagenDeServicioDeEjemplo(1)] },
    peticion: `POST /api/prestador/servicios/10/imagenes`,
    actuar: (persona) =>
      persona.upload(
        screen.getByLabelText('Agregar imagen'),
        new File(['x'], 'foto.png', { type: 'image/png' })
      ),
  },
  {
    nombre: 'reordenar imágenes',
    antes: { imagenes: fotos() },
    despues: { imagenes: fotos().reverse() },
    peticion: `${IMAGEN}/orden`,
    actuar: (persona) =>
      persona.click(screen.getByRole('button', { name: /Bajar la imagen 1 de/ })),
  },
  {
    nombre: 'cambiar el texto alternativo',
    antes: { imagenes: fotos() },
    despues: {
      imagenes: [imagenDeServicioDeEjemplo(1, 'Otro texto'), imagenDeServicioDeEjemplo(2, 'Grifo')],
    },
    peticion: `${IMAGEN}/1`,
    actuar: async (persona) => {
      await persona.type(screen.getByDisplayValue('Tubería reparada'), ' ya');
      await persona.tab();
    },
  },
  {
    nombre: 'eliminar una imagen',
    antes: { imagenes: fotos() },
    despues: { imagenes: [imagenDeServicioDeEjemplo(2, 'Grifo')] },
    peticion: `DELETE /api/prestador/servicios/10/imagenes/1`,
    actuar: async (persona) => {
      await persona.click(screen.getByRole('button', { name: /Eliminar la foto 1 de/ }));
      await persona.click(screen.getByRole('button', { name: 'Confirmar' }));
    },
  },
];

describe('La clasificación elegida y sin guardar sobrevive a las recargas del servicio', () => {
  let api: ApiFalsa;

  const detalle = (cambios: Partial<Servicio> = {}) =>
    api.responder(DETALLE, { estado: 200, cuerpo: servicioPropioDeEjemplo(cambios) });

  const elegir = async (persona: UserEvent) => {
    await waitFor(() => expect(subcategoria()).toHaveValue('1'));
    await persona.selectOptions(subcategoria(), '2');
    await persona.selectOptions(secundaria(), '3');
  };

  const abrir = () => renderizarConProveedores(<App />, '/prestador/servicios/10');

  beforeEach(() => {
    api = instalarApiFalsa();
    document.cookie = 'XSRF-TOKEN=token-de-prueba';
    api.responder('GET /api/auth/sesion', { estado: 200, cuerpo: sesionDeEjemplo() });
    api.responder(CATALOGO, { estado: 200, cuerpo: catalogoDeCategoriasDeEjemplo() });
    URL.createObjectURL = vi.fn(() => 'blob:previsualizacion');
    URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => {
    notifyManager.setScheduler(defaultScheduler);
    vi.unstubAllGlobals();
  });

  it.each(ACCIONES)(
    '$nombre no la pisa y después se guarda',
    async ({ antes, despues, peticion, actuar }) => {
      const persona = userEvent.setup();
      detalle(antes);
      const respuesta = peticion.endsWith('/orden')
        ? despues.imagenes
        : servicioPropioDeEjemplo(despues);
      api.responder(peticion, {
        estado: peticion.startsWith('DELETE') ? 204 : 200,
        cuerpo: peticion.startsWith('DELETE') ? undefined : respuesta,
      });
      abrir();
      await elegir(persona);

      detalle(despues);
      const lecturas = () => api.peticiones.filter((p) => `${p.metodo} ${p.ruta}` === DETALLE);
      const previas = lecturas().length;
      await actuar(persona);
      await waitFor(() => expect(lecturas().length).toBeGreaterThan(previas));
      if (despues.estado !== undefined) {
        await waitFor(() =>
          expect(screen.getByRole('switch')).toHaveAttribute(
            'aria-checked',
            String(despues.estado === 'ACTIVO')
          )
        );
        expect(api.ultima(ESTADO)?.cuerpo).toEqual({ estado: despues.estado });
      } else {
        await waitFor(() =>
          expect(screen.queryAllByRole('img', { name: /./ }).length).toBeGreaterThan(0)
        );
      }

      expect(api.ultima(peticion)).toBeDefined();
      expect(api.ultima(GUARDAR)).toBeUndefined();
      expect(subcategoria()).toHaveValue('2');
      expect(secundaria()).toHaveValue('3');

      const guardado = { ...despues, idSubcategoriaServicio: 2, idCategoriaSecundaria: 3 };
      detalle(guardado as unknown as Partial<Servicio>);
      api.responder(GUARDAR, { estado: 200, cuerpo: servicioPropioDeEjemplo(despues) });
      await persona.click(screen.getByRole('button', { name: 'Guardar cambios generales' }));

      expect(await screen.findByText('Los cambios se guardaron.')).toBeVisible();
      expect(api.ultima(GUARDAR)?.cuerpo).toMatchObject({
        idSubcategoriaServicio: 2,
        idCategoriaSecundaria: 3,
      });
      expect(subcategoria()).toHaveValue('2');
      expect(secundaria()).toHaveValue('3');
    }
  );

  it('una recarga sin cambios y un catálogo que falla y vuelve tampoco la pisan', async () => {
    const persona = userEvent.setup();
    detalle();
    const { cliente } = abrir();
    await elegir(persona);

    // Con las notificaciones síncronas, `act` sale con cada recarga ya pintada y sus efectos
    // ejecutados: el formulario ve de verdad el catálogo en error antes de recuperarlo.
    notifyManager.setScheduler((avisar) => avisar());
    const recargar = () => act(() => cliente.refetchQueries());
    const estadoDelCatalogo = () => cliente.getQueryState(['catalogo', 'categorias'])?.status;

    await recargar();
    api.responder(CATALOGO, { estado: 503, cuerpo: cuerpoDeError(503, 'NO_DISPONIBLE', 'Caído') });
    await recargar();
    expect(estadoDelCatalogo()).toBe('error');
    api.responder(CATALOGO, { estado: 200, cuerpo: catalogoDeCategoriasDeEjemplo() });
    await recargar();
    expect(estadoDelCatalogo()).toBe('success');
    expect(subcategoria()).toHaveValue('2');
    expect(secundaria()).toHaveValue('3');
  });

  it('un cambio real de la clasificación guardada sí se refleja, también la categoría', async () => {
    const persona = userEvent.setup();
    detalle();
    const { cliente } = abrir();
    await elegir(persona);

    detalle({
      idCategoriaServicio: 2,
      idSubcategoriaServicio: 4,
      idCategoriaSecundaria: 1,
    } as unknown as Partial<Servicio>);
    await cliente.refetchQueries();

    await waitFor(() => expect(screen.getByLabelText('Categoría')).toHaveValue('2'));
    expect(subcategoria()).toHaveValue('4');
    expect(secundaria()).toHaveValue('1');
  });

  it('la categoría elegida no reaparece si la guardada cambia y vuelve (A→B→A)', async () => {
    const persona = userEvent.setup();
    detalle();
    const { cliente } = abrir();
    await elegir(persona);
    const categoria = () => screen.getByLabelText('Categoría');
    await persona.selectOptions(categoria(), '3');

    detalle({ idCategoriaServicio: 2, idSubcategoriaServicio: 4 } as unknown as Partial<Servicio>);
    await cliente.refetchQueries();
    await waitFor(() => expect(categoria()).toHaveValue('2'));

    detalle();
    await cliente.refetchQueries();
    await waitFor(() => expect(subcategoria()).toHaveValue('1'));
    expect(categoria()).toHaveValue('1');
  });

  it('si solo cambia la secundaria guardada, conserva la subcategoría elegida', async () => {
    const persona = userEvent.setup();
    detalle();
    const { cliente } = abrir();
    await elegir(persona);

    detalle({ idCategoriaSecundaria: 2 } as unknown as Partial<Servicio>);
    await cliente.refetchQueries();

    await waitFor(() => expect(secundaria()).toHaveValue('2'));
    expect(subcategoria()).toHaveValue('2');
  });

  it('otro servicio en el mismo lugar no hereda lo que no se guardó', async () => {
    const persona = userEvent.setup();
    const cliente = crearClienteDeConsultas();
    const formulario = (servicio: Servicio) => (
      <MemoryRouter>
        <QueryClientProvider client={cliente}>
          <FormularioDeServicio servicio={servicio} />
        </QueryClientProvider>
      </MemoryRouter>
    );
    const { rerender } = render(formulario(servicioPropioDeEjemplo()));
    await elegir(persona);

    rerender(formulario(servicioPropioDeEjemplo({ idServicioPublicado: 11, nombre: 'Otro' })));

    await waitFor(() => expect(subcategoria()).toHaveValue('1'));
    expect(secundaria()).toHaveValue('');
    expect(screen.getByLabelText('Nombre del servicio')).toHaveValue('Otro');
  });
});
