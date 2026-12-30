import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useNavigate } from 'react-router';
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
import {
  renderizarConProveedores,
  seguirLaPregunta,
  SIN_EXPONER_NADA,
} from '../../../pruebas/utilidades';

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

  describe('con comentarios en pantalla', () => {
    const PAGINA_1 = 'GET /api/prestadores/1/comentarios?pagina=1';
    const REPORTAR = 'Reportar el comentario de Cliente anónimo';

    function conComentarios(hayMas = false) {
      api.responder(RUTA_PERFIL, { estado: 200, cuerpo: perfilPublicoDeEjemplo() });
      api.responder(RUTA_COMENTARIOS, {
        estado: 200,
        cuerpo: { comentarios: [comentarioPublicoDeEjemplo()], hayMas },
      });
      return renderizarConProveedores(<App />, '/explorar/prestadores/1');
    }

    function fallar(ruta: string) {
      api.responder(ruta, {
        estado: 503,
        cuerpo: cuerpoDeError(503, 'SERVICIO_NO_DISPONIBLE', 'Moica no responde ahora.'),
      });
    }

    const conSesionDe = (idUsuario: number) => ({
      estado: 200,
      cuerpo: sesionDeEjemplo({ idUsuario }),
    });

    /** El botón Atrás del navegador, que el enrutador de pruebas no tiene. */
    function Atras() {
      const navegar = useNavigate();
      return <button onClick={() => void navegar(-1)}>Atrás del navegador</button>;
    }

    async function redactarUnReporte(persona: ReturnType<typeof userEvent.setup>) {
      await persona.click(await screen.findByRole('button', { name: REPORTAR }));
      await persona.type(screen.getByRole('textbox', { name: 'Motivo' }), 'Borrador de Ana');
      await persona.type(screen.getByRole('textbox', { name: 'Descripción' }), 'Hechos de Ana.');
    }

    it('si no puede releerlos al volver, deja de mostrarlos y reintenta desde el principio', async () => {
      const persona = userEvent.setup();
      conComentarios();
      expect(await screen.findByText('Puntual y ordenado.')).toBeVisible();

      fallar(RUTA_COMENTARIOS);
      window.dispatchEvent(new Event('focus'));

      expect(await screen.findByText(/No pudimos cargar los comentarios/)).toBeVisible();
      expect(screen.queryByText('Puntual y ordenado.')).not.toBeInTheDocument();

      // Entretanto su autor lo hizo privado.
      api.responder(RUTA_COMENTARIOS, { estado: 200, cuerpo: { comentarios: [], hayMas: false } });
      const reintentar = screen.getByRole('button', { name: 'Reintentar' });
      reintentar.focus();
      await persona.keyboard('{Enter}');

      expect(await screen.findByText(/Todavía no hay comentarios publicados/)).toBeVisible();
      expect(screen.queryByText('Puntual y ordenado.')).not.toBeInTheDocument();
      // El botón desapareció: el foco se queda en la sección y no vuelve al principio.
      expect(screen.getByRole('group', { name: 'Comentarios publicados' })).toHaveFocus();
    });

    describe('al salir a un servicio y volver con Atrás', () => {
      const TEXTO = 'Puntual y ordenado.';
      const VACIA = { estado: 200, cuerpo: { comentarios: [], hayMas: false } };

      async function salirAlServicio(conFallo: boolean) {
        const persona = userEvent.setup();
        api.responder(RUTA_PERFIL, { estado: 200, cuerpo: perfilPublicoDeEjemplo() });
        api.responder('GET /api/servicios/10', {
          estado: 200,
          cuerpo: detallePublicoDeServicioDeEjemplo(),
        });
        api.responder(RUTA_COMENTARIOS, {
          estado: 200,
          cuerpo: { comentarios: [comentarioPublicoDeEjemplo()], hayMas: false },
        });
        renderizarConProveedores(
          <>
            <App />
            <Atras />
          </>,
          '/explorar/prestadores/1'
        );
        expect(await screen.findByText(TEXTO)).toBeVisible();
        if (conFallo) {
          fallar(RUTA_COMENTARIOS);
          window.dispatchEvent(new Event('focus'));
          expect(await screen.findByText(/No pudimos cargar los comentarios/)).toBeVisible();
        }
        const servicios = screen.getByRole('region', { name: 'Servicios' });
        await persona.click(within(servicios).getByRole('link'));
        await waitFor(() =>
          expect(screen.queryByRole('group', { name: 'Comentarios publicados' })).toBeNull()
        );
        return () => persona.click(screen.getByRole('button', { name: 'Atrás del navegador' }));
      }

      /** Anota si el texto llega a pintarse en algún momento, no solo al final. */
      function vigilarElTexto() {
        let visto = false;
        const observador = new MutationObserver(() => {
          visto ||= document.body.textContent.includes(TEXTO);
        });
        observador.observe(document.body, { childList: true, subtree: true, characterData: true });
        return () => visto;
      }

      it.each([
        ['tras un fallo', true],
        ['sin fallo previo', false],
      ])('no revive un comentario privatizado mientras se relee, %s', async (_, conFallo) => {
        const volver = await salirAlServicio(conFallo);
        const seVio = vigilarElTexto();
        const soltar = api.demorar(RUTA_COMENTARIOS, VACIA);
        await volver();

        expect(await screen.findByText('Cargando los comentarios…')).toBeVisible();
        // Recuperar el foco con la lectura en camino tampoco lo adelanta.
        window.dispatchEvent(new Event('focus'));
        await new Promise((seguir) => setTimeout(seguir, 100));
        soltar();
        expect(await screen.findByText(/Todavía no hay comentarios publicados/)).toBeVisible();
        expect(seVio()).toBe(false);
      });

      it('si vuelve a fallar sigue sin mostrarse, y Reintentar recupera lo que siga publicado', async () => {
        const persona = userEvent.setup();
        const volver = await salirAlServicio(true);
        const seVio = vigilarElTexto();
        await volver();
        expect(await screen.findByText(/No pudimos cargar los comentarios/)).toBeVisible();
        expect(seVio()).toBe(false);

        api.responder(RUTA_COMENTARIOS, {
          estado: 200,
          cuerpo: { comentarios: [comentarioPublicoDeEjemplo()], hayMas: false },
        });
        await persona.click(screen.getByRole('button', { name: 'Reintentar' }));
        expect(await screen.findByText(TEXTO)).toBeVisible();
        expect(screen.getByRole('group', { name: 'Comentarios publicados' })).toHaveFocus();
      });
    });

    it('un comentario que ya es privado desaparece al volver a la pestaña', async () => {
      conComentarios();
      expect(await screen.findByText('Puntual y ordenado.')).toBeVisible();

      api.responder(RUTA_COMENTARIOS, { estado: 200, cuerpo: { comentarios: [], hayMas: false } });
      window.dispatchEvent(new Event('focus'));

      expect(await screen.findByText(/Todavía no hay comentarios publicados/)).toBeVisible();
      expect(screen.queryByText('Puntual y ordenado.')).not.toBeInTheDocument();
    });

    it('si solo falla la página siguiente, conserva la lista y reintenta esa página', async () => {
      const persona = userEvent.setup();
      conComentarios(true);
      fallar(PAGINA_1);
      await persona.click(await screen.findByRole('button', { name: 'Ver más comentarios' }));

      expect(await screen.findByText(/No pudimos cargar los comentarios/)).toBeVisible();
      expect(screen.getByText('Puntual y ordenado.')).toBeVisible();

      api.responder(PAGINA_1, {
        estado: 200,
        cuerpo: {
          comentarios: [
            comentarioPublicoDeEjemplo({ referencia: 'otra', comentario: 'Volvería a llamarlo.' }),
          ],
          hayMas: false,
        },
      });
      const primeras = () => api.peticiones.filter((p) => p.ruta.endsWith('?pagina=0')).length;
      const antes = primeras();
      await persona.click(screen.getByRole('button', { name: 'Reintentar' }));

      expect(await screen.findByText('Volvería a llamarlo.')).toBeVisible();
      expect(screen.getByText('Puntual y ordenado.')).toBeVisible();
      expect(primeras()).toBe(antes);
    });

    it('pedir más mientras se revalida no descarta la revalidación', async () => {
      const persona = userEvent.setup();
      conComentarios(true);
      const verMas = await screen.findByRole('button', { name: 'Ver más comentarios' });
      api.responder(PAGINA_1, {
        estado: 200,
        cuerpo: {
          comentarios: [
            comentarioPublicoDeEjemplo({ referencia: 'otra', comentario: 'Volvería a llamarlo.' }),
          ],
          hayMas: false,
        },
      });
      const soltar = api.demorar(RUTA_COMENTARIOS, {
        estado: 200,
        cuerpo: { comentarios: [], hayMas: true },
      });
      window.dispatchEvent(new Event('focus'));
      await persona.click(verMas);
      soltar();

      expect(await screen.findByText('Volvería a llamarlo.')).toBeVisible();
      expect(screen.queryByText('Puntual y ordenado.')).not.toBeInTheDocument();
    });

    it('mientras se confirma la cuenta no se envía, y con la misma sigue lo escrito', async () => {
      const persona = userEvent.setup();
      document.cookie = 'XSRF-TOKEN=token-de-prueba';
      api.responder('GET /api/auth/sesion', conSesionDe(1));
      api.responder(RUTA_REPORTE, { estado: 201, cuerpo: { idCasoModeracion: 7 } });
      conComentarios();
      await redactarUnReporte(persona);
      const descripcion = screen.getByRole('textbox', { name: 'Descripción' });

      const soltar = api.demorar('GET /api/auth/sesion', conSesionDe(1));
      window.dispatchEvent(new Event('focus'));

      await waitFor(() => expect(descripcion).not.toBeVisible());
      expect(screen.queryByRole('button', { name: 'Enviar reporte' })).not.toBeInTheDocument();
      const comentarios = screen.getByRole('group', { name: 'Comentarios publicados' });
      expect(within(comentarios).getByText('Comprobando tu sesión…')).toBeVisible();

      soltar();
      await waitFor(() => expect(descripcion).toBeVisible());
      expect(descripcion).toHaveValue('Hechos de Ana.');
      await persona.click(screen.getByRole('button', { name: 'Enviar reporte' }));

      expect(await screen.findByText(/Recibimos tu reporte/)).toBeVisible();
      expect(api.ultima(RUTA_REPORTE)?.cabeceras).toMatchObject({ 'X-Moica-Cuenta': '1' });
    });

    it('si la cuenta es otra, el borrador se borra y no se envía nada', async () => {
      const persona = userEvent.setup();
      api.responder('GET /api/auth/sesion', conSesionDe(1));
      conComentarios();
      await redactarUnReporte(persona);

      api.responder('GET /api/auth/sesion', conSesionDe(2));
      window.dispatchEvent(new Event('focus'));

      await waitFor(() =>
        expect(screen.queryByDisplayValue('Hechos de Ana.')).not.toBeInTheDocument()
      );
      await persona.click(await screen.findByRole('button', { name: REPORTAR }));
      expect(await screen.findByRole('textbox', { name: 'Motivo' })).toHaveValue('');
      expect(api.ultima(RUTA_REPORTE)).toBeUndefined();
    });

    describe('con un reporte a medias', () => {
      const TEXTO = 'Puntual y ordenado.';
      const descripcion = () => screen.getByRole('textbox', { name: 'Descripción' });
      const grupo = () => within(screen.getByRole('group', { name: 'Comentarios publicados' }));
      const enviar = () => screen.getByRole('button', { name: 'Enviar reporte' });
      const volver = () => window.dispatchEvent(new Event('focus'));
      const pagina = (
        comentarios: ReturnType<typeof comentarioPublicoDeEjemplo>[],
        hayMas = false
      ) => api.responder(RUTA_COMENTARIOS, { estado: 200, cuerpo: { comentarios, hayMas } });

      async function abrirYRedactar(
        respuesta?: Parameters<ApiFalsa['responder']>[1],
        autor = 'Cliente anónimo'
      ) {
        const persona = userEvent.setup();
        document.cookie = 'XSRF-TOKEN=token-de-prueba';
        api.responder('GET /api/auth/sesion', conSesionDe(1));
        api.responder(RUTA_REPORTE, { estado: 201, cuerpo: { idCasoModeracion: 7 } });
        api.responder(RUTA_PERFIL, { estado: 200, cuerpo: perfilPublicoDeEjemplo() });
        if (respuesta) {
          api.responder(RUTA_COMENTARIOS, respuesta);
        } else {
          pagina([comentarioPublicoDeEjemplo()]);
        }
        renderizarConProveedores(
          <>
            <App />
            <Atras />
          </>,
          '/explorar/prestadores/1'
        );
        await persona.click(
          await screen.findByRole('button', { name: `Reportar el comentario de ${autor}` })
        );
        await persona.click(screen.getByRole('textbox', { name: 'Motivo' }));
        await persona.paste('Borrador de Ana');
        await persona.click(descripcion());
        await persona.paste('Hechos de Ana.');
        return persona;
      }

      it('un 503 de la lista lo conserva sin dejar enviarlo, y Reintentar lo recupera', async () => {
        const persona = await abrirYRedactar();
        fallar(RUTA_COMENTARIOS);
        volver();

        expect(await screen.findByText(/No pudimos cargar los comentarios/)).toBeVisible();
        expect(screen.queryByText(TEXTO)).not.toBeInTheDocument();
        expect(descripcion()).toHaveValue('Hechos de Ana.');
        expect(enviar()).toBeDisabled();
        expect(enviar()).toHaveAccessibleDescription(
          /No sabemos si este comentario sigue publicado/
        );
        await persona.type(screen.getByRole('textbox', { name: 'Motivo' }), '{Enter}');
        expect(api.ultima(RUTA_REPORTE)).toBeUndefined();

        pagina([comentarioPublicoDeEjemplo()]);
        await persona.click(grupo().getByRole('button', { name: 'Reintentar' }));
        expect(await screen.findByText(TEXTO)).toBeVisible();
        expect(descripcion()).toHaveValue('Hechos de Ana.');
        await persona.click(enviar());
        expect(await screen.findByText(/Recibimos tu reporte/)).toBeVisible();
        expect(api.ultima(RUTA_REPORTE)?.cabeceras).toMatchObject({ 'X-Moica-Cuenta': '1' });
      });

      it('si el comentario deja de publicarse, conserva lo escrito y no lo pasa a otro', async () => {
        const persona = await abrirYRedactar();
        // Al cambiar de privacidad estrena referencia: el mismo texto ya es otro comentario.
        pagina([comentarioPublicoDeEjemplo({ referencia: 'otra', nombreAutor: 'Zoe Ficticia' })]);
        volver();

        expect(await screen.findByText(/ya no está publicado/)).toBeVisible();
        expect(descripcion()).toHaveValue('Hechos de Ana.');
        expect(enviar()).toBeDisabled();
        expect(screen.queryByRole('button', { name: REPORTAR })).not.toBeInTheDocument();
        expect(screen.queryByText('Cliente anónimo')).not.toBeInTheDocument();
        const otro = screen.getByRole('button', { name: 'Reportar el comentario de Zoe Ficticia' });
        expect(otro).toHaveAttribute('aria-expanded', 'false');

        await persona.click(screen.getByRole('button', { name: 'Descartar' }));
        expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
        expect(screen.getByRole('group', { name: 'Comentarios publicados' })).toHaveFocus();
        await persona.click(otro);
        expect(descripcion()).toHaveValue('');
        expect(api.ultima(RUTA_REPORTE)).toBeUndefined();
      });

      it('si quedan páginas por ver, no afirma que ya no esté publicado', async () => {
        await abrirYRedactar();
        pagina([comentarioPublicoDeEjemplo({ referencia: 'otra', comentario: 'Otro.' })], true);
        volver();

        expect(await screen.findByText(/ya no aparece entre los de esta página/)).toBeVisible();
        expect(enviar()).toBeDisabled();
        expect(descripcion()).toHaveValue('Hechos de Ana.');
      });

      it('si el servidor dice que ya no existe, relee la lista y deja de mostrarlo', async () => {
        const persona = await abrirYRedactar();
        api.responder(RUTA_REPORTE, {
          estado: 404,
          cuerpo: cuerpoDeError(404, 'COMENTARIO_NO_ENCONTRADO', 'Ese comentario ya no está.'),
        });
        pagina([]);
        await persona.click(enviar());

        expect(await screen.findByText(/ya no está publicado/)).toBeVisible();
        expect(screen.queryByText(TEXTO)).not.toBeInTheDocument();
        expect(descripcion()).toHaveValue('Hechos de Ana.');
        expect(enviar()).toBeDisabled();
      });

      describe('cuando el servidor contesta que ese comentario ya no está', () => {
        const VECINO = comentarioPublicoDeEjemplo({
          referencia: 'vecino',
          comentario: 'Vecino.',
          nombreAutor: 'Otra Persona',
        });
        const YA_NO = {
          estado: 404,
          cuerpo: cuerpoDeError(404, 'COMENTARIO_NO_ENCONTRADO', 'Ya no está.'),
        };
        const lista = (...comentarios: (typeof VECINO)[]) => ({
          estado: 200,
          cuerpo: { comentarios, hayMas: false },
        });
        const envios = () => api.peticiones.filter((p) => p.metodo === 'POST').length;
        const alMotivo = () => screen.getByRole('textbox', { name: 'Motivo' });

        /** Lo escrito sigue ahí, del comentario no queda nada y no hay forma de reenviarlo. */
        async function comprobarQueSoloQuedaLoEscrito(
          persona: ReturnType<typeof userEvent.setup>,
          autor: string
        ) {
          expect(screen.queryByText(TEXTO)).not.toBeInTheDocument();
          expect(screen.queryByText(autor)).not.toBeInTheDocument();
          expect(alMotivo()).toHaveValue('Borrador de Ana');
          expect(descripcion()).toHaveValue('Hechos de Ana.');
          expect(enviar()).toBeDisabled();
          // Se dice una sola vez, como alerta, y la misma frase explica por qué no se puede enviar.
          const formulario = within(descripcion().closest('form') as HTMLElement);
          const aviso = formulario.getByRole('alert');
          expect(aviso).toHaveTextContent(/ya no está publicado.*sigue aquí.*copiar/);
          expect(formulario.queryByRole('status')).not.toBeInTheDocument();
          expect(screen.getAllByText(/ya no está/i)).toEqual([aviso]);
          expect(enviar()).toHaveAccessibleDescription(aviso.textContent);
          await persona.type(alMotivo(), '{Enter}');
          await persona.click(enviar());
          expect(envios()).toBe(1);
        }

        it.each([
          ['firmado, con clic', 'Zoe Ficticia', false],
          ['firmado, con Enter', 'Zoe Ficticia', true],
          ['anónimo, con clic', null, false],
          ['anónimo, con Enter', null, true],
        ])('lo retira sin esperar la relectura: %s', async (_, nombreAutor, conEnter) => {
          const autor = nombreAutor ?? 'Cliente anónimo';
          const persona = await abrirYRedactar(
            lista(comentarioPublicoDeEjemplo({ nombreAutor }), VECINO),
            autor
          );
          api.responder(RUTA_REPORTE, YA_NO);
          const soltar = api.demorar(RUTA_COMENTARIOS, lista(VECINO));
          await (conEnter ? persona.type(alMotivo(), '{Enter}') : persona.click(enviar()));

          expect(await grupo().findByRole('alert')).toBeVisible();
          await comprobarQueSoloQuedaLoEscrito(persona, autor);
          // El de al lado sigue siendo válido: no se esconde por este.
          expect(screen.getByText('Vecino.')).toBeVisible();

          soltar();
          await waitFor(() =>
            expect(screen.getByRole('group', { name: 'Comentarios publicados' })).toHaveAttribute(
              'aria-busy',
              'false'
            )
          );
          await comprobarQueSoloQuedaLoEscrito(persona, autor);
        });

        it.each([
          ['llega antes que la nueva', true],
          ['llega después que la nueva', false],
        ])('una lectura que salió antes no lo repone: %s', async (_, viejaPrimero) => {
          const persona = await abrirYRedactar();
          // El mismo texto, publicado otra vez y ahora con firma: es otro comentario.
          const otra = comentarioPublicoDeEjemplo({
            referencia: 'otra',
            nombreAutor: 'Zoe Ficticia',
          });
          const soltarVieja = api.demorar(RUTA_COMENTARIOS, lista(comentarioPublicoDeEjemplo()));
          volver();
          await waitFor(() => expect(descripcion()).toBeVisible());
          const soltarNueva = api.demorar(RUTA_COMENTARIOS, lista(otra));
          api.responder(RUTA_REPORTE, YA_NO);
          await persona.click(enviar());
          expect(await grupo().findByRole('alert')).toBeVisible();

          const [primera, segunda] = viejaPrimero
            ? [soltarVieja, soltarNueva]
            : [soltarNueva, soltarVieja];
          primera();
          await new Promise((seguir) => setTimeout(seguir, 50));
          expect(screen.queryByRole('button', { name: REPORTAR })).not.toBeInTheDocument();
          segunda();

          const abrirElOtro = await screen.findByRole('button', { name: /de Zoe Ficticia/ });
          await new Promise((seguir) => setTimeout(seguir, 50));
          expect(screen.queryByRole('button', { name: REPORTAR })).not.toBeInTheDocument();
          expect(abrirElOtro).toHaveAttribute('aria-expanded', 'false');
          expect(descripcion()).toHaveValue('Hechos de Ana.');
          expect(enviar()).toBeDisabled();
          await persona.click(screen.getByRole('button', { name: 'Descartar' }));
          await persona.click(abrirElOtro);
          expect(descripcion()).toHaveValue('');
          expect(envios()).toBe(1);
        });

        it('si la persona ya salió de la página, al volver tampoco lo repone', async () => {
          const persona = await abrirYRedactar();
          const responder404 = api.demorar(RUTA_REPORTE, YA_NO);
          await persona.click(enviar());
          const soltarVieja = api.demorar(RUTA_COMENTARIOS, lista(comentarioPublicoDeEjemplo()));
          volver();
          api.responder('GET /api/servicios/10', {
            estado: 200,
            cuerpo: detallePublicoDeServicioDeEjemplo(),
          });
          const servicios = screen.getByRole('region', { name: 'Servicios' });
          await persona.click(within(servicios).getByRole('link'));
          await waitFor(() => expect(screen.queryByText(TEXTO)).not.toBeInTheDocument());

          api.responder(RUTA_COMENTARIOS, lista(VECINO));
          responder404();
          await new Promise((seguir) => setTimeout(seguir, 50));
          await persona.click(screen.getByRole('button', { name: 'Atrás del navegador' }));
          soltarVieja();
          expect(await screen.findByText('Vecino.')).toBeVisible();
          expect(screen.queryByText(TEXTO)).not.toBeInTheDocument();
        });

        it('con más páginas dice que ya no está, y no manda a buscarlo', async () => {
          const persona = await abrirYRedactar({
            estado: 200,
            cuerpo: { comentarios: [comentarioPublicoDeEjemplo(), VECINO], hayMas: true },
          });
          api.responder(RUTA_REPORTE, YA_NO);
          pagina([VECINO], true);
          await persona.click(enviar());

          expect(await grupo().findByRole('alert')).toBeVisible();
          await comprobarQueSoloQuedaLoEscrito(persona, 'no hay firma');
          expect(screen.getByRole('button', { name: 'Ver más comentarios' })).toBeVisible();
        });

        it('si la relectura falla sigue sin enviarse, y vuelve solo si el servidor lo publica', async () => {
          const persona = await abrirYRedactar();
          api.responder(RUTA_REPORTE, YA_NO);
          fallar(RUTA_COMENTARIOS);
          await persona.click(enviar());
          expect(await screen.findByText(/No pudimos cargar los comentarios/)).toBeVisible();
          await comprobarQueSoloQuedaLoEscrito(persona, 'Cliente anónimo');

          // La misma referencia puede volver: el perfil del prestador estuvo oculto un momento.
          pagina([comentarioPublicoDeEjemplo()]);
          await persona.click(grupo().getByRole('button', { name: 'Reintentar' }));
          expect(await screen.findByText(TEXTO)).toBeVisible();
          expect(descripcion()).toHaveValue('Hechos de Ana.');
          expect(enviar()).toBeEnabled();
        });
      });

      it('otro fallo al enviar se sigue contando aparte y se puede reintentar', async () => {
        const persona = await abrirYRedactar();
        fallar(RUTA_REPORTE);
        await persona.click(enviar());
        const aviso = await grupo().findByRole('alert');
        expect(screen.getByText(/Se abrirá un caso/)).toBeVisible();
        expect(screen.getByText(TEXTO)).toBeVisible();
        expect(enviar()).toBeEnabled();

        // Son dos cosas distintas: que no se envió y que no se sabe si sigue publicado.
        fallar(RUTA_COMENTARIOS);
        volver();
        expect(await screen.findByText(/No sabemos si este comentario/)).toBeVisible();
        expect(aviso).toBeVisible();

        pagina([comentarioPublicoDeEjemplo()]);
        api.responder(RUTA_REPORTE, { estado: 201, cuerpo: { idCasoModeracion: 7 } });
        await persona.click(grupo().getByRole('button', { name: 'Reintentar' }));
        await waitFor(() => expect(enviar()).toBeEnabled());
        await persona.click(enviar());
        expect(await screen.findByText(/Recibimos tu reporte/)).toBeVisible();
      });

      it.each([
        ['la lista falla', () => fallar(RUTA_COMENTARIOS)],
        ['el comentario ya no está', () => pagina([])],
      ])('entra otra cuenta mientras %s y el borrador no le llega', async (_, preparar) => {
        const persona = await abrirYRedactar();
        preparar();
        volver();
        await waitFor(() => expect(enviar()).toBeDisabled());

        api.responder('GET /api/auth/sesion', conSesionDe(2));
        volver();
        await waitFor(() =>
          expect(screen.queryByDisplayValue('Hechos de Ana.')).not.toBeInTheDocument()
        );
        // Ni siquiera si después vuelve la primera.
        api.responder('GET /api/auth/sesion', conSesionDe(1));
        pagina([comentarioPublicoDeEjemplo()]);
        volver();
        await persona.click(await screen.findByRole('button', { name: REPORTAR }));
        expect(await screen.findByRole('textbox', { name: 'Motivo' })).toHaveValue('');
        expect(api.ultima(RUTA_REPORTE)).toBeUndefined();
      });

      it('si a la vez falla la sesión, se tapa y vuelve entero con la misma cuenta', async () => {
        const persona = await abrirYRedactar();
        const campo = descripcion();
        fallar(RUTA_COMENTARIOS);
        fallar('GET /api/auth/sesion');
        volver();
        await waitFor(() => expect(campo).not.toBeVisible());
        expect(await grupo().findByText(/No pudimos comprobar tu sesión/)).toBeVisible();

        api.responder('GET /api/auth/sesion', conSesionDe(1));
        pagina([comentarioPublicoDeEjemplo()]);
        volver();
        await waitFor(() => expect(campo).toBeVisible());
        expect(await screen.findByText(TEXTO)).toBeVisible();
        expect(campo).toHaveValue('Hechos de Ana.');
        await persona.click(enviar());
        expect(await screen.findByText(/Recibimos tu reporte/)).toBeVisible();
      });

      it('el acuse no se repite ni ofrece reportar otra vez después de un fallo', async () => {
        const persona = await abrirYRedactar();
        await persona.click(enviar());
        expect(await screen.findByText(/Recibimos tu reporte/)).toBeVisible();
        fallar(RUTA_COMENTARIOS);
        volver();
        expect(await screen.findByText(/No pudimos cargar los comentarios/)).toBeVisible();
        // Dice que el comentario sigue publicado, y ahora no se sabe.
        expect(screen.queryByText(/Recibimos tu reporte/)).not.toBeInTheDocument();

        pagina([comentarioPublicoDeEjemplo()]);
        await persona.click(grupo().getByRole('button', { name: 'Reintentar' }));
        expect(await screen.findByText(/Recibimos tu reporte/)).toBeVisible();
        expect(screen.queryByRole('button', { name: REPORTAR })).not.toBeInTheDocument();
      });
    });

    it('la respuesta que llega después del cambio de cuenta no se atribuye a la nueva', async () => {
      const persona = userEvent.setup();
      document.cookie = 'XSRF-TOKEN=token-de-prueba';
      api.responder('GET /api/auth/sesion', conSesionDe(1));
      conComentarios();
      await redactarUnReporte(persona);
      const soltar = api.demorar(RUTA_REPORTE, { estado: 201, cuerpo: { idCasoModeracion: 7 } });
      await persona.click(screen.getByRole('button', { name: 'Enviar reporte' }));
      await waitFor(() => expect(api.ultima(RUTA_REPORTE)).toBeDefined());

      api.responder('GET /api/auth/sesion', conSesionDe(2));
      window.dispatchEvent(new Event('focus'));
      await waitFor(() =>
        expect(screen.queryByDisplayValue('Hechos de Ana.')).not.toBeInTheDocument()
      );
      soltar();

      await persona.click(await screen.findByRole('button', { name: REPORTAR }));
      expect(await screen.findByRole('textbox', { name: 'Motivo' })).toHaveValue('');
      expect(screen.queryByText(/Recibimos tu reporte/)).not.toBeInTheDocument();
    });

    it.each([
      [
        'confirmado avisa a las demás pestañas sin decir nada más',
        { estado: 201, cuerpo: {} },
        [null],
      ],
      [
        'rechazado no avisa',
        { estado: 409, cuerpo: cuerpoDeError(409, 'REPORTE_DUPLICADO', 'Ya lo reportaste.') },
        [],
      ],
    ])('un reporte %s', async (_, respuesta, esperados) => {
      const persona = userEvent.setup();
      const otraPestania = new BroadcastChannel('moica-sesion');
      try {
        api.responder('GET /api/auth/sesion', conSesionDe(1));
        conComentarios();
        await redactarUnReporte(persona);
        const avisos: unknown[] = [];
        otraPestania.onmessage = ({ data }) => avisos.push(data);
        api.responder(RUTA_REPORTE, respuesta);
        await persona.click(screen.getByRole('button', { name: 'Enviar reporte' }));

        await screen.findByText(/Recibimos tu reporte|Ya lo reportaste/);
        await new Promise((seguir) => setTimeout(seguir, 50));
        expect(avisos).toEqual(esperados);
      } finally {
        otraPestania.close();
      }
    });

    it.each([
      ['enviar el reporte', 'Enviar reporte', RUTA_REPORTE],
      ['guardar al prestador', 'Guardar prestador', 'PUT /api/guardados/prestadores/1'],
    ])(
      'si el servidor avisa al %s, tapa el borrador antes de preguntar',
      async (_, boton, ruta) => {
        const persona = userEvent.setup();
        document.cookie = 'XSRF-TOKEN=token-de-prueba';
        api.responder('GET /api/auth/sesion', conSesionDe(1));
        api.responder('GET /api/guardados', {
          estado: 200,
          cuerpo: { servicios: [], prestadores: [] },
        });
        conComentarios();
        await redactarUnReporte(persona);
        const { muestras } = seguirLaPregunta(screen.getByDisplayValue('Hechos de Ana.'));
        const soltar = api.demorar('GET /api/auth/sesion', conSesionDe(2));
        api.responder(ruta, {
          estado: 409,
          cuerpo: cuerpoDeError(409, 'CUENTA_CAMBIADA', 'La cuenta abierta cambió.'),
        });

        await persona.click(await screen.findByRole('button', { name: boton }));

        await waitFor(() => expect(muestras).toHaveLength(3));
        expect(muestras).toEqual(SIN_EXPONER_NADA);
        soltar();
        await waitFor(() =>
          expect(screen.queryByDisplayValue('Hechos de Ana.')).not.toBeInTheDocument()
        );
        expect(
          api.peticiones.filter(({ metodo, ruta: pedida }) => `${metodo} ${pedida}` === ruta)
        ).toHaveLength(1);
      }
    );

    it('si el servidor avisa primero del cambio, vuelve a preguntar quién está', async () => {
      const persona = userEvent.setup();
      document.cookie = 'XSRF-TOKEN=token-de-prueba';
      api.responder('GET /api/auth/sesion', conSesionDe(1));
      conComentarios();
      await redactarUnReporte(persona);
      api.responder('GET /api/auth/sesion', conSesionDe(2));
      api.responder(RUTA_REPORTE, {
        estado: 409,
        cuerpo: cuerpoDeError(
          409,
          'CUENTA_CAMBIADA',
          'La cuenta abierta en este navegador cambió.'
        ),
      });

      await persona.click(screen.getByRole('button', { name: 'Enviar reporte' }));

      await waitFor(() =>
        expect(screen.queryByDisplayValue('Hechos de Ana.')).not.toBeInTheDocument()
      );
    });
  });
});
