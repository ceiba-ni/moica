/** Sin desplazar la página. Lo que no se puede enfocar se ignora sin avisar: devuelve si lo tomó. */
export function enfocar(elemento: HTMLElement): boolean {
  elemento.focus({ preventScroll: true });
  return document.activeElement === elemento;
}

/**
 * Enfoca algo que no es un control. Solo puede recibir el foco mientras lo tiene: si no, un clic en
 * cualquier parte de la zona principal también se lo daría.
 */
export function enfocarTexto(elemento: HTMLElement): boolean {
  if (elemento.hasAttribute('tabindex')) {
    return enfocar(elemento);
  }
  elemento.tabIndex = -1;
  if (!enfocar(elemento)) {
    elemento.removeAttribute('tabindex');
    return false;
  }
  alPerderElFoco(elemento, () => elemento.removeAttribute('tabindex'));
  return true;
}

function alPerderElFoco(elemento: Element, hacer: () => void): void {
  const alPerderlo = () => {
    // Al cambiar de ventana también llega este evento, pero el foco vuelve aquí.
    if (document.activeElement !== elemento) {
      elemento.removeEventListener('blur', alPerderlo);
      hacer();
    }
  };
  elemento.addEventListener('blur', alPerderlo);
}

/** Dónde espera el foco hasta que se destape el control que lo tenía. */
let provisional: Element | null = null;

/** El foco está en `elemento` solo de paso. Deja de estarlo en cuanto sigue su camino. */
export function marcarProvisional(elemento: Element): void {
  provisional = elemento;
  alPerderElFoco(elemento, () => {
    provisional = null;
  });
}

export function esProvisional(elemento: Element | null): boolean {
  return elemento !== null && elemento === provisional;
}

/** Se pregunta qué hay pintado en sus bordes: una barra fija puede taparlo dentro de la ventana. */
export function seVeEntero(elemento: HTMLElement): boolean {
  const { left, top, bottom } = elemento.getBoundingClientRect();
  return (
    bottom > top &&
    [top + 1, bottom - 1].every((y) => elemento.contains(document.elementFromPoint(left + 1, y)))
  );
}

/** Por contenido tapado, el control de adentro que se quiso enfocar y todavía no se podía. */
let pendientes = new WeakMap<Element, HTMLElement>();

/**
 * Deja dicho qué control tapado espera el foco, para quien lo destape.
 *
 * Quien lo destapa puede haber llevado el foco a otra parte entretanto, como al volver a intentar
 * algo, y no tiene cómo saber que antes de eso se estaba en ese control.
 */
export function dejarPendiente(tapado: Element, control: HTMLElement): void {
  pendientes.set(tapado, control);
}

/** La persona siguió en otro control: nada de lo tapado espera ya el foco. */
export function olvidarPendientes(): void {
  pendientes = new WeakMap();
}

/** El control que esperaba en ese contenido, o `null`. Se entrega una sola vez. */
export function recogerPendiente(tapado: Element): HTMLElement | null {
  const control = pendientes.get(tapado) ?? null;
  pendientes.delete(tapado);
  return control;
}
