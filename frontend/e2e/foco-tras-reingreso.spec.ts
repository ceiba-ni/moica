import AxeBuilder from '@axe-core/playwright';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';

import {
  contratarApi,
  crearPrestadorApi,
  crearSolicitudPendienteApi,
  iniciarSesion,
  mutar,
  recuperarFoco,
  retener,
  type CuentaE2E,
  type ServicioE2E,
} from './support';

/** Pasado este plazo el cliente abandona la petición y el 2xx retenido ya no le sirve. */
const PLAZO_DEL_CLIENTE_MS = 10_000;

const ACCIONES = {
  aceptar: {
    boton: 'Aceptar oferta',
    confirmar: 'Sí, contratar',
    sufijo: 'aceptacion',
    seccion: 'titulo-acuerdo',
    resultado: /Acuerdo 1, vigente/,
    estado: { estadoActual: 'ACEPTADA', oferta: 'ACEPTADA' },
  },
  rechazar: {
    boton: 'Rechazar oferta',
    confirmar: 'Sí, rechazar la oferta',
    sufijo: 'oferta/rechazo',
    seccion: 'titulo-oferta',
    resultado: /Rechazaste la oferta de/,
    estado: { estadoActual: 'PENDIENTE', oferta: 'RECHAZADA' },
  },
} as const;

type Accion = keyof typeof ACCIONES;
type SesionLeida = { sesion: { fechaInicio: string } };

const inicioDeSesion = async (pagina: Page) => {
  const respuesta = await pagina.context().request.get('/api/auth/sesion');
  return Date.parse(((await respuesta.json()) as SesionLeida).sesion.fechaInicio);
};

async function volverAEntrar(pagina: Page, cliente: CuentaE2E) {
  const api = pagina.context().request;
  await mutar(api, 'DELETE', '/api/auth/sesion', {});
  await iniciarSesion(api, cliente);
}

/** Vuelve a la pestaña y espera a que lea quién está y se destape. */
async function leerLaSesion(pagina: Page): Promise<number> {
  const leida = pagina.waitForResponse(
    (r) => r.url().endsWith('/api/auth/sesion') && r.request().method() === 'GET'
  );
  await recuperarFoco(pagina);
  const { sesion } = (await (await leida).json()) as SesionLeida;
  await expect(pagina.getByText('Comprobando tu sesión…')).toHaveCount(0);
  return Date.parse(sesion.fechaInicio);
}

/** Congela el detalle actual y retiene el POST hasta que la prueba lo suelte. */
async function retenerYConfirmar(pagina: Page, idSolicitud: number, sufijo: string) {
  // `fechaInicio` va en segundos: la entrada siguiente tiene que caer en otro.
  const inicio = await inicioDeSesion(pagina);
  await expect.poll(() => Date.now()).toBeGreaterThan(inicio + 1_000);

  // El resultado solo puede llegar con el 2xx retenido, no con la consulta periódica.
  const detalle = `/api/solicitudes/${idSolicitud}`;
  const anterior = await (await pagina.request.get(detalle)).text();
  let suelta = false;
  await pagina.route(`**${detalle}`, (ruta) =>
    suelta ? ruta.continue() : ruta.fulfill({ contentType: 'application/json', body: anterior })
  );
  const respuesta = await retener(pagina, `**${detalle}/${sufijo}`, 'POST');
  const enviada = Date.now();
  await pagina.keyboard.press('Enter');
  await respuesta.llego;
  return {
    inicio,
    soltar: () => {
      suelta = true;
      respuesta.soltar();
      expect(Date.now() - enviada, 'el 2xx se soltó tarde').toBeLessThan(PLAZO_DEL_CLIENTE_MS);
    },
  };
}

