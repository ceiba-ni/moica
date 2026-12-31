import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

import { expect, test, type Locator, type Page } from '@playwright/test';

import {
  contratarApi,
  crearCuentaApi,
  crearPrestadorApi,
  crearSolicitudPendienteApi,
  identificadorUnico,
  iniciarSesion,
  iniciarSesionEnPagina,
  recuperarFoco,
  retenerSesion,
} from './support';

test('PWA instalable, rutas SPA offline y caché sin API ni datos privados', async ({
  page,
  context,
}) => {
  await page.goto('/iniciar-sesion');
  await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
    .toBe(true);
  const manifest = await (await page.request.get('/manifest.webmanifest')).json();
  expect(manifest).toMatchObject({
    name: 'Moica',
    short_name: 'Moica',
    display: 'standalone',
    start_url: '/',
    scope: '/',
    theme_color: '#b45309',
  });
  for (const dimension of [192, 512]) {
    const tamaño = await page.evaluate(async (size) => {
      const bitmap = await createImageBitmap(await (await fetch(`/icono-${size}.png`)).blob());
      return [bitmap.width, bitmap.height];
    }, dimension);
    expect(tamaño).toEqual([dimension, dimension]);
  }
  const cdp = await context.newCDPSession(page);
  await cdp.send('Page.enable');
  const instalabilidad = await cdp.send('Page.getInstallabilityErrors');
  expect(instalabilidad.installabilityErrors).toEqual([]);
  await cdp.detach();

  await context.setOffline(true);
  await page.goto('/registro');
  await expect(page.getByRole('heading', { name: 'Crear cuenta' })).toBeVisible();
  await page.goto('/explorar');
  await expect(page.getByRole('alert').filter({ hasText: /conexión/ })).toBeVisible();
  expect((await recursosEnCache(page)).length).toBeGreaterThan(0);
  await comprobarCacheSoloEstatica(page);

  await context.setOffline(false);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Explorar servicios' })).toBeVisible();

  // Navegar autenticado no debe agregar nada privado a la cache del service worker.
  const cuenta = await crearCuentaApi('pwa');
  await iniciarSesionEnPagina(page, cuenta);
  await page.goto('/solicitudes');
  await expect(page.getByRole('heading', { name: 'Mis solicitudes' })).toBeVisible();
  await page.goto('/seguridad');
  await expect(page.getByRole('heading', { name: 'Seguridad de tu cuenta' })).toBeVisible();
  await comprobarCacheSoloEstatica(page);
});

test('una versión nueva se ofrece al volver a Moica y solo se carga al aceptarla', async ({
  page,
  baseURL,
}) => {
  const moica = await servirConVersiones(baseURL!);
  try {
    await abrirAcceso(page, moica.origen);
    const correo = page.getByLabel('Correo electrónico');
    const actualizar = page.getByRole('button', { name: 'Actualizar' });
    await correo.fill('borrador@example.org');

    moica.publicarOtraVersion();
    await volverAPrimerPlano(page);
    await expect(actualizar).toBeVisible();
    await expect(correo).toHaveValue('borrador@example.org');

    await Promise.all([page.waitForEvent('load'), actualizar.click()]);
    await expect(correo).toHaveValue('');
    await expect(actualizar).toBeHidden();
    expect(await hayVersionEnEspera(page)).toBe(false);
  } finally {
    await moica.cerrar();
  }
});

test('posponer una versión no silencia la siguiente', async ({ page, baseURL }) => {
  const moica = await servirConVersiones(baseURL!);
  try {
    await abrirAcceso(page, moica.origen);
    const correo = page.getByLabel('Correo electrónico');
    const actualizar = page.getByRole('button', { name: 'Actualizar' });
    await correo.fill('borrador@example.org');
    // Con Moica abierta hace rato: Workbox distingue así las versiones que no trajo esta carga.
    await page.evaluate(() => {
      const ahora = performance.now.bind(performance);
      performance.now = () => ahora() + 60 * 60 * 1000;
    });

    moica.publicarOtraVersion();
    await volverAPrimerPlano(page);
    await page.getByRole('button', { name: 'Ahora no' }).click();
    await expect(actualizar).toBeHidden();
    await expect(correo).toBeFocused();

    // Volver sin que haya nada nuevo no insiste con la que ya se pospuso.
    const antes = moica.busquedas();
    await volverAPrimerPlano(page);
    await expect.poll(moica.busquedas).toBeGreaterThan(antes);
    await terminarBusqueda(page);
    await expect(actualizar).toBeHidden();

    moica.publicarOtraVersion();
    await volverAPrimerPlano(page);
    await expect(actualizar).toBeVisible();
    await expect(correo).toHaveValue('borrador@example.org');

    await Promise.all([page.waitForEvent('load'), actualizar.click()]);
    await expect(actualizar).toBeHidden();
    expect(await hayVersionEnEspera(page)).toBe(false);
  } finally {
    await moica.cerrar();
  }
});

