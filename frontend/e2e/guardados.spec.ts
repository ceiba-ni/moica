import { expect, test, type Page } from '@playwright/test';

import {
  crearCuentaApi,
  crearPrestadorApi,
  iniciarSesionEnPagina,
  type CuentaE2E,
} from './support';

test('dos pestañas: la que quedó con la cuenta anterior no lee ni cambia la nueva', async ({
  browser,
  page,
}) => {
  const ana = await crearCuentaApi('guardados-ana');
  const bruno = await crearCuentaApi('guardados-bruno');
  const prestador = await crearPrestadorApi('guardados');
  const servicio = `/explorar/servicios/${prestador.idServicio}`;
  const perfil = `/explorar/prestadores/${prestador.idUsuario}`;
  const quitarServicio = { name: `Quitar ${prestador.nombreServicio} de guardados` };

  // Bruno ya tiene ambos, desde su propio navegador: un DELETE ajeno se notaría.
  const aparte = await browser.newContext();
  const deBruno = await aparte.newPage();
  await iniciarSesionEnPagina(deBruno, bruno);
  await deBruno.goto(servicio);
  await deBruno.getByRole('button', { name: 'Guardar servicio' }).click();
  await expect(deBruno.getByRole('button', { name: 'Quitar de guardados' })).toBeVisible();
  await deBruno.goto(perfil);
  await deBruno.getByRole('button', { name: 'Guardar prestador' }).click();
  await expect(deBruno.getByRole('button', { name: 'Quitar de guardados' })).toBeVisible();

  await iniciarSesionEnPagina(page, ana);
  await page.goto(servicio);
  await page.getByRole('button', { name: 'Guardar servicio' }).click();
  await expect(page.getByRole('button', { name: 'Quitar de guardados' })).toBeVisible();
  await page.goto(perfil);
  await page.getByRole('button', { name: 'Guardar prestador' }).click();
  await expect(page.getByRole('button', { name: 'Quitar de guardados' })).toBeVisible();
  await page.getByRole('link', { name: 'Ver Guardados' }).click();
  await expect(page.getByRole('link', { name: prestador.nombreServicio })).toBeVisible();

  // Ana quita el prestador y queda el aviso, que no debe pasar a Bruno.
  await page.getByRole('tab', { name: 'Prestadores' }).click();
  await page.getByRole('button', { name: /^Quitar .* de guardados$/ }).click();
  await expect(page.getByText(/^Quitaste /)).toBeVisible();
  await page.getByRole('tab', { name: 'Servicios' }).click();
  await page.getByRole('tab', { name: 'Prestadores' }).click();

  // La cookie es de todo el navegador. La primera pestaña no recibe ningún evento de foco y su
  // sesión tiene menos de 60 s: sigue creyendo que es Ana cuando se pulsa.
  const otraPestana = await page.context().newPage();
  const entrar = async (cuenta: CuentaE2E) => iniciarSesionEnPagina(otraPestana, cuenta);
  await entrar(bruno);
  await page.getByRole('tab', { name: 'Servicios' }).click();
  const rechazo = page.waitForResponse((r) => r.request().method() === 'DELETE');
  await page.getByRole('button', quitarServicio).click();
  expect((await rechazo).status()).toBe(409);

  // Se reconcilia con Bruno, que conserva lo suyo; nada de Ana queda a la vista.
  await page.getByRole('tab', { name: 'Prestadores' }).click();
  await expect(page.getByRole('link', { name: prestador.nombre })).toBeVisible();
  await expect(page.getByText(/^Quitaste /)).toBeHidden();

  // Ana vuelve y conserva su selección intacta.
  await entrar(ana);
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page.getByText(/Todavía no guardaste prestadores/)).toBeVisible();
  await page.getByRole('tab', { name: 'Servicios' }).click();
  await expect(page.getByRole('link', { name: prestador.nombreServicio })).toBeVisible();

  // Respuesta en vuelo: el servidor responde a Ana y la respuesta llega cuando ya entró Bruno.
  let soltar = () => {};
  const retenida = new Promise<void>((resolver) => (soltar = resolver));
  let pedida = () => {};
  const enVuelo = new Promise<void>((resolver) => (pedida = resolver));
  await page.route(
    '**/api/guardados',
    async (ruta) => {
      const respuesta = await ruta.fetch();
      pedida();
      await retenida;
      await ruta.fulfill({ response: respuesta }).catch(() => undefined);
    },
    { times: 1 }
  );
  await page.getByRole('link', { name: prestador.nombreServicio }).click();
  await enVuelo;
  await entrar(bruno);
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  soltar();

  // Volver atrás tampoco recupera la lista de la cuenta anterior.
  await page.goBack();
  await page.getByRole('tab', { name: 'Prestadores' }).click();
  await expect(page.getByRole('link', { name: prestador.nombre })).toBeVisible();

  await aparte.close();
});

const SESION = '**/api/auth/sesion';

/** Retiene la próxima consulta de sesión de una pestaña hasta que se decida qué pasa con ella. */
async function retenerSesion(page: Page, final: 'fallar' | 'responder') {
  let soltar = () => {};
  const puerta = new Promise<void>((resolver) => (soltar = resolver));
  let pedida = () => {};
  const enVuelo = new Promise<void>((resolver) => (pedida = resolver));
  let terminar = () => {};
  const terminada = new Promise<void>((resolver) => (terminar = resolver));
  await page.route(
    SESION,
    async (ruta) => {
      // La respuesta se obtiene ya, con la cookie de este instante, y se entrega tarde.
      const respuesta = final === 'responder' ? await ruta.fetch() : null;
      pedida();
      await puerta;
      await (respuesta ? ruta.fulfill({ response: respuesta }) : ruta.abort()).catch(
        () => undefined
      );
      terminar();
    },
    { times: 1 }
  );
  return { enVuelo, soltar: () => (soltar(), terminada) };
}