/** Otra pestaña del mismo navegador, lista para cerrar sesión y volver a entrar por su interfaz. */
async function otraPestana(contexto: BrowserContext, cliente: CuentaE2E) {
  const otra = await contexto.newPage();
  await otra.goto('/para-empresas');
  const cuenta = otra.getByRole('button', { name: /^Hola,/ });
  await expect(cuenta).toBeVisible();
  return {
    async salir() {
      await cuenta.click();
      await otra.getByRole('button', { name: 'Cerrar sesión' }).click();
      await otra.waitForURL('**/iniciar-sesion*');
    },
    async entrar() {
      await otra.getByLabel('Correo electrónico').fill(cliente.correo);
      await otra.getByLabel('Contraseña', { exact: true }).fill(cliente.clave);
      await otra.getByRole('button', { name: 'Iniciar sesión' }).click();
      await otra.waitForURL((url) => url.pathname !== '/iniciar-sesion');
    },
  };
}

/**
 * Retiene todo lo que el servidor conteste sobre la sesión de esta pestaña.
 *
 * `retener` avisa solo de la primera consulta; acá importa qué trae cada una: `sinNadie`, que ya
 * hay un 401 retenido, y `conOtraEntrada`, que ya hay una sesión distinta de `anterior`.
 */
async function retenerLaSesion(pagina: Page, anterior: number) {
  let soltar = () => {};
  const permiso = new Promise<void>((listo) => (soltar = listo));
  let avisarSinNadie = () => {};
  const sinNadie = new Promise<void>((listo) => (avisarSinNadie = listo));
  let avisarOtraEntrada = () => {};
  const conOtraEntrada = new Promise<void>((listo) => (avisarOtraEntrada = listo));
  await pagina.route('**/api/auth/sesion', async (ruta) => {
    if (ruta.request().method() !== 'GET') return ruta.fallback();
    const respuesta = await ruta.fetch();
    if (respuesta.status() === 401) {
      avisarSinNadie();
    } else {
      const { sesion } = (await respuesta.json()) as SesionLeida;
      if (Date.parse(sesion.fechaInicio) !== anterior) avisarOtraEntrada();
    }
    await permiso;
    await ruta.fulfill({ response: respuesta });
  });
  return { sinNadie, conOtraEntrada, soltar };
}