test('con dos ventanas a la vista basta el foco para enterarse, y cada una acepta por su cuenta', async ({
  page: primera,
  baseURL,
}) => {
  const moica = await servirConVersiones(baseURL!);
  try {
    const segunda = await primera.context().newPage();
    for (const ventana of [primera, segunda]) {
      await abrirAcceso(ventana, moica.origen);
      await ventana.getByLabel('Correo electrónico').fill('borrador@example.org');
    }
    const actualizar = (ventana: Page) => ventana.getByRole('button', { name: 'Actualizar' });

    // Entre dos ventanas visibles cambia el foco, no la visibilidad.
    moica.publicarOtraVersion();
    await primera.evaluate(() => window.dispatchEvent(new Event('focus')));
    await expect(actualizar(primera)).toBeVisible();
    await expect(actualizar(segunda)).toBeVisible();

    await Promise.all([primera.waitForEvent('load'), actualizar(primera).click()]);
    await expect(actualizar(primera)).toBeHidden();
    await expect(segunda.getByLabel('Correo electrónico')).toHaveValue('borrador@example.org');
    await Promise.all([segunda.waitForEvent('load'), actualizar(segunda).click()]);
    await expect(actualizar(segunda)).toBeHidden();
  } finally {
    await moica.cerrar();
  }
});

test('posponer tras volver con Atrás deja el foco en la página que se ve', async ({
  page,
  baseURL,
}) => {
  const moica = await servirConVersiones(baseURL!);
  const posponer = page.getByRole('button', { name: 'Ahora no' });
  try {
    await page.goto(moica.origen);
    await expect
      .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
      .toBe(true);
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();
    await page.getByLabel('Correo electrónico').focus();
    moica.publicarOtraVersion();
    await volverAPrimerPlano(page);
    await expect(posponer).toBeVisible();
    await posponer.focus();

    await page.goBack();
    const titulo = page.getByRole('heading', { level: 1 });
    await expect(titulo).toHaveText(/Encuentra servicios/);
    await expect(posponer).toBeFocused();
    await posponer.press('Enter');
    await expect(posponer).toBeHidden();
    await expect(titulo).toBeFocused();
    await expect(titulo).toBeInViewport();
  } finally {
    await moica.cerrar();
  }
});

test('posponer mientras se comprueba la sesión no hace perder lo que se estaba escribiendo', async ({
  page,
  baseURL,
}) => {
  const servicio = await crearPrestadorApi(identificadorUnico('pwa'));
  const { cliente, idSolicitud } = await crearSolicitudPendienteApi(servicio);
  await contratarApi(servicio, cliente, idSolicitud, 450);
  await iniciarSesionEnPagina(page, cliente);
  const moica = await servirConVersiones(baseURL!);
  const posponer = page.getByRole('button', { name: 'Ahora no' });
  const mensaje = page.getByRole('textbox', { name: 'Mensaje', exact: true });
  const comprobando = page.getByText('Comprobando tu sesión…');
  try {
    await page.goto(`${moica.origen}/solicitudes/${idSolicitud}`);
    await expect
      .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
      .toBe(true);

    const casos = ['al destaparse', 'entre apretar y soltar', 'con el teclado'] as const;
    for (const caso of casos) {
      await test.step(caso, async () => {
        await terminarBusqueda(page);
        moica.publicarOtraVersion();
        await volverAPrimerPlano(page);
        await expect(posponer).toBeVisible();
        await expect(comprobando).toBeHidden();
        await mensaje.fill('borrador');
        if (caso === 'con el teclado') await posponer.focus();

        // Vuelve a la ventana y la sesión tarda en contestar.
        const consulta = await retenerSesion(page, 'responder');
        await recuperarFoco(page);
        await consulta.enVuelo;
        await expect(comprobando).toBeVisible();
        await expect(mensaje).toBeHidden();

        if (caso === 'entre apretar y soltar') {
          await posponer.hover();
          await page.mouse.down();
          await consulta.soltar();
          await expect(mensaje).toBeVisible();
          await page.mouse.up();
        } else {
          await (caso === 'con el teclado' ? posponer.press('Enter') : posponer.click());
          await expect(posponer).toBeHidden();
          // Lo tapado sigue sin verse, y mientras tanto el foco espera en algo que sí se ve.
          await expect(mensaje).toBeHidden();
          await expect(page.locator('main:focus, h1:focus')).toBeInViewport();
          await consulta.soltar();
        }

        await expect(mensaje).toBeFocused();
        await page.keyboard.type(' y sigo');
        await expect(mensaje).toHaveValue('borrador y sigo');
      });
    }
  } finally {
    await moica.cerrar();
  }
});

