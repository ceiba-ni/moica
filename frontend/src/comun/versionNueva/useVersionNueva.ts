import { useCallback, useEffect, useState } from 'react';

/** Cada cuánto se busca una versión nueva mientras Moica sigue a la vista. */
export const INTERVALO_DE_BUSQUEDA_MS = 60 * 60 * 1000;

/**
 * Registra el service worker y avisa cuando hay una versión nueva lista para usarse.
 *
 * El navegador solo busca versiones al cargar una página, y Moica instalada puede pasar días sin
 * volver a cargarse: en el teléfono se sale al inicio y se vuelve a ella. Por eso se busca también
 * al volver y, si no se sale nunca, cada hora.
 *
 * La versión nueva espera a que la persona la acepte. Recargar por ella borraría lo que estuviera
 * escribiendo. Si no la acepta, entra sola la próxima vez que abra Moica tras cerrarla del todo.
 *
 * El registro no usa el módulo del plugin: Workbox deja de escuchar tras la primera versión que
 * llega con Moica abierta, y la siguiente quedaría en espera sin que nadie se enterara.
 */
export function useVersionNueva() {
  const [registro, setRegistro] = useState<ServiceWorkerRegistration>();
  const [lista, setLista] = useState<ServiceWorker>();
  // Se recuerda cuál se pospuso, y no solo que se pospuso: la siguiente se vuelve a ofrecer.
  const [pospuesta, setPospuesta] = useState<ServiceWorker>();

  useEffect(() => {
    // Solo la compilación de producción genera `sw.js`.
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) {
      return;
    }
    let montado = true;
    navigator.serviceWorker.register('/sw.js').then(
      (registrado) => {
        if (montado) {
          setRegistro(registrado);
        }
      },
      // Sin service worker Moica funciona igual, solo que con conexión.
      () => undefined
    );
    return () => {
      montado = false;
    };
  }, []);

  useEffect(() => {
    if (!registro) {
      return;
    }
    const escuchas = new AbortController();
    const ofrecer = (version: ServiceWorker) => {
      // Sin otra activa es la primera instalación: no hay nada anterior que actualizar.
      if (version.state === 'installed' && registro.active) {
        setLista(version);
      }
    };
    const seguir = () => {
      const version = registro.installing;
      version?.addEventListener('statechange', () => ofrecer(version), {
        signal: escuchas.signal,
      });
    };

    if (registro.waiting) {
      ofrecer(registro.waiting);
    }
    seguir();
    registro.addEventListener('updatefound', seguir, { signal: escuchas.signal });
    return () => escuchas.abort();
  }, [registro]);

  const buscar = useCallback(() => {
    if (document.visibilityState === 'visible') {
      // Sin conexión falla, y no hay nada que contar: se volverá a buscar.
      registro?.update().catch(() => undefined);
    }
  }, [registro]);
  useEffect(() => {
    document.addEventListener('visibilitychange', buscar);
    const temporizador = setInterval(buscar, INTERVALO_DE_BUSQUEDA_MS);
    return () => {
      document.removeEventListener('visibilitychange', buscar);
      clearInterval(temporizador);
    };
  }, [buscar]);

  const actualizar = () => {
    const enEspera = registro?.waiting;
    if (!enEspera) {
      // Ya se activó desde otra pestaña: a esta solo le falta cargarla.
      window.location.reload();
      return;
    }
    enEspera.addEventListener('statechange', () => {
      if (enEspera.state === 'activated') {
        window.location.reload();
      }
    });
    // Lo escucha el service worker que genera Workbox.
    enEspera.postMessage({ type: 'SKIP_WAITING' });
  };

  return {
    hayVersionNueva: lista !== undefined && lista !== pospuesta,
    actualizar,
    posponer: () => setPospuesta(lista),
  };
}
