import { useLayoutEffect, type RefObject } from 'react';

/** Donde se escribe: los demás `input` no tienen cursor que perder de vista. */
const CAMPO_DE_TEXTO = [
  'textarea',
  'input:not([type="button"], [type="checkbox"], [type="color"], [type="file"], [type="image"], [type="radio"], [type="range"], [type="reset"], [type="submit"])',
  '[contenteditable]:not([contenteditable="false"])',
].join(', ');

/** Lo que se recuerda del campo enfocado para saber si lo movió el contenido o la persona. */
interface Rastro {
  readonly campo: Element;
  readonly alto: number;
  /** Su borde superior en la ventana, donde lo dejó la persona: lo que mueve el contenido no cuenta. */
  arriba: number;
  seVeia: boolean;
  /** Su borde superior en la página, que solo cambia si cambia el contenido. */
  enPagina: number;
  desplazamiento: number;
  /** El contenido lo cambió de lugar y todavía no se corrigió. */
  movido: boolean;
  /** Se tapó con el foco puesto: `ConSesionConfirmada` se lo quita y después se lo devuelve. */
  tapado: boolean;
}

/**
 * Mantiene a la vista el campo donde se está escribiendo cuando cambia el contenido de la página.
 *
 * Solo desplaza la página: no toca el foco, el cursor ni lo escrito. Corrige si el campo se veía y
 * el contenido lo movió; si lo que cambió es el desplazamiento o el tamaño de la ventana, fue la
 * persona y se respeta. Tapado no corrige: espera a que vuelva a tener el foco. Ahí el tamaño de la
 * ventana sí cuenta como un cambio: la persona no dejó el campo, así que al volver tiene que verse.
 *
 * Mide cuando avisa `ResizeObserver`: antes de pintar y después de que el navegador ancle el
 * desplazamiento por su cuenta. Medir antes, al cambiar el DOM, sumaría las dos correcciones.
 *
 * Si algo fijo tapa parte de la página, tiene que reservar su alto con `scroll-padding`.
 *
 * @param detalle lo que contiene los campos
 * @param idSolicitud de qué solicitud es: al pasar a otra no se arrastra nada de la anterior
 */
export function useCampoALaVista(
  detalle: RefObject<HTMLElement | null>,
  idSolicitud: string | undefined
): void {
  useLayoutEffect(() => {
    const zona = detalle.current;
    // Sin `ResizeObserver` no hay cómo corregir antes de pintar: la página queda como estaba.
    if (zona === null || !('ResizeObserver' in window)) return;

    let rastro: Rastro | null = null;
    /** Cambió el contenido y falta el aviso de `ResizeObserver`: lo que se mida ahora ya es nuevo. */
    let porMedir = false;

    const seguir = (elemento: Element | null) => {
      if (elemento === null || !zona.contains(elemento) || !elemento.matches(CAMPO_DE_TEXTO))
        return;
      const loRecupera = rastro?.campo === elemento && (rastro.tapado || porMedir);
      if (!loRecupera) rastro = medir(elemento);
    };

    const alCambiarElContenido = () => {
      porMedir = false;
      if (rastro === null) return;
      const { campo } = rastro;
      // Antes que nada: un campo que ya no está puede seguir dentro de un `[inert]` suelto.
      if (!campo.isConnected) {
        rastro = null;
        return;
      }
      const { enPagina, desplazamiento } = medir(campo);
      if (Math.abs(enPagina - rastro.enPagina) >= 1) rastro.movido = true;
      rastro.enPagina = enPagina;
      rastro.desplazamiento = desplazamiento;
      if (estaTapado(campo)) return;
      if (document.activeElement !== campo) {
        rastro = null;
        return;
      }
      if (rastro.movido && rastro.seVeia && !seVeEntero(campo)) {
        campo.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
      }
      rastro = medir(campo);
    };

    const alMoverLaVentana = () => {
      if (rastro === null) return;
      // Con un cambio pendiente no se sabe quién desplazó: si la página se achicó, el navegador
      // recorta el desplazamiento. Vale lo que se veía en el cuadro anterior.
      if (porMedir) return;
      if (!rastro.tapado) {
        rastro = medir(rastro.campo);
        return;
      }
      // Tapado, el contenido pudo moverlo: solo cuenta lo que se desplazó la persona.
      const recorrido = window.scrollY - rastro.desplazamiento;
      if (recorrido === 0) return;
      rastro.arriba -= recorrido;
      rastro.desplazamiento = window.scrollY;
      rastro.seVeia = seVe(rastro.arriba, rastro.alto);
    };

    const tamanos = new ResizeObserver(alCambiarElContenido);
    tamanos.observe(document.body);

    // Reordenar o destapar no cambia ningún tamaño. Al volver a observar, el aviso llega igual, en
    // el mismo cuadro.
    const contenido = new MutationObserver(() => {
      if (rastro === null) return;
      porMedir = true;
      if (estaTapado(rastro.campo)) rastro.tapado = true;
      tamanos.unobserve(document.body);
      tamanos.observe(document.body);
    });
    contenido.observe(zona, {
      attributes: true,
      characterData: true,
      childList: true,
      subtree: true,
    });

    const escuchas = new AbortController();
    const { signal } = escuchas;
    zona.addEventListener('focusin', (evento) => seguir(evento.target as Element), { signal });
    window.addEventListener('scroll', alMoverLaVentana, { passive: true, signal });
    window.addEventListener('resize', alMoverLaVentana, { signal });
    // El teclado en pantalla y el zoom con los dedos solo cambian la ventana visible.
    window.visualViewport?.addEventListener('scroll', alMoverLaVentana, { signal });
    window.visualViewport?.addEventListener('resize', alMoverLaVentana, { signal });
    seguir(document.activeElement);

    return () => {
      tamanos.disconnect();
      contenido.disconnect();
      escuchas.abort();
    };
  }, [detalle, idSolicitud]);
}

const estaTapado = (campo: Element) => campo.closest('[inert]') !== null;

function medir(campo: Element): Rastro {
  const { top, height } = campo.getBoundingClientRect();
  return {
    campo,
    alto: height,
    arriba: top,
    seVeia: seVe(top, height),
    enPagina: top + window.scrollY,
    desplazamiento: window.scrollY,
    movido: false,
    tapado: false,
  };
}

/** Lo que se ve de la página: sin lo que reserva `scroll-padding` ni lo que tapa el teclado. */
function zonaVisible() {
  const { scrollPaddingTop, scrollPaddingBottom } = getComputedStyle(document.documentElement);
  const desde = window.visualViewport?.offsetTop ?? 0;
  const alto = window.visualViewport?.height ?? window.innerHeight;
  return {
    desde: Math.max(desde, enPixeles(scrollPaddingTop)),
    hasta: Math.min(desde + alto, window.innerHeight - enPixeles(scrollPaddingBottom)),
  };
}

/** Por omisión vale `auto`, que no reserva nada. */
const enPixeles = (medida: string) => Number.parseFloat(medida) || 0;

/** Si se ve al menos una parte. */
function seVe(arriba: number, alto: number): boolean {
  const { desde, hasta } = zonaVisible();
  return arriba < hasta && arriba + alto > desde;
}

/** El navegador desplaza a píxeles enteros: menos de uno afuera no es estar tapado. */
function seVeEntero(campo: Element): boolean {
  const { top, bottom } = campo.getBoundingClientRect();
  const { desde, hasta } = zonaVisible();
  return top > desde - 1 && bottom < hasta + 1;
}