for (const cuenta of ['la misma', 'otra'] as const) {
  test(`si la sesión no se pudo comprobar, posponer y reintentar con el teclado no pierde el foco: es ${cuenta} cuenta`, async ({
    page,
    baseURL,
  }) => {
    const servicio = await crearPrestadorApi(identificadorUnico('pwa'));
    const { cliente, idSolicitud } = await crearSolicitudPendienteApi(servicio);
    await contratarApi(servicio, cliente, idSolicitud, 450);
    const ajena = cuenta === 'otra' ? await crearCuentaApi('pwa-ajena') : null;
    await iniciarSesionEnPagina(page, cliente);
    const moica = await servirConVersiones(baseURL!);
    const posponer = page.getByRole('button', { name: 'Ahora no' });
    const reintentar = page.getByRole('button', { name: 'Reintentar' });
    const mensaje = page.getByRole('textbox', { name: 'Mensaje', exact: true });
    const comprobando = page.getByText('Comprobando tu sesión…');
    try {
      await page.setViewportSize({ width: 375, height: 667 });
      await page.goto(`${moica.origen}/solicitudes/${idSolicitud}`);
      await expect
        .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
        .toBe(true);
      await terminarBusqueda(page);
      moica.publicarOtraVersion();
      await volverAPrimerPlano(page);
      await expect(posponer).toBeVisible();
      await expect(comprobando).toBeHidden();

      // Un borrador con una parte seleccionada, y de ahí al aviso.
      await mensaje.fill('un borrador');
      await mensaje.press('Home');
      for (let i = 0; i < 3; i += 1) await page.keyboard.press('ArrowRight');
      for (let i = 0; i < 4; i += 1) await page.keyboard.press('Shift+ArrowRight');
      await posponer.focus();

      // Vuelve a la ventana y la sesión no se puede comprobar.
      await page.route(
        '**/api/auth/sesion',
        (ruta) => ruta.fulfill({ status: 503, contentType: 'application/json', body: '{}' }),
        { times: 1 }
      );
      await recuperarFoco(page);
      await expect(reintentar).toBeVisible();
      await expect(mensaje).toBeHidden();
      await page.keyboard.press('Enter');
      await expect(posponer).toBeHidden();
      await expect(page.locator('main:focus, h1:focus')).toBeInViewport();

      if (ajena) await iniciarSesion(page.context().request, ajena);
      await tabularHasta(page, reintentar);
      const consulta = await retenerSesion(page, 'responder');
      await page.keyboard.press('Enter');
      await consulta.enVuelo;
      await expect(comprobando).toBeVisible();
      await expect(page.locator(':focus')).toHaveText('Comprobando tu sesión…');
      await expect(page.locator(':focus')).toBeInViewport();
      await expect(mensaje).toBeHidden();
      await consulta.soltar();

      await expect(comprobando).toBeHidden();
      if (ajena) {
        await expect(page.getByText('Esa solicitud no existe.')).toBeVisible();
        await expect(page.locator('main:focus, main :focus')).toBeInViewport();
        await expect(page.getByRole('main')).not.toContainText(servicio.nombreServicio);
        await expect(mensaje).toHaveCount(0);
      } else {
        await expect(mensaje).toBeFocused();
        await expect(mensaje).toHaveValue('un borrador');
        // Escribir reemplaza lo que seguía seleccionado.
        await page.keyboard.type('gran ');
        await expect(mensaje).toHaveValue('un gran ador');
      }
    } finally {
      await moica.cerrar();
    }
  });
}

