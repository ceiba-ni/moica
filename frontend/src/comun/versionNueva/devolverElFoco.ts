/**
 * Devuelve el foco al control que lo tenía antes de un aviso que está por desaparecer.
 *
 * Ese control puede haberse ido con su pantalla, estar deshabilitado o tapado mientras se comprueba
 * la sesión, o no haber existido. El navegador lo ignora sin avisar, así que se mira si el foco se
 * movió. Si no, va al título de la página cuando se ve entero, o a la zona que más se ve.
 */
export function devolverElFoco(anterior: HTMLElement | null): void {
  if (anterior && enfocar(anterior)) {
    return;
  }
  enfocarLoQueSeVe();
  if (anterior) {
    devolverloAlDestaparse(anterior);
  }
}

/** Si el control solo está tapado, lo recupera al destaparse, salvo que el foco ya siguiera su camino. */
function devolverloAlDestaparse(anterior: HTMLElement): void {
  const tapado = anterior.closest('[inert]');
  if (!tapado) {
    return;
  }
  const mientrasTanto = document.activeElement;
  const vigia = new MutationObserver(() => {
    if (tapado.hasAttribute('inert')) {
      return;
    }
    vigia.disconnect();
    if (document.activeElement === mientrasTanto) {
      enfocar(anterior);
    }
  });
  vigia.observe(tapado, { attributeFilter: ['inert'] });
}

function enfocarLoQueSeVe(): void {
  const principal = document.querySelector('main');
  const titulo = principal?.querySelector('h1');
  if (titulo && seVeEntero(titulo) && enfocarTexto(titulo)) {
    return;
  }
  const zonas = [
    principal,
    document.querySelector<HTMLElement>('header'),
    document.querySelector<HTMLElement>('footer'),
  ].filter((zona) => zona !== null);
  // Con empate gana la primera: si nada se ve, la zona principal.
  const [zona] = zonas.sort((una, otra) => altoALaVista(otra) - altoALaVista(una));
  if (zona) {
    enfocarTexto(zona);
  }
}

/** Sin desplazar la página: quien pospone el aviso sigue donde estaba leyendo. */
function enfocar(elemento: HTMLElement): boolean {
  elemento.focus({ preventScroll: true });
  return document.activeElement === elemento;
}

/** Se pregunta qué hay pintado en sus bordes: una barra fija puede taparlo dentro de la ventana. */
function seVeEntero(elemento: HTMLElement): boolean {
  const { left, top, bottom } = elemento.getBoundingClientRect();
  return [top + 1, bottom - 1].every((y) =>
    elemento.contains(document.elementFromPoint(left + 1, y))
  );
}

function altoALaVista(elemento: HTMLElement): number {
  const { top, bottom } = elemento.getBoundingClientRect();
  return Math.max(0, Math.min(bottom, window.innerHeight) - Math.max(top, 0));
}

/**
 * Enfoca algo que no es un control. Solo puede recibir el foco mientras lo tiene: si no, un clic en
 * cualquier parte de la zona principal también se lo daría.
 */
function enfocarTexto(elemento: HTMLElement): boolean {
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
