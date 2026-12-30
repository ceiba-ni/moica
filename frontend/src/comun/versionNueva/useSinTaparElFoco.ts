import { useLayoutEffect, type RefObject } from 'react';

/** Lo que se deja libre sobre el aviso, para que tampoco toque el contorno del foco. */
const MARGEN_PX = 8;

/**
 * Evita que algo pegado al borde inferior tape el control que tiene el foco.
 *
 * Reserva su altura en el desplazamiento de la página, que es lo que el navegador mira al llevar un
 * foco a la vista. Eso no alcanza si el foco ya estaba ahí: al aparecer el aviso, o al crecer la
 * página por un error de validación, se vuelve a llevar a la vista.
 *
 * Los controles del propio aviso descuentan esa altura con `--reserva` en su hoja de estilos: están
 * siempre a la vista, y sin eso enfocarlos desplazaría la página.
 */
export function useSinTaparElFoco(aviso: RefObject<HTMLElement | null>, visible: boolean): void {
  useLayoutEffect(() => {
    const elemento = aviso.current;
    if (!visible || !elemento) {
      return;
    }
    const pagina = document.documentElement;
    const acomodar = () => {
      const reserva = `${elemento.offsetHeight + MARGEN_PX}px`;
      pagina.style.scrollPaddingBottom = reserva;
      elemento.style.setProperty('--reserva', reserva);
      const activo = document.activeElement;
      if (
        !(activo instanceof HTMLElement) ||
        activo === document.body ||
        elemento.contains(activo)
      ) {
        return;
      }
      const { top, bottom } = activo.getBoundingClientRect();
      const limite = elemento.getBoundingClientRect().top - MARGEN_PX;
      // Fuera de la pantalla no lo tapa el aviso: la persona se desplazó, y no hay que traerla.
      const tapado = top < window.innerHeight && bottom > limite;
      // La zona principal no cabe entera y ya se ve en parte: moverla solo perdería la lectura. Un
      // control que no cabe sí se acomoda, o de un campo alto quedaría a la vista solo el borde.
      const seLee = activo.tabIndex < 0;
      const yaSeVe = seLee && top < limite && bottom - top > limite;
      if (tapado && !yaSeVe) {
        activo.scrollIntoView({ block: 'nearest' });
      }
    };

    acomodar();
    const cambios = new ResizeObserver(acomodar);
    cambios.observe(elemento);
    cambios.observe(document.body);
    return () => {
      cambios.disconnect();
      pagina.style.scrollPaddingBottom = '';
    };
  }, [aviso, visible]);
}