for (const [nombre, width, height] of [
  ['en el teléfono', 375, 667],
  ['en el escritorio', 1280, 720],
] as const) {
  test(`si la sesión falla mientras se escribe, llegar con Tab al aviso, posponerlo y reintentar devuelve al campo (${nombre})`, async ({
    page,
    baseURL,
  }) => {
    const servicio = await crearPrestadorApi(identificadorUnico('pwa'));
    const { cliente, idSolicitud } = await crearSolicitudPendienteApi(servicio);
    await contratarApi(servicio, cliente, idSolicitud, 450);
    await iniciarSesionEnPagina(page, cliente);
    const moica = await servirConVersiones(baseURL!);
    const posponer = page.getByRole('button', { name: 'Ahora no' });
    const reintentar = page.getByRole('button', { name: 'Reintentar' });
    const mensaje = page.getByRole('textbox', { name: 'Mensaje', exact: true });
    const comprobando = page.getByText('Comprobando tu sesión…');
    try {
      await page.setViewportSize({ width, height });
      await page.goto(`${moica.origen}/solicitudes/${idSolicitud}`);
      await expect
        .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
        .toBe(true);
      await terminarBusqueda(page);
      moica.publicarOtraVersion();
      await volverAPrimerPlano(page);
      await expect(posponer).toBeVisible();
      await expect(comprobando).toBeHidden();

      // Un borrador con una parte seleccionada, y el foco se queda en el campo.
      await mensaje.fill('un borrador');
      await mensaje.press('Home');
      for (let i = 0; i < 3; i += 1) await page.keyboard.press('ArrowRight');
      for (let i = 0; i < 4; i += 1) await page.keyboard.press('Shift+ArrowRight');

      // Vuelve a la ventana y la sesión no se puede comprobar.
      await page.route(
        '**/api/auth/sesion',
        (ruta) => ruta.fulfill({ status: 503, contentType: 'application/json', body: '{}' }),
        { times: 1 }
      );
      await recuperarFoco(page);
      await expect(reintentar).toBeVisible();
      await expect(mensaje).toBeHidden();

      // Con Tab se pasa por «Reintentar» antes de llegar al aviso: al posponerlo, vuelve ahí.
      await tabularHasta(page, posponer);
      await page.keyboard.press('Enter');
      await expect(posponer).toBeHidden();
      await expect(reintentar).toBeFocused();
      await page.keyboard.press('Enter');

      await expect(mensaje).toBeFocused();
      await expect(mensaje).toHaveValue('un borrador');
      // Escribir reemplaza lo que seguía seleccionado.
      await page.keyboard.type('X');
      await expect(mensaje).toHaveValue('un Xador');
    } finally {
      await moica.cerrar();
    }
  });
}

for (const [tituloDePrueba, respuesta, categorias, textoEsperado] of [
  [
    'control: posponer no lleva el foco a un título que tapa la barra de arriba (con resultados)',
    {
      completos: Array.from({ length: 6 }, (_, indice) =>
        servicioDeCatalogo(indice + 1, `Servicio de prueba ${indice + 1}`)
      ),
      parciales: [],
      totalCompletos: 6,
      totalParciales: 0,
      sinTotalComparable: 0,
      orden: 'RECIENTES',
      pagina: 1,
      tamano: 24,
      etiquetasRelacionadas: [],
    },
    null,
    '6 servicios',
  ],
  [
    'posponer no lleva el foco a un título que tapa la barra de arriba (con el catálogo vacío)',
    {
      completos: [],
      parciales: [],
      totalCompletos: 0,
      totalParciales: 0,
      sinTotalComparable: 0,
      orden: 'RECIENTES',
      pagina: 1,
      tamano: 24,
      etiquetasRelacionadas: [],
    },
    [],
    'Todavía no hay servicios publicados.',
  ],
] as const) {
  test(tituloDePrueba, async ({ page, baseURL }) => {
    const moica = await servirConVersiones(baseURL!);
    const posponer = page.getByRole('button', { name: 'Ahora no' });
    try {
      await page.route('**/api/servicios/busqueda*', (ruta) =>
        ruta.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(respuesta),
        })
      );
      if (categorias !== null) {
        await page.route('**/api/catalogos/categorias', (ruta) =>
          ruta.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify(categorias),
          })
        );
      }
      await page.setViewportSize({ width: 1280, height: 600 });
      await page.goto(`${moica.origen}/explorar`);
      await expect
        .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
        .toBe(true);
      const titulo = page.getByRole('heading', { level: 1 });
      await expect(titulo).toBeVisible();
      await expect(page.getByText(textoEsperado)).toBeVisible();
      if (categorias !== null) {
        await expect(page.getByText('Todavía no hay categorías.')).toBeVisible();
      }
      moica.publicarOtraVersion();
      await volverAPrimerPlano(page);
      await expect(posponer).toBeVisible();

      // El título sigue dentro de la ventana, pero detrás de la barra.
      await titulo.evaluate((h1) => scrollBy(0, h1.getBoundingClientRect().top - 5));
      expect(await titulo.evaluate((h1) => h1.getBoundingClientRect().top)).toBeCloseTo(5, 0);
      await posponer.click();

      await expect(page.getByRole('main')).toBeFocused();
    } finally {
      await moica.cerrar();
    }
  });
}

