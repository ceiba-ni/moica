import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test';

import {
  ACCIONES,
  CAMBIOS,
  confirmarCambioYRetener,
  confirmarYRetener,
  contratadaPara,
  crearPrestadorApi,
  iniciarSesion,
  leerLaSesion,
  ofertaConChat,
  recuperarFoco,
  retener,
  volverAEntrar,
  type ServicioE2E,
} from './support';

/** Hasta 64 rem el detalle tiene una columna y el acuerdo sube por CSS; desde ahí, dos. */
const TAMANOS = [
  { width: 320, height: 720 },
  { width: 375, height: 720 },
  { width: 768, height: 1024 },
  { width: 1280, height: 720 },
];
const TELEFONO = { width: 320, height: 720 };
const ESCRITORIO = { width: 1280, height: 720 };

const BORRADOR = 'Llevo la llave';

/**
 * Cada operación, hasta confirmarla con teclado y dejar retenido su 2xx.
 *
 * Con `traeContactos` hay un acuerdo vigente y los contactos llegan después, por encima del chat.
 */
const OPERACIONES = {
  contratar: {
    resultado: ACCIONES.aceptar.resultado,
    traeContactos: true,
    preparar: ofertaConChat,
    retener: (pagina: Page, id: number) => confirmarYRetener(pagina, id, 'aceptar'),
  },
  'rechazar la oferta': {
    resultado: ACCIONES.rechazar.resultado,
    traeContactos: false,
    preparar: ofertaConChat,
    retener: (pagina: Page, id: number) => confirmarYRetener(pagina, id, 'rechazar'),
  },
  'proponer un cambio': {
    resultado: CAMBIOS.proponer.resultado,
    traeContactos: true,
    preparar: (contexto: BrowserContext, servicio: ServicioE2E) =>
      contratadaPara(contexto, servicio, 'proponer'),
    retener: (pagina: Page, id: number) => confirmarCambioYRetener(pagina, id, 'proponer'),
  },
  'aceptar un cambio': {
    resultado: CAMBIOS.aceptar.resultado,
    traeContactos: true,
    preparar: (contexto: BrowserContext, servicio: ServicioE2E) =>
      contratadaPara(contexto, servicio, 'aceptar'),
    retener: (pagina: Page, id: number) => confirmarCambioYRetener(pagina, id, 'aceptar'),
  },
  'rechazar un cambio': {
    resultado: CAMBIOS.rechazar.resultado,
    traeContactos: true,
    preparar: (contexto: BrowserContext, servicio: ServicioE2E) =>
      contratadaPara(contexto, servicio, 'rechazar'),
    retener: (pagina: Page, id: number) => confirmarCambioYRetener(pagina, id, 'rechazar'),
  },
  'retirar un cambio': {
    resultado: CAMBIOS.retirar.resultado,
    traeContactos: true,
    preparar: (contexto: BrowserContext, servicio: ServicioE2E) =>
      contratadaPara(contexto, servicio, 'retirar'),
    retener: (pagina: Page, id: number) => confirmarCambioYRetener(pagina, id, 'retirar'),
  },
} as const;

type Cuadro = { arriba: number; abajo: number };
/** Un pedido de desplazamiento: en qué cuadro fue y dónde estaba el campo antes y después. */
type Pedido = { cuadro: number; antes: number; despues: number };
type Vigia = { cuadros: Cuadro[]; pedidos: Pedido[] };

/**
 * Anota dónde queda el campo en cada cuadro que se pinta y cada vez que la página pide desplazarse.
 *
 * Mide desde un `ResizeObserver` creado después que los de la aplicación: es lo último que corre
 * antes de pintar. Así también se ve un salto que dure un solo cuadro.
 */
