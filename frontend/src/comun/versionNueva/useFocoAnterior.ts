import { useEffect, useRef, type RefObject } from 'react';

/**
 * El control que tenía el foco antes de pasar al aviso, o `null` si nadie lo tenía.
 *
 * Mientras se comprueba la sesión, el contenido se tapa y suelta el foco. Quien vuelve a la ventana
 * pulsando el aviso no viene entonces de ningún control, pero estaba en uno: ese también cuenta.
 */
export function useFocoAnterior(aviso: RefObject<HTMLElement | null>) {
  const anterior = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const alSoltarlo = ({ target, relatedTarget }: FocusEvent) => {
      // Al cambiar de ventana también llega este evento, pero el foco sigue siendo suyo.
      if (!(target instanceof HTMLElement) || target === document.activeElement) {
        return;
      }
      const alAviso = aviso.current?.contains(relatedTarget as Node | null) ?? false;
      if (aviso.current?.contains(target)) {
        if (!alAviso) {
          anterior.current = null;
        }
        return;
      }
      anterior.current = alAviso || target.closest('[inert]') ? target : null;
    };
    document.addEventListener('focusout', alSoltarlo);
    return () => document.removeEventListener('focusout', alSoltarlo);
  }, [aviso]);

  return anterior;
}
