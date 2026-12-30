import { defaultScheduler, notifyManager } from '@tanstack/react-query';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '../../../App';
import {
  acuerdoDeEjemplo,
  ajusteDeEjemplo,
  cuerpoDeError,
  estadoDeCalificacionDeEjemplo,
  estadoDeReporteDeEjemplo,
  instalarApiFalsa,
  sesionDeEjemplo,
  solicitudConHiloDeEjemplo,
  type ApiFalsa,
} from '../../../pruebas/apiFalsa';
import { renderizarConProveedores } from '../../../pruebas/utilidades';

const DETALLE = 'GET /api/solicitudes/21';
const AJUSTE = 'POST /api/solicitudes/21/ajuste';
const ID_PRESTADOR = 1;
const ID_CLIENTE = 2;

type Detalle = ReturnType<typeof solicitudConHiloDeEjemplo>;

describe('Cambios sobre un acuerdo', () => {
  let api: ApiFalsa;
  let cliente: ReturnType<typeof renderizarConProveedores>['cliente'];

  beforeEach(() => {
    // jsdom no desplaza la página.
    Element.prototype.scrollIntoView = vi.fn();
    api = instalarApiFalsa();
    document.cookie = 'XSRF-TOKEN=token-de-prueba';
    for (const ruta of ['enviadas', 'recibidas', '21/mensajes', '21/contactos']) {
      api.responder(`GET /api/solicitudes/${ruta}`, { estado: 200, cuerpo: [] });
    }
    api.responder('GET /api/solicitudes/21/calificacion', {
      estado: 200,
      cuerpo: estadoDeCalificacionDeEjemplo({ puedeCalificar: false }),
    });
    api.responder('GET /api/solicitudes/21/caso-moderacion', {
      estado: 200,
      cuerpo: estadoDeReporteDeEjemplo(),
    });
  });

  afterEach(() => {
    notifyManager.setScheduler(defaultScheduler);
    vi.unstubAllGlobals();
  });

  const detalle = (cambios: Partial<Detalle> = {}) => ({
    estado: 200,
    cuerpo: { ...solicitudConHiloDeEjemplo(), ...cambios },
  });

  async function abrirComo(
    idUsuario: number,
    cambios: Partial<Detalle> = {},
    estadoCuenta?: 'RESTRINGIDA_TEMPORAL'
  ) {
    api.responder('GET /api/auth/sesion', {
      estado: 200,
      cuerpo: sesionDeEjemplo({ idUsuario, estadoCuenta }),
    });
    api.responder(DETALLE, detalle(cambios));
    ({ cliente } = renderizarConProveedores(<App />, '/solicitudes/21'));
    return screen.findByRole('group', { name: 'Cambios del acuerdo' });
  }

  /** Lo que llega solo, sin que esta persona haga nada. */
  async function llega(cambios: Partial<Detalle>) {
    api.responder(DETALLE, detalle(cambios));
    await act(() => cliente.refetchQueries({ queryKey: ['solicitud'] }));
  }

  const boton = (name: string | RegExp) => screen.getByRole('button', { name });
  const noHay = (name: string | RegExp) =>
    expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
  const segundoAcuerdo = () =>
    acuerdoDeEjemplo({ idAcuerdoServicio: 6, numero: 2, importe: 950, total: '950.00' });

  // --- Comparar ------------------------------------------------------------

  it('quien recibe el cambio ve solo lo que cambia, la diferencia y qué sigue igual', async () => {
    const cambios = await abrirComo(ID_CLIENTE, { ajuste: ajusteDeEjemplo() });

    const propuesto = within(cambios).getByRole('group', { name: /propone un cambio/ });
    expect(propuesto).toHaveTextContent('Te toca responder');
    expect(propuesto).toHaveTextContent('Por quéEl tubo está roto.');
    expect(propuesto).toHaveTextContent('VigenteC$750por trabajo');
    expect(propuesto).toHaveTextContent('PropuestoC$950por trabajoC$200 más');
    expect(propuesto).toHaveTextContent('Siguen igual el horario y qué incluye.');
    expect(propuesto).toHaveTextContent('Hasta que lo aceptés, vale el acuerdo de C$750.');
    expect(within(propuesto).queryByText('Horario')).not.toBeInTheDocument();
  });

  it('marca las frases que no están en el otro texto', async () => {
    await abrirComo(ID_CLIENTE, {
      ajuste: ajusteDeEjemplo({
        importe: 750,
        total: '750.00',
        alcance: 'Cambiar el sifón y sellar la fuga. Cambiar también el tubo.',
      }),
    });

    const marcadas = screen.getAllByText('Cambiar también el tubo.');
    expect(marcadas).toHaveLength(1);
    expect(marcadas[0]?.tagName).toBe('MARK');
    expect(screen.getByText(/Siguen igual el precio \(C\$750\) y el horario\./)).toBeVisible();
  });

  it('en una lista marca solo el renglón nuevo y conserva los renglones', async () => {
    const lista = 'Incluye:\n- Sifón nuevo\n- Sellado';
    await abrirComo(ID_CLIENTE, {
      acuerdo: acuerdoDeEjemplo({ alcance: lista }),
      ajuste: ajusteDeEjemplo({ alcance: `${lista}\n- Tubo de 1.5 pulgadas` }),
    });

    const marcada = screen.getByText('- Tubo de 1.5 pulgadas');
    expect(marcada.tagName).toBe('MARK');
    expect(document.querySelectorAll('mark')).toHaveLength(1);
    expect(marcada.parentElement?.parentElement?.textContent).toBe(
      `${lista}\n- Tubo de 1.5 pulgadas`
    );
  });

  it('quien lo propuso no puede aceptarlo: solo corregir o retirar', async () => {
    const cambios = await abrirComo(ID_PRESTADOR, { ajuste: ajusteDeEjemplo() });

    expect(cambios).toHaveTextContent('Propusiste un cambio');
    expect(cambios).toHaveTextContent('Falta que responda Ana Cliente');
    noHay('Aceptar el cambio');
    noHay('Rechazar');
    noHay('Proponer un cambio');
    expect(boton('Corregir la propuesta')).toBeVisible();
    expect(boton('Retirar la propuesta')).toBeVisible();
  });

  // --- Responder -----------------------------------------------------------

  it.each([
    [
      ID_CLIENTE,
      'Aceptar el cambio',
      '¿Aceptar el cambio a C$950?',
      'Sí, aceptar el cambio',
      'aceptacion',
    ],
    [ID_CLIENTE, 'Rechazar', '¿Rechazar este cambio?', 'Sí, rechazar el cambio', 'rechazo'],
    [
      ID_PRESTADOR,
      'Retirar la propuesta',
      '¿Retirar tu propuesta?',
      'Sí, retirar la propuesta',
      'retiro',
    ],
  ])('la cuenta %i: «%s» pregunta antes y responde esa revisión', async (...caso) => {
    const [idUsuario, abre, pregunta, confirma, ruta] = caso;
    const persona = userEvent.setup();
    await abrirComo(idUsuario, { ajuste: ajusteDeEjemplo({ revision: 4 }) });

    await persona.click(boton(abre));
    const confirmacion = screen.getByRole('group', { name: pregunta });
    expect(confirmacion).toHaveFocus();
    expect(confirmacion).toHaveTextContent('C$750');
    expect(api.ultima(`${AJUSTE}/${ruta}`)).toBeUndefined();

    const respondida = detalle();
    api.responder(`${AJUSTE}/${ruta}`, respondida);
    api.responder(DETALLE, respondida);
    await persona.click(boton(confirma));
    await waitFor(() =>
      expect(screen.queryByRole('group', { name: pregunta })).not.toBeInTheDocument()
    );
    expect(api.ultima(`${AJUSTE}/${ruta}`)?.cuerpo).toEqual({ revision: 4 });
    expect(screen.getByRole('group', { name: 'Cambios del acuerdo' })).toHaveFocus();
  });

  it('volver no responde nada', async () => {
    const persona = userEvent.setup();
    await abrirComo(ID_CLIENTE, { ajuste: ajusteDeEjemplo() });
    await persona.click(boton('Aceptar el cambio'));
    await persona.click(boton('Volver'));

    expect(boton('Aceptar el cambio')).toBeVisible();
    expect(api.peticiones.filter(({ metodo }) => metodo === 'POST')).toEqual([]);
  });

  it('si llega otra propuesta mientras decide, descarta la pregunta y lleva el foco al aviso', async () => {
    const persona = userEvent.setup();
    await abrirComo(ID_CLIENTE, { ajuste: ajusteDeEjemplo() });
    await persona.click(boton('Aceptar el cambio'));

    await llega({ ajuste: ajusteDeEjemplo({ revision: 2, importe: 1200, total: '1200.00' }) });

    expect(await screen.findByText(/Algo cambió mientras decidías/)).toHaveFocus();
    noHay('Sí, aceptar el cambio');
    expect(screen.getByText('C$1,200')).toBeVisible();
    await persona.click(boton('Aceptar el cambio'));
    expect(screen.getByRole('group', { name: '¿Aceptar el cambio a C$1,200?' })).toHaveFocus();
  });

  /**
   * Al volver a la ventana la sesión ya se leyó, pero la pantalla que tapa el detalle todavía no se
   * enteró. Es un instante real: React Query avisa después de guardar. Devuelve cómo destaparla.
   */
  async function leerLaSesionSinDestapar() {
    const cuerpo = cliente.getQueryData(['auth', 'sesion']);
    const soltar = api.demorar('GET /api/auth/sesion', { estado: 200, cuerpo });
    await act(async () => {
      window.dispatchEvent(new Event('focus'));
      // Que salga antes el aviso de que se empezó a preguntar.
      await new Promise((seguir) => setTimeout(seguir));
    });
    const avisos: (() => void)[] = [];
    notifyManager.setScheduler((avisar) => void avisos.push(avisar));
    soltar();
    await waitFor(() =>
      expect(cliente.isFetching({ queryKey: ['auth', 'sesion'], exact: true })).toBe(0)
    );
    notifyManager.setScheduler(defaultScheduler);
    return () => act(async () => avisos.forEach((avisar) => avisar()));
  }

  it('si otra propuesta llega con la sesión ya leída y el detalle aún tapado, el aviso toma el foco al destaparse', async () => {
    const persona = userEvent.setup();
    await abrirComo(ID_CLIENTE, { ajuste: ajusteDeEjemplo() });
    await persona.click(boton('Aceptar el cambio'));
    const destapar = await leerLaSesionSinDestapar();
    await llega({ ajuste: ajusteDeEjemplo({ revision: 2, importe: 1200, total: '1200.00' }) });
    const aviso = await screen.findByText(/Algo cambió mientras decidías/);
    expect(aviso.closest('[inert]')).not.toBeNull();
    expect(document.body).toHaveFocus();

    await destapar();
    expect(aviso).toBeVisible();
    expect(aviso).toHaveFocus();
  });

  it('si el servidor dice que ya no vale, muestra lo que hay ahora', async () => {
    const persona = userEvent.setup();
    await abrirComo(ID_CLIENTE, { ajuste: ajusteDeEjemplo() });
    await persona.click(boton('Aceptar el cambio'));

    api.responder(`${AJUSTE}/aceptacion`, {
      estado: 409,
      cuerpo: cuerpoDeError(409, 'CAMBIO_NO_VIGENTE', 'Ese cambio ya no está vigente.'),
    });
    api.responder(DETALLE, detalle({ ajuste: ajusteDeEjemplo({ estado: 'RETIRADO' }) }));
    await persona.click(boton('Sí, aceptar el cambio'));

    expect(
      await screen.findByText(/retiró el cambio a C\$950\. Sigue vigente el acuerdo de C\$750\./)
    ).toBeVisible();
    noHay('Aceptar el cambio');
    expect(boton('Proponer un cambio')).toBeVisible();
  });

  it('anuncia lo que hace la otra persona sin recargar', async () => {
    const cambios = await abrirComo(ID_PRESTADOR);
    const anuncio = within(cambios).getAllByRole('status')[0];
    expect(anuncio).toBeEmptyDOMElement();

    await llega({ ajuste: ajusteDeEjemplo({ idAutor: ID_CLIENTE }) });
    await waitFor(() =>
      expect(anuncio).toHaveTextContent('Ana Cliente propone el cambio a C$950.')
    );

    await llega({
      acuerdo: segundoAcuerdo(),
      acuerdosAnteriores: [acuerdoDeEjemplo()],
      ajuste: ajusteDeEjemplo({ estado: 'ACEPTADO' }),
    });
    await waitFor(() =>
      expect(anuncio).toHaveTextContent('Ana Cliente aceptó tu propuesta. El acuerdo es de C$950.')
    );
  });

  it('anuncia también el resultado de lo que hizo uno mismo', async () => {
    const persona = userEvent.setup();
    const cambios = await abrirComo(ID_CLIENTE, { ajuste: ajusteDeEjemplo() });
    const anuncio = within(cambios).getAllByRole('status')[0];
    const aceptado = detalle({
      acuerdo: segundoAcuerdo(),
      acuerdosAnteriores: [acuerdoDeEjemplo()],
      ajuste: ajusteDeEjemplo({ estado: 'ACEPTADO' }),
    });
    api.responder('POST /api/solicitudes/21/ajuste/aceptacion', aceptado);
    api.responder(DETALLE, aceptado);

    await persona.click(boton('Aceptar el cambio'));
    await persona.click(boton('Sí, aceptar el cambio'));

    await waitFor(() =>
      expect(anuncio).toHaveTextContent('Aceptaste el cambio. El acuerdo es de C$950.')
    );
  });

  it.each([
    [ID_PRESTADOR, 'RECHAZADO', 'Ana Cliente rechazó el cambio a C$950.'],
    [ID_CLIENTE, 'RECHAZADO', 'Rechazaste el cambio a C$950.'],
    [ID_PRESTADOR, 'RETIRADO', 'Retiraste el cambio a C$950.'],
  ] as const)('a la cuenta %i le dice en qué quedó un cambio %s', async (...caso) => {
    const [idUsuario, estado, texto] = caso;
    const cambios = await abrirComo(idUsuario, { ajuste: ajusteDeEjemplo({ estado }) });

    expect(cambios).toHaveTextContent(`${texto} Sigue vigente el acuerdo de C$750.`);
    expect(boton('Proponer un cambio')).toBeVisible();
  });

  it('cerrada, dice que lo pendiente se descartó y no ofrece más cambios', async () => {
    const cambios = await abrirComo(ID_CLIENTE, {
      estadoActual: 'COMPLETADA',
      ajuste: ajusteDeEjemplo({ estado: 'DESCARTADO' }),
    });

    expect(cambios).toHaveTextContent(
      'Se cerró la solicitud sin respuesta y se descartó el cambio a C$950. Quedó el acuerdo de C$750.'
    );
    noHay('Proponer un cambio');
  });

  it('una cuenta restringida ve el cambio, pero no puede responderlo', async () => {
    const cambios = await abrirComo(
      ID_CLIENTE,
      { ajuste: ajusteDeEjemplo() },
      'RESTRINGIDA_TEMPORAL'
    );

    expect(cambios).toHaveTextContent('PropuestoC$950');
    expect(cambios).toHaveTextContent('Tu cuenta está restringida y por ahora no puede cambiar');
    noHay('Aceptar el cambio');
    noHay('Proponer otra cosa');
  });

  // --- Proponer ------------------------------------------------------------

  it('propone solo lo marcado, sobre el acuerdo que se ve', async () => {
    const persona = userEvent.setup();
    await abrirComo(ID_PRESTADOR);
    await persona.click(boton('Proponer un cambio'));
    expect(screen.getByRole('heading', { name: 'Proponer un cambio' })).toHaveFocus();
    expect(screen.queryByLabelText('Importe en córdobas')).not.toBeInTheDocument();

    await persona.click(screen.getByRole('checkbox', { name: /^Precio/ }));
    const importe = screen.getByLabelText('Importe en córdobas');
    expect(importe).toHaveValue('750');
    await persona.clear(importe);
    await persona.type(importe, '900');
    expect(screen.getByText('Quedaría en C$900 (C$150 más).')).toBeVisible();
    await persona.type(screen.getByLabelText('Por qué lo proponés'), 'El tubo está roto.');

    const conCambio = detalle({ ajuste: ajusteDeEjemplo({ importe: 900, total: '900.00' }) });
    api.responder(AJUSTE, conCambio);
    api.responder(DETALLE, conCambio);
    await persona.click(boton('Enviar la propuesta'));

    expect(await screen.findByText('Propusiste un cambio')).toBeVisible();
    expect(api.ultima(AJUSTE)?.cuerpo).toEqual({
      acuerdoVisto: 1,
      revisionVista: 0,
      precio: {
        importe: 900,
        unidadPrecio: 'TRABAJO',
        unidadPersonalizada: null,
        cantidad: null,
      },
      fechaServicio: null,
      alcance: null,
      motivo: 'El tubo está roto.',
    });
  });

  it('muestra junto todo lo que falta, lo enlaza y lleva el foco al primero', async () => {
    const persona = userEvent.setup();
    await abrirComo(ID_CLIENTE);
    await persona.click(boton('Proponer un cambio'));
    await persona.click(boton('Enviar la propuesta'));

    expect(await screen.findByText('Marcá al menos una cosa que quieras cambiar.')).toBeVisible();
    expect(screen.getByText('Contá por qué lo proponés.')).toBeVisible();
    expect(screen.getByRole('checkbox', { name: /^Precio/ })).toHaveFocus();
    expect(screen.getByLabelText('Por qué lo proponés')).toHaveAccessibleDescription(
      /no pongas teléfonos ni direcciones.*Contá por qué lo proponés/
    );
    expect(api.ultima(AJUSTE)).toBeUndefined();
  });

  it('no envía algo igual a lo vigente ni un horario que ya pasó', async () => {
    const persona = userEvent.setup();
    await abrirComo(ID_CLIENTE);
    await persona.click(boton('Proponer un cambio'));
    await persona.type(screen.getByLabelText('Por qué lo proponés'), 'Probar.');
    await persona.click(screen.getByRole('checkbox', { name: /^Qué incluye/ }));
    await persona.click(boton('Enviar la propuesta'));
    expect(await screen.findByText(/es igual al acuerdo vigente\. Cambiá algo\./)).toBeVisible();
    await persona.type(screen.getByLabelText('Qué incluye'), ' ');
    expect(screen.queryByText(/es igual al acuerdo vigente/)).not.toBeInTheDocument();

    await persona.click(screen.getByRole('checkbox', { name: /^Horario/ }));
    const horario = screen.getByLabelText('Fecha y hora nuevas');
    await persona.clear(horario);
    await persona.type(horario, '2020-01-20T09:00');
    await persona.click(boton('Enviar la propuesta'));
    expect(await screen.findByText('La fecha y la hora deben ser futuras.')).toBeVisible();
    expect(api.ultima(AJUSTE)).toBeUndefined();
  });

  it('una cantidad que no se entiende no se muestra como si fuera una tarifa', async () => {
    const persona = userEvent.setup();
    const porHora = { unidadPrecio: 'HORA', importe: 200, total: null } as const;
    await abrirComo(ID_PRESTADOR, { acuerdo: acuerdoDeEjemplo(porHora) });
    await persona.click(boton('Proponer un cambio'));
    await persona.click(screen.getByRole('checkbox', { name: /^Precio/ }));
    const cantidad = screen.getByLabelText(/^Cantidad/);

    await persona.type(cantidad, 'dos');
    expect(screen.getByText('Revisá la cantidad para ver cuánto quedaría.')).toBeVisible();
    await persona.clear(cantidad);
    await persona.type(cantidad, '2.5');
    expect(screen.getByText('Quedaría en C$500 (otra forma de cobro).')).toBeVisible();
  });

  it('con la hora acordada ya pasada se puede cambiar el precio sin tocarla', async () => {
    const persona = userEvent.setup();
    const yaPaso = { fechaServicio: '2020-01-20T15:00:00Z' };
    await abrirComo(ID_PRESTADOR, { acuerdo: acuerdoDeEjemplo(yaPaso) });
    await persona.click(boton('Proponer un cambio'));
    await persona.click(screen.getByRole('checkbox', { name: /^Precio/ }));
    await persona.clear(screen.getByLabelText('Importe en córdobas'));
    await persona.type(screen.getByLabelText('Importe en córdobas'), '900');
    await persona.type(screen.getByLabelText('Por qué lo proponés'), 'Llevó más tiempo.');
    api.responder(AJUSTE, detalle({ ajuste: ajusteDeEjemplo(yaPaso) }));
    await persona.click(boton('Enviar la propuesta'));

    await waitFor(() => expect(api.ultima(AJUSTE)).toBeDefined());
    expect(api.ultima(AJUSTE)?.cuerpo).toMatchObject({ fechaServicio: null });
  });

  it('una contraoferta parte de lo propuesto, con su motivo, y se puede corregir', async () => {
    const persona = userEvent.setup();
    await abrirComo(ID_CLIENTE, { ajuste: ajusteDeEjemplo({ revision: 2 }) });
    await persona.click(boton('Proponer otra cosa'));

    expect(screen.getByRole('checkbox', { name: /^Precio/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /^Horario/ })).not.toBeChecked();
    expect(screen.getByLabelText('Importe en córdobas')).toHaveValue('950');
    expect(screen.getByLabelText('Por qué lo proponés')).toHaveValue('El tubo está roto.');
    await persona.clear(screen.getByLabelText('Importe en córdobas'));
    await persona.type(screen.getByLabelText('Importe en córdobas'), '900');
    api.responder(AJUSTE, detalle());
    await persona.click(boton('Enviar la propuesta'));

    await waitFor(() => expect(api.ultima(AJUSTE)).toBeDefined());
    expect(api.ultima(AJUSTE)?.cuerpo).toMatchObject({
      acuerdoVisto: 1,
      revisionVista: 2,
      precio: { importe: 900 },
      motivo: 'El tubo está roto.',
    });
  });

  it('si algo cambia mientras escribe, conserva lo escrito y no envía encima sin avisar', async () => {
    const persona = userEvent.setup();
    await abrirComo(ID_CLIENTE);
    await persona.click(boton('Proponer un cambio'));
    await persona.click(screen.getByRole('checkbox', { name: /^Qué incluye/ }));
    await persona.type(screen.getByLabelText('Qué incluye'), ' Y el tubo.');
    await persona.type(screen.getByLabelText('Por qué lo proponés'), 'Falta algo.');

    await llega({ ajuste: ajusteDeEjemplo({ revision: 1 }) });
    expect(await screen.findByText(/Algo cambió mientras escribías/)).toHaveTextContent(
      'El acuerdo vigente es de C$750 y el cambio a C$950 espera respuesta.'
    );
    expect(boton('Enviar la propuesta')).toHaveAttribute('aria-disabled', 'true');
    await persona.click(boton('Enviar la propuesta'));
    expect(api.ultima(AJUSTE)).toBeUndefined();
    expect(screen.getByLabelText('Por qué lo proponés')).toHaveValue('Falta algo.');

    await persona.click(boton('Ya lo revisé, quiero proponer igual'));
    expect(screen.getByRole('heading', { name: 'Proponer un cambio' })).toHaveFocus();
    api.responder(AJUSTE, detalle());
    await persona.click(boton('Enviar la propuesta'));
    await waitFor(() => expect(api.ultima(AJUSTE)).toBeDefined());
    expect(api.ultima(AJUSTE)?.cuerpo).toMatchObject({ acuerdoVisto: 1, revisionVista: 1 });
  });

  it('después de revisar lo nuevo no vuelve el error que ya no vale', async () => {
    const persona = userEvent.setup();
    await abrirComo(ID_CLIENTE);
    await persona.click(boton('Proponer un cambio'));
    await persona.click(screen.getByRole('checkbox', { name: /^Qué incluye/ }));
    await persona.type(screen.getByLabelText('Qué incluye'), ' Y el tubo.');
    await persona.type(screen.getByLabelText('Por qué lo proponés'), 'Falta algo.');
    api.responder(AJUSTE, {
      estado: 409,
      cuerpo: cuerpoDeError(409, 'CAMBIO_DESACTUALIZADO', 'La propuesta ya no es la misma.'),
    });
    api.responder(DETALLE, detalle({ ajuste: ajusteDeEjemplo({ revision: 1 }) }));
    await persona.click(boton('Enviar la propuesta'));

    await persona.click(
      await screen.findByRole('button', { name: 'Ya lo revisé, quiero proponer igual' })
    );
    expect(screen.queryByText('La propuesta ya no es la misma.')).not.toBeInTheDocument();
    expect(boton('Enviar la propuesta')).toHaveAttribute('aria-disabled', 'false');
  });

  async function escribirCambio(persona: ReturnType<typeof userEvent.setup>) {
    await persona.click(boton('Proponer un cambio'));
    await persona.click(screen.getByRole('checkbox', { name: /^Precio/ }));
    await persona.clear(screen.getByLabelText('Importe en córdobas'));
    await persona.type(screen.getByLabelText('Importe en córdobas'), '900');
    await persona.type(screen.getByLabelText('Por qué lo proponés'), 'Falta algo.');
  }

  it.each(['el botón', 'el campo'])(
    'si se corta el envío hecho desde %s, trae el aviso a la vista y deja el foco para reintentar',
    async (origen) => {
      const persona = userEvent.setup();
      await abrirComo(ID_CLIENTE);
      await escribirCambio(persona);
      const cortar = api.demorar(AJUSTE, {
        estado: 503,
        cuerpo: cuerpoDeError(503, 'NO_DISPONIBLE', 'Moica no está disponible.'),
      });
      const enviar = boton('Enviar la propuesta');
      const desde = origen === 'el botón' ? enviar : screen.getByLabelText('Importe en córdobas');
      act(() => desde.focus());
      await persona.keyboard('{Enter}{Enter}');
      expect(boton('Enviando…')).toHaveFocus();
      cortar();

      const aviso = await screen.findByRole('alert');
      expect(aviso.nextElementSibling).toContainElement(enviar);
      expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(1);
      expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts[0]).toContainElement(aviso);
      expect(enviar).toHaveFocus();
      expect(screen.getByLabelText('Importe en córdobas')).toHaveValue('900');

      const propuestas = () => api.peticiones.filter((p) => `${p.metodo} ${p.ruta}` === AJUSTE);
      expect(propuestas()).toHaveLength(1);
      const conCambio = detalle({ ajuste: ajusteDeEjemplo({ idAutor: ID_CLIENTE }) });
      api.responder(AJUSTE, conCambio);
      api.responder(DETALLE, conCambio);
      await persona.keyboard('{Enter}');
      expect(await screen.findByText('Propusiste un cambio')).toBeVisible();
      expect(propuestas()).toHaveLength(2);
    }
  );

  it('si mientras se envía la persona se fue a otra parte, el fallo no la trae de vuelta', async () => {
    const persona = userEvent.setup();
    await abrirComo(ID_CLIENTE);
    await escribirCambio(persona);
    const responder = api.demorar(AJUSTE, {
      estado: 503,
      cuerpo: cuerpoDeError(503, 'NO_DISPONIBLE', 'Moica no está disponible.'),
    });
    await persona.click(boton('Enviar la propuesta'));
    const otraParte = screen.getAllByRole('link')[0]!;
    act(() => otraParte.focus());
    responder();

    expect(await screen.findByText('Moica no está disponible.')).toBeVisible();
    expect(otraParte).toHaveFocus();
    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
  });

  it('si falla una actualización, no se pierde lo escrito', async () => {
    const persona = userEvent.setup();
    await abrirComo(ID_CLIENTE);
    await persona.click(boton('Proponer un cambio'));
    await persona.type(screen.getByLabelText('Por qué lo proponés'), 'Falta algo.');

    api.rechazar(DETALLE, new TypeError('Failed to fetch'));
    await act(() => cliente.refetchQueries({ queryKey: ['solicitud'] }));
    expect(await screen.findByText(/No pudimos actualizar la solicitud/)).toBeVisible();
    expect(screen.getByLabelText('Por qué lo proponés')).toHaveValue('Falta algo.');

    await llega({});
    await waitFor(() =>
      expect(screen.queryByText(/No pudimos actualizar la solicitud/)).not.toBeInTheDocument()
    );
    expect(screen.getByLabelText('Por qué lo proponés')).toHaveValue('Falta algo.');
  });

  it('si el servidor deja de permitir verla, no sigue mostrando lo que ya se había leído', async () => {
    await abrirComo(ID_CLIENTE);

    api.responder(DETALLE, {
      estado: 404,
      cuerpo: cuerpoDeError(404, 'SOLICITUD_NO_ENCONTRADA', 'No encontramos esa solicitud.'),
    });
    await act(() => cliente.refetchQueries({ queryKey: ['solicitud'] }));

    expect(await screen.findByText(/No encontramos esa solicitud\./)).toBeVisible();
    expect(screen.queryByRole('region', { name: 'Acuerdo' })).not.toBeInTheDocument();
  });

  it('lo que rechaza el servidor aparece junto a su campo, con el foco en el primero, y no borra nada', async () => {
    const persona = userEvent.setup();
    await abrirComo(ID_CLIENTE);
    await escribirCambio(persona);
    api.responder(AJUSTE, {
      estado: 400,
      cuerpo: cuerpoDeError(400, 'VALIDACION', 'Hay datos por corregir.', [
        { campo: 'motivo', mensaje: 'El motivo no es válido.' },
        { campo: 'precio.importe', mensaje: 'El importe no es válido.' },
      ]),
    });
    await persona.click(boton('Enviar la propuesta'));

    expect(await screen.findByText('El importe no es válido.')).toBeVisible();
    expect(screen.getByText('El motivo no es válido.')).toBeVisible();
    expect(screen.getByLabelText('Importe en córdobas')).toHaveFocus();
    expect(screen.getByLabelText('Importe en córdobas')).toHaveValue('900');
    expect(boton('Enviar la propuesta')).toHaveAttribute('aria-disabled', 'false');
  });

  it('sin acuerdo registrado no hay nada que cambiar', async () => {
    api.responder('GET /api/auth/sesion', {
      estado: 200,
      cuerpo: sesionDeEjemplo({ idUsuario: ID_CLIENTE }),
    });
    api.responder(DETALLE, detalle({ acuerdo: null, oferta: null }));
    renderizarConProveedores(<App />, '/solicitudes/21');

    const acuerdo = await screen.findByRole('region', { name: 'Acuerdo' });
    expect(acuerdo).toHaveTextContent('No hay condiciones registradas.');
    expect(within(acuerdo).queryByRole('button')).not.toBeInTheDocument();
  });
});
