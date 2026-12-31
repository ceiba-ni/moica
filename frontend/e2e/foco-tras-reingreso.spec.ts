import AxeBuilder from '@axe-core/playwright';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';

import {
  ACCIONES,
  CAMBIOS,
  confirmarCambioYRetener,
  confirmarYRetener,
  contratadaPara,
  crearPrestadorApi,
  leerLaSesion,
  ofertaConChat,
  recuperarFoco,
  retener,
  volverAEntrar,
  type CuentaE2E,
  type ServicioE2E,
  type SesionLeida,
} from './support';

/** Otra pestaña del mismo navegador, lista para cerrar sesión y volver a entrar por su interfaz. */
async function otraPestana(contexto: BrowserContext, cliente: CuentaE2E) {
  const otra = await contexto.newPage();
  await otra.goto('/para-empresas');
  const cuenta = otra.getByRole('button', { name: /^Hola,/ });
  await expect(cuenta).toBeVisible();
  return {
    async salir() {
      await cuenta.click();
      await otra.getByRole('button', { name: 'Cerrar sesión' }).click();
      await otra.waitForURL('**/iniciar-sesion*');
    },
    async entrar() {
      await otra.getByLabel('Correo electrónico').fill(cliente.correo);
      await otra.getByLabel('Contraseña', { exact: true }).fill(cliente.clave);
      await otra.getByRole('button', { name: 'Iniciar sesión' }).click();
      await otra.waitForURL((url) => url.pathname !== '/iniciar-sesion');
    },
  };
}

/**
 * Retiene todo lo que el servidor conteste sobre la sesión de esta pestaña.
 *
 * `retener` avisa solo de la primera consulta; acá importa qué trae cada una: `sinNadie`, que ya
 * hay un 401 retenido, y `conOtraEntrada`, que ya hay una sesión distinta de `anterior`.
 */
async function retenerLaSesion(pagina: Page, anterior: number) {
  let soltar = () => {};
  const permiso = new Promise<void>((listo) => (soltar = listo));
  let avisarSinNadie = () => {};
  const sinNadie = new Promise<void>((listo) => (avisarSinNadie = listo));
  let avisarOtraEntrada = () => {};
  const conOtraEntrada = new Promise<void>((listo) => (avisarOtraEntrada = listo));
  await pagina.route('**/api/auth/sesion', async (ruta) => {
    if (ruta.request().method() !== 'GET') return ruta.fallback();
    const respuesta = await ruta.fetch();
    if (respuesta.status() === 401) {
      avisarSinNadie();
    } else {
      const { sesion } = (await respuesta.json()) as SesionLeida;
      if (Date.parse(sesion.fechaInicio) !== anterior) avisarOtraEntrada();
    }
    await permiso;
    await ruta.fulfill({ response: respuesta });
  });
  return { sinNadie, conOtraEntrada, soltar };
}

