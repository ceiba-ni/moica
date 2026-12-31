import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type Page } from '@playwright/test';

import {
  crearPrestadorApi,
  crearSolicitudPendienteApi,
  E2E_PASSWORD,
  type CuentaE2E,
  type ServicioE2E,
  identificadorUnico,
  iniciarSesionEnPagina,
  revisarEnCadaAncho,
} from './support';

async function proponer(pagina: Page, boton: string, importe: string) {
  await pagina.getByRole('button', { name: boton }).click();
  await pagina.getByLabel('Importe en córdobas').fill(importe);
  await pagina.getByLabel('Fecha y hora del servicio').fill('2099-01-20T09:00');
  await pagina.getByLabel('Qué incluye').fill('Cambiar el sifón y sellar la fuga.');
  await pagina.getByRole('button', { name: 'Enviar oferta' }).click();
}

async function cambiarOfertaMientrasConfirma(
  browser: Browser,
  servicio: ServicioE2E,
  accion: { boton: string; confirmar: string; sufijo: string }
) {
  const { cliente, idSolicitud } = await crearSolicitudPendienteApi(servicio);
  const prestadorPage = await (await browser.newContext()).newPage();
  const clientePage = await (await browser.newContext()).newPage();
  await iniciarSesionEnPagina(prestadorPage, servicio);
  await iniciarSesionEnPagina(clientePage, cliente);
  await prestadorPage.goto(`/solicitudes/${idSolicitud}`);
  await proponer(prestadorPage, 'Enviar una oferta', '800');
  await expect(prestadorPage.getByText(/Tu oferta espera la respuesta/)).toBeVisible();

  await clientePage.goto(`/solicitudes/${idSolicitud}`);
  await clientePage.getByRole('button', { name: accion.boton }).press('Enter');
  const botonConfirmar = clientePage.getByRole('button', { name: accion.confirmar });
  await clientePage.keyboard.press('Tab');
  await expect(botonConfirmar).toBeFocused();

  // El cliente no se entera solo del cambio: hasta que responda la acción, sus consultas del
  // detalle reciben lo que ya tenía. El rechazo sí es del servidor.
  const detalle = `/api/solicitudes/${idSolicitud}`;
  const anterior = await (await clientePage.request.get(detalle)).text();
  let respondida = false;
  await clientePage.route(`**${detalle}`, (ruta) =>
    respondida ? ruta.continue() : ruta.fulfill({ contentType: 'application/json', body: anterior })
  );

  // El servidor hace esperar antes de sustituir la oferta propia: se reintenta hasta que pasa.
  await proponer(prestadorPage, 'Proponer otras condiciones', '900');
  const enviar = prestadorPage.getByRole('button', { name: 'Enviar oferta' });
  await expect(async () => {
    if (await enviar.isVisible()) await enviar.click({ timeout: 1_000 });
    await expect(prestadorPage.getByText('C$900 por trabajo')).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 45_000, intervals: [5_000] });

  const respuesta = clientePage.waitForResponse((r) => {
    const esLaAccion = r.url().endsWith(accion.sufijo);
    respondida ||= esLaAccion;
    return esLaAccion;
  });
  await clientePage.keyboard.press('Enter');
  const resultado = await respuesta;
  return {
    clientePage,
    prestadorPage,
    idSolicitud,
    botonConfirmar,
    resultado,
    aviso: clientePage.getByText(/La oferta cambió mientras la revisabas/),
  };
}

