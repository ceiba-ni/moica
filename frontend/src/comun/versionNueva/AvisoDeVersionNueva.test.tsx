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
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: { register: registrar },
    });
  });

  afterEach(() => {
    Reflect.deleteProperty(navigator, 'serviceWorker');
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  async function montar() {
    const vista = render(
      <>
        <input aria-label="Correo" />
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
});
