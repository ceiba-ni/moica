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

test('editar: activar y tocar imágenes no pisa la clasificación sin guardar', async ({ page }) => {
  const prestador = await crearPrestadorApi('sin-guardar');
  await iniciarSesionEnPagina(page, prestador);
  const detalle = `/api/prestador/servicios/${prestador.idServicio}`;
  const subcategoria = page.getByLabel('Subcategoría');
  const secundaria = page.getByLabel('Categoría secundaria (opcional)');

  // El stack de prueba no tiene R2: solo las imágenes se simulan. El servicio, su estado y la
  // clasificación siguen siendo los del backend.
  let imagenes: Array<{ idImagenServicioPublicado: number }> = [];
  await page.route(`**${detalle}`, async (ruta) => {
    if (ruta.request().method() !== 'GET') {
      return ruta.continue();
    }
    const respuesta = await ruta.fetch();
    await ruta.fulfill({ response: respuesta, json: { ...(await respuesta.json()), imagenes } });
  });
  await page.route(`**${detalle}/imagenes**`, async (ruta) => {
    const metodo = ruta.request().method();
    if (metodo === 'POST') {
      const id = imagenes.length + 1;
      const imagen = {
        idImagenServicioPublicado: id,
        urlImagen: '/favicon.ico',
        textoAlternativo: null,
        ordenVisualizacion: id - 1,
        fechaCreacion: '2026-12-24T10:00:00-06:00',
      };
      imagenes = [...imagenes, imagen];
      return ruta.fulfill({ status: 201, json: imagen });
    }
    if (metodo === 'DELETE') {
      const id = Number(ruta.request().url().split('/').pop());
      imagenes = imagenes.filter((imagen) => imagen.idImagenServicioPublicado !== id);
      return ruta.fulfill({ status: 204 });
    }
    imagenes = [...imagenes].reverse();
    await ruta.fulfill({ json: imagenes });
  });

  await page.goto(`/prestador/servicios/${prestador.idServicio}`);
  await expect(subcategoria).toHaveValue(/\d+/);
  const guardada = await subcategoria.inputValue();
  await subcategoria.selectOption({ index: 2 });
  await secundaria.selectOption({ label: 'Eventos' });
  const elegida = [await subcategoria.inputValue(), await secundaria.inputValue()] as const;
  const comprobarQueSigue = async () => {
    await expect(subcategoria).toHaveValue(elegida[0]);
    await expect(secundaria).toHaveValue(elegida[1]);
  };

  const interruptor = page.getByRole('switch');
  await interruptor.click();
  await expect(interruptor).toHaveAttribute('aria-checked', 'false');
  await comprobarQueSigue();
  await interruptor.click();
  await expect(interruptor).toHaveAttribute('aria-checked', 'true');
  await comprobarQueSigue();

  const fotos = page.getByRole('img', { name: /Imagen \d de/ });
  for (const [posicion, nombre] of ['uno.png', 'dos.png'].entries()) {
    await page
      .getByLabel('Agregar imagen')
      .setInputFiles({ name: nombre, mimeType: 'image/png', buffer: Buffer.from(nombre) });
    await expect(page.getByRole('button', { name: /Eliminar la foto/ })).toHaveCount(posicion + 1);
  }
  await expect(fotos).toHaveCount(2);
  await comprobarQueSigue();
  await page.getByRole('button', { name: /Bajar la imagen 1 de/ }).click();
  await page.getByRole('button', { name: /Eliminar la foto 2 de/ }).click();
  await page.getByRole('button', { name: 'Confirmar' }).click();
  await expect(fotos).toHaveCount(1);
  await comprobarQueSigue();

  // Nada de lo anterior tocó la clasificación en el servidor.
  const sinGuardar = await (await page.request.get(detalle)).json();
  expect(String(sinGuardar.idSubcategoriaServicio)).toBe(guardada);
  expect(sinGuardar.idCategoriaSecundaria).toBeNull();

  await page.getByRole('button', { name: 'Guardar cambios generales' }).click();
  await expect(page.getByText('Los cambios se guardaron.')).toBeVisible();
  await page.reload();
  await comprobarQueSigue();
});
