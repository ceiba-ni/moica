import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '../../../App';
import {
  contactoReveladoDeEjemplo,
  cuerpoDeError,
  detallePublicoDeServicioDeEjemplo,
  instalarApiFalsa,
  prestadorPublicoDeEjemplo,
  reputacionDeEjemplo,
  reputacionVaciaDeEjemplo,
  servicioPublicoDeEjemplo,
  type ApiFalsa,
} from '../../../pruebas/apiFalsa';
import { renderizarConProveedores } from '../../../pruebas/utilidades';

const RUTA_PERFIL = 'GET /api/prestadores/1';

/** El perfil público tal como lo devuelve `GET /api/prestadores/{id}`. */
function perfilPublicoDeEjemplo(
  reputacionPrestador: ReturnType<typeof reputacionDeEjemplo> = reputacionDeEjemplo()
) {
  return {
    prestador: prestadorPublicoDeEjemplo(),
    portafolio: [],
    servicios: [servicioPublicoDeEjemplo({ reputacionPrestador })],
    admiteContratacion: true,
    reputacionPrestador,
    trabajosCompletados: 2,
    contactos: null,
  };
}

describe('Perfil público del prestador', () => {
  let api: ApiFalsa;

  beforeEach(() => {
    api = instalarApiFalsa();
    api.responder('GET /api/auth/sesion', {
      estado: 401,
      cuerpo: cuerpoDeError(401, 'NO_AUTENTICADO', 'Tu sesión no está activa.'),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('muestra el estado de carga mientras llega el perfil', () => {
    api.colgar(RUTA_PERFIL);
    renderizarConProveedores(<App />, '/explorar/prestadores/1');

    expect(screen.getByRole('status')).toHaveTextContent('Cargando el perfil…');
  });

  it('con un identificador decimal dice que no existe en vez de quedarse cargando', async () => {
    renderizarConProveedores(<App />, '/explorar/prestadores/1.5');

    expect(await screen.findByRole('alert')).toHaveTextContent('Ese perfil no existe.');
    expect(screen.queryByText('Cargando el perfil…')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volver a explorar' })).toBeVisible();
  });

  it('muestra los medios de contacto solo si el prestador eligió publicarlos', async () => {
    api.responder(RUTA_PERFIL, { estado: 200, cuerpo: perfilPublicoDeEjemplo() });
    const { unmount } = renderizarConProveedores(<App />, '/explorar/prestadores/1');
    expect(await screen.findByRole('heading', { name: 'Reseñas de clientes' })).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Medios de contacto' })).not.toBeInTheDocument();
    unmount();

    api.responder(RUTA_PERFIL, {
      estado: 200,
      cuerpo: {
        ...perfilPublicoDeEjemplo(),
        contactos: [contactoReveladoDeEjemplo(1, 'https://ejemplo.test/taller', 0)],
      },
    });
    renderizarConProveedores(<App />, '/explorar/prestadores/1');
    const seccion = await screen.findByRole('region', { name: 'Medios de contacto' });
    expect(seccion).toHaveTextContent('https://ejemplo.test/taller');
    expect(seccion.querySelectorAll('a')).toHaveLength(0);
  });

  it('muestra el error y permite reintentar', async () => {
    const persona = userEvent.setup();
    api.responder(RUTA_PERFIL, {
      estado: 500,
      cuerpo: cuerpoDeError(500, 'ERROR_INTERNO', 'Algo falló en Moica.'),
    });

    renderizarConProveedores(<App />, '/explorar/prestadores/1');

    expect(await screen.findByRole('alert')).toHaveTextContent('Algo falló en Moica.');

    api.responder(RUTA_PERFIL, { estado: 200, cuerpo: perfilPublicoDeEjemplo() });
    await persona.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByRole('heading', { name: 'Taller La Esperanza' })).toBeVisible();
  });

  it('muestra la reputación real del prestador junto a su presentación', async () => {
    api.responder(RUTA_PERFIL, { estado: 200, cuerpo: perfilPublicoDeEjemplo() });

    renderizarConProveedores(<App />, '/explorar/prestadores/1');

    expect(await screen.findByRole('heading', { name: 'Taller La Esperanza' })).toBeVisible();
    expect(screen.getByText('Plomería')).toBeVisible();
    expect(screen.getByText('Managua, NIC')).toBeVisible();
    expect(screen.getByText('Verificado')).toBeVisible();
    // Cabecera y sección de reseñas leen el mismo agregado.
    expect(screen.getAllByLabelText('Calificación 4.3 de 5, 3 calificaciones')).toHaveLength(2);
  });

  it('sin calificaciones lo dice y no muestra un promedio de cero', async () => {
    api.responder(RUTA_PERFIL, {
      estado: 200,
      cuerpo: perfilPublicoDeEjemplo(reputacionVaciaDeEjemplo()),
    });

    renderizarConProveedores(<App />, '/explorar/prestadores/1');

    expect(await screen.findByRole('heading', { name: 'Taller La Esperanza' })).toBeVisible();
    expect(screen.getByLabelText('Sin calificaciones todavía')).toBeVisible();
    expect(screen.queryByText('0.0')).not.toBeInTheDocument();
  });

  it('resume las reseñas con el agregado real y sin comentarios inventados', async () => {
    api.responder(RUTA_PERFIL, { estado: 200, cuerpo: perfilPublicoDeEjemplo() });

    renderizarConProveedores(<App />, '/explorar/prestadores/1');

    await screen.findByRole('heading', { name: 'Reseñas de clientes' });
    expect(screen.getAllByLabelText('Calificación 4.3 de 5, 3 calificaciones')).toHaveLength(2);
    expect(screen.queryByText('María Gómez')).not.toBeInTheDocument();
    expect(screen.queryByText(/100% recomendado/)).not.toBeInTheDocument();
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
  });

  it('dice que todavía no hay reseñas cuando el prestador no tiene calificaciones', async () => {
    api.responder(RUTA_PERFIL, {
      estado: 200,
      cuerpo: perfilPublicoDeEjemplo(reputacionVaciaDeEjemplo()),
    });

    renderizarConProveedores(<App />, '/explorar/prestadores/1');

    await screen.findByRole('heading', { name: 'Reseñas de clientes' });
    expect(screen.getByText('Todavía no recibió calificaciones.')).toBeVisible();
    expect(screen.queryByText('María Gómez')).not.toBeInTheDocument();
  });

  it('no pinta las cifras ficticias de la maqueta en la cabecera', async () => {
    api.responder(RUTA_PERFIL, { estado: 200, cuerpo: perfilPublicoDeEjemplo() });

    renderizarConProveedores(<App />, '/explorar/prestadores/1');

    await screen.findByRole('heading', { name: 'Taller La Esperanza' });
    expect(screen.getAllByLabelText('Calificación 4.3 de 5, 3 calificaciones')).toHaveLength(2);
    expect(screen.queryByText('4.8')).not.toBeInTheDocument();
    expect(screen.queryByText(/120 reseñas/)).not.toBeInTheDocument();
    expect(screen.queryByText(/5\+ años/)).not.toBeInTheDocument();
    expect(screen.queryByText('98%')).not.toBeInTheDocument();
  });

  it.each([
    [0, 'trabajos completados en Moica'],
    [1, 'trabajo completado en Moica'],
    [3, 'trabajos completados en Moica'],
  ])('muestra %i como contador propio, aun sin calificaciones ni portafolio', async (n, texto) => {
    api.responder(RUTA_PERFIL, {
      estado: 200,
      cuerpo: {
        ...perfilPublicoDeEjemplo(reputacionVaciaDeEjemplo()),
        servicios: [],
        trabajosCompletados: n,
      },
    });

    renderizarConProveedores(<App />, '/explorar/prestadores/1');

    const etiqueta = await screen.findByText(texto);
    expect(etiqueta.closest('li')).toHaveTextContent(`${n}${texto}`);
    expect(screen.getByText('Todavía no recibió calificaciones.')).toBeVisible();
    expect(
      screen.getByText('Este prestador todavía no agregó trabajos a su portafolio.')
    ).toBeVisible();
  });

  it('enlaza cada servicio al detalle público con su precio', async () => {
    api.responder(RUTA_PERFIL, { estado: 200, cuerpo: perfilPublicoDeEjemplo() });

    renderizarConProveedores(<App />, '/explorar/prestadores/1');

    const servicio = await screen.findByRole('link', { name: /Reparación de fugas/ });
    expect(servicio).toHaveAttribute('href', '/explorar/servicios/10');
    expect(screen.getByText('A convenir')).toBeVisible();
  });

  it('pinta el portafolio con miniaturas cuando hay trabajos', async () => {
    api.responder(RUTA_PERFIL, {
      estado: 200,
      cuerpo: {
        ...perfilPublicoDeEjemplo(),
        portafolio: [
          {
            idTrabajo: 1,
            titulo: 'Instalación en residencial',
            descripcion: 'Tablero nuevo en el Distrito I.',
            fechaRealizacion: '2026-03-01',
            ordenVisualizacion: 0,
            imagenes: [
              {
                idImagenTrabajoPortafolio: 1,
                urlImagen: 'https://imagenes.moica.test/trabajos/1.png',
                textoAlternativo: 'Tablero instalado',
                ordenVisualizacion: 0,
                fechaCreacion: '2026-03-01T10:00:00-06:00',
              },
            ],
            fechaCreacion: '2026-03-01T10:00:00-06:00',
            fechaActualizacion: '2026-03-01T10:00:00-06:00',
          },
        ],
      },
    });

    renderizarConProveedores(<App />, '/explorar/prestadores/1');

    expect(await screen.findByRole('heading', { name: 'Portafolio' })).toBeVisible();
    expect(screen.getByText('Instalación en residencial')).toBeVisible();
    expect(screen.getByRole('img', { name: 'Tablero instalado' })).toBeVisible();
  });

  it('muestra el marco con encabezado, pie y navegación', async () => {
    api.responder(RUTA_PERFIL, { estado: 200, cuerpo: perfilPublicoDeEjemplo() });

    renderizarConProveedores(<App />, '/explorar/prestadores/1');

    await screen.findByRole('heading', { name: 'Taller La Esperanza' });
    expect(
      screen
        .getAllByRole('link', { name: 'Moica, ir al inicio' })
        .every((enlace) => enlace.getAttribute('href') === '/')
    ).toBe(true);
    // Sin datos que lo confirmen, ninguna campana anuncia avisos.
    expect(screen.queryByRole('button', { name: /hay avisos/ })).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Notificaciones' }).length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: 'Iniciar sesión' })).toBeVisible();
    expect(screen.getByRole('contentinfo')).toBeVisible();
    expect(
      screen.getByRole('navigation', { name: 'Navegación principal', hidden: true })
    ).toBeInTheDocument();
  });

  it('contactar abre el detalle del primer servicio', async () => {
    const persona = userEvent.setup();
    api.responder(RUTA_PERFIL, { estado: 200, cuerpo: perfilPublicoDeEjemplo() });
    api.responder('GET /api/servicios/10', {
      estado: 200,
      cuerpo: detallePublicoDeServicioDeEjemplo(),
    });

    renderizarConProveedores(<App />, '/explorar/prestadores/1');

    await persona.click(await screen.findByRole('button', { name: 'Contactar' }));

    expect(await screen.findByRole('heading', { name: 'Reparación de fugas' })).toBeVisible();
  });
});