test.describe('El éxito de una sesión anterior no mueve el foco (#161)', () => {
  let servicio: ServicioE2E;

  test.beforeAll(async () => {
    servicio = await crearPrestadorApi('reingreso');
  });

  /** Una oferta por responder, con el chat ya autorizado: se puede escribir antes de contratar. */
  async function ofertaConChat(contexto: BrowserContext) {
    const { cliente, idSolicitud } = await crearSolicitudPendienteApi(servicio);
    const ruta = `/api/solicitudes/${idSolicitud}`;
    const api = contexto.request;
    await iniciarSesion(api, servicio);
    const pedida = (await mutar(api, 'POST', `${ruta}/contacto`, {})) as {
      peticionContacto: { idPeticionContacto: number };
    };
    await mutar(api, 'POST', `${ruta}/oferta`, {
      revisionVista: 0,
      importe: 800,
      unidadPrecio: 'TRABAJO',
      alcance: 'Cambiar el sifón y sellar la fuga.',
      fechaServicio: '2099-01-20T09:00:00-06:00',
    });
    await iniciarSesion(api, cliente);
    const { idPeticionContacto } = pedida.peticionContacto;
    await mutar(api, 'POST', `${ruta}/contacto/${idPeticionContacto}/autorizacion`, {});
    return { cliente, idSolicitud };
  }

  /** Confirma solo con teclado. El servidor ya hizo lo pedido, pero su 2xx queda retenido. */
  async function confirmarYRetener(pagina: Page, idSolicitud: number, accion: Accion) {
    const { boton, confirmar, sufijo } = ACCIONES[accion];
    await pagina.goto(`/solicitudes/${idSolicitud}`);
    await pagina.getByRole('button', { name: boton }).press('Enter');
    await pagina.keyboard.press('Tab');
    await expect(pagina.getByRole('button', { name: confirmar })).toBeFocused();
    return retenerYConfirmar(pagina, idSolicitud, sufijo);
  }

  const estadoEnElServidor = async (pagina: Page, idSolicitud: number) => {
    const respuesta = await pagina.request.get(`/api/solicitudes/${idSolicitud}`);
    const { estadoActual, oferta } = (await respuesta.json()) as {
      estadoActual: string;
      oferta: { estado: string };
    };
    return { estadoActual, oferta: oferta.estado };
  };

  for (const accion of ['aceptar', 'rechazar'] as const) {
    test(`al ${accion}, si ya se volvió a entrar, el foco y lo escrito siguen en el chat`, async ({
      page,
      context,
    }) => {
      const { resultado, seccion, estado } = ACCIONES[accion];
      const { cliente, idSolicitud } = await ofertaConChat(context);
      const { inicio, soltar } = await confirmarYRetener(page, idSolicitud, accion);
      await volverAEntrar(page, cliente);
      expect(await leerLaSesion(page)).not.toBe(inicio);

      const mensaje = page.getByRole('textbox', { name: 'Mensaje', exact: true });
      await mensaje.click();
      await page.keyboard.type('Llevo la llave');
      await expect(page.getByText(resultado)).toHaveCount(0);
      soltar();

      await expect(page.getByText(resultado)).toBeVisible();
      await expect(page.getByText(/Tardamos demasiado/)).toHaveCount(0);
      await expect(mensaje).toBeFocused();
      // Lo que se siga escribiendo cae donde se estaba escribiendo.
      await page.keyboard.type(' de la bodega');
      await expect(mensaje).toHaveValue('Llevo la llave de la bodega');
      expect(await estadoEnElServidor(page, idSolicitud)).toEqual(estado);
      const accesibilidad = await new AxeBuilder({ page })
        .include(`section[aria-labelledby="${seccion}"]`)
        .analyze();
      expect(accesibilidad.violations).toEqual([]);
    });
  }

  test('si el éxito llega con el detalle tapado y la sesión es la misma, al destaparse enfoca el acuerdo', async ({
    page,
    context,
  }) => {
    const { idSolicitud } = await ofertaConChat(context);
    const { soltar } = await confirmarYRetener(page, idSolicitud, 'aceptar');
    const sesion = await retener(page, '**/api/auth/sesion', 'GET');
    await recuperarFoco(page);
    await sesion.llego;
    await expect(page.getByText('Comprobando tu sesión…')).toBeVisible();
    soltar();
    const acuerdo = page.locator('#titulo-acuerdo');
    await expect(acuerdo).toBeAttached();
    await expect(acuerdo).toBeHidden();
    await expect(page.locator('body')).toBeFocused();

    sesion.soltar();
    await expect(acuerdo).toBeFocused();
    await expect(page.getByText(/Tardamos demasiado/)).toHaveCount(0);
  });

  test('con dos pestañas, salir en una lleva la otra a iniciar sesión y el éxito tardío no trae nada', async ({
    page,
    context,
  }) => {
    const { cliente, idSolicitud } = await ofertaConChat(context);
    const otra = await otraPestana(context, cliente);
    const { soltar } = await confirmarYRetener(page, idSolicitud, 'aceptar');
    await otra.salir();
    // Se entera por el canal, sin recuperar la ventana y antes de que se vuelva a entrar.
    await page.waitForURL('**/iniciar-sesion*');
    await otra.entrar();

    const tardia = page.waitForResponse((r) => r.url().endsWith('/aceptacion'));
    soltar();
    expect((await tardia).status()).toBe(200);
    // Da tiempo a que se pinte algo que no debía.
    await page.waitForTimeout(400);
    await expect(page).toHaveURL(/\/iniciar-sesion/);
    await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Acuerdo' })).toHaveCount(0);
    await expect(page.locator('body')).not.toContainText('C$800');
    await expect(page.locator('body')).toBeFocused();
    expect(await estadoEnElServidor(page, idSolicitud)).toEqual(ACCIONES.aceptar.estado);
  });

  test('con dos pestañas, si la primera recién lee la sesión tras el reingreso, el foco sigue en el chat', async ({
    page,
    context,
  }) => {
    const { cliente, idSolicitud } = await ofertaConChat(context);
    const otra = await otraPestana(context, cliente);
    const { inicio, soltar } = await confirmarYRetener(page, idSolicitud, 'aceptar');
    const mensaje = page.getByRole('textbox', { name: 'Mensaje', exact: true });
    await mensaje.click();
    await page.keyboard.type('Llevo la llave');

    // Red lenta. Al salir en la otra, esta pregunta y el servidor le contesta 401, que no llega a
    // recibir: al volver a entrar, el segundo aviso cancela esa consulta y lanza otra. Hay que
    // esperar a que esa otra traiga la entrada nueva; si se soltara antes, se entregaría el 401.
    const sesion = await retenerLaSesion(page, inicio);
    await otra.salir();
    await sesion.sinNadie;
    await otra.entrar();
    await sesion.conOtraEntrada;
    await expect(page.getByText('Comprobando tu sesión…')).toBeVisible();
    sesion.soltar();
    await expect(page.getByText('Comprobando tu sesión…')).toHaveCount(0);
    await expect(mensaje).toBeFocused();
    soltar();

    await expect(page.getByText(ACCIONES.aceptar.resultado)).toBeVisible();
    await expect(page.getByText(/Tardamos demasiado/)).toHaveCount(0);
    await expect(mensaje).toBeFocused();
    await expect(mensaje).toHaveValue('Llevo la llave');
    expect(await estadoEnElServidor(page, idSolicitud)).toEqual(ACCIONES.aceptar.estado);
  });
});

