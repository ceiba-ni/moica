import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '../../../App';
import {
  calificacionDeEjemplo,
  cuerpoDeError,
  estadoDeCalificacionDeEjemplo,
  estadoDeReporteDeEjemplo,
  instalarApiFalsa,
  sesionDeEjemplo,
  solicitudConHiloDeEjemplo,
  type ApiFalsa,
} from '../../../pruebas/apiFalsa';
import {
  renderizarConProveedores,
  seguirLaPregunta,
  SIN_EXPONER_NADA,
} from '../../../pruebas/utilidades';

const RUTA_DETALLE = '/api/solicitudes/21';
const RUTA_CALIFICACION = '/api/solicitudes/21/calificacion';
const RUTA_PRIVACIDAD = `${RUTA_CALIFICACION}/visibilidad`;
const PREGUNTA = '¿Quién puede leer tu comentario?';

/** El cliente de la solicitud de ejemplo tiene el identificador 2; el prestador, el 1. */
const ID_CLIENTE = 2;
const ID_PRESTADOR = 1;

describe('Calificación de una solicitud', () => {
  let api: ApiFalsa;

  beforeEach(() => {
    api = instalarApiFalsa();
    document.cookie = 'XSRF-TOKEN=token-de-prueba';
    api.responder('GET /api/solicitudes/enviadas', { estado: 200, cuerpo: [] });
    api.responder('GET /api/solicitudes/recibidas', { estado: 200, cuerpo: [] });
    api.responder('GET /api/solicitudes/21/mensajes', { estado: 200, cuerpo: [] });
    api.responder('GET /api/solicitudes/21/contactos', { estado: 200, cuerpo: [] });
    // El detalle monta también el reporte de P9; aquí no se prueba.
    api.responder('GET /api/solicitudes/21/caso-moderacion', {
      estado: 200,
      cuerpo: estadoDeReporteDeEjemplo({ puedeReportar: false }),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function abrirComo(idUsuario: number, estadoCuenta?: 'RESTRINGIDA_TEMPORAL') {
    api.responder('GET /api/auth/sesion', {
      estado: 200,
      cuerpo: sesionDeEjemplo({ idUsuario, estadoCuenta }),
    });
    return renderizarConProveedores(<App />, '/solicitudes/21');
  }

  function conSolicitudCompletada() {
    api.responder(`GET ${RUTA_DETALLE}`, {
      estado: 200,
      cuerpo: solicitudConHiloDeEjemplo('COMPLETADA'),
    });
  }

  function conCalificacionEmitida(cambios: Parameters<typeof calificacionDeEjemplo>[0]) {
    api.responder(`GET ${RUTA_CALIFICACION}`, {
      estado: 200,
      cuerpo: estadoDeCalificacionDeEjemplo({
        puedeCalificar: false,
        calificacionEmitida: calificacionDeEjemplo(cambios),
      }),
    });
  }

  it('no muestra el formulario antes de que la solicitud esté completada', async () => {
    api.responder(`GET ${RUTA_DETALLE}`, {
      estado: 200,
      cuerpo: solicitudConHiloDeEjemplo('ACEPTADA'),
    });

    abrirComo(ID_CLIENTE);

    expect(await screen.findByRole('heading', { name: 'Acciones' })).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Calificación' })).not.toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: '5 estrellas' })).not.toBeInTheDocument();
    // Ni siquiera se consulta el estado: no hay nada que decidir todavía.
    expect(api.ultima(`GET ${RUTA_CALIFICACION}`)).toBeUndefined();
  });

  it('en una solicitud completada dice a quién se califica y en qué rol', async () => {
    conSolicitudCompletada();
    api.responder(`GET ${RUTA_CALIFICACION}`, {
      estado: 200,
      cuerpo: estadoDeCalificacionDeEjemplo(),
    });

    abrirComo(ID_CLIENTE);

    // El encabezado se pinta antes de que llegue el estado, así que la frase se
    // espera con `findByText` y no con `getByText`.
    expect(
      await screen.findByText(/Calificas a Taller La Esperanza como prestador\./)
    ).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Calificación' })).toBeVisible();
    expect(screen.getByText(/Calificar es opcional/)).toBeVisible();
  });

  it('el selector de estrellas es accesible y operable con el teclado', async () => {
    const persona = userEvent.setup();
    conSolicitudCompletada();
    api.responder(`GET ${RUTA_CALIFICACION}`, {
      estado: 200,
      cuerpo: estadoDeCalificacionDeEjemplo(),
    });

    abrirComo(ID_CLIENTE);

    const primera = await screen.findByRole('radio', { name: '1 estrella' });
    expect(screen.getByRole('group', { name: 'Puntuación' })).toBeVisible();
    expect(screen.getAllByRole('radio')).toHaveLength(5);
    expect(screen.getByRole('radio', { name: '5 estrellas' })).toBeVisible();

    // El grupo de radios nativo mueve la selección con las flechas.
    primera.focus();
    await persona.keyboard('{ArrowRight}{ArrowRight}');

    expect(screen.getByRole('radio', { name: '3 estrellas' })).toBeChecked();
    expect(screen.getByRole('button', { name: 'Guardar calificación' })).toBeEnabled();
  });

  it('el botón está deshabilitado mientras no se elige una puntuación', async () => {
    conSolicitudCompletada();
    api.responder(`GET ${RUTA_CALIFICACION}`, {
      estado: 200,
      cuerpo: estadoDeCalificacionDeEjemplo(),
    });

    abrirComo(ID_CLIENTE);

    expect(await screen.findByRole('button', { name: 'Guardar calificación' })).toBeDisabled();
  });

  it('envía la puntuación y el comentario, y el cuerpo no lleva calificado ni rol', async () => {
    const persona = userEvent.setup();
    conSolicitudCompletada();
    api.responder(`GET ${RUTA_CALIFICACION}`, {
      estado: 200,
      cuerpo: estadoDeCalificacionDeEjemplo(),
    });
    api.responder(`POST ${RUTA_CALIFICACION}`, {
      estado: 201,
      cuerpo: calificacionDeEjemplo({ puntuacion: 5, comentario: 'Trabajo impecable.' }),
    });

    abrirComo(ID_CLIENTE);

    await persona.click(await screen.findByRole('radio', { name: '5 estrellas' }));
    await persona.type(screen.getByLabelText('Comentario (opcional)'), 'Trabajo impecable.');
    await persona.click(screen.getByRole('radio', { name: 'Público y anónimo' }));

    api.responder(`GET ${RUTA_CALIFICACION}`, {
      estado: 200,
      cuerpo: estadoDeCalificacionDeEjemplo({
        puedeCalificar: false,
        calificacionEmitida: calificacionDeEjemplo({
          puntuacion: 5,
          comentario: 'Trabajo impecable.',
        }),
      }),
    });
    await persona.click(screen.getByRole('button', { name: 'Guardar calificación' }));

    await waitFor(() => {
      expect(api.ultima(`POST ${RUTA_CALIFICACION}`)?.cuerpo).toEqual({
        puntuacion: 5,
        comentario: 'Trabajo impecable.',
        visibilidad: 'PUBLICO_ANONIMO',
      });
    });
  });

  it('no guarda un comentario hasta que su autor elige quién lo lee', async () => {
    const persona = userEvent.setup();
    conSolicitudCompletada();
    api.responder(`GET ${RUTA_CALIFICACION}`, {
      estado: 200,
      cuerpo: estadoDeCalificacionDeEjemplo(),
    });

    abrirComo(ID_CLIENTE);

    await persona.click(await screen.findByRole('radio', { name: '5 estrellas' }));
    expect(screen.queryByRole('group', { name: PREGUNTA })).not.toBeInTheDocument();
    await persona.type(screen.getByLabelText('Comentario (opcional)'), 'Bien.');

    const opciones = within(screen.getByRole('group', { name: PREGUNTA })).getAllByRole('radio');
    expect(opciones).toHaveLength(3);
    opciones.forEach((opcion) => expect(opcion).not.toBeChecked());

    await persona.click(screen.getByRole('button', { name: 'Guardar calificación' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Elige quién puede leer tu comentario antes de guardar.'
    );
    expect(api.ultima(`POST ${RUTA_CALIFICACION}`)).toBeUndefined();
  });

  it('explica qué se verá con cada opción y avisa de lo que puede revelar el texto', async () => {
    const persona = userEvent.setup();
    conSolicitudCompletada();
    api.responder(`GET ${RUTA_CALIFICACION}`, {
      estado: 200,
      cuerpo: estadoDeCalificacionDeEjemplo(),
    });

    abrirComo(ID_CLIENTE);
    await persona.type(await screen.findByLabelText('Comentario (opcional)'), 'Bien.');

    expect(
      screen.getByRole('radio', { name: 'Público con mi nombre' })
    ).toHaveAccessibleDescription(/Cualquiera lo lee .* junto a tu nombre/);
    const anonimo = screen.getByRole('radio', { name: 'Público y anónimo' });
    expect(anonimo).toHaveAccessibleDescription(/sin tu nombre, tu foto ni enlaces/);
    const privado = screen.getByRole('radio', { name: 'Privado' });
    expect(privado).toHaveAccessibleDescription(
      'No se publica y Taller La Esperanza no lo ve. Si alguien lo reportó cuando era público, el equipo de Moica que revisa ese reporte lo sigue leyendo.'
    );
    expect(screen.queryByText(/puede revelar quién eres/)).not.toBeInTheDocument();

    // Con el teclado: la flecha recorre las tres.
    anonimo.focus();
    await persona.keyboard(' ');
    expect(anonimo).toBeChecked();
    expect(screen.getByText(/puede revelar quién eres/)).toBeVisible();
    await persona.keyboard('{ArrowDown}');
    expect(privado).toBeChecked();
  });

  it('un comentario en blanco viaja como nulo', async () => {
    const persona = userEvent.setup();
    conSolicitudCompletada();
    api.responder(`GET ${RUTA_CALIFICACION}`, {
      estado: 200,
      cuerpo: estadoDeCalificacionDeEjemplo(),
    });
    api.responder(`POST ${RUTA_CALIFICACION}`, {
      estado: 201,
      cuerpo: calificacionDeEjemplo({ puntuacion: 4, comentario: null }),
    });

    abrirComo(ID_CLIENTE);

    await persona.click(await screen.findByRole('radio', { name: '4 estrellas' }));
    await persona.type(screen.getByLabelText('Comentario (opcional)'), '   ');
    await persona.click(screen.getByRole('button', { name: 'Guardar calificación' }));

    await waitFor(() => {
      expect(api.ultima(`POST ${RUTA_CALIFICACION}`)?.cuerpo).toEqual({
        puntuacion: 4,
        comentario: null,
      });
    });
  });

  it('muestra el estado pendiente y no envía dos veces', async () => {
    const persona = userEvent.setup();
    conSolicitudCompletada();
    api.responder(`GET ${RUTA_CALIFICACION}`, {
      estado: 200,
      cuerpo: estadoDeCalificacionDeEjemplo(),
    });
    api.colgar(`POST ${RUTA_CALIFICACION}`);

    abrirComo(ID_CLIENTE);

    await persona.click(await screen.findByRole('radio', { name: '5 estrellas' }));
    await persona.click(screen.getByRole('button', { name: 'Guardar calificación' }));

    const guardando = await screen.findByRole('button', { name: 'Guardando…' });
    expect(guardando).toBeDisabled();
    await persona.click(guardando);

    expect(
      api.peticiones.filter((p) => p.metodo === 'POST' && p.ruta === RUTA_CALIFICACION)
    ).toHaveLength(1);
  });

  it('un error conserva la puntuación y el comentario para reintentar', async () => {
    const persona = userEvent.setup();
    conSolicitudCompletada();
    api.responder(`GET ${RUTA_CALIFICACION}`, {
      estado: 200,
      cuerpo: estadoDeCalificacionDeEjemplo(),
    });
    api.rechazar(`POST ${RUTA_CALIFICACION}`, new TypeError('Failed to fetch'));

    abrirComo(ID_CLIENTE);

    await persona.click(await screen.findByRole('radio', { name: '3 estrellas' }));
    await persona.type(screen.getByLabelText('Comentario (opcional)'), 'Este texto no se pierde.');
    await persona.click(screen.getByRole('radio', { name: 'Privado' }));
    await persona.click(screen.getByRole('button', { name: 'Guardar calificación' }));

    expect(await screen.findByRole('alert')).toBeVisible();
    expect(screen.getByRole('radio', { name: '3 estrellas' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Privado' })).toBeChecked();
    expect(screen.getByLabelText('Comentario (opcional)')).toHaveValue('Este texto no se pierde.');
  });

  it('explica el 409 del backend cuando la calificación ya existía', async () => {
    const persona = userEvent.setup();
    conSolicitudCompletada();
    api.responder(`GET ${RUTA_CALIFICACION}`, {
      estado: 200,
      cuerpo: estadoDeCalificacionDeEjemplo(),
    });
    api.responder(`POST ${RUTA_CALIFICACION}`, {
      estado: 409,
      cuerpo: cuerpoDeError(
        409,
        'CALIFICACION_DUPLICADA',
        'Ya calificaste esta solicitud. Las calificaciones no se editan.'
      ),
    });

    abrirComo(ID_CLIENTE);

    await persona.click(await screen.findByRole('radio', { name: '5 estrellas' }));
    await persona.click(screen.getByRole('button', { name: 'Guardar calificación' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Ya calificaste esta solicitud. Las calificaciones no se editan.'
    );
  });

  it('quien ya calificó ve el resumen inmutable y no el formulario', async () => {
    conSolicitudCompletada();
    api.responder(`GET ${RUTA_CALIFICACION}`, {
      estado: 200,
      cuerpo: estadoDeCalificacionDeEjemplo({
        puedeCalificar: false,
        calificacionEmitida: calificacionDeEjemplo(),
      }),
    });

    abrirComo(ID_CLIENTE);

    expect(await screen.findByLabelText('4 estrellas')).toBeVisible();
    expect(screen.getByText(/Privacidad del comentario/)).toHaveTextContent('Privado');
    expect(screen.getByText('Puntual y ordenado.')).toBeVisible();
    expect(screen.getByText(/Calificaste a Taller La Esperanza como prestador\./)).toBeVisible();
    expect(screen.getByText('Las calificaciones no se editan ni se borran.')).toBeVisible();
    expect(screen.queryByRole('group', { name: 'Puntuación' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Guardar calificación' })).not.toBeInTheDocument();
  });

  it('cambia la privacidad con la revisión que leyó y explica el conflicto', async () => {
    const persona = userEvent.setup();
    conSolicitudCompletada();
    conCalificacionEmitida({ revisionVisibilidad: 3 });
    api.responder(`PUT ${RUTA_PRIVACIDAD}`, {
      estado: 409,
      cuerpo: cuerpoDeError(409, 'VISIBILIDAD_DESACTUALIZADA', 'La privacidad ya había cambiado.'),
    });

    abrirComo(ID_CLIENTE);

    await persona.click(await screen.findByText('Cambiar quién puede leerlo'));
    expect(screen.getByRole('button', { name: 'Guardar privacidad' })).toBeDisabled();
    await persona.click(screen.getByRole('radio', { name: 'Público con mi nombre' }));
    await persona.click(screen.getByRole('button', { name: 'Guardar privacidad' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('La privacidad ya había cambiado.');
    expect(api.ultima(`PUT ${RUTA_PRIVACIDAD}`)?.cuerpo).toEqual({
      visibilidad: 'PUBLICO_CON_NOMBRE',
      revision: 3,
    });
  });

  it('una cuenta restringida puede volver privado su comentario, pero no publicarlo', async () => {
    const persona = userEvent.setup();
    conSolicitudCompletada();
    conCalificacionEmitida({ visibilidad: 'PUBLICO_CON_NOMBRE' });

    abrirComo(ID_CLIENTE, 'RESTRINGIDA_TEMPORAL');

    await persona.click(await screen.findByText('Cambiar quién puede leerlo'));
    expect(screen.getByRole('radio', { name: 'Público y anónimo' })).toBeDisabled();
    expect(screen.getByRole('radio', { name: 'Privado' })).toBeEnabled();
  });

  it('avisa a su autor cuando moderación retiró el comentario', async () => {
    conSolicitudCompletada();
    conCalificacionEmitida({ visibilidad: 'PUBLICO_ANONIMO', retiradoPorModeracion: true });

    abrirComo(ID_CLIENTE);

    expect(await screen.findByText(/Moica retiró este comentario/)).toBeVisible();
  });

  it('el prestador califica al cliente en el rol que le corresponde', async () => {
    conSolicitudCompletada();
    api.responder(`GET ${RUTA_CALIFICACION}`, {
      estado: 200,
      cuerpo: estadoDeCalificacionDeEjemplo({
        idCalificado: ID_CLIENTE,
        nombreCalificado: 'Ana Cliente',
        rolCalificado: 'CLIENTE',
      }),
    });

    abrirComo(ID_PRESTADOR);

    expect(await screen.findByText(/Calificas a Ana Cliente como cliente\./)).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Calificación' })).toBeVisible();

    // Sobre un cliente no hay nada que publicar: ni se pregunta ni viaja.
    api.responder(`POST ${RUTA_CALIFICACION}`, { estado: 201, cuerpo: calificacionDeEjemplo() });
    const persona = userEvent.setup();
    await persona.click(screen.getByRole('radio', { name: '4 estrellas' }));
    await persona.type(screen.getByLabelText('Comentario (opcional)'), 'Bien.');
    expect(screen.getByText(/Lo que escribas sobre un cliente siempre es privado/)).toBeVisible();
    expect(screen.queryByRole('group', { name: PREGUNTA })).not.toBeInTheDocument();
    await persona.click(screen.getByRole('button', { name: 'Guardar calificación' }));
    await waitFor(() => {
      expect(api.ultima(`POST ${RUTA_CALIFICACION}`)?.cuerpo).toEqual({
        puntuacion: 4,
        comentario: 'Bien.',
      });
    });
  });

  it('una cuenta restringida no ve el formulario y recibe una explicación', async () => {
    conSolicitudCompletada();
    api.responder(`GET ${RUTA_CALIFICACION}`, {
      estado: 200,
      cuerpo: estadoDeCalificacionDeEjemplo({ puedeCalificar: false }),
    });

    abrirComo(ID_CLIENTE, 'RESTRINGIDA_TEMPORAL');

    expect(
      await screen.findByText(/Tu cuenta está restringida: por ahora no puedes calificar\./)
    ).toBeVisible();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    expect(api.ultima(`POST ${RUTA_CALIFICACION}`)).toBeUndefined();
  });

  it('muestra el error de carga y permite reintentar', async () => {
    const persona = userEvent.setup();
    conSolicitudCompletada();
    api.responder(`GET ${RUTA_CALIFICACION}`, {
      estado: 500,
      cuerpo: cuerpoDeError(500, 'ERROR_INTERNO', 'Algo falló en Moica.'),
    });

    abrirComo(ID_CLIENTE);

    expect(await screen.findByRole('alert')).toHaveTextContent('Algo falló en Moica.');

    api.responder(`GET ${RUTA_CALIFICACION}`, {
      estado: 200,
      cuerpo: estadoDeCalificacionDeEjemplo(),
    });
    await persona.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByRole('radio', { name: '5 estrellas' })).toBeVisible();
  });

  it('mientras se confirma la cuenta no muestra lo que escribió, y luego lo recupera', async () => {
    const persona = userEvent.setup();
    conSolicitudCompletada();
    api.responder(`GET ${RUTA_CALIFICACION}`, {
      estado: 200,
      cuerpo: estadoDeCalificacionDeEjemplo(),
    });
    abrirComo(ID_CLIENTE);
    const campo = await screen.findByRole('textbox', { name: 'Comentario (opcional)' });
    await persona.type(campo, 'Texto privado de Ana.');

    api.responder('GET /api/auth/sesion', {
      estado: 503,
      cuerpo: cuerpoDeError(503, 'SERVICIO_NO_DISPONIBLE', 'Moica no responde ahora.'),
    });
    window.dispatchEvent(new Event('focus'));

    // Un fallo no confirma a nadie: sigue sin verse y se puede reintentar.
    expect(await screen.findByText(/No pudimos comprobar tu sesión/)).toBeVisible();
    expect(campo).not.toBeVisible();
    expect(screen.queryByRole('button', { name: 'Guardar calificación' })).not.toBeInTheDocument();

    api.responder('GET /api/auth/sesion', {
      estado: 200,
      cuerpo: sesionDeEjemplo({ idUsuario: ID_CLIENTE }),
    });
    await persona.click(screen.getByRole('button', { name: 'Reintentar' }));

    await waitFor(() => expect(campo).toBeVisible());
    expect(campo).toHaveValue('Texto privado de Ana.');
    expect(campo).toHaveFocus();
  });

  it('si al calificar la cuenta abierta es otra, tapa el detalle entero antes de preguntar', async () => {
    const persona = userEvent.setup();
    conSolicitudCompletada();
    api.responder(`GET ${RUTA_CALIFICACION}`, {
      estado: 200,
      cuerpo: estadoDeCalificacionDeEjemplo(),
    });
    abrirComo(ID_CLIENTE);
    const campo = await screen.findByRole('textbox', { name: 'Comentario (opcional)' });
    await persona.type(campo, 'Texto privado de Ana.');
    await persona.click(screen.getByRole('radio', { name: '5 estrellas' }));
    await persona.click(screen.getByRole('radio', { name: 'Privado' }));
    const { muestras } = seguirLaPregunta(campo);
    const soltar = api.demorar('GET /api/auth/sesion', {
      estado: 200,
      cuerpo: sesionDeEjemplo({ idUsuario: ID_CLIENTE }),
    });
    api.responder(`POST ${RUTA_CALIFICACION}`, {
      estado: 409,
      cuerpo: cuerpoDeError(409, 'CUENTA_CAMBIADA', 'La cuenta abierta cambió.'),
    });

    await persona.click(screen.getByRole('button', { name: 'Guardar calificación' }));

    await waitFor(() => expect(muestras).toHaveLength(3));
    expect(muestras).toEqual(SIN_EXPONER_NADA);
    // Un solo aviso: el detalle ya tapa todo lo que tiene dentro.
    expect(screen.getAllByText('Comprobando tu sesión…')).toHaveLength(1);

    soltar();
    await waitFor(() => expect(campo).toBeVisible());
    expect(campo).toHaveValue('Texto privado de Ana.');
  });

  it('declara la cuenta al calificar y al cambiar la privacidad', async () => {
    const persona = userEvent.setup();
    conSolicitudCompletada();
    conCalificacionEmitida({ visibilidad: 'PUBLICO_CON_NOMBRE', revisionVisibilidad: 1 });
    api.responder(`PUT ${RUTA_PRIVACIDAD}`, { estado: 200, cuerpo: calificacionDeEjemplo() });
    abrirComo(ID_CLIENTE);

    await persona.click(await screen.findByText('Cambiar quién puede leerlo'));
    await persona.click(screen.getByRole('radio', { name: 'Privado' }));
    await persona.click(screen.getByRole('button', { name: 'Guardar privacidad' }));

    await waitFor(() =>
      expect(api.ultima(`PUT ${RUTA_PRIVACIDAD}`)?.cabeceras).toMatchObject({
        'X-Moica-Cuenta': String(ID_CLIENTE),
      })
    );
  });

  it('avisa de que quien ya lo vio puede reconocerlo aunque pase a anónimo', async () => {
    const persona = userEvent.setup();
    conSolicitudCompletada();
    conCalificacionEmitida({ visibilidad: 'PUBLICO_CON_NOMBRE', revisionVisibilidad: 1 });
    abrirComo(ID_CLIENTE);

    await persona.click(await screen.findByText('Cambiar quién puede leerlo'));

    expect(screen.getByText(/quien ya lo leyó o lo copió/)).toBeVisible();
  });
});
