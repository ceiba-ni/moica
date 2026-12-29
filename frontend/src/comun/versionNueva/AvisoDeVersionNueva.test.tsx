import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import AvisoDeVersionNueva from './AvisoDeVersionNueva';
import { INTERVALO_DE_BUSQUEDA_MS } from './useVersionNueva';

type Opciones = {
  onRegisteredSW: (ruta: string, registro: ServiceWorkerRegistration) => void;
  onNeedReload: () => void;
};

const plugin = vi.hoisted(() => ({
  opciones: undefined as unknown,
  avisar: undefined as unknown as (hay: boolean) => void,
  activar: vi.fn(),
}));

// El módulo virtual solo registra un service worker real, que jsdom no tiene.
vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: (opciones: unknown) => {
    const estado = useState(false);
    plugin.opciones = opciones;
    plugin.avisar = estado[1];
    return { needRefresh: estado, updateServiceWorker: plugin.activar };
  },
}));

class WorkerEnEspera extends EventTarget {
  state = 'installed';
  activarse() {
    this.state = 'activated';
    this.dispatchEvent(new Event('statechange'));
  }
}

describe('aviso de versión nueva', () => {
  const recargar = vi.fn();
  const buscar = vi.fn();
  let enEspera: WorkerEnEspera | null;

  beforeEach(() => {
    vi.clearAllMocks();
    buscar.mockResolvedValue(undefined);
    enEspera = new WorkerEnEspera();
    vi.stubGlobal('location', { reload: recargar });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function montar() {
    const vista = render(<AvisoDeVersionNueva />);
    const registro = {
      update: buscar,
      get waiting() {
        return enEspera;
      },
    } as unknown as ServiceWorkerRegistration;
    act(() => (plugin.opciones as Opciones).onRegisteredSW('/sw.js', registro));
    return vista;
  }

  const llegaUnaVersion = () => act(() => plugin.avisar(true));
  const cambiarVisibilidad = (estado: DocumentVisibilityState) => {
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(estado);
    document.dispatchEvent(new Event('visibilitychange'));
  };

  it('no muestra nada mientras no haya una versión nueva', () => {
    montar();

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('avisa sin tomar el foco ni recargar', () => {
    montar();
    llegaUnaVersion();

    expect(screen.getByText(/Hay una versión nueva de Moica/)).toBeInTheDocument();
    expect(document.body).toHaveFocus();
    expect(recargar).not.toHaveBeenCalled();
  });

  it('al actualizar, recarga una vez activada la versión nueva y no antes', async () => {
    montar();
    llegaUnaVersion();

    await userEvent.click(screen.getByRole('button', { name: 'Actualizar' }));
    expect(plugin.activar).toHaveBeenCalledOnce();
    expect(recargar).not.toHaveBeenCalled();

    enEspera?.activarse();
    expect(recargar).toHaveBeenCalledOnce();
  });

  it('si otra pestaña la activó, no recarga esta hasta que se acepte aquí', async () => {
    montar();
    llegaUnaVersion();
    enEspera = null;
    (plugin.opciones as Opciones).onNeedReload();
    expect(recargar).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Actualizar' }));
    expect(recargar).toHaveBeenCalledOnce();
  });

  it('«Ahora no» quita el aviso sin recargar', async () => {
    montar();
    llegaUnaVersion();

    await userEvent.click(screen.getByRole('button', { name: 'Ahora no' }));

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(plugin.activar).not.toHaveBeenCalled();
    expect(recargar).not.toHaveBeenCalled();
  });

  it('busca versiones al volver a primer plano, no al salir', () => {
    montar();

    cambiarVisibilidad('hidden');
    expect(buscar).not.toHaveBeenCalled();

    cambiarVisibilidad('visible');
    expect(buscar).toHaveBeenCalledOnce();
  });

  it('busca versiones cada hora y deja de hacerlo al desmontarse', () => {
    vi.useFakeTimers();
    // Sin conexión la búsqueda falla y no debe romper nada.
    buscar.mockRejectedValue(new TypeError('sin conexión'));
    const { unmount } = montar();

    vi.advanceTimersByTime(INTERVALO_DE_BUSQUEDA_MS);
    expect(buscar).toHaveBeenCalledOnce();

    unmount();
    vi.advanceTimersByTime(INTERVALO_DE_BUSQUEDA_MS);
    expect(buscar).toHaveBeenCalledOnce();
  });
});
