import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import {
  codigoDeConstancia,
  contratarApi,
  crearCuentaApi,
  crearPrestadorApi,
  crearSolicitudPendienteApi,
  iniciarSesionEnPagina,
  type CuentaE2E,
} from './support';

const autentico = (pagina: Page) => pagina.getByRole('heading', { name: 'El código es auténtico' });
const comparar = (pagina: Page) => pagina.getByRole('region', { name: 'Compará con tu copia' });

async function sinViolaciones(pagina: Page) {
  expect((await new AxeBuilder({ page: pagina }).analyze()).violations).toEqual([]);
}

test.describe('Comprobar el código de una constancia', () => {
  let cliente: CuentaE2E;
  let codigo: string;

  test.beforeAll(async () => {
    const servicio = await crearPrestadorApi('constancia');
    const solicitud = await crearSolicitudPendienteApi(servicio);
    cliente = solicitud.cliente;
    await contratarApi(servicio, cliente, solicitud.idSolicitud, 750);
    codigo = await codigoDeConstancia(solicitud.idSolicitud, 1);
  });

  test('un visitante no ve lo acordado; una de las partes entra ahí mismo y lo compara', async ({
    page,
  }) => {
    const respuesta = page.waitForResponse((r) => r.url().includes('/api/constancias/'));
    await page.goto(`/verificar/${codigo}`);

    expect(Object.keys((await (await respuesta).json()) as object).sort()).toEqual([
      'codigo',
      'fechaAcuerdo',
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
});
