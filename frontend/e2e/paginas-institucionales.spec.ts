import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';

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

  // El destino se comprueba en el `href` y en el historial de direcciones: un paso previo por
  // `/panel` seguido de redirección no puede quedar oculto tras el contenido final.
  test('sin sesión el cierre ofrece crear la cuenta, directo al registro', async ({ page }) => {
    await page.goto('/para-empresas');
    const cierre = page.getByRole('region', { name: 'Empezá con una cuenta' });
    await expect(
      cierre.getByText('El registro es el mismo para contratar y para ofrecer.')
    ).toBeVisible();
    const enlace = cierre.getByRole('link', { name: 'Creá tu cuenta' });
    await expect(enlace).toHaveAttribute('href', '/registro');
    await enlace.click();
    await expect(page.getByRole('button', { name: 'Registrarme' })).toBeVisible();
    await expect(page).toHaveURL(/\/registro$/);
  });

  test('con sesión sin perfil de prestador llevan a crearlo y directo a explorar', async ({
    page,
  }) => {
    const cuenta = await crearCuentaApi('institucional');
    await iniciarSesionEnPagina(page, cuenta);
    await expect(page.getByRole('link', { name: 'Explorar servicios →' })).toHaveAttribute(
      'href',
      '/explorar'
    );
    await page.getByRole('button', { name: /^Hola,/ }).click();
    await expect(
      page.getByRole('link', { name: 'Explorar servicios', exact: true })
    ).toHaveAttribute('href', '/explorar');
    await expect(page.getByRole('link', { name: /panel/i })).toHaveCount(0);

    await page.goto('/convertite-en-prestador');
    await page.getByRole('link', { name: 'Ir a mi perfil de prestador' }).first().click();
    await expect(page.getByRole('heading', { name: 'Crea tu perfil' })).toBeVisible();
    await expect(page).toHaveURL(/\/prestador$/);
    await expect(page.getByRole('link', { name: 'Inicio', exact: true })).toHaveAttribute(
      'href',
      '/explorar'
    );

    await page.goto('/para-empresas');
    const cierre = page.getByRole('region', { name: 'Ya tenés tu cuenta' });
    const enlace = cierre.getByRole('link', { name: 'Explorar servicios' });
    await expect(enlace).toHaveAttribute('href', '/explorar');
    await expect(cierre.getByText(/Explorá los servicios publicados/)).toBeVisible();
    await expect(cierre.getByRole('link')).toHaveCount(1);
    await expect(page.getByRole('link', { name: /Creá tu cuenta|panel/i })).toHaveCount(0);

    const visitadas: string[] = [];
    page.on('framenavigated', (marco) => visitadas.push(new URL(marco.url()).pathname));
    await enlace.click();
    await expect(page.getByRole('heading', { level: 1, name: 'Explorar servicios' })).toBeVisible();
    await expect(page).toHaveURL(/\/explorar$/);
    expect(visitadas).toEqual(['/explorar']);
  });

  test('con sesión de prestador llevan a su perfil y a su panel', async ({ page }) => {
    const cuenta = await crearPrestadorApi('institucional', false);
    await iniciarSesionEnPagina(page, cuenta);
    await expect(page.getByRole('link', { name: 'Ir a mi panel →' })).toHaveAttribute(
      'href',
      '/panel'
    );
    await page.getByRole('button', { name: /^Hola,/ }).click();
    await expect(page.getByRole('link', { name: 'Ir a mi panel', exact: true })).toHaveAttribute(
      'href',
      '/panel'
    );

    await page.goto('/convertite-en-prestador');
    await page.getByRole('link', { name: 'Ir a mi perfil de prestador' }).first().click();
    await expect(page.getByRole('heading', { name: 'Tu perfil de prestador' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Crea tu perfil' })).toHaveCount(0);
    await expect(page).toHaveURL(/\/prestador$/);
    await expect(page.getByRole('link', { name: 'Inicio', exact: true })).toHaveAttribute(
      'href',
      '/panel'
    );

    await page.goto('/para-empresas');
    const cierre = page.getByRole('region', { name: 'Ya tenés tu cuenta' });
    await expect(cierre.getByText(/gestionás tu actividad como prestador/)).toBeVisible();
    await expect(page.getByRole('link', { name: 'Creá tu cuenta' })).toHaveCount(0);
    const enlace = cierre.getByRole('link', { name: 'Ir a mi panel' });
    await expect(enlace).toHaveAttribute('href', '/panel');
    await enlace.click();
    await expect(
      page.getByText('Este es el resumen de tu actividad como prestador.')
    ).toBeVisible();
    await expect(page.getByRole('region', { name: 'Métricas clave' })).toBeVisible();
    await expect(page).toHaveURL(/\/panel$/);
  });

  test('el acceso sigue a la sesión y al perfil: crear perfil, salir y cambiar de cuenta', async ({
    page,
  }) => {
    const cuenta = await crearCuentaApi('transicion');
    await iniciarSesionEnPagina(page, cuenta);
    await page.goto('/para-empresas');
    const cierre = page.getByRole('region', { name: /tu cuenta|una cuenta/ });
    await expect(cierre.getByRole('link', { name: 'Explorar servicios' })).toBeVisible();

    // Sin recargar la aplicación: el perfil recién creado cambia el acceso.
    await page.goto('/prestador');
    await page.getByLabel('Nombre público').fill('Taller Transición');
    await page.getByLabel('Presentación').fill('Perfil creado durante la prueba.');
    await page.getByLabel('Municipio principal').selectOption({ index: 1 });
    await page.getByLabel('Cobertura').fill('Managua');
    await page.getByRole('button', { name: 'Crear perfil' }).click();
    await expect(page.getByRole('heading', { name: 'Tu perfil de prestador' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Inicio', exact: true })).toHaveAttribute(
      'href',
      '/panel'
    );

    await page.goto('/para-empresas');
    await expect(cierre.getByRole('link', { name: 'Ir a mi panel' })).toBeVisible();

    await page.getByRole('button', { name: /^Hola,/ }).click();
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();
    await page.goto('/para-empresas');
    await expect(cierre.getByRole('link', { name: 'Creá tu cuenta' })).toBeVisible();

    await iniciarSesionEnPagina(page, await crearCuentaApi('transicion-cliente'));
    await page.goto('/para-empresas');
    await expect(cierre.getByRole('link', { name: 'Explorar servicios' })).toBeVisible();
    await expect(cierre.getByRole('link', { name: 'Ir a mi panel' })).toHaveCount(0);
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

/** Retiene las peticiones a una ruta; al soltarlas responden de verdad o con el estado indicado. */
async function retener(page: Page, ruta: string) {
  let soltar: (estado?: number) => void = () => {};
  const compuerta = new Promise<number | undefined>((resolver) => (soltar = resolver));
  await page.route(`**${ruta}`, async (peticion) => {
    const estado = await compuerta;
    if (estado === undefined) await peticion.fallback();
    else await peticion.fulfill({ status: estado, json: {} });
  });
  return soltar;
}

test.describe('acceso principal en estados transitorios', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' }, serviceWorkers: 'block' });

  test('«Inicio» no lleva a ningún sitio mientras el perfil está pendiente o fallido', async ({
    page,
  }) => {
    await iniciarSesionEnPagina(page, await crearCuentaApi('inicio-pendiente'));
    const barra = page.getByRole('navigation', { name: 'Navegación principal' });
    const enlace = barra.getByRole('link', { name: 'Inicio', exact: true });
    const boton = barra.getByRole('button', { name: 'Inicio', exact: true });

    for (const ruta of ['/mensajes', '/guardados', '/seguridad']) {
      await page.unrouteAll();
      const soltar = await retener(page, '/api/prestador/perfil');
      await page.goto(ruta);
      for (const fase of ['pendiente', 'fallido']) {
        if (fase === 'fallido') {
          const respuesta = page.waitForResponse('**/api/prestador/perfil');
          soltar(500);
          await respuesta;
        }
        await boton.click();
        await expect(enlace, `${ruta} con el perfil ${fase}`).toHaveCount(0);
        await expect(barra.getByRole('link', { name: 'Mensajes' })).toBeVisible();
        await expect(page).toHaveURL(new RegExp(`${ruta}$`));
      }
    }
  });

  test('otra cuenta en otra pestaña: al volver no se ofrece el panel anterior', async ({
    page,
    context,
  }) => {
    await iniciarSesionEnPagina(page, await crearPrestadorApi('otra-pestana', false));
    await page.goto('/para-empresas');
    const cierre = page.getByRole('region', { name: /tu cuenta|siguiente paso/ });
    await expect(cierre.getByRole('link', { name: 'Ir a mi panel' })).toBeVisible();

    const otra = await context.newPage();
    await context.clearCookies();
    await iniciarSesionEnPagina(otra, await crearCuentaApi('otra-pestana-cliente'));

    const soltar = await retener(page, '/api/auth/sesion');
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await expect(cierre.getByRole('status')).toHaveText('Comprobando tu cuenta…');
    await expect(page.getByRole('link', { name: /panel/i })).toHaveCount(0);

    soltar();
    await expect(cierre.getByRole('link', { name: 'Explorar servicios' })).toBeVisible();
    await expect(page.getByRole('link', { name: /panel/i })).toHaveCount(0);
  });

  test('un fallo al revalidar con datos en caché avisa, no decide y permite reintentar', async ({
    page,
  }) => {
    await iniciarSesionEnPagina(page, await crearPrestadorApi('revalida-fallo', false));
    await page.goto('/para-empresas');
    const cierre = page.getByRole('region', { name: /tu cuenta|siguiente paso/ });
    await expect(cierre.getByRole('link', { name: 'Ir a mi panel' })).toBeVisible();

    await page.route('**/api/auth/sesion', (peticion) =>
      peticion.fulfill({ status: 500, json: {} })
    );
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await expect(cierre.getByRole('alert')).toHaveText('No pudimos comprobar tu cuenta.');
    await expect(page.getByRole('link', { name: /panel/i })).toHaveCount(0);

    await page.unrouteAll();
    await cierre.getByRole('button', { name: 'Reintentar' }).click();
    await expect(cierre.getByRole('link', { name: 'Ir a mi panel' })).toBeVisible();
  });
});

/** Latencia simulada de la revalidación: es la condición que se prueba, no una espera. */
async function demorar(page: Page, ruta: string, milisegundos: number) {
  await page.route(`**${ruta}`, async (peticion) => {
    await new Promise((resolver) => setTimeout(resolver, milisegundos));
    await peticion.fallback();
  });
}

/**
 * Vuelve a la ventana y hace clic enseguida donde ya estaba el control, como una persona: sin
 * esperar a que el localizador vuelva a encontrarlo.
 */
async function volverYPulsar(page: Page, control: Locator) {
  await control.scrollIntoViewIfNeeded();
  const caja = (await control.boundingBox())!;
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await page.mouse.click(caja.x + caja.width / 2, caja.y + caja.height / 2);
}

test.describe('clic al recuperar el foco', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' }, serviceWorkers: 'block' });

  for (const milisegundos of [40, 200, 800]) {
    test(`llega a su destino con ${milisegundos} ms de revalidación`, async ({ page }) => {
      await iniciarSesionEnPagina(page, await crearPrestadorApi('foco', false));
      await demorar(page, '/api/auth/sesion', milisegundos);
      const cierre = page.getByRole('region', { name: /tu cuenta|siguiente paso/ });
      const inicio = page
        .getByRole('navigation', { name: 'Navegación principal' })
        .getByRole('link', { name: 'Inicio', exact: true });
      const panel = page.getByRole('heading', { level: 1, name: /¡Hola/ });

      for (const [ruta, control] of [
        ['/para-empresas', cierre.getByRole('link', { name: 'Ir a mi panel' })],
        ['/', page.getByRole('link', { name: 'Ir a mi panel →' })],
        ['/mensajes', inicio],
        ['/guardados', inicio],
        ['/seguridad', inicio],
      ] as const) {
        await page.goto(ruta);
        await volverYPulsar(page, control);
        await expect(page, `desde ${ruta}`).toHaveURL(/\/panel$/);
        await expect(panel).toBeVisible();
      }
    });

    test(`lleva a explorar a quien contrata con ${milisegundos} ms`, async ({ page }) => {
      await iniciarSesionEnPagina(page, await crearCuentaApi('foco-cliente'));
      await demorar(page, '/api/auth/sesion', milisegundos);
      const cierre = page.getByRole('region', { name: /tu cuenta|siguiente paso/ });

      for (const [ruta, control] of [
        ['/para-empresas', cierre.getByRole('link', { name: 'Explorar servicios' })],
        [
          '/mensajes',
          page
            .getByRole('navigation', { name: 'Navegación principal' })
            .getByRole('link', { name: 'Inicio', exact: true }),
        ],
      ] as const) {
        await page.goto(ruta);
        await volverYPulsar(page, control);
        await expect(page, `desde ${ruta}`).toHaveURL(/\/explorar$/);
        await expect(page.getByRole('heading', { name: 'Explorar servicios' })).toBeVisible();
      }
    });
  }

  test('el clic se descarta si al volver hay otra cuenta o la sesión falla', async ({
    page,
    context,
  }) => {
    await iniciarSesionEnPagina(page, await crearPrestadorApi('foco-otra', false));
    await page.goto('/para-empresas');
    const cierre = page.getByRole('region', { name: /tu cuenta|siguiente paso/ });
    const panel = cierre.getByRole('link', { name: 'Ir a mi panel' });
    await expect(panel).toBeVisible();

    const otra = await context.newPage();
    await context.clearCookies();
    await iniciarSesionEnPagina(otra, await crearCuentaApi('foco-otra-cliente'));

    await volverYPulsar(page, panel);
    const explorar = cierre.getByRole('link', { name: 'Explorar servicios' });
    await expect(explorar).toBeVisible();
    await expect(page).toHaveURL(/\/para-empresas$/);

    await page.route('**/api/auth/sesion', (peticion) =>
      peticion.fulfill({ status: 500, json: {} })
    );
    await volverYPulsar(page, explorar);
    await expect(cierre.getByRole('alert')).toBeVisible();
    await expect(page).toHaveURL(/\/para-empresas$/);
  });
});
