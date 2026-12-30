import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '../../../App';
import {
  acuerdoDeEjemplo,
  cuerpoDeError,
  instalarApiFalsa,
  sesionDeEjemplo,
  type ApiFalsa,
  type RespuestaPreparada,
} from '../../../pruebas/apiFalsa';
import { renderizarConProveedores } from '../../../pruebas/utilidades';

const CODIGO = 'MOI-7K4Q-9XPD-2M3T';
const PEDIDO = 'GET /api/constancias/MOI7K4Q9XPD2M3T';

describe('Comprobar el código de una constancia', () => {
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

  function reconocer(cambios: { hayUnoPosterior?: boolean } = {}) {
    api.responder(PEDIDO, {
      estado: 200,
      cuerpo: {
        codigo: CODIGO,
        fechaEmision: '2027-01-18T21:05:00Z',
        fechaAcuerdo: '2027-01-16T16:52:00Z',
        hayUnoPosterior: false,
        ...cambios,
      },
    });
  }

  it('sin cuenta dice que Moica la emitió, cuándo se acordó y qué no prueba', async () => {
    reconocer();
    renderizarConProveedores(<App />, `/verificar/${CODIGO}`);

    const titulo = await screen.findByRole('heading', { name: 'El código es auténtico' });
    expect(titulo).toHaveFocus();
    expect(screen.getByText(CODIGO)).toBeVisible();
    // En hora de Nicaragua, como en el papel, y no en la del dispositivo.
    expect(screen.getByText(/16 ene 2027, 10:52/)).toBeVisible();
    expect(screen.getByText(/18 ene 2027, 3:05/)).toBeVisible();
    expect(screen.getByText(/Cada descarga lleva su propio código/)).toHaveTextContent(
      'el estado del servicio pudo cambiar después'
    );
    expect(screen.getByText('Sí. No hay un acuerdo posterior.')).toBeVisible();
    expect(
      screen.getByRole('region', { name: 'Esto no confirma lo que dice el papel' })
    ).toHaveTextContent('Alguien pudo cambiar un número en la copia y dejar el mismo código.');
    expect(screen.getByText(/no es una factura/)).toHaveTextContent('Moica no verifica el pago');
  });

  it('avisa que después se aceptó otro acuerdo', async () => {
    reconocer({ hayUnoPosterior: true });
    renderizarConProveedores(<App />, `/verificar/${CODIGO}`);

    expect(
      await screen.findByText('No. Después de esta constancia se aceptó otro acuerdo.')
    ).toBeVisible();
  });

  it('un código que no existe se puede corregir ahí mismo', async () => {
    const persona = userEvent.setup();
    reconocer();
    renderizarConProveedores(<App />, '/verificar/MOI-7K4Q-9XPD-2M3X');

    expect(await screen.findByRole('heading', { name: 'No encontramos ese código' })).toHaveFocus();
    const campo = screen.getByLabelText('Código de la constancia');
    expect(campo).toHaveValue('MOI-7K4Q-9XPD-2M3X');

    await persona.clear(campo);
    await persona.type(campo, 'MOI 7K4Q 9XPD 2M3T{Enter}');
    expect(await screen.findByRole('heading', { name: 'El código es auténtico' })).toHaveFocus();
  });

  it('se puede escribir el código a mano y no deja comprobar uno vacío', async () => {
    const persona = userEvent.setup();
    reconocer();
    renderizarConProveedores(<App />, '/verificar');

    const boton = await screen.findByRole('button', { name: 'Comprobar el código' });
    await persona.click(boton);
    expect(screen.getByRole('alert')).toHaveTextContent('Escribí el código');

    await persona.type(screen.getByLabelText('Código de la constancia'), ` ${CODIGO} `);
    await persona.click(boton);
    expect(await screen.findByRole('heading', { name: 'El código es auténtico' })).toBeVisible();
  });

  it.each(['../auth/sesion', '%', 'á/é?x=1'])(
    'lo que se escriba no cambia a qué recurso se pregunta: %s',
    async (escrito) => {
      renderizarConProveedores(<App />, `/verificar/${encodeURIComponent(escrito)}`);

      await screen.findByRole('heading', { name: 'No encontramos ese código' });
      const pedidos = api.peticiones
        .map(({ ruta }) => ruta)
        .filter((ruta) => ruta.includes('const'));
      expect(pedidos).toHaveLength(1);
      expect(pedidos[0]).toMatch(/^\/api\/constancias\/[a-z0-9-]+$/i);
    }
  );

  it('un fallo no se confunde con un código falso y deja reintentar', async () => {
    const persona = userEvent.setup();
    api.rechazar(PEDIDO);
    renderizarConProveedores(<App />, `/verificar/${CODIGO}`);

    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos comprobar el código.');
    expect(screen.queryByText('No encontramos ese código')).not.toBeInTheDocument();

    reconocer();
    await persona.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('heading', { name: 'El código es auténtico' })).toBeVisible();
  });

  describe('con la sesión iniciada', () => {
    function entrar(cambios: Parameters<typeof sesionDeEjemplo>[0] = {}) {
      api.responder('GET /api/auth/sesion', { estado: 200, cuerpo: sesionDeEjemplo(cambios) });
    }

    function participar(cambios: Parameters<typeof acuerdoDeEjemplo>[0] = {}) {
      api.responder(`${PEDIDO}/acuerdo`, {
        estado: 200,
        cuerpo: {
          idSolicitudServicio: 21,
          estadoAlEmitir: 'COMPLETADA',
          acuerdo: acuerdoDeEjemplo(cambios),
        },
      });
    }

    it('una de las dos personas ve lo acordado para compararlo', async () => {
      reconocer();
      entrar();
      participar();
      renderizarConProveedores(<App />, `/verificar/${CODIGO}`);

      const comparar = await screen.findByRole('region', { name: 'Compará con tu copia' });
      for (const dato of [
        'C$750',
        'Estado al emitirla',
        'Completada',
        'Reparación de fugas',
        'Ana Cliente',
        'Taller La Esperanza',
        'martes, 20 de enero de 2099',
        'Cambiar el sifón y sellar la fuga.',
      ]) {
        expect(comparar).toHaveTextContent(dato);
      }
      expect(screen.getByRole('link', { name: 'Abrir la solicitud' })).toHaveAttribute(
        'href',
        '/solicitudes/21'
      );
      expect(screen.getByRole('button', { name: 'Descargar constancia' })).toBeVisible();
      expect(screen.getByText(/La nueva llevará otro código/)).toBeVisible();
      expect(screen.queryByText('Esto no confirma lo que dice el papel')).not.toBeInTheDocument();
    });

    it('con un código anterior no ofrece descargar otro documento', async () => {
      reconocer({ hayUnoPosterior: true });
      entrar();
      participar({ total: null, nombreCliente: null });
      renderizarConProveedores(<App />, `/verificar/${CODIGO}`);

      const comparar = await screen.findByRole('region', { name: 'Compará con tu copia' });
      expect(comparar).toHaveTextContent('Tarifa');
      expect(comparar).not.toHaveTextContent('Total');
      expect(comparar).toHaveTextContent('No quedó registrado en el acuerdo.');
      expect(screen.getByRole('link', { name: 'Abrir la solicitud' })).toBeVisible();
      expect(screen.queryByRole('button', { name: 'Descargar constancia' })).toBeNull();
    });

    it('una cuenta que no participa ve lo mismo que cualquiera', async () => {
      reconocer();
      entrar();
      renderizarConProveedores(<App />, `/verificar/${CODIGO}`);

      expect(await screen.findByText(/Tu cuenta no participa en este acuerdo/)).toBeVisible();
      expect(
        screen.getByRole('region', { name: 'Esto no confirma lo que dice el papel' })
      ).toBeVisible();
      expect(screen.queryByRole('button', { name: /iniciar sesión/ })).not.toBeInTheDocument();
    });

    it('a medio entrar no pregunta por el acuerdo', async () => {
      reconocer();
      entrar({ segundoFactorRequerido: true });
      renderizarConProveedores(<App />, `/verificar/${CODIGO}`);

      expect(await screen.findByRole('button', { name: /iniciar sesión/ })).toBeVisible();
      expect(api.ultima(`${PEDIDO}/acuerdo`)).toBeUndefined();
    });

    it('si no se pudo saber, no dice que no participa', async () => {
      const persona = userEvent.setup();
      reconocer();
      entrar();
      api.rechazar(`${PEDIDO}/acuerdo`);
      renderizarConProveedores(<App />, `/verificar/${CODIGO}`);

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'No pudimos comprobar si participás en este acuerdo.'
      );
      expect(screen.queryByText(/Tu cuenta no participa/)).not.toBeInTheDocument();

      participar();
      await persona.click(screen.getByRole('button', { name: 'Reintentar' }));
      expect(await screen.findByRole('region', { name: 'Compará con tu copia' })).toBeVisible();
    });

    it('quien entra desde acá vuelve al mismo código', async () => {
      const persona = userEvent.setup();
      reconocer();
      participar();
      api.responder('POST /api/auth/sesion', { estado: 201, cuerpo: sesionDeEjemplo() });
      renderizarConProveedores(<App />, `/verificar/${CODIGO}`);

      await persona.click(await screen.findByRole('button', { name: /iniciar sesión/ }));
      await persona.type(screen.getByLabelText('Correo electrónico'), 'erving@moica.test');
      await persona.type(screen.getByLabelText('Contraseña'), 'Moica2026$segura');
      entrar();
      await persona.click(screen.getByRole('button', { name: 'Iniciar sesión' }));

      expect(await screen.findByRole('region', { name: 'Compará con tu copia' })).toBeVisible();
    });

    describe('si en otra pestaña cambia la cuenta', () => {
      const NO_PARTICIPA = {
        estado: 404,
        cuerpo: cuerpoDeError(404, 'CODIGO_DESCONOCIDO', 'No encontramos ese código.'),
      };
      const SIN_SESION = {
        estado: 401,
        cuerpo: cuerpoDeError(401, 'NO_AUTENTICADO', 'Tu sesión no está activa.'),
      };
      const OTRA_CUENTA = { estado: 200, cuerpo: sesionDeEjemplo({ idUsuario: 99 }) };

      const comparacion = () => screen.queryByRole('region', { name: 'Compará con tu copia' });
      const volverALaVentana = () => act(() => window.dispatchEvent(new Event('focus')));
      /** Deja correr todo lo que ya se puede resolver, sin esperar a que algo aparezca. */
      const asentar = () => act(() => new Promise((listo) => setTimeout(listo, 30)));

      /** El pedido de quien participa ya salió, y mientras tanto cambió la cookie. */
      async function cambiarConElPedidoEnCurso(despues: RespuestaPreparada) {
        reconocer();
        entrar();
        const soltarAcuerdo = api.demorar(`${PEDIDO}/acuerdo`, {
          estado: 200,
          cuerpo: {
            idSolicitudServicio: 21,
            estadoAlEmitir: 'ACEPTADA',
            acuerdo: acuerdoDeEjemplo(),
          },
        });
        renderizarConProveedores(<App />, `/verificar/${CODIGO}`);
        await vi.waitFor(() => expect(api.ultima(`${PEDIDO}/acuerdo`)).toBeDefined());

        api.responder(`${PEDIDO}/acuerdo`, NO_PARTICIPA);
        const soltarSesion = api.demorar('GET /api/auth/sesion', despues);
        return { soltarAcuerdo, soltarSesion };
      }

      async function esperarElFinal(despues: RespuestaPreparada) {
        if (despues === OTRA_CUENTA) {
          expect(await screen.findByText(/Tu cuenta no participa en este acuerdo/)).toBeVisible();
        } else {
          expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();
        }
        expect(document.body).not.toHaveTextContent('C$750');
      }

      it.each([
        ['otra cuenta', OTRA_CUENTA],
        ['nadie', SIN_SESION],
      ])(
        'lo acordado que llega antes de saber que ahora está %s no se muestra',
        async (_, despues) => {
          const { soltarAcuerdo, soltarSesion } = await cambiarConElPedidoEnCurso(despues);
          volverALaVentana();
          soltarAcuerdo();
          await asentar();
          expect(document.body).not.toHaveTextContent('C$750');

          soltarSesion();
          await esperarElFinal(despues);
        }
      );

      it.each([
        ['otra cuenta', OTRA_CUENTA],
        ['nadie', SIN_SESION],
      ])('lo acordado que llega después de saber que está %s se descarta', async (_, despues) => {
        const { soltarAcuerdo, soltarSesion } = await cambiarConElPedidoEnCurso(despues);
        volverALaVentana();
        soltarSesion();
        await esperarElFinal(despues);

        soltarAcuerdo();
        await asentar();
        await esperarElFinal(despues);
      });

      it('tampoco se muestra si esta ventana nunca recuperó el foco', async () => {
        const { soltarAcuerdo, soltarSesion } = await cambiarConElPedidoEnCurso(OTRA_CUENTA);
        soltarAcuerdo();
        await asentar();
        expect(document.body).not.toHaveTextContent('C$750');

        soltarSesion();
        await esperarElFinal(OTRA_CUENTA);
      });

      it('lo que ya se veía se tapa hasta confirmar y vuelve igual si es la misma cuenta', async () => {
        reconocer();
        entrar();
        participar();
        renderizarConProveedores(<App />, `/verificar/${CODIGO}`);
        const boton = await screen.findByRole('button', { name: 'Descargar constancia' });
        await vi.waitFor(() => expect(boton).toBeVisible());
        boton.focus();

        const soltar = api.demorar('GET /api/auth/sesion', {
          estado: 200,
          cuerpo: sesionDeEjemplo(),
        });
        volverALaVentana();
        await vi.waitFor(() => expect(comparacion()).toBeNull());
        expect(boton).not.toBeVisible();
        expect(boton).not.toHaveFocus();

        soltar();
        await vi.waitFor(() => expect(comparacion()).toBeVisible());
        expect(boton).toHaveFocus();
      });

      it('si no se puede confirmar, sigue tapado y deja reintentar', async () => {
        const persona = userEvent.setup();
        reconocer();
        entrar();
        participar();
        renderizarConProveedores(<App />, `/verificar/${CODIGO}`);
        await vi.waitFor(() => expect(comparacion()).toBeVisible());

        api.rechazar('GET /api/auth/sesion');
        volverALaVentana();
        expect(await screen.findByRole('alert')).toHaveTextContent(
          'No pudimos comprobar tu sesión.'
        );
        expect(comparacion()).toBeNull();

        entrar();
        await persona.click(screen.getByRole('button', { name: 'Reintentar' }));
        await vi.waitFor(() => expect(comparacion()).toBeVisible());
      });
    });
  });
});
