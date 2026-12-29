import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '../../../App';
import {
  acuerdoDeEjemplo,
  estadoDeCalificacionDeEjemplo,
  estadoDeReporteDeEjemplo,
  instalarApiFalsa,
  precioDeEjemplo,
  sesionDeEjemplo,
  solicitudConHiloDeEjemplo,
  type ApiFalsa,
} from '../../../pruebas/apiFalsa';
import { renderizarConProveedores } from '../../../pruebas/utilidades';

const ID_PRESTADOR = 1;
const ID_CLIENTE = 2;

const segundo = acuerdoDeEjemplo({
  idAcuerdoServicio: 6,
  numero: 2,
  importe: 900,
  total: '900.00',
  alcance: 'Cambiar el sifón y el tubo.',
  motivo: 'El tubo está roto.',
  idAutor: ID_CLIENTE,
  idAceptante: ID_PRESTADOR,
});

describe('El acuerdo de una solicitud contratada', () => {
  let api: ApiFalsa;

  beforeEach(() => {
    api = instalarApiFalsa();
    document.cookie = 'XSRF-TOKEN=token-de-prueba';
    for (const ruta of ['mensajes', 'contactos']) {
      api.responder(`GET /api/solicitudes/21/${ruta}`, { estado: 200, cuerpo: [] });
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
    vi.unstubAllGlobals();
  });

  type Detalle = ReturnType<typeof solicitudConHiloDeEjemplo>;

  async function abrirComo(idUsuario: number, cambios: Partial<Detalle> = {}) {
    api.responder('GET /api/auth/sesion', { estado: 200, cuerpo: sesionDeEjemplo({ idUsuario }) });
    api.responder('GET /api/solicitudes/21', {
      estado: 200,
      cuerpo: { ...solicitudConHiloDeEjemplo(), ...cambios },
    });
    renderizarConProveedores(<App />, '/solicitudes/21');
    return screen.findByRole('region', { name: 'Acuerdo' });
  }

  it('pone lo acordado antes que la necesidad, con quién lo propuso y quién lo aceptó', async () => {
    const acuerdo = await abrirComo(ID_CLIENTE);

    expect(acuerdo).toHaveTextContent('Acuerdo 1, vigente');
    expect(acuerdo).toHaveTextContent('Total acordadoC$750por trabajo');
    expect(acuerdo).toHaveTextContent(/20 de enero de 2099.*9:00/);
    expect(acuerdo).toHaveTextContent(/Lo propuso Taller La Esperanza el .* y lo aceptaste vos el/);
    const necesidad = screen.getByRole('region', { name: 'Necesidad' });
    expect(acuerdo.compareDocumentPosition(necesidad)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('el historial va del más reciente al primero y solo repite lo que cambió', async () => {
    const persona = userEvent.setup();
    const acuerdo = await abrirComo(ID_PRESTADOR, {
      acuerdo: segundo,
      acuerdosAnteriores: [acuerdoDeEjemplo()],
    });

    expect(acuerdo).toHaveTextContent('Acuerdo 2, vigente');
    await persona.click(within(acuerdo).getByText('Historial del acuerdo (2)'));
    const [ultimo, primero] = within(
      within(acuerdo).getByRole('list', { name: 'Acuerdos, del más reciente al primero' })
    ).getAllByRole('listitem');
    expect(ultimo).toHaveTextContent('Acuerdo 2: C$900 (+C$150)');
    expect(ultimo).toHaveTextContent('Motivo: El tubo está roto.');
    expect(ultimo).toHaveTextContent('Incluye: Cambiar el sifón y el tubo.');
    expect(ultimo).not.toHaveTextContent('Horario:');
    expect(primero).toHaveTextContent('Acuerdo 1: C$750Con este se contrató.');
    expect(primero).toHaveTextContent('Horario:');
  });

  it.each([
    [ID_CLIENTE, 'Lo propuso Taller La Esperanza', 'lo aceptaste vos'],
    [ID_PRESTADOR, 'Lo propusiste vos', 'lo aceptó Ana Cliente'],
  ])(
    'la cuenta %i ve cuándo se propuso y cuándo se aceptó cada acuerdo, arriba y en el historial',
    async (idUsuario, propuso, acepto) => {
      const persona = userEvent.setup();
      const primero = acuerdoDeEjemplo({
        fechaPropuesta: '2026-08-29T10:30:00-06:00',
        fechaAceptacion: '2026-08-29T11:05:00-06:00',
      });
      const acuerdo = await abrirComo(idUsuario, {
        acuerdo: {
          ...segundo,
          idAutor: primero.idAutor,
          idAceptante: primero.idAceptante,
          fechaPropuesta: '2026-09-02T19:53:43-06:00',
          fechaAceptacion: '2026-09-02T19:54:44-06:00',
        },
        acuerdosAnteriores: [primero],
      });
      await persona.click(within(acuerdo).getByText('Historial del acuerdo (2)'));

      const firmas = (dia: string, propuesta: string, aceptacion: string) =>
        new RegExp(
          `${propuso} el ${dia}, ${propuesta}\\D+ y ${acepto} el ${dia}, ${aceptacion}\\D+$`
        );
      expect(within(acuerdo).getAllByText(firmas('2 sept 2026', '7:53', '7:54'))).toHaveLength(2);
      expect(within(acuerdo).getAllByText(firmas('29 ago 2026', '10:30', '11:05'))).toHaveLength(1);
    }
  );

  it.each([
    [ID_CLIENTE, 'Lo propuso el prestador el .* y lo aceptaste vos', 'Taller Renombrado'],
    [ID_PRESTADOR, 'Lo propusiste vos el .* y lo aceptó el cliente', 'Ana Renombrada'],
  ])(
    'si el acuerdo no guardó los nombres, a la cuenta %i no le atribuye los de ahora',
    async (idUsuario, firmas, nombreDeAhora) => {
      const persona = userEvent.setup();
      const sinNombres = { nombreCliente: null, nombrePrestador: null };
      const acuerdo = await abrirComo(idUsuario, {
        nombreCliente: 'Ana Renombrada',
        nombrePublicoPrestador: 'Taller Renombrado',
        acuerdo: acuerdoDeEjemplo(sinNombres),
      });
      await persona.click(within(acuerdo).getByText('Historial del acuerdo (1)'));

      expect(within(acuerdo).getAllByText(new RegExp(firmas))).toHaveLength(2);
      expect(within(acuerdo).getAllByText(/No quedó registrado su nombre\./)).toHaveLength(2);
      expect(acuerdo).not.toHaveTextContent(nombreDeAhora);
    }
  );

  it('con el mismo total, el historial dice qué cambió en el precio', async () => {
    const persona = userEvent.setup();
    const porHoras = { unidadPrecio: 'HORA', total: '800.00' } as const;
    const acuerdo = await abrirComo(ID_CLIENTE, {
      acuerdo: { ...segundo, ...porHoras, importe: 100, cantidad: 8 },
      acuerdosAnteriores: [acuerdoDeEjemplo({ ...porHoras, importe: 200, cantidad: 4 })],
    });
    await persona.click(within(acuerdo).getByText('Historial del acuerdo (2)'));

    expect(acuerdo).toHaveTextContent('Acuerdo 2: C$800 (mismo total)');
    expect(acuerdo).toHaveTextContent('Precio: C$100 por hora, por una cantidad de 8');
    expect(acuerdo).toHaveTextContent('Precio: C$200 por hora, por una cantidad de 4');
  });

  const publicado = (importe: number) =>
    precioDeEjemplo({
      modalidadPrecio: 'FIJO',
      precioReferencia: importe,
      unidadPrecio: 'TRABAJO',
    });

  it('conserva lo que decía el anuncio al enviarla y lo que dice ahora', async () => {
    const persona = userEvent.setup();
    const acuerdo = await abrirComo(ID_CLIENTE, {
      precioVisto: publicado(800),
      precioVigente: publicado(1000),
      precioCambio: true,
    });
    await persona.click(within(acuerdo).getByText('Historial del acuerdo (1)'));

    expect(acuerdo).toHaveTextContent('Precio al enviar la solicitudC$800');
    expect(acuerdo).toHaveTextContent('Precio publicado ahoraC$1,000');
    expect(acuerdo).toHaveTextContent('Es lo que decía el anuncio. Vale lo acordado.');
  });

  it('sin condiciones registradas muestra igual los precios, y no inventa el que falta', async () => {
    const acuerdo = await abrirComo(ID_CLIENTE, { acuerdo: null, precioVisto: null });

    expect(acuerdo).toHaveTextContent('No hay condiciones registradas.');
    expect(within(acuerdo).getByText('No quedó registrado')).toBeVisible();
    expect(acuerdo).not.toHaveTextContent('Precio publicado ahora');
  });

  it('cerrada, no llama vigente a lo último que se acordó', async () => {
    const acuerdo = await abrirComo(ID_CLIENTE, { estadoActual: 'COMPLETADA' });

    expect(acuerdo).toHaveTextContent('Acuerdo 1, el último');
    expect(acuerdo).toHaveTextContent('Último total acordado');
    expect(acuerdo).not.toHaveTextContent('vigente');
    expect(within(acuerdo).getByRole('button', { name: 'Descargar constancia' })).toBeVisible();
  });
});
