import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Route, Routes } from 'react-router';

import {
  casoAdministrativoDeEjemplo,
  cuerpoDeError,
  expedienteDeCasoDeEjemplo,
  instalarApiFalsa,
  sesionDeEjemplo,
  versionDeCasoDeEjemplo,
  type ApiFalsa,
} from '../../../pruebas/apiFalsa';
import App from '../../../App';
import {
  aLaVista,
  renderizarConProveedores,
  seguirLaPregunta,
  SIN_EXPONER_NADA,
} from '../../../pruebas/utilidades';
import ExpedienteDeCaso from './ExpedienteDeCaso';

/**
 * El expediente: qué se lee, qué acciones se ofrecen y qué pasa cuando alguien se adelanta.
 *
 * Que un botón aparezca o no es experiencia, no seguridad: el backend rechaza igual a quien no
 * lleva el caso. Lo que se comprueba aquí es que la pantalla no proponga lo que la API va a
 * rechazar, que el hilo privado no se descargue sin que nadie lo pida y que un conflicto se explique
 * en lugar de dejar el estado viejo.
 */

const RUTA_SESION = 'GET /api/auth/sesion';
const RUTA_EXPEDIENTE = 'GET /api/admin/casos/5';
const RUTA_MENSAJES = 'GET /api/admin/casos/5/mensajes';
const RUTA_ADMINISTRADORES = 'GET /api/admin/administradores';
const RUTA_ASIGNACION = 'POST /api/admin/casos/5/asignacion';
const RUTA_REVISION = 'POST /api/admin/casos/5/revision';
const RUTA_CIERRE = 'POST /api/admin/casos/5/cierre';

function montar() {
  return renderizarConProveedores(
    <Routes>
      <Route path="/admin/casos/:idCaso" element={<ExpedienteDeCaso />} />
    </Routes>,
    '/admin/casos/5'
  );
}

