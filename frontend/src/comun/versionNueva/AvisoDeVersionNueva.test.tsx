import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import AvisoDeVersionNueva from './AvisoDeVersionNueva';
import { INTERVALO_DE_BUSQUEDA_MS } from './useVersionNueva';

class WorkerFalso extends EventTarget {
  postMessage = vi.fn();
  state: ServiceWorkerState;
  constructor(estado: ServiceWorkerState = 'installing') {
    super();
    this.state = estado;
  }
  pasarA(estado: ServiceWorkerState) {
    this.state = estado;
    this.dispatchEvent(new Event('statechange'));
  }
}

class RegistroFalso extends EventTarget {
  active: WorkerFalso | null = new WorkerFalso('activated');
  waiting: WorkerFalso | null = null;
  installing: WorkerFalso | null = null;
  update = vi.fn(() => Promise.resolve());

  /** Lo que hace el navegador al encontrar otro `sw.js`: lo instala y reemplaza al que esperaba. */
  llegaUnaVersion() {
    const nueva = new WorkerFalso();
    this.installing = nueva;
    this.dispatchEvent(new Event('updatefound'));
    this.waiting?.pasarA('redundant');
    this.installing = null;
    this.waiting = nueva;
    nueva.pasarA('installed');
    return nueva;
  }
}

/** jsdom no lo tiene. Guarda a quien avisar para simular que la página creció. */
let alCambiarDeTamanio: () => void;
class ObservadorFalso {
  constructor(avisar: () => void) {
    alCambiarDeTamanio = avisar;
  }
  observe = vi.fn();
  disconnect = vi.fn();
}

