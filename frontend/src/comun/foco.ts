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
  const alPerderlo = () => {
    // Al cambiar de ventana también llega este evento, pero el foco vuelve aquí.
    if (document.activeElement !== elemento) {
      elemento.removeAttribute('tabindex');
      elemento.removeEventListener('blur', alPerderlo);
    }
  };
  elemento.addEventListener('blur', alPerderlo);
  return true;
}

/** Se pregunta qué hay pintado en sus bordes: una barra fija puede taparlo dentro de la ventana. */
export function seVeEntero(elemento: HTMLElement): boolean {
  const { left, top, bottom } = elemento.getBoundingClientRect();
  return (
    bottom > top &&
    [top + 1, bottom - 1].every((y) => elemento.contains(document.elementFromPoint(left + 1, y)))
  );
}