const CAMBIOS = {
  proponer: {
    boton: 'Proponer un cambio',
    confirmar: 'Enviar la propuesta',
    sufijo: 'ajuste',
    resultado: /Propusiste un cambio/,
    estado: { acuerdo: { numero: 1, importe: 750 }, ajuste: { estado: 'VIGENTE', importe: 900 } },
  },
  aceptar: {
    boton: 'Aceptar el cambio',
    confirmar: 'Sí, aceptar el cambio',
    sufijo: 'ajuste/aceptacion',
    resultado: /Acuerdo 2, vigente/,
    estado: { acuerdo: { numero: 2, importe: 950 }, ajuste: { estado: 'ACEPTADO', importe: 950 } },
  },
  rechazar: {
    boton: 'Rechazar',
    confirmar: 'Sí, rechazar el cambio',
    sufijo: 'ajuste/rechazo',
    resultado: /Rechazaste el cambio a C\$950\./,
    estado: { acuerdo: { numero: 1, importe: 750 }, ajuste: { estado: 'RECHAZADO', importe: 950 } },
  },
  retirar: {
    boton: 'Retirar la propuesta',
    confirmar: 'Sí, retirar la propuesta',
    sufijo: 'ajuste/retiro',
    resultado: /Retiraste el cambio a C\$950\./,
    estado: { acuerdo: { numero: 1, importe: 750 }, ajuste: { estado: 'RETIRADO', importe: 950 } },
  },
} as const;

type Cambio = keyof typeof CAMBIOS;