for (const [ancho, alto, destino] of [
  [320, 300, 'banner'],
  [667, 375, 'banner'],
  [320, 568, 'main'],
] as const) {
  test(`posponer en Explorar a ${ancho}×${alto} con el teclado deja el foco en una zona visible`, async ({
    page,
    baseURL,
  }) => {
    const moica = await servirConVersiones(baseURL!);
    const posponer = page.getByRole('button', { name: 'Ahora no' });
    try {
      await page.setViewportSize({ width: ancho, height: alto });
      await page.goto(`${moica.origen}/explorar`);
      await expect
        .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
        .toBe(true);
      await expect(page.getByRole('heading', { level: 1 })).toBeAttached();
      moica.publicarOtraVersion();
      await volverAPrimerPlano(page);
      await expect(posponer).toBeVisible();
      await page.evaluate(() => scrollTo(0, 0));
      await posponer.focus();
      await posponer.press('Enter');
      await expect(posponer).toBeHidden();

      const foco = await page.evaluate(() => {
        const activo = document.activeElement;
        if (!(activo instanceof HTMLElement)) {
          return { etiqueta: null, visible: 0 };
        }
        const { left, top, bottom } = activo.getBoundingClientRect();
        const desde = Math.max(top, 0);
        const hasta = Math.min(bottom, window.innerHeight);
        let visible = 0;
        for (let y = desde; y < hasta; y += 1) {
          const tramo = Math.min(1, hasta - y);
          if (activo.contains(document.elementFromPoint(left + 1, y + tramo / 2))) {
            visible += tramo;
          }
        }
        return { etiqueta: activo.tagName, visible };
      });
      await expect(page.getByRole(destino)).toBeFocused();
      expect(foco.visible, `el foco quedó en ${foco.etiqueta}`).toBeGreaterThan(0);
    } finally {
      await moica.cerrar();
    }
  });
}

function servicioDeCatalogo(id: number, nombre: string) {
  return {
    idServicioPublicado: id,
    nombre,
    descripcion: 'Servicio fijado para la prueba de foco.',
    precioReferencia: null,
    moneda: 'NIO',
    modalidadPrecio: 'A_CONVENIR',
    unidadPrecio: null,
    unidadPersonalizada: null,
    precioNegociable: true,
    idCategoriaServicio: 1,
    nombreCategoria: 'Hogar y mantenimiento',
    idSubcategoriaServicio: 1,
    nombreSubcategoria: 'Plomería',
    idCategoriaSecundaria: null,
    nombreCategoriaSecundaria: null,
    etiquetaCoincidente: null,
    imagenPrincipal: null,
    prestador: {
      idPrestador: 1,
      nombrePublico: 'Taller La Esperanza',
      urlImagenPerfil: null,
      descripcion: 'Prestador de ejemplo.',
      tipoPrestador: 'INDEPENDIENTE',
      municipioPrincipal: {
        idMunicipio: 3,
        nombreMunicipio: 'Managua',
        nombreDepartamento: 'Managua',
      },
      descripcionCobertura: 'Managua.',
      disponibilidad: 'DISPONIBLE',
      nivelVerificacion: 'VERIFICADO_BASICO',
      significadoVerificacion: 'Identidad revisada.',
      advertenciaDeInsignia: 'Referencia documental.',
    },
    reputacionPrestador: {
      rol: 'PRESTADOR',
      promedio: 4.5,
      cantidad: 2,
      desglose: [
        { estrellas: 5, cantidad: 1 },
        { estrellas: 4, cantidad: 1 },
        { estrellas: 3, cantidad: 0 },
        { estrellas: 2, cantidad: 0 },
        { estrellas: 1, cantidad: 0 },
      ],
    },
  };
}

