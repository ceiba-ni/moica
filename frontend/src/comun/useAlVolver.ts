import { useEffect } from 'react';

/**
 * Ejecuta algo cada vez que la persona vuelve a esta página: recupera el foco, se hace visible o
 * sale de la caché de «Atrás». Es cuando lo que quedó en pantalla puede haber dejado de ser cierto.
 *
 * @param alVolver debe ser estable entre renders (`useCallback`).
 */
export function useAlVolver(alVolver: () => void): void {
  useEffect(() => {
    const alCambiarVisibilidad = () => {
      if (document.visibilityState === 'visible') {
        alVolver();
      }
    };
    const alMostrar = (evento: PageTransitionEvent) => {
      if (evento.persisted) {
        alVolver();
      }
    };

    window.addEventListener('focus', alVolver);
    window.addEventListener('visibilitychange', alCambiarVisibilidad);
    window.addEventListener('pageshow', alMostrar);
    return () => {
      window.removeEventListener('focus', alVolver);
      window.removeEventListener('visibilitychange', alCambiarVisibilidad);
      window.removeEventListener('pageshow', alMostrar);
    };
  }, [alVolver]);
}
