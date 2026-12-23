import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import { crearCuentaApi, crearPrestadorApi, iniciarSesionEnPagina } from './support';

const TITULO_EMPRESAS = 'Contratá o ofrecé servicios con la misma cuenta';
const TITULO_PRESTADOR = 'Convertite en prestador';

test.describe('«Para empresas» y «Convertite en prestador»', () => {
  // `.revelar` mueve 2.5rem lo que entra por scroll: el clic podía calcularse sobre la posición
  // anterior y caer fuera del enlace. La app ya apaga esa animación con movimiento reducido.
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('se abren desde el encabezado, el pie, por dirección y tras recargar', async ({ page }) => {
    await page.goto('/');
    const navegacion = page.getByRole('navigation', { name: 'Navegación principal' });
    const pie = page.getByRole('navigation', { name: 'Enlaces institucionales' });

    // Por teclado: el enlace recibe el foco y Enter navega.
    await navegacion.getByRole('link', { name: 'Para empresas' }).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/para-empresas$/);
    await expect(page.getByRole('heading', { level: 1, name: TITULO_EMPRESAS })).toBeVisible();

    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: TITULO_EMPRESAS })).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await page.goForward();
    await expect(page.getByRole('heading', { level: 1, name: TITULO_EMPRESAS })).toBeVisible();

    await page.goto('/');
    await pie.getByRole('link', { name: 'Convertite en prestador' }).click();
    await expect(page).toHaveURL(/\/convertite-en-prestador$/);
    await expect(page.getByRole('heading', { level: 1, name: TITULO_PRESTADOR })).toBeVisible();

    await page.goto('/convertite-en-prestador');
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: TITULO_PRESTADOR })).toBeVisible();

    // Ya no queda ninguna ancla de maqueta para estos dos destinos.
    for (const ancla of ['#para-empresas', '#conviertete-en-proveedor']) {
      await expect(page.locator(`a[href="${ancla}"]`)).toHaveCount(0);
    }
  });

  test('llevan a la búsqueda, entre sí y al registro sin sesión', async ({ page }) => {
    await page.goto('/para-empresas');
    await page.getByRole('link', { name: 'Buscá un servicio' }).click();
    await expect(page.getByRole('heading', { name: 'Explorar servicios' })).toBeVisible();

    await page.goto('/para-empresas');
    await page
      .getByRole('region', { name: 'Elegí por dónde empezar' })
      .getByRole('link', {
        name: 'Convertite en prestador',
      })
      .click();
    await expect(page.getByRole('heading', { level: 1, name: TITULO_PRESTADOR })).toBeVisible();

    await page
      .getByRole('region', { name: TITULO_PRESTADOR })
      .getByRole('link', {
        name: 'Creá tu cuenta',
      })
      .click();
    await expect(page).toHaveURL(/\/registro$/);
    await expect(page.getByRole('button', { name: 'Registrarme' })).toBeVisible();
  });

  // `/panel` se ve un instante aunque la cuenta no sea prestadora: el contenido se comprueba
  // antes que la dirección, porque solo aparece cuando el perfil ya se resolvió (#149).
  test('con sesión sin perfil de prestador llevan a crearlo y a explorar', async ({ page }) => {
    const cuenta = await crearCuentaApi('institucional');
    await iniciarSesionEnPagina(page, cuenta);

    await page.goto('/convertite-en-prestador');
    await page.getByRole('link', { name: 'Ir a mi perfil de prestador' }).first().click();
    await expect(page.getByRole('heading', { name: 'Crea tu perfil' })).toBeVisible();
    await expect(page).toHaveURL(/\/prestador$/);

    await page.goto('/para-empresas');
    await expect(page.getByRole('link', { name: 'Creá tu cuenta' })).toHaveCount(0);
    await page.getByRole('link', { name: 'Ir a mi panel' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Explorar servicios' })).toBeVisible();
    await expect(page).toHaveURL(/\/explorar$/);
  });

  test('con sesión de prestador llevan a su perfil y a su panel', async ({ page }) => {
    const cuenta = await crearPrestadorApi('institucional', false);
    await iniciarSesionEnPagina(page, cuenta);

    await page.goto('/convertite-en-prestador');
    await page.getByRole('link', { name: 'Ir a mi perfil de prestador' }).first().click();
    await expect(page.getByRole('heading', { name: 'Tu perfil de prestador' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Crea tu perfil' })).toHaveCount(0);
    await expect(page).toHaveURL(/\/prestador$/);

    await page.goto('/para-empresas');
    await expect(page.getByRole('link', { name: 'Creá tu cuenta' })).toHaveCount(0);
    await page.getByRole('link', { name: 'Ir a mi panel' }).click();
    await expect(
      page.getByText('Este es el resumen de tu actividad como prestador.')
    ).toBeVisible();
    await expect(page.getByRole('region', { name: 'Métricas clave' })).toBeVisible();
    await expect(page).toHaveURL(/\/panel$/);
  });

  test('conservan las acciones sin desbordar ni violar axe en los tres tamaños', async ({
    page,
  }, testInfo) => {
    for (const [ruta, nombre] of [
      ['/para-empresas', 'para-empresas'],
      ['/convertite-en-prestador', 'convertite-en-prestador'],
    ] as const) {
      for (const [width, height] of [
        [375, 812],
        [768, 1024],
        [1280, 800],
      ] as const) {
        await page.setViewportSize({ width, height });
        await page.goto(ruta);
        await page.addStyleTag({
          content: '*,:before,:after { animation: none !important; transition: none !important; }',
        });
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await expect(
          page.getByRole('link', { name: /Creá tu cuenta|Buscá un servicio/ }).first()
        ).toBeVisible();
        const medicion = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
        }));
        expect(medicion.scrollWidth, `overflow en ${ruta} ${width}x${height}`).toBe(
          medicion.clientWidth
        );
        const resultado = await new AxeBuilder({ page }).analyze();
        expect(resultado.violations, `axe en ${ruta} ${width}x${height}`).toEqual([]);
        await page.screenshot({
          path: testInfo.outputPath(`evidencia-${nombre}-${width}x${height}.png`),
          fullPage: true,
        });
      }
    }
  });
});
