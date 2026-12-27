import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type TestInfo } from '@playwright/test';

import {
  activarSegundoFactorApi,
  crearAdministradorApi,
  crearCasoModeracionApi,
  crearPrestadorApi,
  ejecutarSql,
  identificadorUnico,
  iniciarSesionEnPagina,
} from './support';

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

test('el expediente muestra las etiquetas que el servicio tiene ahora, sin poder editarlas', async ({
  page,
  browser,
}, testInfo) => {
  const { servicio } = await crearCasoModeracionApi(identificadorUnico('etq'));
  const admin = await crearAdministradorApi('etiquetas');
  const secreto = await activarSegundoFactorApi(admin);

  // Después del reporte: el expediente enseña lo vigente, no una copia de entonces.
  const contexto = await browser.newContext();
  const edicion = await contexto.newPage();
  await iniciarSesionEnPagina(edicion, servicio);
  await edicion.goto(`/prestador/servicios/${servicio.idServicio}`);
  await edicion.getByText('Etiquetas (opcional)').click();
  for (const etiqueta of ['Lenovo', 'A domicilio']) {
    await edicion.getByRole('combobox', { name: 'Nueva etiqueta' }).fill(etiqueta);
    await edicion.getByRole('button', { name: 'Agregar', exact: true }).click();
  }
  await edicion.getByRole('button', { name: 'Guardar cambios generales' }).click();
  await expect(edicion.getByText('Los cambios se guardaron.')).toBeVisible();
  await contexto.close();

  await iniciarSesionEnPagina(page, admin, secreto);
  await page.goto('/admin/casos');
  await page
    .getByRole('row')
    .filter({ hasText: servicio.nombre })
    .getByRole('link', { name: /Trato irrespetuoso/ })
    .click();
  const solicitud = page.getByRole('region', { name: 'Solicitud reportada' });
  await expect(solicitud).toContainText('Etiquetas vigentes del servicio');
  await expect(solicitud).toContainText('Lenovo, A domicilio');
  await expect(solicitud.getByRole('textbox')).toHaveCount(0);
  await revisarEnCadaAncho(solicitud, 'expediente', testInfo);
});

test('con las flechas la sugerencia elegida queda siempre a la vista', async ({
  page,
}, testInfo) => {
  const prestador = await crearPrestadorApi('flechas');
  const ocho = Array.from({ length: 8 }, (_, i) => `Fibra especial ${i + 1}`);
  await page.route('**/api/catalogos/etiquetas?texto=fibra', (ruta) =>
    ruta.fulfill({ json: ocho })
  );
  await iniciarSesionEnPagina(page, prestador);
  await page.goto(`/prestador/servicios/${prestador.idServicio}`);
  await page.getByText('Etiquetas (opcional)').click();
  const entrada = page.getByRole('combobox', { name: 'Nueva etiqueta' });
  const lista = page.getByRole('listbox', { name: 'Sugerencias de etiquetas' });

  /** La opción activa, si cabe entera dentro de la parte visible de la lista. */
  const activaALaVista = () =>
    lista.evaluate((nodo) => {
      const opcion = nodo.querySelector('[aria-selected="true"]');
      const caja = nodo.getBoundingClientRect();
      const propia = opcion?.getBoundingClientRect();
      return propia !== undefined && propia.top >= caja.top - 1 && propia.bottom <= caja.bottom + 1
        ? opcion?.textContent
        : `fuera de la vista: ${opcion?.textContent}`;
    });

  for (const [ancho, alto] of [
    [320, 700],
    [768, 1024],
    [1280, 900],
  ] as const) {
    await page.setViewportSize({ width: ancho, height: alto });
    await entrada.fill('');
    await entrada.fill('fibra');
    await expect(lista.getByRole('option')).toHaveCount(8);
    for (const esperada of ocho) {
      await entrada.press('ArrowDown');
      expect(await activaALaVista()).toBe(esperada);
    }
    await page.screenshot({
      path: testInfo.outputPath(`octava-${ancho}.png`),
      animations: 'disabled',
    });
    // Al dar la vuelta en cualquiera de los dos sentidos también.
    await entrada.press('ArrowDown');
    expect(await activaALaVista()).toBe(ocho[0]);
    await entrada.press('ArrowUp');
    expect(await activaALaVista()).toBe(ocho[7]);
    await expect(entrada).toBeFocused();
  }

  await entrada.press('Enter');
  await expect(
    page.getByRole('button', { name: 'Quitar etiqueta Fibra especial 8' })
  ).toBeVisible();
});