test.describe('El éxito de una sesión anterior no mueve el foco (#161)', () => {
  let servicio: ServicioE2E;

  test.beforeAll(async () => {
    servicio = await crearPrestadorApi('reingreso');
  });

  const estadoEnElServidor = async (pagina: Page, idSolicitud: number) => {
    const respuesta = await pagina.request.get(`/api/solicitudes/${idSolicitud}`);
    const { estadoActual, oferta } = (await respuesta.json()) as {
      estadoActual: string;
      oferta: { estado: string };
    };
    return { estadoActual, oferta: oferta.estado };
  };

  for (const accion of ['aceptar', 'rechazar'] as const) {
    test(`al ${accion}, si ya se volvió a entrar, el foco y lo escrito siguen en el chat`, async ({
      page,
      context,
    }) => {
      const { resultado, seccion, estado } = ACCIONES[accion];
      const { cliente, idSolicitud } = await ofertaConChat(context, servicio);
      const { inicio, soltar } = await confirmarYRetener(page, idSolicitud, accion);
      await volverAEntrar(page, cliente);
      expect(await leerLaSesion(page)).not.toBe(inicio);

      const mensaje = page.getByRole('textbox', { name: 'Mensaje', exact: true });
      await mensaje.click();
      await page.keyboard.type('Llevo la llave');
      await expect(page.getByText(resultado)).toHaveCount(0);
      soltar();

      await expect(page.getByText(resultado)).toBeVisible();
      await expect(page.getByText(/Tardamos demasiado/)).toHaveCount(0);
      await expect(mensaje).toBeFocused();
      // Lo que se siga escribiendo cae donde se estaba escribiendo.
      await page.keyboard.type(' de la bodega');
      await expect(mensaje).toHaveValue('Llevo la llave de la bodega');
      expect(await estadoEnElServidor(page, idSolicitud)).toEqual(estado);
      const accesibilidad = await new AxeBuilder({ page })
        .include(`section[aria-labelledby="${seccion}"]`)
        .analyze();
      expect(accesibilidad.violations).toEqual([]);
    });
  }

  test('si el éxito llega con el detalle tapado y la sesión es la misma, al destaparse enfoca el acuerdo', async ({
    page,
    context,
  }) => {
    const { idSolicitud } = await ofertaConChat(context, servicio);
    const { soltar } = await confirmarYRetener(page, idSolicitud, 'aceptar');
    const sesion = await retener(page, '**/api/auth/sesion', 'GET');
    await recuperarFoco(page);
    await sesion.llego;
    await expect(page.getByText('Comprobando tu sesión…')).toBeVisible();
    soltar();
    const acuerdo = page.locator('#titulo-acuerdo');
    await expect(acuerdo).toBeAttached();
    await expect(acuerdo).toBeHidden();
    await expect(page.locator('body')).toBeFocused();

    sesion.soltar();
    await expect(acuerdo).toBeFocused();
    await expect(page.getByText(/Tardamos demasiado/)).toHaveCount(0);
  });

  test('con dos pestañas, salir en una lleva la otra a iniciar sesión y el éxito tardío no trae nada', async ({
    page,
    context,
  }) => {
    const { cliente, idSolicitud } = await ofertaConChat(context, servicio);
    const otra = await otraPestana(context, cliente);
    const { soltar } = await confirmarYRetener(page, idSolicitud, 'aceptar');
    await otra.salir();
    // Se entera por el canal, sin recuperar la ventana y antes de que se vuelva a entrar.
    await page.waitForURL('**/iniciar-sesion*');
    await otra.entrar();

    const tardia = page.waitForResponse((r) => r.url().endsWith('/aceptacion'));
    soltar();
    expect((await tardia).status()).toBe(200);
    // Da tiempo a que se pinte algo que no debía.
    await page.waitForTimeout(400);
    await expect(page).toHaveURL(/\/iniciar-sesion/);
    await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Acuerdo' })).toHaveCount(0);
    await expect(page.locator('body')).not.toContainText('C$800');
    await expect(page.locator('body')).toBeFocused();
    expect(await estadoEnElServidor(page, idSolicitud)).toEqual(ACCIONES.aceptar.estado);
  });

  test('con dos pestañas, si la primera recién lee la sesión tras el reingreso, el foco sigue en el chat', async ({
    page,
    context,
  }) => {
    const { cliente, idSolicitud } = await ofertaConChat(context, servicio);
    const otra = await otraPestana(context, cliente);
    const { inicio, soltar } = await confirmarYRetener(page, idSolicitud, 'aceptar');
    const mensaje = page.getByRole('textbox', { name: 'Mensaje', exact: true });
    await mensaje.click();
    await page.keyboard.type('Llevo la llave');

    // Red lenta. Al salir en la otra, esta pregunta y el servidor le contesta 401, que no llega a
    // recibir: al volver a entrar, el segundo aviso cancela esa consulta y lanza otra. Hay que
    // esperar a que esa otra traiga la entrada nueva; si se soltara antes, se entregaría el 401.
    const sesion = await retenerLaSesion(page, inicio);
    await otra.salir();
    await sesion.sinNadie;
    await otra.entrar();
    await sesion.conOtraEntrada;
    await expect(page.getByText('Comprobando tu sesión…')).toBeVisible();
    sesion.soltar();
    await expect(page.getByText('Comprobando tu sesión…')).toHaveCount(0);
    await expect(mensaje).toBeFocused();
    soltar();

    await expect(page.getByText(ACCIONES.aceptar.resultado)).toBeVisible();
    await expect(page.getByText(/Tardamos demasiado/)).toHaveCount(0);
    await expect(mensaje).toBeFocused();
    await expect(mensaje).toHaveValue('Llevo la llave');
    expect(await estadoEnElServidor(page, idSolicitud)).toEqual(ACCIONES.aceptar.estado);
  });
});

