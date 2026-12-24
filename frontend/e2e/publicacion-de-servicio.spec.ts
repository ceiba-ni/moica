import { expect, test, type Locator } from '@playwright/test';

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
  await page.getByRole('button', { name: 'Administrar servicio' }).click();
  await expect(page.getByRole('heading', { name: 'Fotografía de bodas' })).toBeVisible();
  await expect(page.getByLabel('Categoría secundaria (opcional)')).toHaveValue(/\d+/);
});

test('con teclado, el foco sigue los pasos y un catálogo caído se recupera', async ({ page }) => {
  const prestador = await crearPrestadorApi('teclado', false);
  await iniciarSesionEnPagina(page, prestador);
  let caido = true;
  await page.route('**/api/catalogos/categorias', (ruta) =>
    caido ? ruta.fulfill({ status: 503, body: '' }) : ruta.continue()
  );
  const titulo = (name: string) => page.getByRole('heading', { level: 2, name });
  // Tab hasta el control, sin enfocarlo desde la prueba: así se comprueba que no se sale.
  async function tabularHasta(destino: Locator) {
    for (let i = 0; i < 12; i += 1) {
      await page.keyboard.press('Tab');
      if (await destino.evaluate((nodo) => nodo === document.activeElement)) {
        return;
      }
    }
    await expect(destino).toBeFocused();
  }

  await page.goto('/prestador/servicios/nuevo');
  const reintentar = page.getByRole('button', { name: 'Reintentar' });
  await expect(reintentar).toBeVisible({ timeout: 20_000 });
  await expect(page.getByLabel('Categoría', { exact: true })).toBeDisabled();
  await page.getByLabel('Título del servicio').fill('Clases de guitarra');
  caido = false;
  await reintentar.focus();
  await page.keyboard.press('Enter');
  const categoria = page.getByLabel('Categoría', { exact: true });
  await expect(categoria).toBeFocused();
  await expect(page.getByLabel('Título del servicio')).toHaveValue('Clases de guitarra');
  await categoria.selectOption({ label: 'Educación' });
  await page.getByLabel('Subcategoría').selectOption({ label: 'Arte, música y deportes' });
  const siguiente = page.getByRole('button', { name: 'Siguiente' });
  await tabularHasta(siguiente);
  await page.keyboard.press('Enter');

  await expect(titulo('Detalles')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Descripción')).toBeFocused();
  await page.keyboard.type('Clases a domicilio.');
  await tabularHasta(siguiente);
  await page.keyboard.press('Enter');

  await expect(titulo('Precio')).toBeFocused();
  await tabularHasta(page.getByRole('radio', { name: /Precio fijo/ }));
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('radio', { name: /A convenir/ })).toBeChecked();
  await tabularHasta(siguiente);
  await page.keyboard.press('Enter');

  await expect(titulo('Revisión y confirmación')).toBeFocused();
  await tabularHasta(page.getByRole('button', { name: 'Publicar servicio' }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status').filter({ hasText: 'inactivo' })).toBeFocused();
  await tabularHasta(page.getByRole('button', { name: 'Administrar servicio' }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Clases de guitarra' })).toBeVisible();
});