test('una sugerencia que dejó de ser pública no reaparece, tampoco mientras se consulta o si falla', async ({
  page,
}) => {
  const marca = `Taller ${Date.now().toString(36)}`;
  const prestadores = [];
  for (let i = 0; i < 5; i += 1) prestadores.push(await crearPrestadorApi(`cinco${i}`));
  const ids = prestadores.map((prestador) => prestador.idServicio);
  await ejecutarSql(
    `INSERT INTO etiqueta_servicio_publicado (id_servicio_publicado, posicion, texto, clave)
     SELECT id_servicio_publicado, 1, '${marca}', '${marca.toLowerCase()}'
     FROM servicio_publicado WHERE id_servicio_publicado IN (${ids.join(', ')});`
  );
  const editor = await crearPrestadorApi('editor');
  await iniciarSesionEnPagina(page, editor);
  await page.goto(`/prestador/servicios/${editor.idServicio}`);
  await page.getByText('Etiquetas (opcional)').click();
  const entrada = page.getByRole('combobox', { name: 'Nueva etiqueta' });
  const opciones = page
    .getByRole('listbox', { name: 'Sugerencias de etiquetas' })
    .getByRole('option');
  await entrada.fill(marca);
  await expect(opciones).toHaveText([marca]);

  // Con cuatro prestadores visibles el término deja de ser público.
  await ejecutarSql(
    `UPDATE servicio_publicado SET estado = 'INACTIVO' WHERE id_servicio_publicado = ${ids[0]};`
  );
  let soltar = () => {};
  const retenida = new Promise<void>((resolver) => (soltar = resolver));
  const consulta = '**/api/catalogos/etiquetas?texto=*';
  await page.route(consulta, async (ruta) => {
    await retenida;
    await ruta.continue();
  });
  await entrada.fill('');
  const pedida = page.waitForRequest(consulta);
  const respondida = page.waitForResponse(consulta);
  await entrada.fill(marca);
  await pedida;
  await expect(opciones).toHaveCount(0);
  soltar();
  expect(await (await respondida).json()).toEqual([]);
  await expect(opciones).toHaveCount(0);

  await page.unroute(consulta);
  await page.route(consulta, (ruta) => ruta.abort());
  await entrada.fill('');
  const fallida = page.waitForEvent('requestfailed');
  await entrada.fill(marca);
  await fallida;
  await expect(opciones).toHaveCount(0);
});

test('sin las equivalencias se guarda la quinta etiqueta distinta', async ({ page }, testInfo) => {
  const prestador = await crearPrestadorApi('quinta');
  const equivalencias = '**/api/catalogos/etiquetas/equivalencias';
  await page.route(equivalencias, (ruta) => ruta.abort());
  await iniciarSesionEnPagina(page, prestador);
  await page.goto(`/prestador/servicios/${prestador.idServicio}`);
  await page.getByText('Etiquetas (opcional)').click();
  const entrada = page.getByRole('combobox', { name: 'Nueva etiqueta' });
  const agregadas = page.getByRole('list', { name: 'Etiquetas agregadas' }).getByRole('listitem');

  // «Boda» y «Bodas» cuentan como una: son seis textos y cinco etiquetas distintas.
  for (const texto of ['Boda', 'Bodas', 'Lenovo', 'Quinceaños', 'A domicilio', 'Quinta']) {
    await entrada.fill(texto);
    await page.getByRole('button', { name: 'Agregar', exact: true }).click();
  }
  await expect(agregadas).toHaveCount(6);
  const bloque = page.locator('details').filter({ hasText: 'Etiquetas (opcional)' });
  await expect(bloque).toContainText('al guardar se unen las equivalentes');
  await revisarEnCadaAncho(bloque, 'sin-equivalencias', testInfo);
  await page.getByRole('button', { name: 'Guardar cambios generales' }).click();
  await expect(page.getByText('Los cambios se guardaron.')).toBeVisible();
  await expect(agregadas).toHaveCount(5);
  await expect(agregadas.last()).toContainText('Quinta');
});

test('no se ofrece una sugerencia que ya cuenta entre las agregadas', async ({ page }) => {
  const prestador = await crearPrestadorApi('repetida');
  await iniciarSesionEnPagina(page, prestador);
  await page.goto(`/prestador/servicios/${prestador.idServicio}`);
  await page.getByText('Etiquetas (opcional)').click();
  const entrada = page.getByRole('combobox', { name: 'Nueva etiqueta' });
  await entrada.fill('Boda');
  await page.getByRole('button', { name: 'Agregar', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Quitar etiqueta Boda' })).toBeVisible();

  const respuesta = page.waitForResponse('**/api/catalogos/etiquetas?texto=boda');
  await entrada.fill('boda');
  expect(await (await respuesta).json()).toContain('Bodas');
  // Da tiempo a que la interfaz pinte la respuesta antes de afirmar que no aparece.
  await page.waitForTimeout(300);
  await expect(
    page.getByRole('listbox', { name: 'Sugerencias de etiquetas' }).getByRole('option')
  ).toHaveCount(0);
});
