import {
  dejarPendiente,
  enfocar,
  enfocarTexto,
  marcarProvisional,
  olvidarPendientes,
  seVeEntero,
} from '../foco';

/**
 * Devuelve el foco al control que lo tenía antes de un aviso que está por desaparecer.
 *
 * Ese control puede haberse ido con su pantalla, estar deshabilitado o tapado mientras se comprueba
 * la sesión, o no haber existido. El navegador lo ignora sin avisar, así que se mira si el foco se
 * movió. Si no, va al título de la página cuando se ve entero, o a la zona que más se ve.
 */
export function devolverElFoco(anterior: HTMLElement | null): void {
  if (anterior && enfocar(anterior)) {
    olvidarPendientes();
    return;
  }
  enfocarLoQueSeVe();
  if (document.activeElement) {
    marcarProvisional(document.activeElement);
  }
  if (anterior) {
    devolverloAlDestaparse(anterior);
  }
}

/**
 * Si el control solo está tapado, lo recupera al destaparse, salvo que el foco ya siguiera su camino.
 * Si lo siguió hasta el botón de reintentar, se lo devuelve quien destapa el contenido.
 */
function devolverloAlDestaparse(anterior: HTMLElement): void {
  const tapado = anterior.closest('[inert]');
  if (!tapado) {
    return;
  }
  dejarPendiente(tapado, anterior);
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

function altoALaVista(elemento: HTMLElement): number {
  const { top, bottom } = elemento.getBoundingClientRect();
  return Math.max(0, Math.min(bottom, window.innerHeight) - Math.max(top, 0));
}
