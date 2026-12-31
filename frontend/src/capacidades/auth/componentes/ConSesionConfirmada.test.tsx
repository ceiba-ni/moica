import { act, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useQuery, type QueryClient } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { devolverElFoco } from '../../../comun/versionNueva/devolverElFoco';
import {
  cuerpoDeError,
  instalarApiFalsa,
  sesionDeEjemplo,
  type ApiFalsa,
  type RespuestaPreparada,
} from '../../../pruebas/apiFalsa';
import { renderizarConProveedores } from '../../../pruebas/utilidades';
import { confirmarSesion, fijarSesion, revalidarSesion } from '../cacheDeSesion';
import ComentariosPublicados from '../../busqueda/componentes/ComentariosPublicados';
import { useSesionActual } from '../hooks/useSesionActual';
import { useVigilanciaDeSesion } from '../hooks/useVigilanciaDeSesion';
import ConSesionConfirmada from './ConSesionConfirmada';
import RutaProtegida from './RutaProtegida';

const SESION = 'GET /api/auth/sesion';

describe('contenido que solo se muestra con la sesión confirmada', () => {
  let otraPestania: BroadcastChannel;

  beforeEach(() => {
    otraPestania = new BroadcastChannel('moica-sesion');
  });
  afterEach(() => {
    otraPestania.close();
    vi.unstubAllGlobals();
  });

  it('desaparece en cuanto otra pestaña avisa de que la sesión terminó, sin recuperar el foco', async () => {
    const api = instalarApiFalsa();
    api.responder(SESION, { estado: 200, cuerpo: sesionDeEjemplo() });
    renderizarConProveedores(<ConSesionConfirmada>Borrador de Ana</ConSesionConfirmada>);
    expect(await screen.findByText('Borrador de Ana')).toBeVisible();

    api.responder(SESION, {
      estado: 401,
      cuerpo: cuerpoDeError(401, 'NO_AUTENTICADO', 'Tu sesión no está activa.'),
    });
    otraPestania.postMessage(null);

    await expect.poll(() => screen.queryByText('Borrador de Ana')).toBeNull();
  });

  it('avisa a las demás pestañas cuando aquí cambia la sesión', async () => {
    instalarApiFalsa().responder(SESION, {
      estado: 200,
      cuerpo: sesionDeEjemplo(),
    });
    const aviso = new Promise((resolver) => {
      otraPestania.onmessage = resolver;
    });
    const { cliente } = renderizarConProveedores(<ConSesionConfirmada>Algo</ConSesionConfirmada>);

    fijarSesion(cliente, null);

    await expect(aviso).resolves.toBeDefined();
  });

  it.each([
    ['al volver a preguntar', (cliente: QueryClient) => revalidarSesion(cliente)],
    [
      'al confirmar antes de entregar algo',
      (cliente: QueryClient) => void confirmarSesion(cliente),
    ],
  ])('%s se tapa y suelta el foco antes de pedir la sesión', async (_caso, preguntar) => {
    const api = instalarApiFalsa();
    api.responder(SESION, { estado: 200, cuerpo: sesionDeEjemplo() });
    const { cliente } = renderizarConProveedores(
      <ConSesionConfirmada>
        <textarea aria-label="Mensaje" />
      </ConSesionConfirmada>
    );
    const mensaje = await screen.findByLabelText('Mensaje');
    act(() => mensaje.focus());

    const responder = api.demorar(SESION, { estado: 200, cuerpo: sesionDeEjemplo() });
    const alPedir: { visible: boolean; conFoco: boolean }[] = [];
    const pedir = window.fetch;
    vi.stubGlobal('fetch', (...pedido: Parameters<typeof fetch>) => {
      alPedir.push({
        visible: mensaje.closest('[inert]') === null,
        conFoco: document.activeElement === mensaje,
      });
      return pedir(...pedido);
    });
    preguntar(cliente);

    // Sin esperar nada: ni una respuesta ni el próximo pintado.
    expect(alPedir).toEqual([{ visible: false, conFoco: false }]);
    expect(mensaje).not.toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent('Comprobando tu sesión…');

    responder();
    await expect.poll(() => document.activeElement).toBe(mensaje);
    expect(mensaje).toBeVisible();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('se destapa aunque la respuesta llegue en el acto', async () => {
    const api = instalarApiFalsa();
    api.responder(SESION, { estado: 200, cuerpo: sesionDeEjemplo() });
    const { cliente } = renderizarConProveedores(<ConSesionConfirmada>Algo</ConSesionConfirmada>);
    const contenido = await screen.findByText('Algo');

    revalidarSesion(cliente);
    revalidarSesion(cliente);

    expect(contenido).not.toBeVisible();
    await expect.poll(() => contenido.closest('[inert]')).toBeNull();
    expect(contenido).toBeVisible();
  });

  describe('al reintentar, el foco nunca se pierde', () => {
    const MISMA = { estado: 200, cuerpo: sesionDeEjemplo() };
    const OTRA = { estado: 200, cuerpo: sesionDeEjemplo({ idUsuario: 2 }) };
    const SIN_SERVICIO = {
      estado: 503,
      cuerpo: cuerpoDeError(503, 'SERVICIO_NO_DISPONIBLE', 'Moica no responde ahora.'),
    };
    let api: ApiFalsa;
    let cliente: QueryClient;
    /** Lo que recuerda el aviso de versión nueva: el último foco antes de pasar a él. */
    let antesDelAviso: HTMLElement | null;

    beforeEach(() => {
      api = instalarApiFalsa();
      api.responder(SESION, MISMA);
      // jsdom enfoca también lo inerte; el navegador no hace nada.
      const enfocar = HTMLElement.prototype.focus;
      vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function (
        this: HTMLElement,
        opciones
      ) {
        if (!this.closest('[inert]')) enfocar.call(this, opciones);
      });
    });
    afterEach(() => {
      vi.restoreAllMocks();
      Reflect.deleteProperty(document, 'elementFromPoint');
    });

    const mensaje = () => screen.getByLabelText<HTMLTextAreaElement>('Mensaje');
    const titulo = () => screen.getByText('Solicitud');
    const reintentar = () => screen.findByRole('button', { name: 'Reintentar' });
    const enlace = () => screen.getByRole('link', { name: 'Otra parte' });
    const contenido = () => titulo().parentElement!;

    /** Lo que muestra la cuenta: un título y un campo, como el detalle de una solicitud. */
    function Pantalla({ conCampo }: { conCampo: () => boolean }) {
      useSesionActual();
      return (
        <>
          <h2>Solicitud</h2>
          {conCampo() ? <textarea aria-label="Mensaje" /> : null}
        </>
      );
    }

    /** Una lectura privada que decide si lo de adentro se puede ver, como la bandeja de casos. */
    function useLectura(nombre: string) {
      return useQuery({
        queryKey: [nombre],
        queryFn: async () => {
          const respuesta = await fetch(`/api/${nombre}`, { method: 'GET' });
          if (!respuesta.ok) throw new Error('Moica no responde ahora.');
          return (await respuesta.json()) as string[];
        },
        retry: false,
      });
    }

    async function abrir(conCampo = () => true, ademas: ReactNode = null) {
      ({ cliente } = renderizarConProveedores(
        <main>
          {ademas}
          <ConSesionConfirmada>
            <Pantalla conCampo={conCampo} />
          </ConSesionConfirmada>
          <a href="#otra">Otra parte</a>
          <button type="button" onClick={() => devolverElFoco(antesDelAviso)}>
            Ahora no
          </button>
        </main>
      ));
      antesDelAviso = await screen.findByLabelText('Mensaje');
    }

    /** Deja un borrador con una parte seleccionada y el foco en él. */
    async function escribir() {
      await userEvent.type(mensaje(), 'un borrador');
      mensaje().setSelectionRange(3, 7);
    }

    /** Vuelve a la ventana y la sesión no se puede comprobar. */
    async function fallar() {
      api.responder(SESION, SIN_SERVICIO);
      act(() => revalidarSesion(cliente));
      await reintentar();
    }

    async function pulsar(boton: HTMLElement, como: 'teclado' | 'ratón') {
      if (como === 'ratón') return userEvent.click(boton);
      act(() => boton.focus());
      await userEvent.keyboard('{Enter}');
    }

    async function pulsarReintentar(
      respuesta: RespuestaPreparada = MISMA,
      como: 'teclado' | 'ratón' = 'teclado'
    ) {
      const responder = api.demorar(SESION, respuesta);
      await pulsar(await reintentar(), como);
      await screen.findByText('Comprobando tu sesión…');
      return responder;
    }

    /** El foco está en el aviso que se ve, y nada de lo tapado se puede tocar. */
    function esperaEnElAviso(texto: string) {
      expect(document.activeElement).not.toBe(document.body);
      expect(document.activeElement).toBe(screen.getByText(texto, { exact: false }).parentElement);
      expect(document.activeElement).toBeVisible();
      expect(contenido()).not.toBeVisible();
      expect(contenido()).toHaveAttribute('inert');
    }

    function vuelveAlBorrador() {
      expect(mensaje()).toHaveFocus();
      expect(mensaje()).toHaveValue('un borrador');
      expect([mensaje().selectionStart, mensaje().selectionEnd]).toEqual([3, 7]);
    }

    /** jsdom no pinta: se le dice dónde está el título y desde dónde lo deja ver una barra fija. */
    function tituloEn(top: number, bottom: number, desde = 0) {
      vi.spyOn(titulo(), 'getBoundingClientRect').mockReturnValue({ top, bottom } as DOMRect);
      document.elementFromPoint = (_x, y) =>
        y >= Math.max(desde, top) && y < bottom ? titulo() : document.body;
    }

    describe.each(['teclado', 'ratón'] as const)('con %s', (como) => {
      it('vuelve al campo tras posponer el aviso de versión nueva', async () => {
        await abrir();
        await escribir();
        const ahoraNo = screen.getByRole('button', { name: 'Ahora no' });
        act(() => ahoraNo.focus());
        await fallar();
        await pulsar(ahoraNo, como);
        expect(screen.getByRole('main')).toHaveFocus();

        const responder = await pulsarReintentar(MISMA, como);
        esperaEnElAviso('Comprobando tu sesión…');

        responder();
        await expect.poll(contenido).toBeVisible();
        vuelveAlBorrador();
      });

      it('vuelve al campo que estaba activo al taparse', async () => {
        await abrir();
        await escribir();
        await fallar();

        const responder = await pulsarReintentar(MISMA, como);
        esperaEnElAviso('Comprobando tu sesión…');

        responder();
        await expect.poll(contenido).toBeVisible();
        vuelveAlBorrador();
      });

      it.each<[string, () => void]>([
        ['nadie tenía el foco', () => undefined],
        ['la persona había dejado el campo', () => (mensaje().focus(), enlace().focus())],
      ])('va a lo destapado si %s', async (_caso, preparar) => {
        await abrir();
        act(preparar);
        await fallar();

        const responder = await pulsarReintentar(MISMA, como);
        esperaEnElAviso('Comprobando tu sesión…');

        responder();
        await expect.poll(contenido).toHaveFocus();
        expect(contenido()).toBeVisible();
      });
    });

    it.each<[string, Parameters<typeof tituloEn>, () => HTMLElement]>([
      ['el título, si se ve entero', [100, 140], titulo],
      ['el contenedor, si al título lo tapa en parte una barra', [40, 80, 65], contenido],
      ['el contenedor, si el título se salió por arriba', [-35, 5], contenido],
    ])('sin un campo al que volver, lo destapado es %s', async (_caso, lugar, destino) => {
      await abrir();
      tituloEn(...lugar);
      await fallar();

      (await pulsarReintentar())();

      await expect.poll(destino).toHaveFocus();
      await userEvent.tab();
      expect(mensaje()).toHaveFocus();
      // Deja de ser enfocable: un clic sobre él no tiene que llevarse el foco.
      expect(destino()).not.toHaveAttribute('tabindex');
    });

    it('el título que recibió el foco lo recupera la próxima vez que se comprueba', async () => {
      await abrir();
      tituloEn(100, 140);
      await fallar();
      (await pulsarReintentar())();
      await expect.poll(titulo).toHaveFocus();

      const responder = api.demorar(SESION, MISMA);
      act(() => revalidarSesion(cliente));
      expect(titulo()).not.toHaveFocus();
      responder();

      await expect.poll(titulo).toHaveFocus();
    });

    it('si vuelve a fallar espera en el aviso, y el siguiente intento lo devuelve', async () => {
      await abrir();
      await escribir();
      await fallar();

      const fallarOtraVez = await pulsarReintentar(SIN_SERVICIO);
      fallarOtraVez();
      const boton = await reintentar();
      esperaEnElAviso('No pudimos comprobar tu sesión.');
      await userEvent.tab();
      expect(boton).toHaveFocus();

      const responder = await pulsarReintentar();
      esperaEnElAviso('Comprobando tu sesión…');
      responder();
      await expect.poll(contenido).toBeVisible();
      vuelveAlBorrador();
    });

    describe('si vuelve a fallar y después se comprueba sola', () => {
      async function fallarDosVeces() {
        await abrir(undefined, <section aria-label="Lista" tabIndex={-1} />);
        await escribir();
        await fallar();
        (await pulsarReintentar(SIN_SERVICIO))();
        await reintentar();
        esperaEnElAviso('No pudimos comprobar tu sesión.');
      }

      async function comprobarSola() {
        const responder = api.demorar(SESION, MISMA);
        act(() => revalidarSesion(cliente));
        await screen.findByText('Comprobando tu sesión…');
        return async () => {
          responder();
          await expect.poll(contenido).toBeVisible();
        };
      }

      it('vuelve al campo si el foco seguía en el aviso', async () => {
        await fallarDosVeces();

        const responder = await comprobarSola();
        esperaEnElAviso('Comprobando tu sesión…');

        await responder();
        vuelveAlBorrador();
      });

      it('vuelve al campo si el foco solo esperaba donde lo dejó el aviso de versión nueva', async () => {
        await fallarDosVeces();
        antesDelAviso = document.activeElement as HTMLElement;
        await pulsar(screen.getByRole('button', { name: 'Ahora no' }), 'teclado');
        expect(screen.getByRole('main')).toHaveFocus();

        await (
          await comprobarSola()
        )();

        vuelveAlBorrador();
      });

      it.each<[string, () => void, () => HTMLElement]>([
        [
          'fue a algo que solo se enfoca por código',
          () => screen.getByRole('region', { name: 'Lista' }).focus(),
          () => screen.getByRole('region', { name: 'Lista' }),
        ],
        ['fue a otro control', () => enlace().focus(), enlace],
      ])('no le mueve el foco a quien %s', async (_caso, salir, destino) => {
        await fallarDosVeces();
        act(salir);

        const responder = await comprobarSola();
        expect(destino()).toHaveFocus();

        await responder();
        expect(destino()).toHaveFocus();
      });

      it('vuelve al campo si dejó el aviso sin ir a otra parte', async () => {
        await fallarDosVeces();
        act(() => (document.activeElement as HTMLElement).blur());

        const responder = await comprobarSola();
        expect(document.body).toHaveFocus();

        await responder();
        vuelveAlBorrador();
      });

      it('vuelve al campo si pasó a otro control y lo dejó sin ir a otra parte', async () => {
        await fallarDosVeces();
        act(() => enlace().focus());

        const responder = await comprobarSola();
        act(() => enlace().blur());

        await responder();
        vuelveAlBorrador();
      });

      it.each<[string, () => void]>([
        ['dejó el aviso sin ir a otra parte', () => (document.activeElement as HTMLElement).blur()],
        ['fue a otro control', () => enlace().focus()],
      ])('si vuelve a fallar, reintentar devuelve al campo a quien %s', async (_caso, salir) => {
        await fallarDosVeces();
        act(salir);
        const fallarSola = api.demorar(SESION, SIN_SERVICIO);
        act(() => revalidarSesion(cliente));
        await screen.findByText('Comprobando tu sesión…');
        fallarSola();

        (await pulsarReintentar())();

        await expect.poll(contenido).toBeVisible();
        vuelveAlBorrador();
      });
    });

    it('vuelve al campo aunque pulsar con el ratón no enfoque el botón', async () => {
      await abrir();
      await escribir();
      await fallar();
      const responder = api.demorar(SESION, MISMA);

      fireEvent.click(await reintentar());
      await screen.findByText('Comprobando tu sesión…');
      esperaEnElAviso('Comprobando tu sesión…');

      responder();
      await expect.poll(contenido).toBeVisible();
      vuelveAlBorrador();
    });

    describe.each<[string, () => void]>([
      ['al volver a la ventana', () => fireEvent.focus(window)],
      ['por el aviso de otra pestaña', () => otraPestania.postMessage(null)],
    ])('si se comprueba sola %s con el foco en «Reintentar», sin pulsarlo', (_caso, avisar) => {
      /** En la aplicación lo hace `App`: vuelve a preguntar quién está al recuperar la ventana. */
      function Vigilancia() {
        useVigilanciaDeSesion();
        return null;
      }

      /** Llega a «Reintentar» con Tab y no lo pulsa. */
      async function llegarAReintentar(preparar: () => Promise<void> | void) {
        await abrir(undefined, <Vigilancia />);
        await preparar();
        await fallar();
        await userEvent.tab();
        expect(await reintentar()).toHaveFocus();
      }

      async function comprobarSola(respuesta: RespuestaPreparada) {
        const responder = api.demorar(SESION, respuesta);
        act(avisar);
        await screen.findByText('Comprobando tu sesión…');
        esperaEnElAviso('Comprobando tu sesión…');
        return responder;
      }

      it('vuelve al campo', async () => {
        await llegarAReintentar(escribir);

        (await comprobarSola(MISMA))();

        await expect.poll(contenido).toBeVisible();
        vuelveAlBorrador();
      });

      it('va a lo destapado si no se estaba en ningún campo', async () => {
        await llegarAReintentar(() => undefined);

        (await comprobarSola(MISMA))();

        await expect.poll(contenido).toHaveFocus();
        expect(contenido()).toBeVisible();
      });

      it('si es otra cuenta, no vuelve al campo', async () => {
        await llegarAReintentar(escribir);
        const anterior = mensaje();

        (await comprobarSola(OTRA))();

        await expect.poll(contenido).toHaveFocus();
        expect(anterior).not.toBeInTheDocument();
        expect(mensaje()).toHaveValue('');
      });

      it('no se lo quita a quien pasó a otro control mientras esperaba', async () => {
        await llegarAReintentar(escribir);
        const responder = await comprobarSola(MISMA);
        act(() => enlace().focus());

        responder();

        await expect.poll(contenido).toBeVisible();
        expect(enlace()).toHaveFocus();
      });
    });

    it.each([
      ['Primero', 'Segundo'],
      ['Segundo', 'Primero'],
    ])(
      'con dos a la vez, el campo en «%s» y reintentando en «%s», va a lo destapado en este último',
      async (conCampo, conBoton) => {
        const { cliente } = renderizarConProveedores(
          <main>
            {['Primero', 'Segundo'].map((nombre) => (
              <section key={nombre} aria-label={nombre}>
                <ConSesionConfirmada>
                  <h2>{nombre}</h2>
                  <textarea aria-label={`Mensaje ${nombre}`} />
                </ConSesionConfirmada>
              </section>
            ))}
            <button type="button" onClick={() => devolverElFoco(antesDelAviso)}>
              Ahora no
            </button>
          </main>
        );
        antesDelAviso = await screen.findByLabelText(`Mensaje ${conCampo}`);
        const ahoraNo = screen.getByRole('button', { name: 'Ahora no' });
        act(() => ahoraNo.focus());
        api.responder(SESION, SIN_SERVICIO);
        act(() => revalidarSesion(cliente));
        const zona = within(screen.getByRole('region', { name: conBoton }));
        const boton = await zona.findByRole('button', { name: 'Reintentar' });
        await pulsar(ahoraNo, 'teclado');

        const responder = api.demorar(SESION, MISMA);
        await pulsar(boton, 'teclado');
        expect((await zona.findByText('Comprobando tu sesión…')).parentElement).toHaveFocus();

        responder();
        const destapado = zona.getByLabelText(`Mensaje ${conBoton}`).parentElement!;
        await expect.poll(() => destapado).toHaveFocus();
        expect(destapado).toBeVisible();
        expect(antesDelAviso).toBeVisible();
      }
    );

    it('no se lo quita a quien pasó a otro control mientras esperaba', async () => {
      await abrir();
      await escribir();
      await fallar();
      const responder = await pulsarReintentar();
      act(() => enlace().focus());

      responder();

      await expect.poll(contenido).toBeVisible();
      expect(enlace()).toHaveFocus();
    });

    it('no se lo quita a la lista de comentarios, que lo tomó al reintentarla mientras se esperaba', async () => {
      const COMENTARIOS = 'GET /api/prestadores/1/comentarios?pagina=0';
      const comentario = {
        referencia: '3f0c2f0e-8a52-4a52-9d6b-0d1f6d1c9a11',
        puntuacion: 5,
        comentario: 'Llegó puntual.',
        nombreAutor: 'Ana Cliente',
        mes: '2026-08',
      };
      const lista = { estado: 200, cuerpo: { comentarios: [comentario], hayMas: false } };
      api.responder(COMENTARIOS, lista);
      const { cliente } = renderizarConProveedores(<ComentariosPublicados idPrestador={1} />);
      await userEvent.click(await screen.findByRole('button', { name: /^Reportar el comentario/ }));
      const motivo = screen.getByRole('textbox', { name: 'Motivo' });
      await userEvent.type(motivo, 'Un motivo');

      api.responder(COMENTARIOS, SIN_SERVICIO);
      api.responder(SESION, SIN_SERVICIO);
      act(
        () => void cliente.refetchQueries({ predicate: ({ queryKey }) => queryKey[0] !== 'auth' })
      );
      act(() => revalidarSesion(cliente));
      const deLaSesion = within(
        (await screen.findByText(/No pudimos comprobar tu sesión/)).closest('p')!
      ).getByRole('button', { name: 'Reintentar' });
      const deLaLista = within(
        (await screen.findByText(/No pudimos cargar los comentarios/)).closest('p')!
      ).getByRole('button', { name: 'Reintentar' });

      const responder = api.demorar(SESION, MISMA);
      await pulsar(deLaSesion, 'teclado');
      await screen.findByText('Comprobando tu sesión…');
      api.colgar(COMENTARIOS);
      await pulsar(deLaLista, 'teclado');
      const marco = screen.getByRole('group', { name: 'Comentarios publicados' });
      expect(marco).toHaveFocus();

      responder();

      await expect.poll(() => motivo).toBeVisible();
      expect(marco).toHaveFocus();
    });

    it('no se lo quita a donde esperaba antes, si ya se había ido de ahí y volvió por otra cosa', async () => {
      await abrir();
      await escribir();
      const ahoraNo = screen.getByRole('button', { name: 'Ahora no' });
      act(() => ahoraNo.focus());
      await fallar();
      await pulsar(ahoraNo, 'teclado');
      const principal = screen.getByRole('main');
      expect(principal).toHaveFocus();
      const responder = await pulsarReintentar();
      principal.tabIndex = -1;
      act(() => principal.focus());

      responder();

      await expect.poll(contenido).toBeVisible();
      expect(principal).toHaveFocus();
    });

    it('no se lo quita al aviso de otro que todavía espera su lectura', async () => {
      const lectura = (nombre: string) => `GET /api/${nombre}`;
      const lista = { estado: 200, cuerpo: ['caso'] };
      function Lista({ nombre }: { nombre: string }) {
        const lista = useLectura(nombre);
        return (
          <ConSesionConfirmada lectura={lista} cargando={`Cargando ${nombre}…`}>
            {lista.data === undefined ? null : <textarea aria-label={`Campo ${nombre}`} />}
          </ConSesionConfirmada>
        );
      }
      for (const nombre of ['A', 'B']) api.responder(lectura(nombre), lista);
      const { cliente } = renderizarConProveedores(
        <main>
          <Lista nombre="A" />
          <Lista nombre="B" />
        </main>
      );
      const campo = await screen.findByLabelText('Campo A');
      await expect.poll(() => campo).toBeVisible();
      await userEvent.type(campo, 'un borrador');
      for (const nombre of ['A', 'B']) {
        api.responder(lectura(nombre), SIN_SERVICIO);
        act(() => void cliente.refetchQueries({ queryKey: [nombre] }));
      }
      await expect
        .poll(() => screen.queryAllByRole('button', { name: 'Reintentar' }))
        .toHaveLength(2);

      const responder = api.demorar(lectura('A'), lista);
      api.colgar(lectura('B'));
      await pulsar(screen.getAllByRole('button', { name: 'Reintentar' })[0]!, 'teclado');
      await screen.findByText('Cargando A…');
      await pulsar(screen.getByRole('button', { name: 'Reintentar' }), 'teclado');
      const avisoDeB = (await screen.findByText('Cargando B…')).parentElement;
      expect(avisoDeB).toHaveFocus();

      responder();

      await expect.poll(() => campo).toBeVisible();
      expect(avisoDeB).toHaveFocus();
    });

    it('vuelve al campo aunque el aviso de versión nueva se posponga mientras se espera', async () => {
      await abrir();
      await escribir();
      await fallar();
      const responder = await pulsarReintentar();
      // El aviso de la sesión: ya no se puede enfocar cuando deja de tener el foco.
      antesDelAviso = document.activeElement as HTMLElement;
      await pulsar(screen.getByRole('button', { name: 'Ahora no' }), 'ratón');
      expect(screen.getByRole('main')).toHaveFocus();

      responder();

      await expect.poll(contenido).toBeVisible();
      vuelveAlBorrador();
    });

    // Con Tab se llega al aviso de versión pasando por otros controles, y al posponerlo el foco vuelve
    // al último. Haber pasado por él no es haber dejado el campo.
    describe.each([
      ['«Reintentar»', reintentar],
      ['otro control', async () => enlace()],
    ] as const)('si al posponer el aviso de versión el foco vuelve a %s', (_nombre, ultimo) => {
      it.each(['al taparse', 'antes de otro aviso ya pospuesto'] as const)(
        'reintentar devuelve al campo que lo tenía %s',
        async (cuando) => {
          await abrir();
          await escribir();
          const ahoraNo = screen.getByRole('button', { name: 'Ahora no' });
          if (cuando !== 'al taparse') act(() => ahoraNo.focus());
          await fallar();
          if (cuando !== 'al taparse') await pulsar(ahoraNo, 'teclado');
          antesDelAviso = await ultimo();
          await pulsar(ahoraNo, 'teclado');
          expect(antesDelAviso).toHaveFocus();

          (await pulsarReintentar())();

          await expect.poll(contenido).toBeVisible();
          vuelveAlBorrador();
          await userEvent.keyboard('X');
          expect(mensaje()).toHaveValue('un Xador');
        }
      );
    });

    it.each(['al taparse', 'antes de pasar al aviso de versión'] as const)(
      'si es otra cuenta, no vuelve al campo ni al texto que había %s',
      async (cuando) => {
        await abrir();
        await escribir();
        const anterior = mensaje();
        const ahoraNo = screen.getByRole('button', { name: 'Ahora no' });
        if (cuando !== 'al taparse') act(() => ahoraNo.focus());
        await fallar();
        if (cuando !== 'al taparse') await pulsar(ahoraNo, 'teclado');

        const responder = await pulsarReintentar(OTRA);
        esperaEnElAviso('Comprobando tu sesión…');
        responder();

        await expect.poll(contenido).toHaveFocus();
        expect(contenido()).toBeVisible();
        expect(anterior).not.toBeInTheDocument();
        expect(mensaje()).toHaveValue('');
      }
    );

    it('si otra cuenta estrena la pantalla entera, va a la pantalla nueva', async () => {
      const { cliente } = renderizarConProveedores(
        <RutaProtegida>
          <main>
            <ConSesionConfirmada>
              <h2>Solicitud</h2>
              <textarea aria-label="Mensaje" />
            </ConSesionConfirmada>
          </main>
        </RutaProtegida>
      );
      await screen.findByLabelText('Mensaje');
      await escribir();
      const anterior = mensaje();
      api.responder(SESION, SIN_SERVICIO);
      act(() => revalidarSesion(cliente));

      (await pulsarReintentar(OTRA))();

      await expect.poll(() => anterior.isConnected).toBe(false);
      await expect.poll(() => screen.getByRole('main')).toHaveFocus();
      expect(contenido()).toBeVisible();
      expect(mensaje()).toHaveValue('');
    });

    it('si se va a otra parte mientras espera, no le mueve el foco a lo que viene', async () => {
      const { rerender, cliente } = renderizarConProveedores(
        <main>
          <ConSesionConfirmada>
            <h2>Solicitud</h2>
          </ConSesionConfirmada>
        </main>
      );
      await screen.findByText('Solicitud');
      api.responder(SESION, SIN_SERVICIO);
      act(() => revalidarSesion(cliente));
      await pulsarReintentar();

      rerender(<main>Otra pantalla</main>);
      await act(async () => {});

      expect(document.body).toHaveFocus();
    });

    it('si el campo ya no existe, va a lo destapado', async () => {
      let conCampo = true;
      await abrir(() => conCampo);
      await escribir();
      await fallar();
      conCampo = false;

      (await pulsarReintentar())();

      await expect.poll(contenido).toHaveFocus();
      expect(contenido()).toBeVisible();
      expect(screen.queryByLabelText('Mensaje')).toBeNull();
    });

    it('sin reintentar, no mueve el foco de quien no lo tenía en lo tapado', async () => {
      await abrir();
      await fallar();

      api.responder(SESION, MISMA);
      act(() => revalidarSesion(cliente));

      await expect.poll(contenido).toBeVisible();
      expect(document.body).toHaveFocus();
    });

    it('con una lectura que falla y se reintenta, espera en el aviso y vuelve al campo', async () => {
      const BANDEJA = 'GET /api/bandeja';
      const lista = { estado: 200, cuerpo: ['caso'] };
      api.responder(BANDEJA, lista);
      function Bandeja() {
        const lectura = useLectura('bandeja');
        return (
          <ConSesionConfirmada lectura={lectura} cargando="Cargando la bandeja…">
            {lectura.data === undefined ? null : (
              <>
                <h2>Solicitud</h2>
                <textarea aria-label="Mensaje" />
              </>
            )}
          </ConSesionConfirmada>
        );
      }
      const vista = renderizarConProveedores(<Bandeja />);
      await screen.findByLabelText('Mensaje');
      await expect.poll(contenido).toBeVisible();
      await escribir();

      api.responder(BANDEJA, SIN_SERVICIO);
      act(() => void vista.cliente.refetchQueries({ queryKey: ['bandeja'] }));
      const boton = await reintentar();
      const responder = api.demorar(BANDEJA, lista);
      await pulsar(boton, 'teclado');
      await screen.findByText('Cargando la bandeja…');
      esperaEnElAviso('Cargando la bandeja…');

      responder();
      await expect.poll(contenido).toBeVisible();
      vuelveAlBorrador();
    });
  });
});