async function vigilar(campo: Locator) {
  await campo.evaluate((nodo) => {
    const vigia: Vigia = { cuadros: [], pedidos: [] };
    Object.assign(window, { vigia });
    let cuadro = 0;
    const anotar = (desplazar: () => void) => {
      const antes = nodo.getBoundingClientRect().top;
      desplazar();
      vigia.pedidos.push({ cuadro, antes, despues: nodo.getBoundingClientRect().top });
    };
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function (opciones) {
      anotar(() => original.call(this, opciones));
    };
    for (const nombre of ['scrollTo', 'scrollBy', 'scroll'] as const) {
      window[nombre] = () => anotar(() => {});
    }
    const antesDePintar = new ResizeObserver(() => {
      // Mientras se comprueba la sesión está oculto: no hay nada que se vea moverse.
      if (getComputedStyle(nodo).visibility === 'hidden') return;
      const { top, bottom } = nodo.getBoundingClientRect();
      vigia.cuadros.push({ arriba: top, abajo: bottom });
    });
    const cadaCuadro = () => {
      cuadro += 1;
      antesDePintar.unobserve(document.body);
      antesDePintar.observe(document.body);
      requestAnimationFrame(cadaCuadro);
    };
    cadaCuadro();
  });
}

const leerVigia = (pagina: Page) =>
  pagina.evaluate(() => (window as unknown as { vigia: Vigia }).vigia);

/** Los cuadros pintados en los que el campo no se vio entero. `tapa` es lo que ocupa un aviso abajo. */
async function cuadrosFueraDeLaVista(pagina: Page, tapa = 0): Promise<Cuadro[]> {
  const { cuadros } = await leerVigia(pagina);
  expect(cuadros.length, 'no se midió ningún cuadro').toBeGreaterThan(0);
  const alto = (pagina.viewportSize()?.height ?? 0) - tapa;
  return cuadros.filter(({ arriba, abajo }) => arriba < -1 || abajo > alto + 1);
}

/**
 * Los pedidos que movieron el campo. Falla si hubo idas y vueltas: más de uno en el mismo cuadro,
 * aunque el último lo deje bien y no llegue a verse, o uno que deshace lo que hizo otro.
 */
async function movimientosSinVolver(pagina: Page): Promise<Pedido[]> {
  const { pedidos } = await leerVigia(pagina);
  const movimientos = pedidos.filter(({ antes, despues }) => Math.abs(despues - antes) >= 1);
  const cuadros = movimientos.map(({ cuadro }) => cuadro);
  const sentidos = movimientos.map(({ antes, despues }) => Math.sign(despues - antes));
  const detalle = JSON.stringify(movimientos);
  expect(new Set(cuadros).size, `se movió más de una vez en un cuadro: ${detalle}`).toBe(
    cuadros.length
  );
  expect(new Set(sentidos).size, `fue y volvió: ${detalle}`).toBeLessThanOrEqual(1);
  return movimientos;
}

/** Dónde está el campo una vez pintado: lo que se mida entre dos cuadros no llegó a verse. */
async function posicion(campo: Locator) {
  await campo.evaluate(
    () => new Promise((listo) => requestAnimationFrame(() => requestAnimationFrame(listo)))
  );
  const caja = await campo.boundingBox();
  if (caja === null) throw new Error('El campo no se está pintando');
  return { arriba: caja.y, abajo: caja.y + caja.height };
}

/** `tapa` es lo que ocupa un aviso abajo. No corta la prueba: si se fue de la vista, interesa saber también dónde queda después. */
async function esperarEntero(campo: Locator, cuando: string, tapa = 0) {
  const { arriba, abajo } = await posicion(campo);
  const alto = (campo.page().viewportSize()?.height ?? 0) - tapa;
  test.info().annotations.push({ type: cuando, description: `y=${Math.round(arriba)}` });
  expect
    .soft(arriba, `${cuando}, el campo quedó por encima de la ventana`)
    .toBeGreaterThanOrEqual(-1);
  expect
    .soft(abajo, `${cuando}, el campo quedó por debajo de ${tapa > 0 ? 'el aviso' : 'la ventana'}`)
    .toBeLessThanOrEqual(alto + 1);
}