describe('expediente de un caso de moderación', () => {
  let api: ApiFalsa;

  beforeEach(() => {
    api = instalarApiFalsa();
    document.cookie = 'XSRF-TOKEN=token-de-prueba';
    api.responder(RUTA_SESION, {
      estado: 200,
      cuerpo: sesionDeEjemplo({
        esAdministrador: true,
        segundoFactorRequerido: true,
        segundoFactorVerificado: true,
      }),
    });
    api.responder(RUTA_ADMINISTRADORES, {
      estado: 200,
      cuerpo: [{ idAdministrador: 9, nombreCompleto: 'Lucía Moderadora' }],
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('reúne el reporte, la solicitud, las evidencias y el historial', async () => {
    api.responder(RUTA_EXPEDIENTE, { estado: 200, cuerpo: expedienteDeCasoDeEjemplo() });

    montar();

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Trato irrespetuoso' })
    ).toBeInTheDocument();
    expect(screen.getByText('Usó insultos y no terminó el trabajo acordado.')).toBeInTheDocument();
    expect(screen.getByText('Reparación de fugas')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Tubería reparada' })).toBeInTheDocument();
    expect(screen.getByText('Caso abierto')).toBeInTheDocument();
    expect(screen.getByText('Versión vigente')).toBeInTheDocument();
  });

  it('muestra las etiquetas vigentes en solo lectura', async () => {
    api.responder(RUTA_EXPEDIENTE, {
      estado: 200,
      cuerpo: expedienteDeCasoDeEjemplo({ etiquetasDelServicio: ['Lenovo', 'A domicilio'] }),
    });

    montar();

    expect(await screen.findByText('Lenovo, A domicilio')).toBeVisible();
    expect(screen.getByText('Etiquetas vigentes del servicio')).toBeVisible();
    expect(screen.queryByRole('button', { name: /etiqueta/i })).not.toBeInTheDocument();
  });

  it('no descarga el hilo privado hasta que alguien pide verlo', async () => {
    api.responder(RUTA_EXPEDIENTE, { estado: 200, cuerpo: expedienteDeCasoDeEjemplo() });
    api.responder(RUTA_MENSAJES, {
      estado: 200,
      cuerpo: [
        {
          idMensajeSolicitud: 1,
          idSolicitudServicio: 21,
          idRemitente: 2,
          nombreRemitente: 'Ana Cliente',
          contenido: '¿A qué hora llegas?',
          fechaEnvio: '2026-08-29T11:00:00-06:00',
        },
      ],
    });

    montar();
    await screen.findByRole('heading', { level: 1, name: 'Trato irrespetuoso' });

    expect(api.ultima(RUTA_MENSAJES)).toBeUndefined();

    await userEvent.click(screen.getByRole('button', { name: 'Ver los mensajes' }));

    expect(await screen.findByText('¿A qué hora llegas?')).toBeInTheDocument();
    expect(api.ultima(RUTA_MENSAJES)).toBeDefined();
  });

  it('no ofrece revisar ni cerrar a quien no lleva el caso', async () => {
    api.responder(RUTA_EXPEDIENTE, {
      estado: 200,
      cuerpo: expedienteDeCasoDeEjemplo({
        caso: casoAdministrativoDeEjemplo({
          idAdministradorResponsable: 9,
          nombreAdministradorResponsable: 'Lucía Moderadora',
        }),
        puedeResolver: false,
      }),
    });

    montar();
    await screen.findByRole('heading', { level: 1, name: 'Trato irrespetuoso' });

    expect(screen.queryByRole('button', { name: 'Iniciar la revisión' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cerrar el caso' })).not.toBeInTheDocument();
    expect(
      screen.getByText(/Solo quien lo tiene asignado puede iniciar la revisión/)
    ).toBeInTheDocument();
  });

  it('asigna el caso a la persona elegida', async () => {
    api.responder(RUTA_EXPEDIENTE, { estado: 200, cuerpo: expedienteDeCasoDeEjemplo() });
    api.responder(RUTA_ASIGNACION, { estado: 200, cuerpo: expedienteDeCasoDeEjemplo() });

    montar();
    await screen.findByRole('heading', { level: 1, name: 'Trato irrespetuoso' });

    // El desplegable nace deshabilitado hasta que llega la lista de personas.
    await screen.findByRole('option', { name: 'Lucía Moderadora' });
    await userEvent.selectOptions(screen.getByLabelText('Asignar responsable'), 'Lucía Moderadora');
    await userEvent.click(screen.getByRole('button', { name: 'Asignar' }));

    await waitFor(() => expect(api.ultima(RUTA_ASIGNACION)).toBeDefined());
    expect(api.ultima(RUTA_ASIGNACION)?.cuerpo).toEqual({ idAdministrador: 9 });
  });

  it('quien lleva el caso puede iniciar la revisión', async () => {
    api.responder(RUTA_EXPEDIENTE, {
      estado: 200,
      cuerpo: expedienteDeCasoDeEjemplo({
        caso: casoAdministrativoDeEjemplo({
          idAdministradorResponsable: 9,
          nombreAdministradorResponsable: 'Lucía Moderadora',
        }),
        puedeResolver: true,
      }),
    });
    api.responder(RUTA_REVISION, { estado: 200, cuerpo: expedienteDeCasoDeEjemplo() });

    montar();
    await screen.findByRole('heading', { level: 1, name: 'Trato irrespetuoso' });

    await userEvent.click(screen.getByRole('button', { name: 'Iniciar la revisión' }));

    await waitFor(() => expect(api.ultima(RUTA_REVISION)).toBeDefined());
  });

  it('el cierre envía resultado y resolución juntos, y no se activa sin texto', async () => {
    api.responder(RUTA_EXPEDIENTE, {
      estado: 200,
      cuerpo: expedienteDeCasoDeEjemplo({
        caso: casoAdministrativoDeEjemplo({
          estadoActual: 'EN_REVISION',
          idAdministradorResponsable: 9,
          nombreAdministradorResponsable: 'Lucía Moderadora',
        }),
        puedeResolver: true,
      }),
    });
    api.responder(RUTA_CIERRE, { estado: 200, cuerpo: expedienteDeCasoDeEjemplo() });

    montar();
    await screen.findByRole('heading', { level: 1, name: 'Trato irrespetuoso' });

    const cerrar = screen.getByRole('button', { name: 'Cerrar el caso' });
    expect(cerrar).toBeDisabled();

    await userEvent.click(screen.getByRole('radio', { name: /Desestimado/ }));
    await userEvent.type(screen.getByLabelText('Resolución'), 'No se acreditó la conducta.');
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar el caso' }));

    await waitFor(() => expect(api.ultima(RUTA_CIERRE)).toBeDefined());
    expect(api.ultima(RUTA_CIERRE)?.cuerpo).toEqual({
      resultado: 'DESESTIMADO',
      resolucion: 'No se acreditó la conducta.',
    });
  });

  it('advierte que cerrar no aplica ninguna medida', async () => {
    api.responder(RUTA_EXPEDIENTE, {
      estado: 200,
      cuerpo: expedienteDeCasoDeEjemplo({
        caso: casoAdministrativoDeEjemplo({
          estadoActual: 'EN_REVISION',
          idAdministradorResponsable: 9,
          nombreAdministradorResponsable: 'Lucía Moderadora',
        }),
        puedeResolver: true,
      }),
    });

    montar();
    await screen.findByRole('heading', { level: 1, name: 'Trato irrespetuoso' });

    expect(
      screen.getByText(/No aplica ninguna medida ni cambia el estado de la cuenta reportada/)
    ).toBeInTheDocument();
  });

  it('explica el conflicto cuando otra persona se adelantó', async () => {
    api.responder(RUTA_EXPEDIENTE, {
      estado: 200,
      cuerpo: expedienteDeCasoDeEjemplo({
        caso: casoAdministrativoDeEjemplo({
          idAdministradorResponsable: 9,
          nombreAdministradorResponsable: 'Lucía Moderadora',
        }),
        puedeResolver: true,
      }),
    });
    api.responder(RUTA_REVISION, {
      estado: 409,
      cuerpo: cuerpoDeError(
        409,
        'TRANSICION_NO_PERMITIDA',
        'Esa acción no está disponible: el caso está en estado CERRADO.'
      ),
    });

    montar();
    await screen.findByRole('heading', { level: 1, name: 'Trato irrespetuoso' });

    await userEvent.click(screen.getByRole('button', { name: 'Iniciar la revisión' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Esa acción no está disponible: el caso está en estado CERRADO.'
    );
  });

  it('muestra la resolución vigente de un caso ya cerrado y no ofrece decidir', async () => {
    api.responder(RUTA_EXPEDIENTE, {
      estado: 200,
      cuerpo: expedienteDeCasoDeEjemplo({
        caso: casoAdministrativoDeEjemplo({
          estadoActual: 'CERRADO',
          resultadoActual: 'PROCEDENTE',
          idAdministradorResponsable: 9,
          nombreAdministradorResponsable: 'Lucía Moderadora',
        }),
        resolucionActual: 'La conducta reportada quedó acreditada.',
        puedeResolver: true,
        historial: [
          versionDeCasoDeEjemplo({
            esVersionActual: false,
            fechaFinVigencia: '2026-08-30T13:00:00-06:00',
          }),
          versionDeCasoDeEjemplo({
            idHistorialCaso: 91,
            numeroVersion: 2,
            tipoEvento: 'RESOLUCION_REGISTRADA',
            tipoActor: 'ADMINISTRADOR',
            nombreActor: 'Lucía Moderadora',
            estadoCaso: 'CERRADO',
            resultadoCaso: 'PROCEDENTE',
            detalleCambio: 'El caso se cerró con resultado PROCEDENTE y su resolución.',
            fechaInicioVigencia: '2026-08-30T13:00:00-06:00',
          }),
        ],
      }),
    });

    montar();
    await screen.findByRole('heading', { level: 1, name: 'Trato irrespetuoso' });

    expect(screen.getByText('La conducta reportada quedó acreditada.')).toBeInTheDocument();
    // El estado y el resultado se pintan en el mismo párrafo, en dos nodos.
    expect(screen.getByText(/Cerrado/).textContent).toContain('Procedente');
    expect(screen.queryByRole('button', { name: 'Cerrar el caso' })).not.toBeInTheDocument();
    // Un caso cerrado tampoco se reasigna: la API responde 409.
    expect(screen.queryByLabelText(/Reasignar/)).not.toBeInTheDocument();
  });
  it('el historial nombra al responsable de cada versión, aparte de quien la originó', async () => {
    api.responder(RUTA_EXPEDIENTE, {
      estado: 200,
      cuerpo: expedienteDeCasoDeEjemplo({
        historial: [
          versionDeCasoDeEjemplo({
            esVersionActual: false,
            fechaFinVigencia: '2026-08-30T13:00:00-06:00',
          }),
          versionDeCasoDeEjemplo({
            idHistorialCaso: 91,
            numeroVersion: 2,
            tipoEvento: 'RESPONSABLE_ASIGNADO',
            tipoActor: 'ADMINISTRADOR',
            idActor: 9,
            nombreActor: 'Lucía Moderadora',
            idAdministradorResponsable: 12,
            nombreAdministradorResponsable: 'Carlos Moderador',
            detalleCambio: 'El caso se asignó a una persona administradora responsable.',
            fechaInicioVigencia: '2026-08-30T13:00:00-06:00',
          }),
        ],
      }),
    });

    montar();
    await screen.findByRole('heading', { level: 1, name: 'Trato irrespetuoso' });

    // Quien ejecutó la acción y quien quedó a cargo son personas distintas, y el
    // historial tiene que poder distinguirlas.
    const asignacion = screen.getByText('Responsable asignado').closest('li');
    expect(asignacion).not.toBeNull();
    expect(asignacion).toHaveTextContent('Lucía Moderadora');
    expect(asignacion).toHaveTextContent('Responsable entonces: Carlos Moderador');
    expect(asignacion).not.toHaveTextContent('Responsable entonces: Lucía Moderadora');

    // La apertura no tuvo responsable: no se inventa ninguno.
    const apertura = screen.getByText('Caso abierto').closest('li');
    expect(apertura).not.toHaveTextContent('Responsable entonces:');
  });

  it('el aviso del 409 sobrevive al refresco que oculta la acción', async () => {
    api.responder(RUTA_EXPEDIENTE, {
      estado: 200,
      cuerpo: expedienteDeCasoDeEjemplo({
        caso: casoAdministrativoDeEjemplo({
          idAdministradorResponsable: 9,
          nombreAdministradorResponsable: 'Lucía Moderadora',
        }),
        puedeResolver: true,
      }),
    });
    montar();
    await screen.findByRole('button', { name: 'Iniciar la revisión' });

    // Otra persona cerró el caso entre que se pintó la pantalla y se pulsó: la
    // acción responde 409 y el refresco trae ya el caso cerrado.
    api.responder(RUTA_REVISION, {
      estado: 409,
      cuerpo: cuerpoDeError(
        409,
        'TRANSICION_NO_PERMITIDA',
        'Esa acción no está disponible: el caso está en estado CERRADO.'
      ),
    });
    api.responder(RUTA_EXPEDIENTE, {
      estado: 200,
      cuerpo: expedienteDeCasoDeEjemplo({
        caso: casoAdministrativoDeEjemplo({
          estadoActual: 'CERRADO',
          resultadoActual: 'PROCEDENTE',
          idAdministradorResponsable: 9,
          nombreAdministradorResponsable: 'Lucía Moderadora',
        }),
        resolucionActual: 'Otra persona ya lo resolvió.',
        puedeResolver: true,
      }),
    });

    await userEvent.click(screen.getByRole('button', { name: 'Iniciar la revisión' }));

    // El refresco ya terminó: el caso se ve cerrado y las acciones desaparecieron.
    await screen.findByText('Otra persona ya lo resolvió.');
    expect(screen.queryByRole('button', { name: 'Iniciar la revisión' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Reasignar|Asignar responsable/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cerrar el caso' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Asignar' })).not.toBeInTheDocument();

    // Y aun así el aviso sigue en pantalla: es lo único que explica por qué.
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Esa acción no está disponible: el caso está en estado CERRADO.'
    );
  });

  it('el aviso del 403 sobrevive al refresco que quita el permiso de resolver', async () => {
    api.responder(RUTA_EXPEDIENTE, {
      estado: 200,
      cuerpo: expedienteDeCasoDeEjemplo({
        caso: casoAdministrativoDeEjemplo({
          estadoActual: 'EN_REVISION',
          idAdministradorResponsable: 9,
          nombreAdministradorResponsable: 'Lucía Moderadora',
        }),
        puedeResolver: true,
      }),
    });
    montar();
    await screen.findByRole('button', { name: 'Cerrar el caso' });

    // El caso se reasignó mientras se escribía la resolución: cerrar responde 403
    // y el refresco trae ya `puedeResolver: false`.
    api.responder(RUTA_CIERRE, {
      estado: 403,
      cuerpo: cuerpoDeError(
        403,
        'CASO_DE_OTRO_ADMINISTRADOR',
        'Este caso lo lleva otra persona administradora.'
      ),
    });
    api.responder(RUTA_EXPEDIENTE, {
      estado: 200,
      cuerpo: expedienteDeCasoDeEjemplo({
        caso: casoAdministrativoDeEjemplo({
          estadoActual: 'EN_REVISION',
          idAdministradorResponsable: 12,
          nombreAdministradorResponsable: 'Carlos Moderador',
        }),
        puedeResolver: false,
      }),
    });

    await userEvent.type(screen.getByLabelText('Resolución'), 'Quedó acreditado.');
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar el caso' }));

    // El refresco ya terminó: el formulario de cierre desapareció con el permiso.
    await screen.findByText(/Responsable: Carlos Moderador/);
    expect(screen.queryByRole('button', { name: 'Cerrar el caso' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Resolución')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Iniciar la revisión' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Reasignar a otra persona')).toBeEnabled();

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Este caso lo lleva otra persona administradora.'
    );

    // Recuperar la asignación es una acción posterior válida. Su éxito no debe
    // seguir acompañado del error de cierre anterior.
    const recuperado = expedienteDeCasoDeEjemplo({
      caso: casoAdministrativoDeEjemplo({
        estadoActual: 'EN_REVISION',
        idAdministradorResponsable: 9,
        nombreAdministradorResponsable: 'Lucía Moderadora',
      }),
      puedeResolver: true,
    });
    api.responder(RUTA_ASIGNACION, { estado: 200, cuerpo: recuperado });
    api.responder(RUTA_EXPEDIENTE, { estado: 200, cuerpo: recuperado });
    await userEvent.selectOptions(screen.getByLabelText('Reasignar a otra persona'), '9');
    expect(screen.getByRole('button', { name: 'Asignar' })).toBeEnabled();
    await userEvent.click(screen.getByRole('button', { name: 'Asignar' }));
    await screen.findByText(/Responsable: Lucía Moderadora/);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Asignar' })).toBeEnabled());
    expect(screen.getByRole('button', { name: 'Cerrar el caso' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('el de una solicitud no se vuelve a pedir ni se tapa al regresar', async () => {
    api.responder(RUTA_EXPEDIENTE, { estado: 200, cuerpo: expedienteDeCasoDeEjemplo() });
    montar();
    const titulo = await screen.findByRole('heading', { level: 1 });
    const antes = api.peticiones.length;

    window.dispatchEvent(new Event('focus'));
    await new Promise((seguir) => setTimeout(seguir, 50));

    expect(titulo).toBeVisible();
    expect(api.peticiones).toHaveLength(antes);
  });

  describe('de un comentario publicado', () => {
    const RUTA_RETIRO = 'POST /api/admin/casos/5/comentario/retiro';

    function expedienteDeComentario(idCasoRetiro: number | null, cerrado = true) {
      return expedienteDeCasoDeEjemplo({
        caso: casoAdministrativoDeEjemplo({
          idReportado: 2,
          nombreReportado: 'Ana Cliente',
          sobreComentario: true,
          estadoActual: cerrado ? 'CERRADO' : 'EN_REVISION',
          resultadoActual: cerrado ? 'PROCEDENTE' : null,
        }),
        solicitud: null,
        imagenesDelServicio: [],
        puedeResolver: true,
        comentario: {
          idCalificacionUsuario: 31,
          nombrePrestador: 'Taller La Esperanza',
          puntuacion: 1,
          comentario: 'Texto con insultos.',
          visibilidad: 'PUBLICO_ANONIMO',
          idCasoRetiro,
        },
      });
    }

    it('enseña el comentario sin abrir la solicitud ni los mensajes privados', async () => {
      api.responder(RUTA_EXPEDIENTE, { estado: 200, cuerpo: expedienteDeComentario(null, false) });

      montar();

      expect(await screen.findByText('Texto con insultos.')).toBeVisible();
      expect(screen.getByText(/No le digas a nadie quién lo escribió/)).toBeVisible();
      expect(screen.queryByRole('button', { name: 'Ver los mensajes' })).not.toBeInTheDocument();
      expect(screen.queryByText('Reparación de fugas')).not.toBeInTheDocument();
      // Sin resolver el caso no se retira nada.
      expect(
        screen.queryByRole('button', { name: 'Retirar el comentario' })
      ).not.toBeInTheDocument();
    });

    it('retira con motivo y después ofrece volver a mostrarlo', async () => {
      const persona = userEvent.setup();
      api.responder(RUTA_EXPEDIENTE, { estado: 200, cuerpo: expedienteDeComentario(null) });
      api.responder(RUTA_RETIRO, { estado: 204 });

      montar();

      const retirar = await screen.findByRole('button', { name: 'Retirar el comentario' });
      expect(retirar).toBeDisabled();
      await persona.type(
        screen.getByLabelText('Motivo para retirar el comentario'),
        'Contiene insultos.'
      );
      api.responder(RUTA_EXPEDIENTE, { estado: 200, cuerpo: expedienteDeComentario(5) });
      await persona.click(retirar);

      expect(
        await screen.findByRole('button', { name: 'Volver a mostrar el comentario' })
      ).toBeDisabled();
      expect(screen.getByText('Este caso lo retiró del perfil público.')).toBeVisible();
      expect(api.ultima(RUTA_RETIRO)?.cuerpo).toEqual({ motivo: 'Contiene insultos.' });
    });

    const AUTORA = 'Ana Cliente';

    it('no muestra a la autora mientras se confirma quién está ni si la relectura falla', async () => {
      api.responder(RUTA_EXPEDIENTE, { estado: 200, cuerpo: expedienteDeComentario(null) });
      const sesion = {
        estado: 200,
        cuerpo: sesionDeEjemplo({
          esAdministrador: true,
          segundoFactorRequerido: true,
          segundoFactorVerificado: true,
        }),
      };
      const { cliente } = renderizarConProveedores(
        <Routes>
          <Route path="/admin/casos/:idCaso" element={<ExpedienteDeCaso />} />
        </Routes>,
        '/admin/casos/5'
      );
      const autora = await screen.findByText(AUTORA);
      const motivo = await screen.findByLabelText('Motivo para retirar el comentario');
      await userEvent.type(motivo, 'Contiene insultos.');

      const soltar = api.demorar(RUTA_SESION, sesion);
      void cliente.refetchQueries({ queryKey: ['auth', 'sesion'] });
      await waitFor(() => expect(autora).not.toBeVisible());
      expect(screen.queryByRole('button', { name: 'Retirar el comentario' })).toBeNull();
      expect(screen.getByText('Comprobando tu sesión…')).toBeVisible();

      soltar();
      await waitFor(() => expect(autora).toBeVisible());
      expect(motivo).toHaveValue('Contiene insultos.');
      expect(motivo).toHaveFocus();

      // Reportó el comentario en otra pestaña: el servidor ya no le deja ver el caso.
      api.responder(RUTA_EXPEDIENTE, {
        estado: 403,
        cuerpo: cuerpoDeError(403, 'CASO_PROPIO', 'Eres parte de este caso.'),
      });
      await cliente.invalidateQueries({ queryKey: ['admin', 'casos', 5] });
      expect(await screen.findByText(/Eres parte de este caso/)).toBeVisible();
      expect(screen.queryByText(AUTORA)).not.toBeInTheDocument();
    });

    describe('con la misma cuenta, que pudo reportar el comentario en otra pestaña', () => {
      const IMPLICADA = {
        estado: 403,
        cuerpo: cuerpoDeError(403, 'CASO_PROPIO', 'Eres parte de este caso.'),
      };
      const SIN_SERVICIO = {
        estado: 503,
        cuerpo: cuerpoDeError(503, 'SERVICIO_NO_DISPONIBLE', 'Moica no responde ahora.'),
      };
      const SESION = {
        estado: 200,
        cuerpo: sesionDeEjemplo({
          esAdministrador: true,
          segundoFactorRequerido: true,
          segundoFactorVerificado: true,
        }),
      };
      const PERMITIDO = () => ({ estado: 200, cuerpo: expedienteDeComentario(null) });

      const recibidas = (ruta: string) =>
        api.peticiones.filter((p) => `${p.metodo} ${p.ruta}` === ruta).length;

      async function abrirConBorrador() {
        api.responder(RUTA_SESION, SESION);
        api.responder(RUTA_EXPEDIENTE, PERMITIDO());
        renderizarConProveedores(<App />, '/admin/casos/5');
        const motivo = await screen.findByLabelText('Motivo para retirar el comentario');
        await userEvent.type(motivo, 'Contiene insultos.');
        return motivo;
      }

      const autoraALaVista = () => aLaVista(screen.queryByText(AUTORA));

      describe.each(['la sesión', 'el caso'] as const)('si contesta antes %s', (primero) => {
        it.each([
          ['ya no puede', IMPLICADA, /Eres parte de este caso/],
          ['no se pudo comprobar', SIN_SERVICIO, /Moica no responde ahora/],
        ])('al volver no reaparece: %s', async (_, respuesta, aviso) => {
          await abrirConBorrador();
          const sesionAntes = recibidas(RUTA_SESION);
          const casoAntes = recibidas(RUTA_EXPEDIENTE);
          const soltarSesion = api.demorar(RUTA_SESION, SESION);
          const soltarCaso = api.demorar(RUTA_EXPEDIENTE, respuesta);

          window.dispatchEvent(new Event('focus'));
          await waitFor(() => expect(recibidas(RUTA_SESION)).toBe(sesionAntes + 1));
          await waitFor(() => expect(recibidas(RUTA_EXPEDIENTE)).toBe(casoAntes + 1));
          await waitFor(() => expect(autoraALaVista()).toBe(false));

          (primero === 'la sesión' ? soltarSesion : soltarCaso)();
          await expect(
            waitFor(() => expect(autoraALaVista()).toBe(true), { timeout: 300 })
          ).rejects.toThrow();

          (primero === 'la sesión' ? soltarCaso : soltarSesion)();
          expect(await screen.findByText(aviso)).toBeVisible();
          expect(autoraALaVista()).toBe(false);
          expect(screen.queryByRole('button', { name: 'Retirar el comentario' })).toBeNull();
        });

        it('al volver, quien sigue autorizada recupera el caso y lo que escribía', async () => {
          const motivo = await abrirConBorrador();
          const soltarSesion = api.demorar(RUTA_SESION, SESION);
          const soltarCaso = api.demorar(RUTA_EXPEDIENTE, PERMITIDO());

          window.dispatchEvent(new Event('focus'));
          await waitFor(() => expect(autoraALaVista()).toBe(false));
          (primero === 'la sesión' ? soltarSesion : soltarCaso)();
          await expect(
            waitFor(() => expect(autoraALaVista()).toBe(true), { timeout: 300 })
          ).rejects.toThrow();
          (primero === 'la sesión' ? soltarCaso : soltarSesion)();

          await waitFor(() => expect(autoraALaVista()).toBe(true));
          expect(motivo).toHaveValue('Contiene insultos.');
          expect(motivo).toHaveFocus();
        });
      });

      describe('si al retirar el servidor contesta que la cuenta abierta es otra', () => {
        async function retirarYPreguntar(respuesta: Parameters<ApiFalsa['responder']>[1]) {
          const motivo = await abrirConBorrador();
          const { muestras } = seguirLaPregunta(screen.getByText(AUTORA));
          api.responder(RUTA_RETIRO, {
            estado: 409,
            cuerpo: cuerpoDeError(409, 'CUENTA_CAMBIADA', 'La cuenta abierta cambió.'),
          });
          api.responder(RUTA_EXPEDIENTE, respuesta);
          await userEvent.click(screen.getByRole('button', { name: 'Retirar el comentario' }));
          await waitFor(() => expect(muestras).toHaveLength(3));
          expect(muestras).toEqual(SIN_EXPONER_NADA);
          return motivo;
        }

        it.each([
          ['ya no puede', IMPLICADA, /Eres parte de este caso/],
          [
            'el caso ya no existe',
            {
              estado: 404,
              cuerpo: cuerpoDeError(404, 'CASO_NO_ENCONTRADO', 'Ese caso no existe.'),
            },
            /Ese caso no existe/,
          ],
        ])('y resulta ser la misma, pero %s: se retira', async (_, respuesta, aviso) => {
          const motivo = await retirarYPreguntar(respuesta);

          expect(await screen.findByText(aviso)).toBeVisible();
          expect(motivo).not.toBeInTheDocument();
          expect(screen.queryByText(AUTORA)).not.toBeInTheDocument();
        });

        it('y no se puede releer: lo conserva tapado y se recupera sin repetir el retiro', async () => {
          const motivo = await retirarYPreguntar(SIN_SERVICIO);
          expect(await screen.findByText(/Moica no responde ahora/)).toBeVisible();
          expect(motivo).not.toBeVisible();

          api.responder(RUTA_EXPEDIENTE, PERMITIDO());
          await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
          await waitFor(() => expect(motivo).toBeVisible());
          expect(motivo).toHaveValue('Contiene insultos.');
          expect(recibidas(RUTA_RETIRO)).toBe(1);
        });
      });

      it('un fallo pasajero no pierde lo escrito, y una denegación lo retira del todo', async () => {
        const persona = userEvent.setup();
        const motivo = await abrirConBorrador();
        api.responder(RUTA_EXPEDIENTE, SIN_SERVICIO);
        window.dispatchEvent(new Event('focus'));
        expect(await screen.findByText(/Moica no responde ahora/)).toBeVisible();

        api.responder(RUTA_EXPEDIENTE, PERMITIDO());
        await persona.click(screen.getByRole('button', { name: 'Reintentar' }));
        await waitFor(() => expect(autoraALaVista()).toBe(true));
        expect(motivo).toHaveValue('Contiene insultos.');

        api.responder(RUTA_EXPEDIENTE, IMPLICADA);
        window.dispatchEvent(new Event('focus'));
        expect(await screen.findByText(/Eres parte de este caso/)).toBeVisible();
        expect(screen.queryByText(AUTORA)).not.toBeInTheDocument();
      });

      it('basta el aviso de la otra pestaña, también con la primera lectura en camino', async () => {
        const otraPestania = new BroadcastChannel('moica-sesion');
        try {
          api.responder(RUTA_SESION, SESION);
          // Esta respuesta salió cuando todavía podía verlo y llega después de reportar.
          const soltarAnterior = api.demorar(RUTA_EXPEDIENTE, PERMITIDO());
          renderizarConProveedores(<App />, '/admin/casos/5');
          await waitFor(() => expect(recibidas(RUTA_EXPEDIENTE)).toBe(1));

          api.responder(RUTA_EXPEDIENTE, IMPLICADA);
          otraPestania.postMessage(null);
          await waitFor(() => expect(recibidas(RUTA_EXPEDIENTE)).toBe(2));
          soltarAnterior();

          expect(await screen.findByText(/Eres parte de este caso/)).toBeVisible();
          expect(screen.queryByText(AUTORA)).not.toBeInTheDocument();
        } finally {
          otraPestania.close();
        }
      });
    });

    it('un caso cerrado se traspasa solo si quien lo lleva ya no puede decidir', async () => {
      api.responder(RUTA_EXPEDIENTE, {
        estado: 200,
        cuerpo: {
          ...expedienteDeComentario(5),
          caso: casoAdministrativoDeEjemplo({
            estadoActual: 'CERRADO',
            resultadoActual: 'PROCEDENTE',
            idAdministradorResponsable: 9,
            nombreAdministradorResponsable: 'Lucía Moderadora',
          }),
          puedeResolver: false,
          necesitaOtroResponsable: true,
        },
      });

      montar();

      expect(await screen.findByText(/ya no puede decidir sobre él/)).toBeVisible();
      expect(screen.getByRole('combobox', { name: 'Reasignar a otra persona' })).toBeVisible();
    });

    it('declara la cuenta al decidir y no inventa el número de un caso que no puede nombrar', async () => {
      const persona = userEvent.setup();
      api.responder(RUTA_EXPEDIENTE, {
        estado: 200,
        cuerpo: {
          ...expedienteDeComentario(null),
          medidaVigente: {
            idCasoModeracion: null,
            esDeEsteCaso: false,
            idMedidaAdministrativa: 1,
            codigo: 'ADVERTENCIA',
            nombre: 'Advertencia',
            estadoCuentaResultante: null,
            fechaFinMedida: null,
          },
        },
      });
      api.responder(RUTA_RETIRO, { estado: 204 });

      montar();

      expect(await screen.findByText(/Esa medida la impuso otro caso, no este/)).toBeVisible();
      await persona.type(
        screen.getByLabelText('Motivo para retirar el comentario'),
        'Contiene insultos.'
      );
      await persona.click(screen.getByRole('button', { name: 'Retirar el comentario' }));
      await waitFor(() =>
        expect(api.ultima(RUTA_RETIRO)?.cabeceras).toMatchObject({ 'X-Moica-Cuenta': '1' })
      );
    });
  });
});
