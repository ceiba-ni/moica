import { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

/** Cada cuánto se busca una versión nueva mientras Moica sigue a la vista. */
export const INTERVALO_DE_BUSQUEDA_MS = 60 * 60 * 1000;

/**
 * Registra el service worker y avisa cuando hay una versión nueva lista para usarse.
 *
 * El navegador solo busca versiones al cargar una página, y Moica instalada puede pasar días sin
 * volver a cargarse: en el teléfono se sale al inicio y se vuelve a ella. Por eso se busca también
 * al volver a primer plano y, si no se sale nunca, cada hora.
 *
 * La versión nueva espera a que la persona la acepte. Recargar por ella borraría lo que estuviera
 * escribiendo. Si no la acepta, entra sola la próxima vez que abra Moica tras cerrarla del todo.
 */
export function useVersionNueva() {
  const [registro, setRegistro] = useState<ServiceWorkerRegistration>();
  const {
    needRefresh: [hayVersionNueva, setHayVersionNueva],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW: (_ruta, registrado) => setRegistro(registrado),
    // Sin esto, el plugin recarga todas las pestañas cuando se acepta la versión en una.
    onNeedReload: () => undefined,
  });

  useEffect(() => {
    if (!registro) {
      return;
    }
    const buscar = () => {
      if (document.visibilityState === 'visible') {
        // Sin conexión falla, y no hay nada que contar: se volverá a buscar.
        registro.update().catch(() => undefined);
      }
    };
    document.addEventListener('visibilitychange', buscar);
    const temporizador = setInterval(buscar, INTERVALO_DE_BUSQUEDA_MS);
    return () => {
      document.removeEventListener('visibilitychange', buscar);
      clearInterval(temporizador);
    };
  }, [registro]);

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
    void updateServiceWorker();
  };

  return { hayVersionNueva, actualizar, posponer: () => setHayVersionNueva(false) };
}
