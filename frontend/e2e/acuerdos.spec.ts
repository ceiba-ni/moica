import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';

import {
  contratarApi,
  crearPrestadorApi,
  crearSolicitudPendienteApi,
  iniciarSesionEnPagina,
  type CuentaE2E,
  type ServicioE2E,
} from './support';

const acuerdoDe = (pagina: Page) => pagina.getByRole('region', { name: 'Acuerdo', exact: true });

async function sinViolaciones(pagina: Page) {
  const resultado = await new AxeBuilder({ page: pagina })
    .include('section[aria-labelledby="titulo-acuerdo"]')
    .analyze();
  expect(resultado.violations).toEqual([]);
}

/** Abre «Marcar como completada» y vuelve sin confirmar, todo con el teclado. */
async function volverDeCompletar(pagina: Page) {
  const completar = pagina.getByRole('button', { name: 'Marcar como completada' });
  await tabHasta(pagina, completar);
  await pagina.keyboard.press('Enter');
  await expect(completar).toHaveCount(0);
  await tabHasta(pagina, pagina.getByRole('button', { name: 'Volver', exact: true }));
  await pagina.keyboard.press('Enter');
  // Sin otro Tab de por medio.
  await expect(completar).toBeFocused();
  await expect(completar.and(pagina.locator(':focus-visible'))).toBeVisible();
}

async function tabHasta(pagina: Page, control: Locator) {
  await expect(control).toBeVisible();
  for (let i = 0; i < 60; i++) {
    if (await control.evaluate((nodo) => nodo === document.activeElement)) return;
    await pagina.keyboard.press('Tab');
  }
  await expect(control).toBeFocused();
}

/** Escribe otro importe en el formulario abierto y lo envía. */
async function enviarImporte(pagina: Page, importe: string, motivo?: string) {
  const precio = pagina.getByRole('checkbox', { name: /^Precio/ });
  if (!(await precio.isChecked())) await precio.check();
  await pagina.getByLabel('Importe en córdobas').fill(importe);
  if (motivo !== undefined) await pagina.getByLabel('Por qué lo proponés').fill(motivo);
  await pagina.getByRole('button', { name: 'Enviar la propuesta' }).click();
}