test.describe('El éxito tardío de un cambio de acuerdo no mueve el foco (#181)', () => {
  let servicio: ServicioE2E;

  test.beforeAll(async () => {
    servicio = await crearPrestadorApi('reingreso-acuerdo');
  });

  const estadoDelAcuerdo = async (pagina: Page, idSolicitud: number) => {
    const respuesta = await pagina.request.get(`/api/solicitudes/${idSolicitud}`);
    const { acuerdo, ajuste } = (await respuesta.json()) as {
      acuerdo: { numero: number; importe: number };
      ajuste: { estado: string; importe: number } | null;
    };
    return {
      acuerdo: { numero: acuerdo.numero, importe: acuerdo.importe },
      ajuste: ajuste === null ? null : { estado: ajuste.estado, importe: ajuste.importe },
    };
  };

  for (const cambio of ['proponer', 'aceptar', 'rechazar', 'retirar'] as const) {
    test(`al ${cambio} un cambio, si ya se volvió a entrar, el foco y lo escrito siguen en el chat`, async ({
      page,
      context,
    }) => {
      const { resultado, estado } = CAMBIOS[cambio];
      const { cliente, idSolicitud } = await contratadaPara(context, servicio, cambio);
      const { inicio, soltar } = await confirmarCambioYRetener(page, idSolicitud, cambio);
      await volverAEntrar(page, cliente);
      expect(await leerLaSesion(page)).not.toBe(inicio);

      const mensaje = page.getByRole('textbox', { name: 'Mensaje', exact: true });
      await mensaje.click();
      await page.keyboard.type('Llevo la llave');
      await expect(page.getByText(resultado)).toHaveCount(0);
      soltar();

      await expect(page.getByText(resultado)).toBeVisible();
      await expect(page.getByText(/Tardamos demasiado/)).toHaveCount(0);
      await expect(mensaje).toBeFocused();
      await page.keyboard.type(' de la bodega');
      await expect(mensaje).toHaveValue('Llevo la llave de la bodega');
      expect(await estadoDelAcuerdo(page, idSolicitud)).toEqual(estado);
      const accesibilidad = await new AxeBuilder({ page })
        .include('section[aria-labelledby="titulo-acuerdo"]')
        .analyze();
      expect(accesibilidad.violations).toEqual([]);
    });
  }

  test('al aceptar un cambio con el detalle tapado y la misma sesión, al destaparse enfoca «Cambios del acuerdo»', async ({
    page,
    context,
  }) => {
    const { idSolicitud } = await contratadaPara(context, servicio, 'aceptar');
    const { soltar } = await confirmarCambioYRetener(page, idSolicitud, 'aceptar');
    const sesion = await retener(page, '**/api/auth/sesion', 'GET');
    await recuperarFoco(page);
    await sesion.llego;
    await expect(page.getByText('Comprobando tu sesión…')).toBeVisible();
    soltar();

    const cambios = page.locator('[role="group"][aria-label="Cambios del acuerdo"]');
    await expect(cambios).toBeAttached();
    await expect(cambios).toBeHidden();
    await expect(cambios).toContainText('Aceptaste el cambio. El acuerdo es de C$950.');
    await expect(page.locator('body')).toBeFocused();

    sesion.soltar();
    await expect(cambios).toBeFocused();
    await expect(page.getByText(CAMBIOS.aceptar.resultado)).toBeVisible();
    await expect(page.getByText(/Tardamos demasiado/)).toHaveCount(0);
  });

  // Control previo: ya pasaba antes del arreglo porque salir desmonta el detalle.
  test('control: con dos pestañas y un cambio de acuerdo, salir en una desmonta el detalle y el éxito tardío no trae nada', async ({
    page,
    context,
  }) => {
    const { cliente, idSolicitud } = await contratadaPara(context, servicio, 'aceptar');
    const otra = await otraPestana(context, cliente);
    const { soltar } = await confirmarCambioYRetener(page, idSolicitud, 'aceptar');
    await otra.salir();
    await page.waitForURL('**/iniciar-sesion*');
    await otra.entrar();

    const tardia = page.waitForResponse((r) => r.url().endsWith('/ajuste/aceptacion'));
    soltar();
    expect((await tardia).status()).toBe(200);
    await page.waitForTimeout(400);
    await expect(page).toHaveURL(/\/iniciar-sesion/);
    await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Acuerdo' })).toHaveCount(0);
    await expect(page.locator('body')).not.toContainText('C$950');
    await expect(page.locator('body')).not.toContainText('C$750');
    await expect(page.locator('body')).toBeFocused();
    expect(await estadoDelAcuerdo(page, idSolicitud)).toEqual(CAMBIOS.aceptar.estado);
  });

  test('con dos pestañas y un cambio de acuerdo, si la primera recién lee la sesión tras el reingreso, el foco sigue en el chat', async ({
    page,
    context,
  }) => {
    const { cliente, idSolicitud } = await contratadaPara(context, servicio, 'aceptar');
    const otra = await otraPestana(context, cliente);
    const { inicio, soltar } = await confirmarCambioYRetener(page, idSolicitud, 'aceptar');
    const mensaje = page.getByRole('textbox', { name: 'Mensaje', exact: true });
    await mensaje.click();
    await page.keyboard.type('Llevo la llave');

    const sesion = await retenerLaSesion(page, inicio);
    await otra.salir();
    await sesion.sinNadie;
    await otra.entrar();
    await sesion.conOtraEntrada;
    await expect(page.getByText('Comprobando tu sesión…')).toBeVisible();
    sesion.soltar();
    await expect(page.getByText('Comprobando tu sesión…')).toHaveCount(0);
    await expect(mensaje).toBeFocused();
    soltar();

    await expect(page.getByText(CAMBIOS.aceptar.resultado)).toBeVisible();
    await expect(page.getByText(/Tardamos demasiado/)).toHaveCount(0);
    await expect(mensaje).toBeFocused();
    await expect(mensaje).toHaveValue('Llevo la llave');
    expect(await estadoDelAcuerdo(page, idSolicitud)).toEqual(CAMBIOS.aceptar.estado);
  });
});
