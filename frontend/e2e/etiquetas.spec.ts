import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type TestInfo } from '@playwright/test';

import { crearPrestadorApi, iniciarSesionEnPagina } from './support';

/** Sin desborde horizontal en cada ancho y sin violaciones de accesibilidad en esa zona. */
async function revisarEnCadaAncho(zona: Locator, nombre: string, testInfo: TestInfo) {
  const page = zona.page();
  for (const [ancho, alto] of [
    [320, 700],
    [375, 812],
    [768, 1024],
    [1280, 900],
  ] as const) {
    await page.setViewportSize({ width: ancho, height: alto });
    const desborde = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(desborde, `${nombre} se desborda a ${ancho}`).toBeLessThanOrEqual(0);
    await zona.evaluate((nodo) => nodo.scrollIntoView({ block: 'center' }));
    await page.screenshot({
      path: testInfo.outputPath(`${nombre}-${ancho}.png`),
      animations: 'disabled',
    });
  }
  await zona.evaluate((nodo) => nodo.setAttribute('data-revisada', nodo.tagName));
  const resultado = await new AxeBuilder({ page }).include('[data-revisada]').analyze();
  expect(resultado.violations, `violaciones axe en ${nombre}`).toEqual([]);
}

test('una etiqueta se agrega con el teclado y se encuentra al pulsarla y al buscarla', async ({
  page,
}, testInfo) => {
  const prestador = await crearPrestadorApi('etiquetas');
  // Única: así el resultado no depende de lo que publiquen otras pruebas.
  const marca = `Marca ${Date.now().toString(36)}`;
  await iniciarSesionEnPagina(page, prestador);
  await page.goto(`/prestador/servicios/${prestador.idServicio}`);

  await page.getByText('Etiquetas (opcional)').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  const entrada = page.getByRole('combobox', { name: 'Nueva etiqueta' });
  await expect(entrada).toBeFocused();

  // Elegir la sugerencia evita una grafía distinta de la conocida.
  await page.keyboard.type('quince');
  await expect(page.getByRole('option', { name: 'Quinceaños' })).toBeVisible();
  await page.evaluate(() => document.activeElement?.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: testInfo.outputPath('sugerencias-1280.png') });
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.keyboard.type(marca);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: `Quitar etiqueta ${marca}` })).toBeVisible();
  await page.getByRole('button', { name: 'Guardar cambios generales' }).click();
  await expect(page.getByText('Los cambios se guardaron.')).toBeVisible();

  await page.reload();
  await expect(page.getByRole('button', { name: `Quitar etiqueta ${marca}` })).toBeVisible();

  // Escrita en el buscador general, sin mayúsculas: no está en el nombre ni en la descripción.
  await page.goto('/explorar');
  await page.getByRole('searchbox', { name: 'Buscar servicios' }).fill(marca.toLowerCase());
  await page.keyboard.press('Enter');
  const tarjeta = page.getByRole('link', { name: new RegExp(prestador.nombreServicio) });
  await expect(tarjeta).toHaveCount(1);
  await expect(tarjeta).toContainText(`Etiqueta: ${marca}`);

  // Pulsada desde el detalle, conserva los filtros de los que se venía.
  await page.goto('/explorar?texto=Reparación&idMunicipio=1');
  await tarjeta.click();
  await revisarEnCadaAncho(
    page.getByRole('list', { name: 'Etiquetas del servicio' }),
    'detalle',
    testInfo
  );
  await page.getByRole('link', { name: marca, exact: true }).click();
  await expect(page).toHaveURL(/texto=Reparaci%C3%B3n&idMunicipio=1&etiqueta=Marca/);
  await expect(page.getByRole('main').getByRole('link')).toHaveCount(1);
  await revisarEnCadaAncho(page.getByRole('main'), 'explorar-por-etiqueta', testInfo);

  await page.getByRole('button', { name: 'Quitar texto: Reparación' }).click();
  await expect(page).toHaveURL(/explorar\?idMunicipio=1&etiqueta=Marca/);
  await expect(tarjeta).toHaveCount(1);
  await page.getByRole('button', { name: `Quitar etiqueta: ${marca}` }).click();
  await expect(page).not.toHaveURL(/etiqueta=/);
});

test('cinco etiquetas largas caben en cada pantalla y un enlace se rechaza en su campo', async ({
  page,
}, testInfo) => {
  const prestador = await crearPrestadorApi('largas');
  await iniciarSesionEnPagina(page, prestador);
  await page.goto(`/prestador/servicios/${prestador.idServicio}`);
  await page.getByText('Etiquetas (opcional)').click();
  const entrada = page.getByRole('combobox', { name: 'Nueva etiqueta' });

  await entrada.fill('moica.com');
  await entrada.press('Enter');
  await page.getByRole('button', { name: 'Guardar cambios generales' }).click();
  await expect(entrada).toHaveAttribute('aria-invalid', 'true');
  await expect(entrada).toBeFocused();
  await page.getByRole('button', { name: 'Quitar etiqueta moica.com' }).click();

  const largas = ['a', 'b', 'c', 'd', 'e'].map((letra) => letra.repeat(40));
  for (const larga of largas) {
    await entrada.fill(larga);
    await page.getByRole('button', { name: 'Agregar', exact: true }).click();
  }
  await entrada.fill('Sexta');
  await entrada.press('Enter');
  await expect(page.getByText('Ya tenés cinco etiquetas')).toBeVisible();
  await revisarEnCadaAncho(page.locator('details'), 'editar-etiquetas', testInfo);
  await entrada.fill('');
  await page.getByRole('button', { name: 'Guardar cambios generales' }).click();
  await expect(page.getByText('Los cambios se guardaron.')).toBeVisible();

  await page.goto(`/explorar/servicios/${prestador.idServicio}`);
  const etiquetas = page.getByRole('list', { name: 'Etiquetas del servicio' });
  await expect(etiquetas.getByRole('link')).toHaveCount(5);
  await revisarEnCadaAncho(etiquetas, 'detalle-etiquetas', testInfo);
});