/** Espera a que pase medio segundo sin ninguna consulta en curso. */
async function esperarConsultas(pagina: Page, accion: () => void) {
  const enCurso = new Set<unknown>();
  let ultima = Date.now();
  pagina.on('request', (pedido) => {
    enCurso.add(pedido);
    ultima = Date.now();
  });
  for (const fin of ['requestfinished', 'requestfailed'] as const) {
    pagina.on(fin as 'requestfinished', (pedido) => {
      enCurso.delete(pedido);
      ultima = Date.now();
    });
  }
  accion();
  await expect.poll(() => enCurso.size === 0 && Date.now() - ultima > 500).toBe(true);
}

const campoDeMensaje = (pagina: Page) =>
  pagina.getByRole('textbox', { name: 'Mensaje', exact: true });

/** Escribe un borrador y deja seleccionada solo su última palabra. */
async function escribirYSeleccionar(pagina: Page) {
  const mensaje = campoDeMensaje(pagina);
  await mensaje.click();
  await pagina.keyboard.type(BORRADOR);
  await pagina.keyboard.press('ControlOrMeta+Shift+ArrowLeft');
  return mensaje;
}

/** La persona se desplaza con la rueda hasta dejar el campo entero contra el borde de abajo. */
async function acercarAlBorde(mensaje: Locator, tapa = 0) {
  const pagina = mensaje.page();
  const { width, height } = pagina.viewportSize() ?? TELEFONO;
  const borde = height - tapa;
  const { abajo } = await posicion(mensaje);
  await pagina.mouse.move(width / 2, 20);
  await pagina.mouse.wheel(0, Math.round(abajo - borde + 4));
  await expect.poll(async () => borde - (await posicion(mensaje)).abajo).toBeLessThanOrEqual(5);
}

async function esperarLoEscrito(mensaje: Locator) {
  await expect(mensaje).toBeFocused();
  await expect(mensaje).toHaveValue(BORRADOR);
  const seleccion = await mensaje.evaluate((nodo: HTMLTextAreaElement) =>
    nodo.value.slice(nodo.selectionStart, nodo.selectionEnd)
  );
  expect(seleccion).toBe('llave');
}

async function seguirEscribiendo(pagina: Page) {
  await pagina.keyboard.press('ArrowRight');
  await pagina.keyboard.type(' de la bodega');
  await expect(campoDeMensaje(pagina)).toHaveValue(`${BORRADOR} de la bodega`);
}