const recuperarFoco = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event('focus')));

test('sin identidad confirmada no se ve ni se puede tocar nada privado de Ana', async ({
  page,
}) => {
  const ana = await crearCuentaApi('privacidad-ana');
  const bruno = await crearCuentaApi('privacidad-bruno');
  const prestador = await crearPrestadorApi('privacidad');
  const servicio = `/explorar/servicios/${prestador.idServicio}`;
  const perfil = `/explorar/prestadores/${prestador.idUsuario}`;
  const deAna = page.getByRole('link', { name: prestador.nombreServicio });
  const quitar = page.getByRole('button', { name: /^Quitar/ });
  const guardado = page.getByText('Guardado en tu cuenta.');
  const falloDeSesion = page.getByText(/No pudimos comprobar tu sesión/);

  await iniciarSesionEnPagina(page, ana);
  for (const [pantalla, boton] of [
    [servicio, 'Guardar servicio'],
    [perfil, 'Guardar prestador'],
  ] as const) {
    await page.goto(pantalla);
    await page.getByRole('button', { name: boton }).click();
    await expect(guardado).toBeVisible();
  }
  const otra = await page.context().newPage();

  // Lista: Bruno entra en otra pestaña y la comprobación de Ana queda pendiente y luego falla.
  await page.goto('/guardados');
  await expect(deAna).toBeVisible();
  await iniciarSesionEnPagina(otra, bruno);
  const primera = await retenerSesion(page, 'fallar');
  await recuperarFoco(page);
  await primera.enVuelo;
  await expect(deAna).toHaveCount(0);
  await expect(quitar).toHaveCount(0);
  await expect(page.getByRole('tab')).toHaveCount(0);
  await primera.soltar();
  await expect(falloDeSesion).toBeVisible();
  await expect(deAna).toHaveCount(0);
  await expect(quitar).toHaveCount(0);
  await expect(page).toHaveURL(/\/guardados/);
  await page.getByRole('button', { name: 'Reintentar' }).click();
  await expect(page.getByText(/Todavía no guardaste servicios/)).toBeVisible();

  // Detalle y perfil: el estado guardado de Ana tampoco se ve mientras no se confirme.
  for (const pantalla of [servicio, perfil]) {
    await iniciarSesionEnPagina(otra, ana);
    await page.goto(pantalla);
    await expect(guardado).toBeVisible();
    await iniciarSesionEnPagina(otra, bruno);
    const consulta = await retenerSesion(page, 'fallar');
    await recuperarFoco(page);
    await consulta.enVuelo;
    await expect(guardado).toHaveCount(0);
    await expect(quitar).toHaveCount(0);
    await consulta.soltar();
    await expect(falloDeSesion).toBeVisible();
    await expect(guardado).toHaveCount(0);
    await expect(quitar).toHaveCount(0);
    await page.getByRole('button', { name: 'Reintentar' }).click();
    await expect(page.getByRole('button', { name: /^Guardar (servicio|prestador)/ })).toBeVisible();
  }

  // Restauración desde BFCache, simulada con su evento: Playwright no la puede forzar.
  await iniciarSesionEnPagina(otra, ana);
  await page.goto('/guardados');
  await expect(deAna).toBeVisible();
  await iniciarSesionEnPagina(otra, bruno);
  const restaurada = await retenerSesion(page, 'fallar');
  await page.evaluate(() =>
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))
  );
  await restaurada.enVuelo;
  await expect(deAna).toHaveCount(0);
  await restaurada.soltar();
  await expect(falloDeSesion).toBeVisible();
  await expect(deAna).toHaveCount(0);
});

for (const origen of ['un inicio de sesión en la misma pestaña', 'otra pestaña'] as const) {
  test(`una respuesta de sesión atrasada no deshace la entrada de Bruno por ${origen}`, async ({
    page,
  }) => {
    const ana = await crearCuentaApi('tardia-ana', 'Ana Ficticia');
    const bruno = await crearCuentaApi('tardia-bruno', 'Bruno Ficticio');
    const saludoDeBruno = page.getByText(/Bienvenido de nuevo, Bruno/);
    const saludoDeAna = page.getByText(/Bienvenido de nuevo, Ana/);
    const conCuentaDeAna: string[] = [];

    await iniciarSesionEnPagina(page, ana);
    await expect(saludoDeAna).toBeVisible();
    const vieja = await retenerSesion(page, 'responder');
    await recuperarFoco(page);
    await vieja.enVuelo;
    page.on('request', (r) => {
      if (r.headers()['x-moica-cuenta'] === String(ana.idUsuario)) conCuentaDeAna.push(r.method());
    });

    if (origen === 'otra pestaña') {
      await iniciarSesionEnPagina(await page.context().newPage(), bruno);
      await recuperarFoco(page);
    } else {
      // Navegación sin recargar: la consulta vieja sigue en vuelo en esta misma aplicación.
      await page.evaluate(() => {
        window.history.pushState({}, '', '/iniciar-sesion');
        window.dispatchEvent(new PopStateEvent('popstate'));
      });
      await page.getByLabel('Correo electrónico').fill(bruno.correo);
      await page.getByLabel('Contraseña', { exact: true }).fill(bruno.clave);
      await page.getByRole('button', { name: 'Iniciar sesión' }).click();
    }
    await expect(saludoDeBruno).toBeVisible();

    await vieja.soltar();
    await page.waitForTimeout(500);
    await expect(saludoDeBruno).toBeVisible();
    await expect(saludoDeAna).toHaveCount(0);
    expect(conCuentaDeAna).toEqual([]);
  });
}