test.describe('Cambios sobre un acuerdo', () => {
  let servicio: ServicioE2E;

  test.beforeAll(async () => {
    servicio = await crearPrestadorApi('cambios');
  });

  /** Contratada en C$750, con cada parte delante del detalle. */
  async function contratada(browser: Browser) {
    const { cliente, idSolicitud } = await crearSolicitudPendienteApi(servicio);
    await contratarApi(servicio, cliente, idSolicitud, 750);
    const entrar = async (cuenta: CuentaE2E) => {
      const pagina = await (await browser.newContext()).newPage();
      await iniciarSesionEnPagina(pagina, cuenta);
      await pagina.goto(`/solicitudes/${idSolicitud}`);
      await expect(acuerdoDe(pagina)).toContainText('Acuerdo 1, vigente');
      return pagina;
    };
    return {
      idSolicitud,
      clientePage: await entrar(cliente),
      prestadorPage: await entrar(servicio),
    };
  }

  test('de C$750 a C$900 tras una contraoferta: dos acuerdos y una constancia para descargar', async ({
    browser,
  }) => {
    const { clientePage, prestadorPage, idSolicitud } = await contratada(browser);

    await prestadorPage.getByRole('button', { name: 'Proponer un cambio' }).click();
    await sinViolaciones(prestadorPage);
    await enviarImporte(prestadorPage, '950', 'Hay que cambiar el cable.');
    await expect(acuerdoDe(prestadorPage)).toContainText('Propusiste un cambio');
    await expect(prestadorPage.getByRole('button', { name: 'Aceptar el cambio' })).toHaveCount(0);

    // La otra parte lo encuentra desde su bandeja.
    await clientePage.goto('/solicitudes');
    await clientePage.getByRole('link', { name: /Cambio por responder: C\$950/ }).click();
    await expect(acuerdoDe(clientePage)).toContainText('C$200 más');
    await expect(acuerdoDe(clientePage)).toContainText('Hay que cambiar el cable.');
    await sinViolaciones(clientePage);
    await clientePage.getByRole('button', { name: 'Proponer otra cosa' }).click();
    await enviarImporte(clientePage, '900');
    await expect(acuerdoDe(clientePage)).toContainText('Propusiste un cambio');

    await prestadorPage.reload();
    await prestadorPage.getByRole('button', { name: 'Aceptar el cambio' }).click();
    await sinViolaciones(prestadorPage);
    await prestadorPage.getByRole('button', { name: 'Sí, aceptar el cambio' }).click();
    const acuerdo = acuerdoDe(prestadorPage);
    await expect(acuerdo).toContainText('Acuerdo 2, vigente');
    await acuerdo.getByText('Historial del acuerdo (2)').click();
    await expect(acuerdo).toContainText('Acuerdo 2: C$900 (+C$150)');
    await expect(acuerdo).toContainText('Acuerdo 1: C$750');
    // El borrador de C$950 nunca se aceptó: no aparece por ningún lado.
    await expect(acuerdo).not.toContainText('C$950');
    await sinViolaciones(prestadorPage);

    const descarga = prestadorPage.waitForEvent('download');
    await prestadorPage.getByRole('button', { name: 'Descargar constancia' }).click();
    expect((await descarga).suggestedFilename()).toBe(
      `constancia-moica-solicitud-${idSolicitud}-acuerdo-2.pdf`
    );
    await prestadorPage.context().close();
    await clientePage.context().close();
  });

  for (const [ancho, alto] of [
    [320, 720],
    [375, 812],
    [768, 1024],
    [1280, 800],
  ] as const) {
    test(`a ${ancho} px, si se corta el envío se lee el aviso entero y se reintenta con Enter`, async ({
      page,
    }) => {
      const { cliente, idSolicitud } = await crearSolicitudPendienteApi(servicio);
      await contratarApi(servicio, cliente, idSolicitud, 750);
      await page.setViewportSize({ width: ancho, height: alto });
      await iniciarSesionEnPagina(page, servicio);
      await page.goto(`/solicitudes/${idSolicitud}`);
      await page.getByRole('button', { name: 'Proponer un cambio' }).press('Enter');
      await page.getByRole('checkbox', { name: /^Qué incluye/ }).press('Space');
      const materiales = page.getByLabel('Qué incluye', { exact: true });
      await materiales.fill('Cable y tubo nuevos.');
      await page.getByLabel('Por qué lo proponés').fill('El tubo está roto.');
      await page.getByRole('checkbox', { name: /^Precio/ }).press('Space');
      const importe = page.getByLabel('Importe en córdobas');
      await importe.fill('980');

      let envios = 0;
      await page.route('**/ajuste', async (ruta) => {
        envios += 1;
        // Lo que tarda en cortarse: durante ese rato el formulario no se puede tocar.
        await new Promise((listo) => setTimeout(listo, 300));
        await ruta.abort();
      });
      const enviar = page.getByRole('button', { name: 'Enviar la propuesta' });
      const aviso = page.getByRole('alert');
      // Desde el botón y desde el campo, que mientras se envía queda deshabilitado.
      for (const [intento, desde] of [enviar, importe].entries()) {
        await desde.press('Enter');
        await page.keyboard.press('Enter');
        await expect(aviso).toHaveCount(0);
        await expect(aviso).toBeInViewport({ ratio: 1 });
        await expect(enviar).toBeInViewport({ ratio: 1 });
        await expect(enviar).toBeFocused();
        expect(envios).toBe(intento + 1);
      }
      await expect(importe).toHaveValue('980');
      await expect(materiales).toHaveValue('Cable y tubo nuevos.');
      await expect(page.getByLabel('Por qué lo proponés')).toHaveValue('El tubo está roto.');
      await sinViolaciones(page);

      await page.unroute('**/ajuste');
      page.on('request', (pedido) => {
        if (pedido.method() === 'POST' && pedido.url().endsWith('/ajuste')) envios += 1;
      });
      await page.keyboard.press('Enter');
      await page.keyboard.press('Enter');
      await expect(acuerdoDe(page)).toContainText('Propusiste un cambio');
      await expect(acuerdoDe(page)).toContainText('C$980');
      expect(envios).toBe(3);
    });
  }

  test('volver de completar devuelve el foco al botón y no completa', async ({ browser }) => {
    const { clientePage, prestadorPage } = await contratada(browser);
    const cierres: string[] = [];
    prestadorPage.on('request', (r) => {
      if (r.url().endsWith('/completado')) cierres.push(r.method());
    });
    const siguenLosImportes = async (...importes: string[]) => {
      await prestadorPage.reload();
      await volverDeCompletar(prestadorPage);
      for (const importe of importes) {
        await expect(acuerdoDe(prestadorPage)).toContainText(importe);
      }
      await expect(
        prestadorPage.locator('header').getByText('Aceptada', { exact: true })
      ).toBeVisible();
    };

    await siguenLosImportes('C$750');
    await clientePage.getByRole('button', { name: 'Proponer un cambio' }).click();
    await enviarImporte(clientePage, '950', 'Quiero sumar otra revisión.');
    await expect(acuerdoDe(clientePage)).toContainText('Propusiste un cambio');
    await siguenLosImportes('C$750', 'C$950');

    expect(cierres).toEqual([]);
    await prestadorPage.context().close();
    await clientePage.context().close();
  });

  test('completar con un cambio pendiente: volver lo conserva y confirmar lo descarta', async ({
    browser,
  }) => {
    const { clientePage, prestadorPage } = await contratada(browser);
    await clientePage.getByRole('button', { name: 'Proponer un cambio' }).click();
    await enviarImporte(clientePage, '950', 'Quiero sumar otra revisión.');
    await expect(acuerdoDe(clientePage)).toContainText('Propusiste un cambio');

    await prestadorPage.reload();
    await prestadorPage.getByRole('button', { name: 'Marcar como completada' }).press('Enter');
    const descartar = prestadorPage.getByRole('button', {
      name: 'Descartar cambio y continuar con C$750',
    });
    await expect(
      prestadorPage.getByText(/se descartará la propuesta de C\$950 y seguirá vigente/)
    ).toBeVisible();
    await prestadorPage.getByRole('button', { name: 'Volver', exact: true }).press('Enter');
    await expect(prestadorPage.getByRole('button', { name: 'Aceptar el cambio' })).toBeVisible();

    await prestadorPage.getByRole('button', { name: 'Marcar como completada' }).press('Enter');
    await descartar.press('Enter');
    await expect(
      prestadorPage.locator('header').getByText('Completada', { exact: true })
    ).toBeVisible();
    await expect(acuerdoDe(prestadorPage)).toContainText('se descartó el cambio a C$950');
    await expect(acuerdoDe(prestadorPage)).toContainText('Último total acordadoC$750');
    await expect(prestadorPage.getByRole('button', { name: 'Proponer un cambio' })).toHaveCount(0);
    await prestadorPage.context().close();
    await clientePage.context().close();
  });

  test('si el cambio se acepta mientras el prestador completa, no se cierra con el importe viejo', async ({
    browser,
  }) => {
    const { clientePage, prestadorPage, idSolicitud } = await contratada(browser);
    await prestadorPage.getByRole('button', { name: 'Proponer un cambio' }).click();
    await enviarImporte(prestadorPage, '950', 'Hay que cambiar el cable.');
    await prestadorPage.getByRole('button', { name: 'Marcar como completada' }).click();

    // El prestador no se entera solo: hasta que responda el cierre, sigue viendo C$750.
    const detalle = `/api/solicitudes/${idSolicitud}`;
    const anterior = await (await prestadorPage.request.get(detalle)).text();
    let respondida = false;
    await prestadorPage.route(`**${detalle}`, (ruta) =>
      respondida
        ? ruta.continue()
        : ruta.fulfill({ contentType: 'application/json', body: anterior })
    );
    await clientePage.reload();
    await clientePage.getByRole('button', { name: 'Aceptar el cambio' }).click();
    await clientePage.getByRole('button', { name: 'Sí, aceptar el cambio' }).click();
    await expect(acuerdoDe(clientePage)).toContainText('Acuerdo 2, vigente');

    const respuesta = prestadorPage.waitForResponse((r) => {
      const esElCierre = r.url().endsWith('/completado');
      respondida ||= esElCierre;
      return esElCierre;
    });
    await prestadorPage
      .getByRole('button', { name: 'Descartar cambio y continuar con C$750' })
      .press('Enter');
    expect((await respuesta).status()).toBe(409);
    const aviso = prestadorPage.getByText(/Algo cambió mientras confirmabas y no se completó/);
    await expect(aviso).toContainText('El acuerdo vigente es de C$950.');
    await expect(aviso).toBeFocused();
    await expect(
      prestadorPage.locator('header').getByText('Aceptada', { exact: true })
    ).toBeVisible();
    await prestadorPage.context().close();
    await clientePage.context().close();
  });
});