test.describe('Recorrido principal del marketplace', () => {
  let servicio: ServicioE2E;
  let cliente: CuentaE2E;
  let idSolicitud: number;

  test.beforeAll(async ({ browser }) => {
    servicio = await crearPrestadorApi('marketplace');
    cliente = {
      nombre: 'Cliente Marketplace',
      correo: `${identificadorUnico('cliente-marketplace')}@example.org`,
      clave: E2E_PASSWORD,
      idUsuario: 0,
    };
    const contexto = await browser.newContext();
    const pagina = await contexto.newPage();
    await pagina.goto('/registro');
    await pagina.getByLabel('Nombre completo').fill(cliente.nombre);
    await pagina.getByLabel('Correo electrónico').fill(cliente.correo);
    await pagina.getByLabel('Contraseña', { exact: true }).fill(cliente.clave);
    await pagina.getByLabel('Confirmar contraseña').fill(cliente.clave);
    await pagina.getByRole('button', { name: 'Registrarme' }).click();
    await pagina.waitForURL('**/iniciar-sesion*');
    await contexto.close();
  });

  test('explora, solicita, conversa, negocia, contrata, completa, califica y reporta', async ({
    browser,
  }) => {
    const clienteContexto = await browser.newContext();
    const clientePage = await clienteContexto.newPage();
    await iniciarSesionEnPagina(clientePage, cliente);

    await clientePage.goto('/explorar');
    await expect(clientePage.getByRole('heading', { name: 'Explorar servicios' })).toBeVisible();
    await clientePage.getByLabel('Buscar servicios').fill(servicio.nombreServicio);
    await clientePage.keyboard.press('Enter');
    await expect(clientePage.getByRole('link', { name: servicio.nombreServicio })).toBeVisible();
    await clientePage.getByRole('link', { name: servicio.nombreServicio }).click();
    await expect(clientePage.getByRole('heading', { name: servicio.nombreServicio })).toBeVisible();
    await clientePage.getByRole('link', { name: 'Solicitar este servicio' }).click();
    await clientePage
      .getByRole('textbox', { name: 'Qué necesitas' })
      .fill('Reparar una fuga en la cocina.');
    await clientePage
      .getByRole('textbox', { name: 'Dirección, sector o referencia' })
      .fill('Barrio Marketplace, casa 10.');
    await clientePage.getByRole('combobox', { name: 'Municipio' }).selectOption({ index: 1 });
    await clientePage.getByRole('button', { name: 'Enviar solicitud' }).click();
    await expect(clientePage.getByRole('heading', { name: servicio.nombreServicio })).toBeVisible();
    await expect(
      clientePage.locator('header').getByText('Pendiente', { exact: true })
    ).toBeVisible();
    idSolicitud = Number(new URL(clientePage.url()).pathname.split('/').pop());

    const prestadorContexto = await browser.newContext();
    const prestadorPage = await prestadorContexto.newPage();
    await iniciarSesionEnPagina(prestadorPage, servicio);
    await prestadorPage.goto('/solicitudes');
    await expect(prestadorPage.getByRole('heading', { name: 'Recibidas' })).toBeVisible();
    await prestadorPage
      .getByRole('link', { name: new RegExp(servicio.nombreServicio) })
      .first()
      .click();

    // Conversar antes de contratar: lo pide uno y lo autoriza el otro. No revela los contactos.
    await prestadorPage.getByRole('button', { name: 'Pedir conversar' }).click();
    await expect(prestadorPage.getByText(/Le pediste conversar a/)).toBeVisible();
    await clientePage.reload();
    await clientePage.getByRole('button', { name: 'Abrir el chat' }).click();
    await expect(clientePage.getByRole('textbox', { name: 'Mensaje', exact: true })).toBeVisible();
    await expect(
      clientePage.locator('header').getByText('Pendiente', { exact: true })
    ).toBeVisible();
    await expect(clientePage.getByRole('heading', { name: /^Contactos de/ })).toHaveCount(0);

    // C$800, contraoferta de C$700 y última de C$750.
    await proponer(prestadorPage, 'Enviar una oferta', '800');
    await expect(prestadorPage.getByText(/Tu oferta espera la respuesta/)).toBeVisible();
    await expect(prestadorPage.getByRole('button', { name: 'Aceptar oferta' })).toHaveCount(0);
    await clientePage.reload();
    await proponer(clientePage, 'Contraofertar', '700');
    await expect(clientePage.getByText(/Tu oferta espera la respuesta/)).toBeVisible();
    await prestadorPage.reload();
    await proponer(prestadorPage, 'Contraofertar', '750');
    await expect(prestadorPage.getByText(/Tu oferta espera la respuesta/)).toBeVisible();

    await clientePage.reload();
    await clientePage.getByRole('button', { name: 'Aceptar oferta' }).click();
    await clientePage.getByRole('button', { name: 'Sí, contratar' }).click();
    const acuerdo = clientePage.getByRole('region', { name: 'Acuerdo' });
    await expect(acuerdo).toContainText('C$750');
    await expect(acuerdo).toContainText('20 de enero de 2099');
    await expect(
      clientePage.locator('header').getByText('Aceptada', { exact: true })
    ).toBeVisible();
    await expect(
      clientePage.getByRole('heading', { name: `Contactos de ${servicio.nombre}` })
    ).toBeVisible();
    await clientePage
      .getByRole('textbox', { name: 'Mensaje', exact: true })
      .fill('Ya estoy disponible para coordinar.');
    await clienteContexto.setOffline(true);
    await clientePage.getByRole('button', { name: 'Enviar', exact: true }).click();
    await expect(
      clientePage.getByRole('alert').filter({ hasText: /Revisa tu conexión/ })
    ).toBeVisible();
    await expect(clientePage.getByRole('textbox', { name: 'Mensaje', exact: true })).toHaveValue(
      'Ya estoy disponible para coordinar.'
    );
    await clienteContexto.setOffline(false);
    // La escritura fallida no se envía automáticamente al reconectar.
    const mensajes = await clientePage.request.get(`/api/solicitudes/${idSolicitud}/mensajes`);
    expect(await mensajes.text()).not.toContain('Ya estoy disponible para coordinar.');
    await clientePage.getByRole('button', { name: 'Enviar', exact: true }).click();
    await expect(clientePage.getByText('Ya estoy disponible para coordinar.')).toBeVisible();

    await prestadorPage.reload();
    await prestadorPage.getByRole('button', { name: 'Marcar como completada' }).click();
    await prestadorPage.getByRole('button', { name: 'Sí, completar' }).click();
    await expect(
      prestadorPage.locator('header').getByText('Completada', { exact: true })
    ).toBeVisible();

    await clientePage.reload();
    await expect(
      clientePage.locator('header').getByText('Completada', { exact: true })
    ).toBeVisible();
    await clientePage.getByRole('radio', { name: '5 estrellas' }).press('Space');
    await expect(clientePage.getByRole('radio', { name: '5 estrellas' })).toBeChecked();
    await clientePage.getByRole('textbox', { name: 'Comentario' }).fill('Trabajo claro y puntual.');
    await clientePage.getByRole('radio', { name: 'Público y anónimo' }).check();
    await clientePage.getByRole('button', { name: 'Guardar calificación' }).click();
    await expect(clientePage.getByText('Trabajo claro y puntual.')).toBeVisible();
    // Un visitante lo lee en el perfil sin saber quién lo escribió.
    const visitante = await browser.newContext();
    const visitantePage = await visitante.newPage();
    await visitantePage.goto(`/explorar/prestadores/${servicio.idUsuario}`);
    await expect(visitantePage.getByText('Trabajo claro y puntual.')).toBeVisible();
    await expect(visitantePage.getByText('Cliente anónimo')).toBeVisible();
    await visitante.close();
    await clientePage.getByRole('button', { name: 'Reportar un problema' }).click();
    await clientePage
      .getByRole('textbox', { name: 'Motivo' })
      .fill('El trato durante el servicio fue inapropiado.');
    await clientePage
      .getByRole('textbox', { name: 'Descripción' })
      .fill('El caso debe quedar disponible para moderación.');
    await clientePage.getByRole('button', { name: 'Enviar reporte' }).click();
    await expect(clientePage.getByText(/Tu caso quedó abierto para revisión/)).toBeVisible();

    await prestadorContexto.close();
    await clienteContexto.close();
    expect(idSolicitud).toBeGreaterThan(0);
  });

  test('tras un rechazo solo reabre la contraoferta, y contratar lleva el foco al acuerdo', async ({
    browser,
  }) => {
    const { cliente, idSolicitud } = await crearSolicitudPendienteApi(servicio);
    const prestadorPage = await (await browser.newContext()).newPage();
    const clientePage = await (await browser.newContext()).newPage();
    await iniciarSesionEnPagina(prestadorPage, servicio);
    await iniciarSesionEnPagina(clientePage, cliente);
    const pedir = prestadorPage.getByRole('button', { name: 'Pedir conversar' });

    await prestadorPage.goto(`/solicitudes/${idSolicitud}`);
    await pedir.click();
    await expect(prestadorPage.getByText(/Le pediste conversar a/)).toBeVisible();
    await clientePage.goto(`/solicitudes/${idSolicitud}`);
    await clientePage.getByRole('button', { name: 'Ahora no' }).click();
    await expect(clientePage.getByRole('button', { name: 'Pedir conversar' })).toBeVisible();

    // La oferta propia no devuelve el permiso; tampoco si se la pide directo al servidor.
    await prestadorPage.reload();
    await proponer(prestadorPage, 'Enviar una oferta', '800');
    await expect(prestadorPage.getByText(/Tu oferta espera la respuesta/)).toBeVisible();
    await expect(prestadorPage.getByText(/cuando te envíe una nueva oferta/)).toBeVisible();
    await expect(pedir).toHaveCount(0);
    const insistencia = await prestadorPage.evaluate(async (id) => {
      const token = /XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1] ?? '';
      const respuesta = await fetch(`/api/solicitudes/${id}/contacto`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': decodeURIComponent(token) },
        body: '{}',
      });
      return ((await respuesta.json()) as { codigo: string }).codigo;
    }, idSolicitud);
    expect(insistencia).toBe('CONTACTO_RECHAZADO');

    await clientePage.reload();
    await proponer(clientePage, 'Contraofertar', '700');
    await expect(clientePage.getByText(/Tu oferta espera la respuesta/)).toBeVisible();
    await prestadorPage.reload();
    await expect(pedir).toBeVisible();

    // Solo con teclado. Un fallo no manda el foco al acuerdo; contratar, sí.
    const titulo = prestadorPage.getByRole('heading', { name: 'Acuerdo' });
    await prestadorPage.getByRole('button', { name: 'Aceptar oferta' }).press('Enter');
    const contratar = prestadorPage.getByRole('button', { name: 'Sí, contratar' });
    await prestadorPage.route('**/aceptacion', (ruta) => ruta.abort());
    await contratar.press('Enter');
    await expect(prestadorPage.getByRole('alert')).toBeVisible();
    await expect(titulo).toHaveCount(0);
    await expect(contratar).toBeFocused();

    await prestadorPage.unroute('**/aceptacion');
    // Dos Enter sin pausa: el segundo llega antes de que la pantalla cambie y no envía otra.
    let aceptaciones = 0;
    prestadorPage.on('request', (pedido) => {
      if (pedido.method() === 'POST' && pedido.url().endsWith('/aceptacion')) aceptaciones++;
    });
    await prestadorPage.keyboard.press('Enter');
    await prestadorPage.keyboard.press('Enter');
    await expect(titulo).toBeFocused();
    expect(aceptaciones).toBe(1);
    await expect(titulo).toBeInViewport();
    // Contratar abre el chat aunque la conversación se hubiera rechazado.
    await expect(
      prestadorPage.getByRole('textbox', { name: 'Mensaje', exact: true })
    ).toBeVisible();
    const accesibilidad = await new AxeBuilder({ page: prestadorPage })
      .include('section[aria-labelledby="titulo-acuerdo"]')
      .analyze();
    expect(accesibilidad.violations).toEqual([]);

    await prestadorPage.reload();
    await expect(titulo).toBeVisible();
    await expect(titulo).not.toBeFocused();
    await prestadorPage.context().close();
    await clientePage.context().close();
  });

  test('si la oferta cambia mientras se confirma, el foco queda en el aviso y no se contrata', async ({
    browser,
  }) => {
    const {
      clientePage,
      prestadorPage,
      botonConfirmar: contratar,
      resultado: aceptacion,
      aviso,
    } = await cambiarOfertaMientrasConfirma(browser, servicio, {
      boton: 'Aceptar oferta',
      confirmar: 'Sí, contratar',
      sufijo: '/aceptacion',
    });
    expect(aceptacion.status()).toBe(409);
    expect(((await aceptacion.json()) as { codigo: string }).codigo).toBe('OFERTA_DESACTUALIZADA');
    await expect(aviso).toBeVisible();
    await expect(clientePage.getByText('C$900 por trabajo')).toBeVisible();
    await expect(contratar).toHaveCount(0);
    await expect(clientePage.getByRole('heading', { name: 'Acuerdo' })).toHaveCount(0);
    await expect(aviso).toBeFocused();
    await expect(aviso).toBeInViewport();
    const accesibilidad = await new AxeBuilder({ page: clientePage })
      .include('section[aria-labelledby="titulo-oferta"]')
      .analyze();
    expect(accesibilidad.violations).toEqual([]);

    // Desde el aviso se sigue con el teclado: la oferta nueva se acepta con una confirmación nueva.
    await clientePage.keyboard.press('Tab');
    await expect(clientePage.getByRole('button', { name: 'Aceptar oferta' })).toBeFocused();
    await clientePage.keyboard.press('Enter');
    await clientePage.keyboard.press('Tab');
    await clientePage.keyboard.press('Enter');
    await expect(clientePage.getByRole('heading', { name: 'Acuerdo' })).toBeFocused();
    await prestadorPage.context().close();
    await clientePage.context().close();
  });

  test('si la oferta cambia mientras se rechaza, el foco queda en el aviso y la nueva sigue vigente', async ({
    browser,
  }, testInfo) => {
    const {
      clientePage,
      prestadorPage,
      idSolicitud,
      botonConfirmar: rechazar,
      resultado: rechazo,
      aviso,
    } = await cambiarOfertaMientrasConfirma(browser, servicio, {
      boton: 'Rechazar oferta',
      confirmar: 'Sí, rechazar la oferta',
      sufijo: '/oferta/rechazo',
    });
    expect(rechazo.status()).toBe(409);
    expect(((await rechazo.json()) as { codigo: string }).codigo).toBe('OFERTA_DESACTUALIZADA');

    await expect(aviso).toBeVisible();
    await expect(clientePage.getByText('C$900 por trabajo')).toBeVisible();
    await expect(rechazar).toHaveCount(0);
    await expect(clientePage.getByRole('heading', { name: 'Acuerdo' })).toHaveCount(0);

    const detalleActual = (await (
      await clientePage.request.get(`/api/solicitudes/${idSolicitud}`)
    ).json()) as { estadoActual: string; oferta: { estado: string; revision: number } | null };
    expect(detalleActual.estadoActual).toBe('PENDIENTE');
    expect(detalleActual.oferta?.estado).toBe('VIGENTE');
    expect(detalleActual.oferta?.revision).toBe(2);

    for (const [width, height] of [
      [375, 812],
      [768, 1024],
      [1280, 900],
    ] as const) {
      await clientePage.setViewportSize({ width, height });
      await expect(aviso, `aviso visible a ${width}px`).toBeVisible();
      await expect(aviso, `aviso enfocado a ${width}px`).toBeFocused();
    }
    await expect(aviso).toBeInViewport();
    const seccion = clientePage.locator('section[aria-labelledby="titulo-oferta"]');
    const accesibilidad = await new AxeBuilder({ page: clientePage })
      .include('section[aria-labelledby="titulo-oferta"]')
      .analyze();
    expect(accesibilidad.violations).toEqual([]);

    await clientePage.keyboard.press('Tab');
    await expect(clientePage.getByRole('button', { name: 'Aceptar oferta' })).toBeFocused();

    // Comprobar desborde horizontal y accesibilidad de la sección en cada ancho.
    await revisarEnCadaAncho(seccion, 'aviso-cambio-al-rechazar', testInfo);
    await prestadorPage.context().close();
    await clientePage.context().close();
  });
});
