import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import {
  completarApi,
  contratarApi,
  crearCuentaApi,
  crearPrestadorApi,
  crearSolicitudPendienteApi,
  emitirConstanciaApi,
  iniciarSesion,
  iniciarSesionEnPagina,
  ultimoCodigoEmitido,
  type CuentaE2E,
  type ServicioE2E,
} from './support';

const autentico = (pagina: Page) => pagina.getByRole('heading', { name: 'El código es auténtico' });
const comparar = (pagina: Page) => pagina.getByRole('region', { name: 'Compará con tu copia' });

async function sinViolaciones(pagina: Page) {
  expect((await new AxeBuilder({ page: pagina }).analyze()).violations).toEqual([]);
}

test.describe('Comprobar el código de una constancia', () => {
  let servicio: ServicioE2E;
  let cliente: CuentaE2E;
  let idSolicitud: number;
  let codigo: string;

  test.beforeAll(async () => {
    servicio = await crearPrestadorApi('constancia');
    ({ cliente, idSolicitud } = await crearSolicitudPendienteApi(servicio));
    await contratarApi(servicio, cliente, idSolicitud, 750);
    expect(await ultimoCodigoEmitido(idSolicitud), 'contratar no emite nada').toBe('');
    codigo = await emitirConstanciaApi(cliente, idSolicitud);
  });

  test('un visitante no ve lo acordado; una de las partes entra ahí mismo y lo compara', async ({
    page,
  }) => {
    const respuesta = page.waitForResponse((r) => r.url().includes('/api/constancias/'));
    await page.goto(`/verificar/${codigo}`);

    expect(Object.keys((await (await respuesta).json()) as object).sort()).toEqual([
      'codigo',
      'fechaAcuerdo',
      'fechaEmision',
      'hayUnoPosterior',
    ]);
    await expect(autentico(page)).toBeFocused();
    await expect(page.getByText(codigo)).toBeVisible();
    await expect(page.locator('main')).not.toContainText('C$');
    await sinViolaciones(page);

    await page.getByRole('button', { name: /iniciar sesión/ }).click();
    await page.getByLabel('Correo electrónico').fill(cliente.correo);
    await page.getByLabel('Contraseña', { exact: true }).fill(cliente.clave);
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();

    await expect(page).toHaveURL(`/verificar/${codigo}`);
    await expect(comparar(page)).toContainText('C$750');
    await expect(page.getByRole('button', { name: 'Descargar constancia' })).toBeVisible();
    await sinViolaciones(page);
  });

  test('otra cuenta ve lo mismo que un visitante', async ({ page }) => {
    await iniciarSesionEnPagina(page, await crearCuentaApi('ajena'));
    await page.goto(`/verificar/${codigo}`);

    await expect(page.getByText(/Tu cuenta no participa en este acuerdo/)).toBeVisible();
    await expect(page.locator('main')).not.toContainText('C$');
    const acuerdo = await page.request.get(`/api/constancias/${codigo}/acuerdo`);
    expect(acuerdo.status()).toBe(404);
  });

  test('copiado a mano desde el papel, con un error que se corrige', async ({ page }) => {
    await page.goto('/verificar');
    const campo = page.getByLabel('Código de la constancia');
    await campo.fill('MOI-2222-2222-2222');
    await campo.press('Enter');
    await expect(page.getByRole('heading', { name: 'No encontramos ese código' })).toBeVisible();
    await sinViolaciones(page);

    await campo.fill(codigo.toLowerCase().replaceAll('-', ' '));
    await campo.press('Enter');
    await expect(autentico(page)).toBeVisible();
  });

  test('descargada antes y después de completar son dos constancias, y las dos se comprueban', async ({
    page,
  }) => {
    const solicitud = await crearSolicitudPendienteApi(servicio);
    await contratarApi(servicio, solicitud.cliente, solicitud.idSolicitud, 750);
    await iniciarSesionEnPagina(page, solicitud.cliente);

    const codigos: string[] = [];
    for (const estado of ['Aceptada', 'Completada']) {
      if (estado === 'Completada') await completarApi(servicio, solicitud.idSolicitud);
      await page.goto(`/solicitudes/${solicitud.idSolicitud}`);
      const descarga = page.waitForEvent('download');
      await page.getByRole('button', { name: 'Descargar constancia' }).click();
      await descarga;
      codigos.push(await ultimoCodigoEmitido(solicitud.idSolicitud));
    }
    expect(new Set(codigos).size).toBe(2);

    for (const [indice, estado] of ['Aceptada', 'Completada'].entries()) {
      await page.goto(`/verificar/${codigos[indice]}`);
      await expect(autentico(page)).toBeVisible();
      await expect(comparar(page)).toContainText(`Estado al emitirla${estado}`);
      await expect(page.getByText('Sí. No hay un acuerdo posterior.')).toBeVisible();
    }
  });

  test.describe('si en otra pestaña entra otra cuenta con el pedido en curso', () => {
    /** Retiene la respuesta que ya dio el servidor. `llego` avisa que está lista y `soltar` la entrega. */
    async function retener(pagina: Page, url: string, metodo: string) {
      let soltar = () => {};
      let avisar = () => {};
      const permiso = new Promise<void>((listo) => (soltar = listo));
      const llego = new Promise<void>((listo) => (avisar = listo));
      await pagina.route(url, async (ruta) => {
        if (ruta.request().method() !== metodo) return ruta.fallback();
        const respuesta = await ruta.fetch();
        avisar();
        await permiso;
        await ruta.fulfill({ response: respuesta });
      });
      return { llego, soltar };
    }

    /** Lo mismo que entrar desde otra pestaña: la cookie es de todo el navegador. */
    async function entrarEnOtraPestana(pagina: Page) {
      await iniciarSesion(pagina.context().request, await crearCuentaApi('despues'));
    }

    test('lo acordado no se le muestra', async ({ page }) => {
      await iniciarSesionEnPagina(page, cliente);
      const acuerdo = await retener(page, '**/api/constancias/*/acuerdo', 'GET');
      await page.goto(`/verificar/${codigo}`);
      await acuerdo.llego;
      await entrarEnOtraPestana(page);
      const sesion = await retener(page, '**/api/auth/sesion', 'GET');
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await sesion.llego;

      acuerdo.soltar();
      await page.waitForTimeout(500);
      await expect(page.locator('main')).not.toContainText('C$750');

      sesion.soltar();
      await expect(page.getByText(/Tu cuenta no participa en este acuerdo/)).toBeVisible();
      await expect(page.locator('main')).not.toContainText('C$750');
    });

    test('el PDF no se descarga', async ({ page }) => {
      let descargas = 0;
      page.on('download', () => (descargas += 1));
      await iniciarSesionEnPagina(page, cliente);
      await page.goto(`/solicitudes/${idSolicitud}`);
      const pdf = await retener(page, '**/api/solicitudes/*/constancias', 'POST');
      await page.getByRole('button', { name: 'Descargar constancia' }).click();
      await pdf.llego;
      await entrarEnOtraPestana(page);
      const sesion = await retener(page, '**/api/auth/sesion', 'GET');

      pdf.soltar();
      await sesion.llego;
      await page.waitForTimeout(500);
      expect(descargas).toBe(0);

      sesion.soltar();
      await expect(page.getByText('C$750')).toHaveCount(0);
      await page.waitForTimeout(500);
      expect(descargas).toBe(0);
    });
  });
});
