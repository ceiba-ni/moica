import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '../../../App';
import {
  comentarioPublicoDeEjemplo,
  contactoReveladoDeEjemplo,
  cuerpoDeError,
  detallePublicoDeServicioDeEjemplo,
  instalarApiFalsa,
  prestadorPublicoDeEjemplo,
  reputacionDeEjemplo,
  reputacionVaciaDeEjemplo,
  servicioPublicoDeEjemplo,
  sesionDeEjemplo,
  type ApiFalsa,
} from '../../../pruebas/apiFalsa';
import { renderizarConProveedores } from '../../../pruebas/utilidades';

const RUTA_PERFIL = 'GET /api/prestadores/1';
const RUTA_COMENTARIOS = 'GET /api/prestadores/1/comentarios?pagina=0';
const RUTA_REPORTE = 'POST /api/comentarios/3f0c2f0e-8a52-4a52-9d6b-0d1f6d1c9a11/reporte';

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

  it('muestra los comentarios publicados, con nombre solo si su autor lo eligió', async () => {
    const persona = userEvent.setup();
    api.responder(RUTA_PERFIL, { estado: 200, cuerpo: perfilPublicoDeEjemplo() });
    api.responder(RUTA_COMENTARIOS, {
      estado: 200,
      cuerpo: { comentarios: [comentarioPublicoDeEjemplo()], hayMas: true },
    });
    api.responder('GET /api/prestadores/1/comentarios?pagina=1', {
      estado: 200,
      cuerpo: {
        comentarios: [
          comentarioPublicoDeEjemplo({
            referencia: '9b1c7a3e-5a57-4d3f-8a55-1f0b8f1e2c22',
            comentario: 'Volvería a llamarlo.',
            nombreAutor: 'Ana Cliente',
          }),
        ],
        hayMas: false,
      },
    });

    renderizarConProveedores(<App />, '/explorar/prestadores/1');

    expect(await screen.findByText('Puntual y ordenado.')).toBeVisible();
    expect(screen.getByText('Cliente anónimo')).toBeVisible();
    expect(screen.getByText('agosto de 2026')).toBeVisible();
    // Quien visita sin sesión lee, pero para reportar tiene que entrar.
    expect(screen.queryByRole('button', { name: /Reportar/ })).not.toBeInTheDocument();
    expect(
      screen.getByRole('link', {
        name: 'Iniciá sesión para reportar el comentario de Cliente anónimo',
      })
    ).toBeVisible();

    await persona.click(screen.getByRole('button', { name: 'Ver más comentarios' }));

    expect(await screen.findByText('Volvería a llamarlo.')).toBeVisible();
    expect(screen.getByText('Ana Cliente')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Ver más comentarios' })).not.toBeInTheDocument();
  });

  it('reporta un comentario y explica que sigue publicado hasta que lo revisen', async () => {
    const persona = userEvent.setup();
    document.cookie = 'XSRF-TOKEN=token-de-prueba';
    api.responder('GET /api/auth/sesion', { estado: 200, cuerpo: sesionDeEjemplo() });
    api.responder(RUTA_PERFIL, { estado: 200, cuerpo: perfilPublicoDeEjemplo() });
    api.responder(RUTA_COMENTARIOS, {
      estado: 200,
      cuerpo: { comentarios: [comentarioPublicoDeEjemplo()], hayMas: false },
    });
    api.responder(RUTA_REPORTE, {
      estado: 409,
      cuerpo: cuerpoDeError(409, 'REPORTE_DUPLICADO', 'Ya reportaste este comentario.'),
    });

    renderizarConProveedores(<App />, '/explorar/prestadores/1');

    const abrir = await screen.findByRole('button', {
      name: 'Reportar el comentario de Cliente anónimo',
    });
    expect(abrir).toHaveAttribute('aria-expanded', 'false');
    await persona.click(abrir);
    expect(abrir).toHaveAttribute('aria-expanded', 'true');
    await persona.type(screen.getByRole('textbox', { name: 'Motivo' }), 'Insultos');
    await persona.type(screen.getByRole('textbox', { name: 'Descripción' }), 'Usa insultos.');
    await persona.click(screen.getByRole('button', { name: 'Enviar reporte' }));

    expect(await screen.findByText('Ya reportaste este comentario.')).toHaveAttribute(
      'role',
      'alert'
    );
    expect(screen.getByRole('textbox', { name: 'Descripción' })).toHaveValue('Usa insultos.');

    api.responder(RUTA_REPORTE, {
      estado: 201,
      cuerpo: { idCasoModeracion: 7, fechaApertura: '2026-09-01T10:00:00-06:00' },
    });
    await persona.click(screen.getByRole('button', { name: 'Enviar reporte' }));

    expect(await screen.findByText(/Recibimos tu reporte/)).toHaveTextContent('sigue publicado');
    expect(api.ultima(RUTA_REPORTE)?.cuerpo).toEqual({
      motivo: 'Insultos',
      descripcion: 'Usa insultos.',
    });
  });

  it('sin comentarios publicados lo dice, y un fallo se puede reintentar', async () => {
    const persona = userEvent.setup();
    api.responder(RUTA_PERFIL, { estado: 200, cuerpo: perfilPublicoDeEjemplo() });
    api.responder(RUTA_COMENTARIOS, {
      estado: 500,
      cuerpo: cuerpoDeError(500, 'ERROR_INTERNO', 'Algo falló en Moica.'),
    });

    renderizarConProveedores(<App />, '/explorar/prestadores/1');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos cargar los comentarios.'
    );
    api.responder(RUTA_COMENTARIOS, { estado: 200, cuerpo: { comentarios: [], hayMas: false } });
    await persona.click(screen.getByRole('button', { name: 'Reintentar' }));

    await waitFor(() =>
      expect(screen.getByText(/Todavía no hay comentarios publicados/)).toBeVisible()
    );
  });
});
