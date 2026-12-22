import { expect, test } from '@playwright/test';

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
