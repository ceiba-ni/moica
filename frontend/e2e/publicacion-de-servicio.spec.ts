import { expect, test } from '@playwright/test';

import { crearPrestadorApi, iniciarSesionEnPagina } from './support';

// jsdom no reproduce este fallo: solo un navegador real deja que React cambie el
// botón a `submit` antes de la acción por defecto del clic.
test('publicar espera a la confirmación y guarda la categoría secundaria', async ({ page }) => {
  const prestador = await crearPrestadorApi('publicacion', false);
  await iniciarSesionEnPagina(page, prestador);
  const altas: string[] = [];
  page.on('request', (pedido) => {
    if (pedido.method() === 'POST' && pedido.url().endsWith('/api/prestador/servicios')) {
      altas.push(pedido.url());
    }
  });

  await page.goto('/prestador/servicios/nuevo');
  await page.getByLabel('Título del servicio').fill('Fotografía de bodas');
  await page
    .getByLabel('Categoría', { exact: true })
    .selectOption({ label: 'Diseño y audiovisual' });
  await page.getByLabel('Subcategoría').selectOption({ label: 'Fotografía' });
  await page.getByLabel('Categoría secundaria (opcional)').selectOption({ label: 'Eventos' });
  const siguiente = page.getByRole('button', { name: 'Siguiente' });
  await siguiente.click();
  await page.getByLabel('Descripción').fill('Cobertura de bodas.');
  await siguiente.click();
  await page.getByRole('radio', { name: /A convenir/ }).check();
  await siguiente.click();

  await expect(page.getByRole('heading', { name: 'Revisión y confirmación' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Publicar servicio' })).toBeEnabled();
  await expect(page.getByText('¡Servicio listo para publicarse!')).toBeHidden();
  expect(altas).toHaveLength(0);

  await page.getByRole('button', { name: 'Publicar servicio' }).click();
  await expect(page.getByText('¡Servicio listo para publicarse!')).toBeVisible();
  expect(altas).toHaveLength(1);
  await page.getByRole('button', { name: 'Publicar servicio' }).click();
  await expect(page.getByRole('heading', { name: 'Fotografía de bodas' })).toBeVisible();
  await expect(page.getByLabel('Categoría secundaria (opcional)')).toHaveValue(/\d+/);
});
