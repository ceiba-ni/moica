import { expect, test, type Page } from '@playwright/test';

import {
  crearCuentaApi,
  crearPrestadorApi,
  ejecutarSql,
  iniciarSesionEnPagina,
  type CuentaE2E,
  type ServicioE2E,
} from './support';

test.describe('Precio de un servicio', () => {
  let servicio: ServicioE2E;
  let cliente: CuentaE2E;

  test.beforeAll(async () => {
    servicio = await crearPrestadorApi('precios');
    cliente = await crearCuentaApi('cliente-precios');
  });

  test('cada modalidad se guarda, se reabre y se lee igual en público', async ({ browser }) => {
    const contextoPrestador = await browser.newContext();
    const prestador = await contextoPrestador.newPage();
    const contextoVisita = await browser.newContext();
    const visita = await contextoVisita.newPage();
    await iniciarSesionEnPagina(prestador, servicio);

    // Nace como C$450 fijo por trabajo; pasa por todas las formas y vuelve.
    await editar(prestador, async () => {
      await prestador.getByRole('radio', { name: /^Desde/ }).check();
      await prestador.getByLabel('Importe mínimo en córdobas').fill('499.99');
      await prestador.getByLabel('Unidad').selectOption('HORA');
      await prestador.getByRole('checkbox', { name: /negociable/ }).check();
    });
    await expect(prestador.getByRole('radio', { name: /^Desde/ })).toBeChecked();
    await expect(prestador.getByLabel('Importe mínimo en córdobas')).toHaveValue('499.99');
    await expect(prestador.getByRole('checkbox', { name: /negociable/ })).toBeChecked();
    await comprobarEnPublico(visita, 'Desde C$499.99 por hora', 'Precio negociable');

    await editar(prestador, async () => {
      await prestador.getByLabel('Unidad').selectOption('OTRA');
      await prestador.getByLabel('Nombre de la unidad').fill('persona');
      await prestador.getByRole('checkbox', { name: /negociable/ }).uncheck();
    });
    await expect(prestador.getByLabel('Nombre de la unidad')).toHaveValue('persona');
    await comprobarEnPublico(visita, 'Desde C$499.99 por persona', 'Precio no negociable');

    await editar(prestador, async () => {
      await prestador.getByRole('radio', { name: /^A convenir/ }).check();
      await expect(prestador.getByLabel('Unidad')).toBeHidden();
    });
    await expect(prestador.getByRole('radio', { name: /^A convenir/ })).toBeChecked();
    await comprobarEnPublico(visita, 'A convenir', 'Precio negociable');

    await editar(prestador, async () => {
      await prestador.getByRole('radio', { name: /^Precio fijo/ }).check();
      await expect(prestador.getByLabel('Importe en córdobas')).toHaveValue('');
      await expect(prestador.getByLabel('Unidad')).toHaveValue('');
      await prestador.getByLabel('Importe en córdobas').fill('500');
      await prestador.getByLabel('Unidad').selectOption('TRABAJO');
    });
    await comprobarEnPublico(visita, 'C$500 por trabajo', 'Precio no negociable');

    await prestador.goto('/prestador/servicios');
    await expect(prestador.getByText('C$500 por trabajo')).toBeVisible();

    await contextoPrestador.close();
    await contextoVisita.close();
  });

  test('una tarifa por hora no pasa por un total dentro del presupuesto', async ({ page }) => {
    await iniciarSesionEnPagina(page, servicio);
    await editar(page, async () => {
      await page.getByRole('radio', { name: /^Precio fijo/ }).check();
      await page.getByLabel('Importe en córdobas').fill('150');
      await page.getByLabel('Unidad').selectOption('HORA');
    });

    await page.goto(`/explorar?texto=${encodeURIComponent(servicio.nombreServicio)}`);
    const tarjeta = page.getByRole('link', { name: servicio.nombreServicio });
    await expect(tarjeta).toBeVisible();
    await expect(page.getByText('C$150 por hora')).toBeVisible();

    await page.goto(
      `/explorar?texto=${encodeURIComponent(servicio.nombreServicio)}&precioMaximo=500`
    );
    await expect(page.getByText(/Fuera de la comparación: 1 servicio /)).toBeVisible();
    await expect(tarjeta).toBeHidden();
    await page.getByRole('button', { name: 'Quitar el tope' }).click();
    await expect(tarjeta).toBeVisible();
  });

  test('quien solicita ve el precio completo antes de enviar', async ({ page }) => {
    await iniciarSesionEnPagina(page, cliente);
    await page.goto(`/explorar/servicios/${servicio.idServicio}`);
    await page.getByRole('link', { name: 'Solicitar este servicio' }).click();

    const precio = page.getByRole('region', { name: 'Precio publicado' });
    await expect(precio).toContainText('C$150 por hora');
    await expect(precio).toContainText('el total depende de la cantidad');
  });

  test('Guardados lee el mismo precio en cada modalidad al guardar, recargar y quitar', async ({
    browser,
    page,
  }) => {
    const contextoPrestador = await browser.newContext();
    const prestador = await contextoPrestador.newPage();
    await iniciarSesionEnPagina(prestador, servicio);
    await iniciarSesionEnPagina(page, cliente);
    const detalle = `/explorar/servicios/${servicio.idServicio}`;
    const enlace = page.getByRole('link', { name: servicio.nombreServicio });
    const guardar = async () => {
      await page.goto(detalle);
      await page.getByRole('button', { name: 'Guardar servicio' }).click();
      await expect(page.getByText('Guardado en tu cuenta.')).toBeVisible();
    };
    const seLee = async (precio: string) => {
      for (const ruta of [detalle, '/guardados']) {
        await page.goto(ruta);
        await expect(
          page.getByText(ruta === detalle ? precio : `${servicio.nombre} · ${precio}`, {
            exact: true,
          })
        ).toBeVisible();
      }
    };

    await guardar();
    const formas: [string, RegExp, string?, string?, string?][] = [
      ['C$499.99 por trabajo', /^Precio fijo/, '499.99', 'TRABAJO'],
      ['Desde C$450 por trabajo', /^Desde/, '450', 'TRABAJO'],
      ['C$150 por hora', /^Precio fijo/, '150', 'HORA'],
      ['C$900 por persona', /^Precio fijo/, '900', 'OTRA', 'persona'],
      ['A convenir', /^A convenir/],
    ];
    for (const [texto, modalidad, importe, unidad, personalizada] of formas) {
      await editar(prestador, async () => {
        await prestador.getByRole('radio', { name: modalidad }).check();
        if (importe !== undefined && unidad !== undefined) {
          await prestador.getByLabel(/^Importe/).fill(importe);
          await prestador.getByLabel('Unidad', { exact: true }).selectOption(unidad);
        }
        if (personalizada !== undefined) {
          await prestador.getByLabel('Nombre de la unidad').fill(personalizada);
        }
      });
      await seLee(texto);
    }

    // Un importe anterior a V32: ningún cliente puede escribirlo ya.
    await ejecutarSql(
      `UPDATE servicio_publicado SET precio_referencia = 500, modalidad_precio = NULL, unidad_precio = NULL, unidad_personalizada = NULL, precio_negociable = NULL WHERE id_servicio_publicado = ${servicio.idServicio};`
    );
    await seLee('C$500 de referencia');

    await page
      .getByRole('button', { name: `Quitar ${servicio.nombreServicio} de guardados` })
      .click();
    await expect(page.getByText(/Todavía no guardaste servicios/)).toBeVisible();
    await page.reload();
    await expect(page.getByText(/Todavía no guardaste servicios/)).toBeVisible();
    await guardar();
    await page.goto('/guardados');
    await expect(enlace).toBeVisible();
    await expect(page.getByText(`${servicio.nombre} · C$500 de referencia`)).toBeVisible();
    await contextoPrestador.close();
  });

  test('«Otra» no admite «trabajo» y un enlace con un tope inexacto no filtra', async ({
    page,
  }) => {
    await iniciarSesionEnPagina(page, servicio);
    await page.goto(`/prestador/servicios/${servicio.idServicio}`);
    await page.getByRole('radio', { name: /^Precio fijo/ }).check();
    await page.getByLabel(/^Importe/).fill('499.99');
    await page.getByLabel('Unidad', { exact: true }).selectOption('OTRA');
    await page.getByLabel('Nombre de la unidad').fill(' TRABAJO ');
    // Con Intro: al salir del campo aparece el error y corre el botón debajo del cursor.
    await page.getByLabel('Nombre de la unidad').press('Enter');
    await expect(page.getByText('Esa unidad ya está en la lista: elegila ahí.')).toBeVisible();

    await editar(page, async () => {
      await page.getByRole('radio', { name: /^Precio fijo/ }).check();
      await page.getByLabel(/^Importe/).fill('500');
      await page.getByLabel('Unidad', { exact: true }).selectOption('TRABAJO');
    });
    const busqueda = `/explorar?texto=${encodeURIComponent(servicio.nombreServicio)}`;
    const tarjeta = page.getByRole('link', { name: servicio.nombreServicio });
    const selector = page.getByLabel('Total del trabajo');
    for (const inexacto of ['499.999', '0.001', '0x100']) {
      await page.goto(`${busqueda}&precioMaximo=${inexacto}`);
      await expect(page.getByText(/no es un importe válido, así que no se aplicó/)).toBeVisible();
      await expect(selector).toHaveValue('');
      await expect(page).not.toHaveURL(/precioMaximo/);
      await expect(page).toHaveURL(/texto=/);
      await expect(tarjeta).toBeVisible();
    }

    await page.goto(`${busqueda}&precioMaximo=499.99`);
    await expect(selector).toHaveValue('499.99');
    await expect(tarjeta).toBeHidden();
    await page.goto(`${busqueda}&precioMaximo=500`);
    await expect(tarjeta).toBeVisible();
  });

  /** Cambia el precio, guarda y recarga: lo que se ve después viene de la base. */
  async function editar(pagina: Page, cambiar: () => Promise<void>) {
    await pagina.goto(`/prestador/servicios/${servicio.idServicio}`);
    await expect(pagina.getByRole('group', { name: '¿Cómo cobrás este servicio?' })).toBeVisible();
    await cambiar();
    const guardado = pagina.waitForResponse(
      (respuesta) =>
        respuesta.request().method() === 'PUT' && respuesta.url().includes('/api/prestador/')
    );
    await pagina.getByRole('button', { name: 'Guardar cambios generales' }).click();
    expect((await guardado).status()).toBe(200);
    await pagina.reload();
    await expect(pagina.getByRole('group', { name: '¿Cómo cobrás este servicio?' })).toBeVisible();
  }

  /** La tarjeta, el detalle y el perfil muestran el mismo texto. */
  async function comprobarEnPublico(pagina: Page, precio: string, negociacion: string) {
    await pagina.goto(`/explorar?texto=${encodeURIComponent(servicio.nombreServicio)}`);
    await expect(pagina.getByText(precio, { exact: true }).first()).toBeVisible();
    await pagina.goto(`/explorar/servicios/${servicio.idServicio}`);
    await expect(pagina.getByText(precio, { exact: true }).first()).toBeVisible();
    await expect(pagina.getByText(negociacion, { exact: true })).toBeVisible();
    await pagina.goto(`/explorar/prestadores/${servicio.idUsuario}`);
    await expect(pagina.getByText(precio, { exact: true }).first()).toBeVisible();
  }
});
