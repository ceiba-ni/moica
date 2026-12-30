import { useLayoutEffect, type RefObject } from 'react';

/**
 * Evita que algo pegado al borde inferior tape el control que tiene el foco.
 *
 * Reserva su altura en el desplazamiento de la página, que es lo que el navegador mira al llevar un
 * foco a la vista. Eso no alcanza si el foco ya estaba ahí: al aparecer el aviso, o al crecer la
 * página por un error de validación, se vuelve a llevar a la vista.
 */
export function useSinTaparElFoco(aviso: RefObject<HTMLElement | null>, visible: boolean): void {
  useLayoutEffect(() => {
    const elemento = aviso.current;
    if (!visible || !elemento) {
      return;
    }
    const pagina = document.documentElement;
    const acomodar = () => {
      pagina.style.scrollPaddingBottom = `${elemento.offsetHeight}px`;
      const activo = document.activeElement;
      if (!activo || activo === document.body || elemento.contains(activo)) {
        return;
      }
      const { top, bottom } = activo.getBoundingClientRect();
      // Fuera de la pantalla no lo tapa el aviso: la persona se desplazó, y no hay que traerla.
      if (top < window.innerHeight && bottom > elemento.getBoundingClientRect().top) {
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
