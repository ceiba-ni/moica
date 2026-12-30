import { useEffect, useRef, type RefObject } from 'react';

/**
 * El control que tenía el foco antes de pasar al aviso, o `null` si nadie lo tenía.
 *
 * Mientras se comprueba la sesión, el contenido se tapa y suelta el foco. Quien vuelve a la ventana
 * pulsando el aviso no viene entonces de ningún control, pero estaba en uno: ese también cuenta.
 *
 * Se anota al recibir el foco y no solo al soltarlo: si el contenido se tapa cuando la ventana
 * todavía no tiene el foco, el navegador se lo quita al control sin avisar.
 */
export function useFocoAnterior(aviso: RefObject<HTMLElement | null>) {
  const anterior = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const recordar = (control: EventTarget | null) => {
      if (control instanceof HTMLElement && !aviso.current?.contains(control)) {
        anterior.current = control;
      }
    };
    const alRecibirlo = ({ target }: FocusEvent) => recordar(target);
    const alSoltarlo = ({ target, relatedTarget }: FocusEvent) => {
      // Al cambiar de ventana también llega este evento, pero el foco sigue siendo suyo.
      if (target === document.activeElement) {
        return;
      }
      const tapado = target instanceof HTMLElement && target.closest('[inert]') !== null;
      if (relatedTarget === null && !tapado) {
        // La persona lo dejó sin ir a otro control.
        anterior.current = null;
      } else {
        recordar(target);
      }
    };
    document.addEventListener('focusin', alRecibirlo);
    document.addEventListener('focusout', alSoltarlo);
    return () => {
      document.removeEventListener('focusin', alRecibirlo);
      document.removeEventListener('focusout', alSoltarlo);
    };
  }, [aviso]);

  return anterior;
}