test.describe('El campo donde se escribe no se va de la vista (#161)', () => {
  let servicio: ServicioE2E;

  test.beforeAll(async () => {
    servicio = await crearPrestadorApi('a-la-vista');
  });

  /** Confirma, vuelve a entrar con la misma cuenta y deja un borrador en el chat. */
  async function escribirTrasVolverAEntrar(
    pagina: Page,
    contexto: BrowserContext,
    operacion: keyof typeof OPERACIONES
  ) {
    const { preparar, retener: confirmar } = OPERACIONES[operacion];
    const { cliente, idSolicitud } = await preparar(contexto, servicio);
    const { inicio, soltar } = await confirmar(pagina, idSolicitud);
    await volverAEntrar(pagina, cliente);
    expect(await leerLaSesion(pagina)).not.toBe(inicio);
    const mensaje = await escribirYSeleccionar(pagina);
    await vigilar(mensaje);
    return { mensaje, soltar, cliente };
  }

  for (const tamano of TAMANOS) {
    for (const operacion of Object.keys(OPERACIONES) as (keyof typeof OPERACIONES)[]) {
      // Rechazar la oferta sube el campo y nunca lo saca de la vista: pasa también sin el arreglo.
      const control = operacion === 'rechazar la oferta' ? 'control: ' : '';
      test(`${control}${tamano.width}×${tamano.height}: al ${operacion}, el campo sigue a la vista`, async ({
        page,
        context,
      }) => {
        await page.setViewportSize(tamano);
        const contactos = await retener(page, '**/contactos', 'GET');
        const { mensaje, soltar } = await escribirTrasVolverAEntrar(page, context, operacion);
        const { traeContactos, resultado } = OPERACIONES[operacion];
        await esperarEntero(mensaje, 'antes');

        soltar();
        await expect(page.getByText(resultado)).toBeAttached();
        await esperarEntero(mensaje, 'al soltar');
        await esperarLoEscrito(mensaje);

        // Según en qué cuadro se cierre la confirmación, el navegador puede dejarlo a la vista por su
        // cuenta. Contra el borde, los contactos lo sacan siempre.
        if (traeContactos) await acercarAlBorde(mensaje);
        await esperarConsultas(page, contactos.soltar);
        await esperarEntero(mensaje, 'al terminar las consultas');
        await esperarLoEscrito(mensaje);
        expect(await cuadrosFueraDeLaVista(page), 'se pintó fuera de la ventana').toEqual([]);

        await seguirEscribiendo(page);
        await esperarEntero(mensaje, 'al seguir escribiendo');
        await expect(page.getByText(/Tardamos demasiado/)).toHaveCount(0);
      });
    }
  }

  for (const tamano of TAMANOS) {
    // Con 1024 de alto el campo baja y sigue entrando: pasa también sin el arreglo.
    const control = tamano.height === 1024 ? 'control: ' : '';
    test(`${control}${tamano.width}×${tamano.height}: si el acuerdo llega con el detalle tapado, el campo recupera el foco a la vista`, async ({
      page,
      context,
    }) => {
      await page.setViewportSize(tamano);
      const { mensaje, soltar } = await escribirTrasVolverAEntrar(page, context, 'contratar');
      await esperarEntero(mensaje, 'antes');
      const sesion = await retener(page, '**/api/auth/sesion', 'GET');
      await recuperarFoco(page);
      await sesion.llego;
      await expect(page.getByText('Comprobando tu sesión…')).toBeVisible();
      await expect(page.locator('body')).toBeFocused();

      await esperarConsultas(page, soltar);
      await expect(page.locator('#titulo-acuerdo')).toBeAttached();
      expect((await leerVigia(page)).pedidos, 'tapado no se desplaza').toEqual([]);

      sesion.soltar();
      await expect(mensaje).toBeFocused();
      await esperarEntero(mensaje, 'al destaparse');
      expect(await cuadrosFueraDeLaVista(page), 'se pintó fuera de la ventana').toEqual([]);
      await esperarLoEscrito(mensaje);
      await seguirEscribiendo(page);
    });
  }

  test('con un aviso fijo abajo que reserva su alto, el campo queda por encima y sin ir y venir', async ({
    page,
    context,
  }) => {
    const RESERVA = 128;
    await page.setViewportSize(TELEFONO);
    const contactos = await retener(page, '**/contactos', 'GET');
    const { mensaje, soltar } = await escribirTrasVolverAEntrar(page, context, 'contratar');
    // Lo mismo que hace el aviso de versión nueva: reserva su alto y acomoda lo que tenga el foco.
    await page.evaluate((reserva) => {
      const aviso = document.createElement('div');
      aviso.style.cssText = `position: sticky; bottom: 0; z-index: 30; height: ${reserva - 8}px`;
      document.body.append(aviso);
      document.documentElement.style.scrollPaddingBottom = `${reserva}px`;
      const acomodar = () => {
        const activo = document.activeElement;
        if (!(activo instanceof HTMLElement) || activo === document.body) return;
        const { top, bottom } = activo.getBoundingClientRect();
        const limite = aviso.getBoundingClientRect().top - 8;
        if (top < window.innerHeight && bottom > limite)
          activo.scrollIntoView({ block: 'nearest' });
      };
      acomodar();
      new ResizeObserver(acomodar).observe(document.body);
    }, RESERVA);
    await esperarEntero(mensaje, 'antes', RESERVA);

    soltar();
    await expect(page.getByText(ACCIONES.aceptar.resultado)).toBeAttached();
    await esperarEntero(mensaje, 'al soltar', RESERVA);
    await acercarAlBorde(mensaje, RESERVA);
    await esperarConsultas(page, contactos.soltar);
    await esperarEntero(mensaje, 'al terminar las consultas', RESERVA);
    // Lo justo: queda pegado al aviso.
    expect((await posicion(mensaje)).abajo).toBeGreaterThan(TELEFONO.height - RESERVA - 2);
    expect(await cuadrosFueraDeLaVista(page, RESERVA), 'el aviso tapó el campo').toEqual([]);
    expect((await movimientosSinVolver(page)).length).toBeGreaterThan(0);
    await esperarLoEscrito(mensaje);
  });

  for (const tamano of [TELEFONO, ESCRITORIO]) {
    test.describe(`Controles a ${tamano.width}×${tamano.height}`, () => {
      test.beforeEach(({ page }) => page.setViewportSize(tamano));

      /** Suelta el 2xx y espera a que todo termine: la página no pidió desplazarse ni una vez. */
      async function esperarSinDesplazar(pagina: Page, soltar: () => void) {
        await esperarConsultas(pagina, soltar);
        expect((await leerVigia(pagina)).pedidos, 'la página pidió desplazarse').toEqual([]);
      }

      test('si la persona ya pasó a otro control, la página no se mueve', async ({
        page,
        context,
      }) => {
        const { soltar } = await escribirTrasVolverAEntrar(page, context, 'contratar');
        await page.keyboard.press('Tab');
        const enviar = page.getByRole('button', { name: 'Enviar', exact: true });
        await expect(enviar).toBeFocused();
        await esperarSinDesplazar(page, soltar);
        await expect(page.getByText(ACCIONES.aceptar.resultado)).toBeAttached();
        await expect(enviar).toBeFocused();
      });

      test('si la persona se desplazó lejos del campo, la página no se mueve', async ({
        page,
        context,
      }) => {
        const { mensaje, soltar } = await escribirTrasVolverAEntrar(page, context, 'contratar');
        await page.mouse.move(tamano.width / 2, 20);
        // Hacia donde la página da para perderlo de vista.
        await page.mouse.wheel(0, tamano === TELEFONO ? 5_000 : -5_000);
        await expect(mensaje).not.toBeInViewport();
        await expect(mensaje).toBeFocused();
        await esperarSinDesplazar(page, soltar);
        await expect(page.getByText(ACCIONES.aceptar.resultado)).toBeAttached();
        await expect(mensaje).not.toBeInViewport();
        await expect(mensaje).toBeFocused();
      });

      test('en la misma sesión, el foco sigue yendo a «Acuerdo»', async ({ page, context }) => {
        const { idSolicitud } = await ofertaConChat(context, servicio);
        const { soltar } = await confirmarYRetener(page, idSolicitud, 'aceptar');
        await vigilar(campoDeMensaje(page));
        await esperarSinDesplazar(page, soltar);
        const acuerdo = page.locator('#titulo-acuerdo');
        await expect(acuerdo).toBeFocused();
        await expect(acuerdo).toBeInViewport();
      });

      test('si entró otra cuenta, el resultado de la anterior no desplaza la página', async ({
        page,
        context,
      }) => {
        const { soltar } = await escribirTrasVolverAEntrar(page, context, 'contratar');
        await iniciarSesion(page.context().request, servicio);
        await leerLaSesion(page);
        await expect(campoDeMensaje(page)).toHaveValue('');
        await esperarSinDesplazar(page, soltar);
        await expect(page.locator('body')).toBeFocused();
      });

      test('si ya se está escribiendo en otra solicitud, el resultado de la anterior no la mueve', async ({
        page,
        context,
      }) => {
        const primera = await ofertaConChat(context, servicio);
        const segunda = await ofertaConChat(context, servicio, primera.cliente);
        const { soltar } = await confirmarYRetener(page, primera.idSolicitud, 'aceptar');
        await page.getByRole('link', { name: 'Volver a mis solicitudes' }).click();
        await page.locator(`a[href="/solicitudes/${segunda.idSolicitud}"]`).first().click();
        const mensaje = await escribirYSeleccionar(page);
        await vigilar(mensaje);
        const antes = await posicion(mensaje);
        await esperarSinDesplazar(page, soltar);
        expect(await posicion(mensaje)).toEqual(antes);
        await esperarLoEscrito(mensaje);
      });
    });
  }
});
