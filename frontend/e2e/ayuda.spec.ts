import { expect, test } from '@playwright/test';

test('Cómo funciona y Centro de ayuda: navegación, recarga, regreso y teclado', async ({
  page,
}) => {
  // Desde el pie de la portada, sin sesión.
  await page.goto('/');
  const pie = page.getByRole('navigation', { name: 'Enlaces institucionales' });
  await pie.getByRole('link', { name: 'Cómo funciona' }).click();
  await expect(page).toHaveURL(/\/como-funciona$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Cómo funciona Moica' })).toBeVisible();

  // Recarga directa: el servidor debe entregar la aplicación y no un 404.
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Cómo funciona Moica' })).toBeVisible();

  // Enlace de la propia página hacia la otra y regreso con el historial.
  await page.getByRole('link', { name: 'Visita el Centro de ayuda' }).click();
  await expect(page).toHaveURL(/\/centro-de-ayuda$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Centro de ayuda' })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/como-funciona$/);
  await page.goForward();
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Centro de ayuda' })).toBeVisible();

  // Un desplegable se abre y se cierra con el teclado y anuncia su estado.
  const pregunta = page.getByText('¿Cuándo puedo calificar?');
  const detalle = page.locator('details', { has: pregunta });
  await pregunta.focus();
  await expect(page.locator(':focus-visible')).toBeVisible();
  await expect(detalle).not.toHaveAttribute('open', '');
  await page.keyboard.press('Enter');
  await expect(detalle).toHaveAttribute('open', '');
  await expect(detalle.getByRole('link', { name: 'Mis solicitudes' })).toBeVisible();
  await page.keyboard.press('Space');
  await expect(detalle).not.toHaveAttribute('open', '');

  // El enlace de la respuesta lleva a una pantalla protegida: sin sesión, al acceso.
  await pregunta.click();
  await detalle.getByRole('link', { name: 'Mis solicitudes' }).click();
  await expect(page).toHaveURL(/\/iniciar-sesion/);
});

test('el Centro de ayuda no publica un contacto que no está confirmado', async ({ page }) => {
  await page.goto('/centro-de-ayuda');
  await expect(page.getByRole('heading', { level: 1, name: 'Centro de ayuda' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Escribir un correo' })).toHaveCount(0);
  await expect(page.locator('a[href^="mailto:"]')).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText('soporte@moica.ni');
});
