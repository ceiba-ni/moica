import { expect, test, type Page } from '@playwright/test';

import { crearCuentaApi, iniciarSesionEnPagina } from './support';

const titulo = (page: Page) => page.getByRole('heading', { level: 1, name: 'Seguridad en Moica' });

const enlaceDelPie = (page: Page) =>
  page
    .getByRole('navigation', { name: 'Enlaces institucionales' })
    .getByRole('link', { name: 'Seguridad', exact: true });

test('Seguridad en Moica sin sesión: pie, recarga, historial, teclado y ajustes protegidos', async ({
  page,
}) => {
  await page.goto('/');
  await enlaceDelPie(page).click();
  await expect(page).toHaveURL(/\/seguridad-en-moica$/);
  await expect(titulo(page)).toBeVisible();
  await page.reload();
  await expect(titulo(page)).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await page.goForward();
  await expect(titulo(page)).toBeVisible();

  // Con teclado: el primer salto interno recibe foco visible y lleva a su apartado.
  const salto = page.getByRole('link', { name: 'Si algo sale mal' });
  await page.getByRole('link', { name: 'Antes y después de contratar' }).focus();
  await page.keyboard.press('Tab');
  await expect(salto).toBeFocused();
  await expect(salto).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#si-algo-sale-mal$/);

  await page.getByRole('link', { name: 'Ajustar la seguridad de mi cuenta' }).click();
  await expect(page).toHaveURL(/\/iniciar-sesion/);
  await page.goto('/seguridad');
  await expect(page).toHaveURL(/\/iniciar-sesion/);
});

test('Seguridad en Moica en teléfono: acordeón «Ayuda» y 320 px sin desborde', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/');

  const ayuda = page.locator('summary', { hasText: 'Ayuda' });
  await ayuda.click();
  await expect(enlaceDelPie(page)).toBeHidden();
  await ayuda.click();
  await enlaceDelPie(page).click();
  await expect(titulo(page)).toBeVisible();

  const desborde = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  expect(desborde).toBe(0);
});

test('Seguridad en Moica con sesión: la guía y los ajustes siguen siendo pantallas distintas', async ({
  page,
}) => {
  const cuenta = await crearCuentaApi('seguridad-publica');
  await iniciarSesionEnPagina(page, cuenta);

  await page.goto('/seguridad-en-moica');
  await expect(titulo(page)).toBeVisible();
  await page.getByRole('link', { name: 'Ajustar la seguridad de mi cuenta' }).click();
  await expect(page).toHaveURL(/\/seguridad$/);
  await expect(page.getByRole('heading', { name: 'Seguridad de tu cuenta' })).toBeVisible();
  await page.goBack();
  await expect(titulo(page)).toBeVisible();
});