test('el aviso no tapa el control que tiene el foco', async ({ page, baseURL }) => {
  const moica = await servirConVersiones(baseURL!);
  try {
    await abrirAcceso(page, moica.origen);
    moica.publicarOtraVersion();
    await volverAPrimerPlano(page);
    await expect(page.getByRole('button', { name: 'Actualizar' })).toBeVisible();

    for (const [width, height] of [
      [320, 568],
      [375, 667],
      [320, 300],
      [768, 1024],
    ] as const) {
      await page.setViewportSize({ width, height });
      const correo = page.getByLabel('Correo electrónico');
      // Vacío y enviado: los errores empujan hacia abajo lo que viene después.
      await correo.fill('');
      await correo.press('Enter');
      await expect(page.getByRole('alert').first()).toBeVisible();
      await correo.focus();
      for (const tecla of ['Tab', 'Shift+Tab']) {
        for (let paso = 1; paso <= 12; paso += 1) {
          await page.keyboard.press(tecla);
          await expect
            .poll(() => focoTapado(page), {
              message: `${width}×${height}, ${tecla} ${paso}`,
              timeout: 2_000,
            })
            .toBeNull();
        }
      }
    }
  } finally {
    await moica.cerrar();
  }
});

test('en una pantalla baja, el aviso no deja a la vista solo el borde de un campo alto', async ({
  page,
  baseURL,
}) => {
  const servicio = await crearPrestadorApi(identificadorUnico('pwa-alto'));
  await iniciarSesionEnPagina(page, await crearCuentaApi('pwa-alto', 'Cliente PWA'));
  const moica = await servirConVersiones(baseURL!);
  try {
    await page.setViewportSize({ width: 320, height: 300 });
    await page.goto(`${moica.origen}/explorar/servicios/${servicio.idServicio}/solicitar`);
    await expect
      .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
      .toBe(true);
    const campo = page.locator('main textarea').first();
    const arriba = () => campo.evaluate((nodo) => nodo.getBoundingClientRect().top);
    await campo.evaluate((nodo) => {
      nodo.focus({ preventScroll: true });
      scrollBy(0, nodo.getBoundingClientRect().top - 130);
    });
    expect(await arriba()).toBeCloseTo(130, 0);

    moica.publicarOtraVersion();
    await volverAPrimerPlano(page);
    const aviso = page.locator('[aria-live]', {
      has: page.getByRole('button', { name: 'Actualizar' }),
    });
    await expect(aviso).toBeVisible();
    const alto = await campo.evaluate((nodo) => nodo.getBoundingClientRect().height);
    const borde = await aviso.evaluate((nodo) => nodo.getBoundingClientRect().top);
    expect(alto).toBeGreaterThan(borde - 8);

    await expect.poll(arriba).toBeLessThan(10);
    await expect(campo).toBeFocused();
  } finally {
    await moica.cerrar();
  }
});

test('recorrer el aviso con Tab no desplaza la página', async ({ page, baseURL }) => {
  const moica = await servirConVersiones(baseURL!);
  try {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto(moica.origen);
    await expect
      .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
      .toBe(true);
    moica.publicarOtraVersion();
    await volverAPrimerPlano(page);
    await expect(page.getByRole('button', { name: 'Actualizar' })).toBeVisible();

    // El último control antes del aviso, sin moverse de donde se está leyendo.
    await page.evaluate(() => {
      scrollTo(0, 100);
      const enlaces = document.querySelectorAll<HTMLElement>('footer a');
      enlaces[enlaces.length - 1]?.focus({ preventScroll: true });
    });
    for (const boton of ['Actualizar', 'Ahora no']) {
      await page.keyboard.press('Tab');
      await expect(page.getByRole('button', { name: boton })).toBeFocused();
      expect(await page.evaluate(() => scrollY)).toBe(100);
    }
  } finally {
    await moica.cerrar();
  }
});