describe('aviso de versión nueva', () => {
  const recargar = vi.fn();
  const registrar = vi.fn();
  let registro: RegistroFalso;

  beforeEach(() => {
    vi.clearAllMocks();
    registro = new RegistroFalso();
    registrar.mockResolvedValue(registro);
    vi.stubEnv('PROD', true);
    vi.stubGlobal('location', { reload: recargar });
    vi.stubGlobal('ResizeObserver', ObservadorFalso);
    // jsdom tampoco lo tiene, y ahí todo mide cero: el margen lo da por tapado.
    HTMLElement.prototype.scrollIntoView = vi.fn();
    document.elementFromPoint = () => null;
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: { register: registrar },
    });
  });

  afterEach(() => {
    Reflect.deleteProperty(navigator, 'serviceWorker');
    Reflect.deleteProperty(document, 'elementFromPoint');
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  async function montar() {
    const vista = render(
      <>
        <main>
          <h1>Título de la página</h1>
          <input aria-label="Correo" />
        </main>
        <footer>Pie de página</footer>
        <AvisoDeVersionNueva />
      </>
    );
    await act(async () => {});
    return vista;
  }

  function llegaUnaVersion() {
    let version!: WorkerFalso;
    act(() => {
      version = registro.llegaUnaVersion();
    });
    return version;
  }
  const actualizar = () => screen.queryByRole('button', { name: 'Actualizar' });
  const posponer = () => userEvent.click(screen.getByRole('button', { name: 'Ahora no' }));
  const cambiarVisibilidad = (estado: DocumentVisibilityState) => {
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(estado);
    fireEvent(document, new Event('visibilitychange', { bubbles: true }));
  };

  it('en desarrollo no registra nada: ahí no existe el service worker', async () => {
    vi.stubEnv('PROD', false);
    await montar();

    expect(registrar).not.toHaveBeenCalled();
  });

  it('si no se puede registrar, Moica sigue sin aviso', async () => {
    registrar.mockRejectedValue(new TypeError('sin conexión'));
    await montar();

    expect(actualizar()).not.toBeInTheDocument();
  });

  it('la primera instalación no es una versión nueva', async () => {
    registro.active = null;
    await montar();
    llegaUnaVersion();

    expect(actualizar()).not.toBeInTheDocument();
  });

  it('ofrece la que ya estaba en espera al abrir', async () => {
    registro.waiting = new WorkerFalso('installed');
    await montar();

    expect(actualizar()).toBeInTheDocument();
  });

  it('avisa sin tomar el foco ni recargar', async () => {
    await montar();
    llegaUnaVersion();

    expect(screen.getByText(/Hay una versión nueva de Moica/)).toBeInTheDocument();
    expect(document.body).toHaveFocus();
    expect(recargar).not.toHaveBeenCalled();
  });

  it('al actualizar, recarga una vez activada la versión nueva y no antes', async () => {
    await montar();
    const version = llegaUnaVersion();

    await userEvent.click(screen.getByRole('button', { name: 'Actualizar' }));
    expect(version.postMessage).toHaveBeenCalledExactlyOnceWith({ type: 'SKIP_WAITING' });
    expect(recargar).not.toHaveBeenCalled();

    version.pasarA('activating');
    expect(recargar).not.toHaveBeenCalled();
    version.pasarA('activated');
    expect(recargar).toHaveBeenCalledOnce();
  });

  it('si otra pestaña la activó, no recarga esta hasta que se acepte aquí', async () => {
    await montar();
    const version = llegaUnaVersion();
    registro.waiting = null;
    act(() => version.pasarA('activated'));
    expect(recargar).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Actualizar' }));
    expect(recargar).toHaveBeenCalledOnce();
  });

  it('«Ahora no» quita el aviso sin recargar y devuelve el foco a donde estaba', async () => {
    await montar();
    const version = llegaUnaVersion();
    await userEvent.click(screen.getByRole('textbox'));

    await posponer();

    expect(actualizar()).not.toBeInTheDocument();
    expect(screen.getByRole('textbox')).toHaveFocus();
    expect(version.postMessage).not.toHaveBeenCalled();
    expect(recargar).not.toHaveBeenCalled();
  });

  describe('al posponer sin un control al que volver', () => {
    const titulo = () => screen.getByRole('heading', { level: 1 });
    const principal = () => screen.getByRole('main');
    /** jsdom no pinta: se le dice dónde está el título y qué franja de la ventana dejan libre las barras. */
    const tituloEn = (top: number, bottom: number, desde = 0, hasta = 600) => {
      vi.spyOn(titulo(), 'getBoundingClientRect').mockReturnValue({ top, bottom } as DOMRect);
      document.elementFromPoint = (_x, y) => {
        if (y < 0) return null;
        return y >= Math.max(desde, top) && y < Math.min(hasta, bottom) ? titulo() : document.body;
      };
    };

    it.each<[string, () => void]>([
      ['nadie tenía el foco', () => undefined],
      [
        'el control ya no está en la página',
        () => {
          const campo = screen.getByRole('textbox');
          campo.focus();
          screen.getByRole('button', { name: 'Ahora no' }).focus();
          campo.remove();
        },
      ],
      [
        'el control quedó deshabilitado',
        () => {
          const campo = screen.getByRole<HTMLInputElement>('textbox');
          campo.focus();
          screen.getByRole('button', { name: 'Ahora no' }).focus();
          campo.disabled = true;
        },
      ],
    ])('lleva el foco al título si %s', async (_caso, preparar) => {
      await montar();
      tituloEn(100, 140);
      llegaUnaVersion();
      preparar();

      await posponer();

      expect(titulo()).toHaveFocus();
    });

    it.each<[string, Parameters<typeof tituloEn>]>([
      ['se salió por arriba', [-35, 5]],
      ['lo tapa entero la barra fija', [10, 50, 65]],
      ['lo tapa en parte la barra fija', [40, 80, 65]],
      ['lo tapa en parte el aviso', [480, 520, 65, 500]],
    ])('va a la zona principal si el título no se ve entero: %s', async (_caso, lugar) => {
      await montar();
      tituloEn(...lugar);
      llegaUnaVersion();

      await posponer();

      expect(principal()).toHaveFocus();
    });

    /** Simula qué hay pintado en una ventana de 600 px; si hay barra fija, tapa `[0, barra)`. */
    const pintar = (
      franjas: Array<{ nodo: HTMLElement; top: number; bottom: number }>,
      barra = 0
    ) => {
      vi.stubGlobal('innerHeight', 600);
      for (const { nodo, top, bottom } of franjas) {
        vi.spyOn(nodo, 'getBoundingClientRect').mockReturnValue({ top, bottom } as DOMRect);
      }
      const tapa = document.querySelector<HTMLElement>('header') ?? document.createElement('div');
      document.elementFromPoint = (_x, y) => {
        if (y < 0 || y >= 600) return null;
        if (y < barra) return tapa;
        return franjas.find(({ top, bottom }) => y >= top && y < bottom)?.nodo ?? document.body;
      };
    };

    async function montarConEncabezado(posicion: 'static' | 'sticky') {
      render(
        <>
          <header style={{ position: posicion }}>Barra superior</header>
          <main>
            <h1>Título de la página</h1>
            <input aria-label="Correo" />
          </main>
          <footer>Pie de página</footer>
          <AvisoDeVersionNueva />
        </>
      );
      await act(async () => {});
    }

    it('si lo que se está leyendo es el pie de página, va ahí', async () => {
      await montar();
      const pie = screen.getByRole('contentinfo');
      pintar([
        { nodo: titulo(), top: -900, bottom: -860 },
        { nodo: principal(), top: -900, bottom: -100 },
        { nodo: pie, top: 50, bottom: 900 },
      ]);
      llegaUnaVersion();

      await posponer();

      expect(pie).toHaveFocus();
    });

    it('va a la zona principal aunque se vea menos que el pie o que una barra fija', async () => {
      await montarConEncabezado('sticky');
      const barra = screen.getByRole('banner');
      const pie = screen.getByRole('contentinfo');
      pintar(
        [
          { nodo: titulo(), top: 5, bottom: 45 },
          { nodo: barra, top: 0, bottom: 89 },
          { nodo: principal(), top: 89, bottom: 149 },
          { nodo: pie, top: 149, bottom: 321 },
        ],
        89
      );
      llegaUnaVersion();

      await posponer();

      expect(principal()).toHaveFocus();
    });

    it('si de la zona principal solo queda lo que tapa la barra fija, va al pie', async () => {
      await montarConEncabezado('sticky');
      const barra = screen.getByRole('banner');
      const pie = screen.getByRole('contentinfo');
      pintar(
        [
          { nodo: titulo(), top: -180, bottom: -140 },
          { nodo: barra, top: 0, bottom: 89 },
          { nodo: principal(), top: -200, bottom: 80 },
          { nodo: pie, top: 80, bottom: 140 },
        ],
        89
      );
      llegaUnaVersion();

      await posponer();

      expect(pie).toHaveFocus();
    });

    it('si un encabezado no fijo se ve más que la zona principal, va al encabezado', async () => {
      await montarConEncabezado('static');
      const encabezado = screen.getByRole('banner');
      const pie = screen.getByRole('contentinfo');
      pintar([
        { nodo: titulo(), top: 590, bottom: 630 },
        { nodo: encabezado, top: 0, bottom: 260 },
        { nodo: principal(), top: 260, bottom: 400 },
        { nodo: pie, top: 400, bottom: 580 },
      ]);
      llegaUnaVersion();

      await posponer();

      expect(encabezado).toHaveFocus();
    });

    it('si ni la zona principal ni el pie se ven, va a la cabecera fija que sí se ve', async () => {
      await montarConEncabezado('sticky');
      const barra = screen.getByRole('banner');
      const pie = screen.getByRole('contentinfo');
      pintar(
        [
          { nodo: titulo(), top: 700, bottom: 740 },
          { nodo: barra, top: 0, bottom: 89 },
          { nodo: principal(), top: 700, bottom: 900 },
          { nodo: pie, top: 900, bottom: 1100 },
        ],
        89
      );
      llegaUnaVersion();

      await posponer();

      expect(barra).toHaveFocus();
    });

    it('si la zona principal entra bajo la cabecera fija aunque ahora la tape el aviso, va a la zona principal', async () => {
      await montarConEncabezado('sticky');
      const barra = screen.getByRole('banner');
      const pie = screen.getByRole('contentinfo');
      pintar(
        [
          { nodo: titulo(), top: 490, bottom: 526 },
          { nodo: barra, top: 0, bottom: 67 },
          { nodo: principal(), top: 490, bottom: 625 },
          { nodo: pie, top: 673, bottom: 1700 },
        ],
        67
      );
      llegaUnaVersion();
      const pintarSinAviso = document.elementFromPoint;
      const aviso = screen.getByRole('button', { name: 'Ahora no' });
      document.elementFromPoint = (x, y) => (y >= 460 && y < 600 ? aviso : pintarSinAviso(x, y));

      await posponer();

      expect(principal()).toHaveFocus();
    });

    it('control: si no se ve ninguna zona, va a la zona principal', async () => {
      await montarConEncabezado('sticky');
      const barra = screen.getByRole('banner');
      const pie = screen.getByRole('contentinfo');
      pintar([
        { nodo: titulo(), top: 700, bottom: 740 },
        { nodo: barra, top: -120, bottom: -30 },
        { nodo: principal(), top: 700, bottom: 900 },
        { nodo: pie, top: 900, bottom: 1100 },
      ]);
      llegaUnaVersion();

      await posponer();

      expect(principal()).toHaveFocus();
    });

    it('si el título no admite el foco, como al comprobar la sesión, va a la zona principal', async () => {
      await montar();
      tituloEn(100, 140);
      // jsdom enfoca también lo oculto; el navegador no hace nada.
      vi.spyOn(titulo(), 'focus').mockReturnValue(undefined);
      llegaUnaVersion();

      await posponer();

      expect(principal()).toHaveFocus();
    });

    it('el destino deja de ser enfocable cuando el foco sigue su camino, no al cambiar de ventana', async () => {
      await montar();
      llegaUnaVersion();
      await posponer();

      fireEvent.blur(principal());
      expect(principal()).toHaveFocus();
      expect(principal()).toHaveAttribute('tabindex', '-1');

      await userEvent.tab();
      expect(screen.getByRole('textbox')).toHaveFocus();
      expect(principal()).not.toHaveAttribute('tabindex');
    });
  });

  describe('si el control anterior quedó tapado, como al comprobar la sesión', () => {
    const principal = () => screen.getByRole('main');
    const ahoraNo = () => screen.getByRole('button', { name: 'Ahora no' });
    let campo: HTMLElement;

    /** Lo que hace `ConSesionConfirmada`: tapa el contenido y le quita el foco a quien lo tenía. */
    const tapar = () => {
      campo.parentElement!.setAttribute('inert', '');
      campo.blur();
    };
    /** Con la ventana sin foco, el navegador se lo quita al control sin emitir ningún evento. */
    const taparSinAvisar = () => {
      window.addEventListener('focusout', (evento) => evento.stopImmediatePropagation(), {
        capture: true,
        once: true,
      });
      tapar();
    };
    const destapar = () => act(async () => campo.parentElement!.removeAttribute('inert'));

    async function escribiendo() {
      render(
        <>
          <main>
            <div>
              <input aria-label="Mensaje" />
            </div>
            <a href="#otra">Otra parte</a>
          </main>
          <AvisoDeVersionNueva />
        </>
      );
      await act(async () => {});
      llegaUnaVersion();
      campo = screen.getByRole('textbox');
      // jsdom enfoca también lo inerte; el navegador no hace nada.
      const enfocar = campo.focus.bind(campo);
      vi.spyOn(campo, 'focus').mockImplementation((opciones) => {
        if (!campo.closest('[inert]')) enfocar(opciones);
      });
      campo.focus();
    }

    it.each<[string, () => void]>([
      ['se tapó antes de pasar al aviso', () => (tapar(), ahoraNo().focus())],
      ['se tapó con la ventana sin foco', () => (taparSinAvisar(), ahoraNo().focus())],
      ['se tapó con el foco ya en el aviso', () => (ahoraNo().focus(), tapar())],
    ])('lo recupera al destaparse si %s', async (_caso, preparar) => {
      await escribiendo();
      preparar();

      await posponer();
      expect(principal()).toHaveFocus();

      await destapar();
      expect(campo).toHaveFocus();
    });

    it('lo recupera en el momento si se destapa entre apretar y soltar el botón', async () => {
      await escribiendo();
      tapar();
      ahoraNo().focus();
      await destapar();

      fireEvent.click(ahoraNo());

      expect(campo).toHaveFocus();
    });

    it('sigue esperando si el contenido se vuelve a tapar antes de verse', async () => {
      await escribiendo();
      tapar();
      await posponer();

      await act(async () => campo.parentElement!.setAttribute('inert', ''));
      expect(principal()).toHaveFocus();

      await destapar();
      expect(campo).toHaveFocus();
    });

    it('lo recuerda aunque se cambie de ventana con el foco en el aviso', async () => {
      await escribiendo();
      ahoraNo().focus();
      // El navegador emite el evento, pero el botón sigue siendo el elemento activo.
      fireEvent.focusOut(ahoraNo());

      fireEvent.click(ahoraNo());

      expect(campo).toHaveFocus();
    });

    it('lo olvida si la persona sale del aviso sin ir a otro control', async () => {
      await escribiendo();
      ahoraNo().focus();
      ahoraNo().blur();

      fireEvent.click(ahoraNo());

      expect(principal()).toHaveFocus();
    });

    it('no se lo quita a quien ya siguió por otra parte', async () => {
      await escribiendo();
      tapar();
      await posponer();
      const enlace = screen.getByRole('link');
      enlace.focus();

      await destapar();

      expect(enlace).toHaveFocus();
    });

    it('no vuelve a un campo que la persona ya había dejado', async () => {
      await escribiendo();
      campo.blur();

      await posponer();

      expect(principal()).toHaveFocus();
    });
  });

  it('posponer una versión no silencia las siguientes, por muchas que lleguen', async () => {
    await montar();
    for (let vuelta = 0; vuelta < 3; vuelta += 1) {
      llegaUnaVersion();
      expect(actualizar()).toBeInTheDocument();
      await posponer();
      expect(actualizar()).not.toBeInTheDocument();
    }

    const ultima = llegaUnaVersion();
    await userEvent.click(screen.getByRole('button', { name: 'Actualizar' }));
    expect(ultima.postMessage).toHaveBeenCalledOnce();
  });

  it('busca versiones al volver a primer plano, no al salir', async () => {
    await montar();

    cambiarVisibilidad('hidden');
    expect(registro.update).not.toHaveBeenCalled();

    cambiarVisibilidad('visible');
    expect(registro.update).toHaveBeenCalledOnce();
  });

  it('entre dos ventanas a la vista, busca al recuperar el foco', async () => {
    await montar();

    fireEvent.focus(window);

    expect(registro.update).toHaveBeenCalledOnce();
  });

  it('busca versiones cada hora y deja de hacerlo al desmontarse', async () => {
    vi.useFakeTimers();
    // Sin conexión la búsqueda falla y no debe romper nada.
    registro.update.mockRejectedValue(new TypeError('sin conexión'));
    const { unmount } = await montar();

    vi.advanceTimersByTime(INTERVALO_DE_BUSQUEDA_MS);
    expect(registro.update).toHaveBeenCalledOnce();

    unmount();
    vi.advanceTimersByTime(INTERVALO_DE_BUSQUEDA_MS);
    expect(registro.update).toHaveBeenCalledOnce();
  });

  describe('sin tapar el foco', () => {
    const llevarALaVista = vi.fn();
    let campo: HTMLElement;

    /** Una pantalla de 600 px con el aviso en los últimos 100. */
    async function conElCampoEn(
      top: number,
      bottom: number,
      conElFoco = () => screen.getByRole('textbox')
    ) {
      vi.stubGlobal('innerHeight', 600);
      vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(100);
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: HTMLElement
      ) {
        return (this === campo ? { top, bottom } : { top: 500, bottom: 600 }) as DOMRect;
      });
      await montar();
      campo = conElFoco();
      campo.scrollIntoView = llevarALaVista;
      campo.focus();
      llegaUnaVersion();
    }

    it('reserva su altura mientras se muestra y la devuelve al quitarse', async () => {
      await conElCampoEn(0, 40);
      expect(document.documentElement.style.scrollPaddingBottom).toBe('108px');
      expect(llevarALaVista).not.toHaveBeenCalled();

      await posponer();
      expect(document.documentElement.style.scrollPaddingBottom).toBe('');
    });

    it('lleva a la vista el control que tapa al aparecer, y otra vez si la página crece', async () => {
      await conElCampoEn(480, 520);
      expect(llevarALaVista).toHaveBeenCalledOnce();

      alCambiarDeTamanio();
      expect(llevarALaVista).toHaveBeenCalledTimes(2);
    });

    it('separa del aviso el control que quedaría pegado a él', async () => {
      await conElCampoEn(456, 496);

      expect(llevarALaVista).toHaveBeenCalledOnce();
    });

    it('no mueve la página por la zona principal, que no cabe en ella', async () => {
      await conElCampoEn(64, 2000, () => {
        const principal = screen.getByRole('main');
        principal.tabIndex = -1;
        return principal;
      });

      expect(document.activeElement).toBe(campo);
      expect(llevarALaVista).not.toHaveBeenCalled();
    });

    it('acomoda un campo más alto que el espacio libre', async () => {
      await conElCampoEn(470, 1000);

      expect(llevarALaVista).toHaveBeenCalledOnce();
    });

    it('no devuelve a quien se desplazó lejos del control', async () => {
      await conElCampoEn(700, 740);

      expect(llevarALaVista).not.toHaveBeenCalled();
    });
  });
});