test.describe('El éxito tardío de un cambio de acuerdo no mueve el foco (#181)', () => {
  let servicio: ServicioE2E;

  test.beforeAll(async () => {
    servicio = await crearPrestadorApi('reingreso-acuerdo');
  });

  async function tabHasta(pagina: Page, objetivo: ReturnType<Page['locator']>) {
    await expect(objetivo).toBeVisible();
    for (let i = 0; i < 60; i++) {
      if (await objetivo.evaluate((nodo) => nodo === document.activeElement)) return;
      await pagina.keyboard.press('Tab');
    }
    await expect(objetivo).toBeFocused();
  }

  /** Deja una solicitud contratada en C$750 y la propuesta que necesita cada operación. */
  async function contratadaPara(contexto: BrowserContext, cambio: Cambio) {
    const { cliente, idSolicitud } = await crearSolicitudPendienteApi(servicio);
    await contratarApi(servicio, cliente, idSolicitud, 750);
    const api = contexto.request;
    if (cambio !== 'proponer') {
      await iniciarSesion(api, cambio === 'retirar' ? cliente : servicio);
      await mutar(api, 'POST', `/api/solicitudes/${idSolicitud}/ajuste`, {
        acuerdoVisto: 1,
        revisionVista: 0,
        precio: {
          importe: 950,
          unidadPrecio: 'TRABAJO',
          unidadPersonalizada: null,
          cantidad: null,
        },
        fechaServicio: null,
        alcance: null,
        motivo: 'El tubo está roto.',
      });
    }
    await iniciarSesion(api, cliente);
    return { cliente, idSolicitud };
  }

  /** Recorre la operación solo con teclado hasta confirmar y retiene su 2xx. */
  async function confirmarCambioYRetener(pagina: Page, idSolicitud: number, cambio: Cambio) {
    const { boton, confirmar, sufijo } = CAMBIOS[cambio];
    await pagina.goto(`/solicitudes/${idSolicitud}`);
    await pagina.getByRole('button', { name: boton }).press('Enter');
    if (cambio === 'proponer') {
      await tabHasta(pagina, pagina.getByRole('checkbox', { name: /^Precio/ }));
      await pagina.keyboard.press('Space');
      await tabHasta(pagina, pagina.getByLabel('Importe en córdobas'));
      await pagina.keyboard.press('ControlOrMeta+a');
      await pagina.keyboard.type('900');
      await tabHasta(pagina, pagina.getByLabel('Por qué lo proponés'));
      await pagina.keyboard.type('El tubo está roto.');
      await tabHasta(pagina, pagina.getByRole('button', { name: confirmar }));
    } else {
      await pagina.keyboard.press('Tab');
      await expect(pagina.getByRole('button', { name: confirmar })).toBeFocused();
    }
    return retenerYConfirmar(pagina, idSolicitud, sufijo);
  }

  const estadoDelAcuerdo = async (pagina: Page, idSolicitud: number) => {
    const respuesta = await pagina.request.get(`/api/solicitudes/${idSolicitud}`);
    const { acuerdo, ajuste } = (await respuesta.json()) as {
      acuerdo: { numero: number; importe: number };
      ajuste: { estado: string; importe: number } | null;
    };
    return {
      acuerdo: { numero: acuerdo.numero, importe: acuerdo.importe },
      ajuste: ajuste === null ? null : { estado: ajuste.estado, importe: ajuste.importe },
    };
  };

  for (const cambio of ['proponer', 'aceptar', 'rechazar', 'retirar'] as const) {
    test(`al ${cambio} un cambio, si ya se volvió a entrar, el foco y lo escrito siguen en el chat`, async ({
      page,
      context,
    }) => {
      const { resultado, estado } = CAMBIOS[cambio];
      const { cliente, idSolicitud } = await contratadaPara(context, cambio);
      const { inicio, soltar } = await confirmarCambioYRetener(page, idSolicitud, cambio);
      await volverAEntrar(page, cliente);
      expect(await leerLaSesion(page)).not.toBe(inicio);

      const mensaje = page.getByRole('textbox', { name: 'Mensaje', exact: true });
      await mensaje.click();
      await page.keyboard.type('Llevo la llave');
      await expect(page.getByText(resultado)).toHaveCount(0);
      soltar();

      await expect(page.getByText(resultado)).toBeVisible();
      await expect(page.getByText(/Tardamos demasiado/)).toHaveCount(0);
      await expect(mensaje).toBeFocused();
      await page.keyboard.type(' de la bodega');
      await expect(mensaje).toHaveValue('Llevo la llave de la bodega');
      expect(await estadoDelAcuerdo(page, idSolicitud)).toEqual(estado);
      const accesibilidad = await new AxeBuilder({ page })
        .include('section[aria-labelledby="titulo-acuerdo"]')
        .analyze();
      expect(accesibilidad.violations).toEqual([]);
    });
  }

  test('al aceptar un cambio con el detalle tapado y la misma sesión, al destaparse enfoca «Cambios del acuerdo»', async ({
    page,
    context,
  }) => {
    const { idSolicitud } = await contratadaPara(context, 'aceptar');
    const { soltar } = await confirmarCambioYRetener(page, idSolicitud, 'aceptar');
    const sesion = await retener(page, '**/api/auth/sesion', 'GET');
    await recuperarFoco(page);
    await sesion.llego;
    await expect(page.getByText('Comprobando tu sesión…')).toBeVisible();
    soltar();

    const cambios = page.locator('[role="group"][aria-label="Cambios del acuerdo"]');
    await expect(cambios).toBeAttached();
    await expect(cambios).toBeHidden();
    await expect(cambios).toContainText('Aceptaste el cambio. El acuerdo es de C$950.');
    await expect(page.locator('body')).toBeFocused();

    sesion.soltar();
    await expect(cambios).toBeFocused();
    await expect(page.getByText(CAMBIOS.aceptar.resultado)).toBeVisible();
    await expect(page.getByText(/Tardamos demasiado/)).toHaveCount(0);
  });

  // Control previo: ya pasaba antes del arreglo porque salir desmonta el detalle.
  test('control: con dos pestañas y un cambio de acuerdo, salir en una desmonta el detalle y el éxito tardío no trae nada', async ({
    page,
    context,
  }) => {
    const { cliente, idSolicitud } = await contratadaPara(context, 'aceptar');
    const otra = await otraPestana(context, cliente);
    const { soltar } = await confirmarCambioYRetener(page, idSolicitud, 'aceptar');
    await otra.salir();
    await page.waitForURL('**/iniciar-sesion*');
    await otra.entrar();

    const tardia = page.waitForResponse((r) => r.url().endsWith('/ajuste/aceptacion'));
    soltar();
    expect((await tardia).status()).toBe(200);
    await page.waitForTimeout(400);
    await expect(page).toHaveURL(/\/iniciar-sesion/);
    await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Acuerdo' })).toHaveCount(0);
    await expect(page.locator('body')).not.toContainText('C$950');
    await expect(page.locator('body')).not.toContainText('C$750');
    await expect(page.locator('body')).toBeFocused();
    expect(await estadoDelAcuerdo(page, idSolicitud)).toEqual(CAMBIOS.aceptar.estado);
  });

  test('con dos pestañas y un cambio de acuerdo, si la primera recién lee la sesión tras el reingreso, el foco sigue en el chat', async ({
    page,
    context,
  }) => {
    const { cliente, idSolicitud } = await contratadaPara(context, 'aceptar');
    const otra = await otraPestana(context, cliente);
    const { inicio, soltar } = await confirmarCambioYRetener(page, idSolicitud, 'aceptar');
    const mensaje = page.getByRole('textbox', { name: 'Mensaje', exact: true });
    await mensaje.click();
    await page.keyboard.type('Llevo la llave');

    const sesion = await retenerLaSesion(page, inicio);
    await otra.salir();
    await sesion.sinNadie;
    await otra.entrar();
    await sesion.conOtraEntrada;
    await expect(page.getByText('Comprobando tu sesión…')).toBeVisible();
    sesion.soltar();
    await expect(page.getByText('Comprobando tu sesión…')).toHaveCount(0);
    await expect(mensaje).toBeFocused();
    soltar();

    await expect(page.getByText(CAMBIOS.aceptar.resultado)).toBeVisible();
    await expect(page.getByText(/Tardamos demasiado/)).toHaveCount(0);
    await expect(mensaje).toBeFocused();
    await expect(mensaje).toHaveValue('Llevo la llave');
    expect(await estadoDelAcuerdo(page, idSolicitud)).toEqual(CAMBIOS.aceptar.estado);
  });
});