/** Abre el acceso y espera a que el service worker controle la página. */
async function abrirAcceso(page: Page, origen: string) {
  await page.goto(`${origen}/iniciar-sesion`);
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
    .toBe(true);
}

/** Llega a un control como quien usa el teclado, sin contar cuántos hay en el camino. */
async function tabularHasta(page: Page, control: Locator) {
  await expect(async () => {
    await page.keyboard.press('Tab');
    await expect(control).toBeFocused({ timeout: 100 });
  }).toPass({ intervals: [0], timeout: 15_000 });
}

const volverAPrimerPlano = (page: Page) =>
  page.evaluate(() => document.dispatchEvent(new Event('visibilitychange', { bubbles: true })));

/** El navegador junta una búsqueda con la que ya está en curso, y se perdería lo que se publique. */
const terminarBusqueda = (page: Page) =>
  page.evaluate(async () => {
    await (await navigator.serviceWorker.ready).update();
  });

const hayVersionEnEspera = (page: Page) =>
  page.evaluate(async () => (await navigator.serviceWorker.ready).waiting !== null);

/** El control con foco si el aviso le tapa algo, contorno incluido, o `null` si se ve entero. */
const focoTapado = (page: Page) =>
  page.evaluate(() => {
    const activo = document.activeElement;
    const aviso = [...document.querySelectorAll('button')]
      .find((boton) => boton.textContent === 'Actualizar')
      ?.closest('[aria-live]');
    if (!activo || !aviso || activo === document.body || aviso.contains(activo)) {
      return null;
    }
    const control = activo.getBoundingClientRect();
    const borde = aviso.getBoundingClientRect().top;
    const { outlineWidth, outlineOffset } = getComputedStyle(activo);
    const contorno = parseFloat(outlineWidth) + parseFloat(outlineOffset);
    return control.bottom + contorno >= borde
      ? `${activo.tagName} ${activo.textContent}: ${control.bottom} > ${borde}`
      : null;
  });

/**
 * Sirve la misma aplicación desde otro puerto y permite cambiar su service worker.
 *
 * Playwright no intercepta la búsqueda de actualizaciones, que hace el navegador y no la página.
 * Basta con que `sw.js` tenga otros bytes para que sea una versión nueva.
 */
async function servirConVersiones(destino: string) {
  let version = 1;
  let busquedas = 0;
  const servidor = createServer((peticion, respuesta) => {
    busquedas += Number(peticion.url === '/sw.js');
    void (async () => {
      const original = await fetch(new URL(peticion.url ?? '/', destino), {
        headers: { Cookie: peticion.headers.cookie ?? '' },
      });
      const cuerpo = Buffer.from(await original.arrayBuffer());
      respuesta.writeHead(original.status, {
        'Content-Type': original.headers.get('Content-Type') ?? 'application/octet-stream',
        'Cache-Control': 'no-cache',
      });
      respuesta.end(peticion.url === '/sw.js' ? `${cuerpo}\n// versión ${version}` : cuerpo);
    })().catch(() => respuesta.destroy());
  });
  await new Promise<void>((listo) => servidor.listen(0, '127.0.0.1', listo));
  return {
    origen: `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`,
    /** Cuántas veces se pidió `sw.js`: Playwright no ve esas peticiones. */
    busquedas: () => busquedas,
    publicarOtraVersion: () => {
      version += 1;
    },
    cerrar: () => {
      servidor.closeAllConnections();
      return new Promise((listo) => servidor.close(listo));
    },
  };
}

/** Devuelve todas las URL guardadas por el service worker en cualquier cache. */
async function recursosEnCache(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const urls: string[] = [];
    for (const nombre of await caches.keys()) {
      for (const entrada of await (await caches.open(nombre)).keys()) urls.push(entrada.url);
    }
    return urls;
  });
}

/**
 * La cache solo puede contener el cascaron estatico. Cualquier ruta de `/api`, del
 * chat, de los contactos, de un expediente, de administracion o de la sesion queda
 * fuera por construccion: no encaja en esta lista.
 */
async function comprobarCacheSoloEstatica(page: Page) {
  for (const recurso of await recursosEnCache(page)) {
    expect(new URL(recurso).pathname, `recurso cacheado ${recurso}`).toMatch(
      /^\/(?:index\.html|registerSW\.js|manifest\.webmanifest|icono-(192|512)\.png|assets\/[^/]+\.(?:js|css))$/
    );
  }
}
