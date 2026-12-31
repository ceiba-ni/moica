import {
  dejarPendiente,
  enfocar,
  enfocarTexto,
  esProvisional,
  marcarProvisional,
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
  const vigia = new MutationObserver(() => {
    if (tapado.hasAttribute('inert')) {
      return;
    }
    vigia.disconnect();
    if (esProvisional(document.activeElement)) {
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
  const encabezado = document.querySelector<HTMLElement>('header');
  const posicion = encabezado ? getComputedStyle(encabezado).position : '';
  const encabezadoFijo = posicion === 'fixed' || posicion === 'sticky';
  const pie = document.querySelector<HTMLElement>('footer');
  const contenido = [principal, encabezado && !encabezadoFijo ? encabezado : null].filter(
    (zona) => zona !== null
  );
  // Con empate gana main; la cabecera fija solo entra si no se ven el contenido ni el pie, y tampoco entra main debajo.
  const orden = [
    ...contenido
      .map((zona) => ({ zona, alto: altoALaVista(zona) }))
      .sort((una, otra) => otra.alto - una.alto),
    ...(pie ? [{ zona: pie, alto: altoALaVista(pie) }] : []),
    ...(encabezado && encabezadoFijo ? [{ zona: encabezado, alto: altoALaVista(encabezado) }] : []),
  ];
  let destino = orden.find(({ alto }) => alto > 0)?.zona ?? principal ?? encabezado ?? pie;
  // El aviso todavía está pintado al medir y puede tapar el tramo de main que se ve al irse.
  if (encabezado && destino === encabezado && encabezadoFijo && principal) {
    const { top, bottom } = principal.getBoundingClientRect();
    const bajoLaCabecera = Math.max(encabezado.getBoundingClientRect().bottom, 0);
    if (top < window.innerHeight && bottom > bajoLaCabecera) {
      destino = principal;
    }
  }
  if (destino) {
    enfocarTexto(destino);
  }
}

function altoALaVista(elemento: HTMLElement): number {
  const { left, top, bottom } = elemento.getBoundingClientRect();
  const desde = Math.max(top, 0);
  const hasta = Math.min(bottom, window.innerHeight);
  let visible = 0;
  for (let y = desde; y < hasta; y += 1) {
    const tramo = Math.min(1, hasta - y);
    if (elemento.contains(document.elementFromPoint(left + 1, y + tramo / 2))) {
      visible += tramo;
    }
  }
  return visible;
}
