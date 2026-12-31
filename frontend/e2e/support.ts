import { randomUUID } from 'node:crypto';
import { TOTP } from 'otpauth';
import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import AxeBuilder from '@axe-core/playwright';
import {
  expect,
  request,
  type APIRequestContext,
  type BrowserContext,
  type Locator,
  type Page,
  type TestInfo,
} from '@playwright/test';

const execFileAsync = promisify(execFile);
const root = fileURLToPath(new URL('../..', import.meta.url));
const composeFile = `${root}/compose.smoke.yml`;
const envFile = `${root}/.env.example`;
const composeProject = process.env.MOICA_E2E_PROJECT ?? 'moica-e2e';
const composeArgs = ['compose', '--env-file', envFile, '-f', composeFile, '-p', composeProject];
const baseURL = process.env.E2E_BASE_URL ?? 'http://127.0.0.1:18081';

export const E2E_PASSWORD = `Moica1!${randomUUID()}`;

export type CuentaE2E = {
  nombre: string;
  correo: string;
  clave: string;
  idUsuario: number;
};

export type ServicioE2E = CuentaE2E & {
  idServicio: number;
  nombreServicio: string;
};

type CatalogoDepartamento = {
  municipios: Array<{ idMunicipio: number }>;
};

type CatalogoCategoria = {
  subcategorias: Array<{ idSubcategoriaServicio: number }>;
};

type RespuestaDeSesion = {
  usuario: { idUsuario: number };
};

const db = leerVariablesDeEjemplo();

export function identificadorUnico(prefijo: string): string {
  return `${prefijo}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export async function crearCuentaApi(prefijo: string, nombre = 'Persona E2E') {
  const api = await request.newContext({ baseURL });
  const correo = `${identificadorUnico(prefijo)}@example.org`;
  const cuenta = await registrar(api, nombre, correo);
  await api.dispose();
  return cuenta;
}

export async function crearPrestadorApi(prefijo: string, verificado = true): Promise<ServicioE2E> {
  const api = await request.newContext({ baseURL });
  const nombre = `Prestador ${prefijo}`;
  const cuenta = await registrar(api, nombre, `${identificadorUnico(prefijo)}@example.org`);
  await iniciarSesion(api, cuenta);

  const departamentos = (await consultar(
    api,
    '/api/catalogos/departamentos'
  )) as CatalogoDepartamento[];
  const categorias = (await consultar(api, '/api/catalogos/categorias')) as CatalogoCategoria[];
  const idMunicipio = departamentos[0]?.municipios[0]?.idMunicipio;
  const idSubcategoria = categorias[0]?.subcategorias[0]?.idSubcategoriaServicio;
  if (idMunicipio === undefined || idSubcategoria === undefined) {
    await api.dispose();
    throw new Error('El catálogo E2E no tiene municipio o subcategoría');
  }

  await mutar(api, 'POST', '/api/prestador/perfil', {
    nombrePublico: nombre,
    descripcion: 'Servicios técnicos preparados para la demostración E2E.',
    tipoPrestador: 'INDEPENDIENTE',
    idMunicipioPrincipal: idMunicipio,
    descripcionCobertura: 'Managua y alrededores.',
  });
  await mutar(api, 'POST', '/api/prestador/contactos', { contenido: '8888-0000' });

  const nombreServicio = `Reparación E2E ${prefijo}`;
  const servicio = (await mutar(api, 'POST', '/api/prestador/servicios', {
    nombre: nombreServicio,
    descripcion: 'Servicio de prueba visible para los recorridos críticos.',
    idSubcategoriaServicio: idSubcategoria,
    precioReferencia: 450,
    modalidadPrecio: 'FIJO',
    unidadPrecio: 'TRABAJO',
  })) as { idServicioPublicado: number };

  if (verificado)
    await ejecutarSql(
      `UPDATE perfil_prestador SET nivel_verificacion = 'VERIFICADO_BASICO' WHERE id_prestador = ${cuenta.idUsuario};\n` +
        `UPDATE servicio_publicado SET estado = 'ACTIVO' WHERE id_servicio_publicado = ${servicio.idServicioPublicado};`
    );
  await api.dispose();

  return { ...cuenta, idServicio: servicio.idServicioPublicado, nombreServicio };
}

export async function crearAdministradorApi(prefijo: string): Promise<CuentaE2E> {
  const api = await request.newContext({ baseURL });
  const cuenta = await registrar(
    api,
    `Administración ${prefijo}`,
    `${identificadorUnico(`admin-${prefijo}`)}@example.org`
  );
  await ejecutarSql(
    `INSERT INTO administrador (id_administrador) VALUES (${cuenta.idUsuario}) ON CONFLICT DO NOTHING;`
  );
  await api.dispose();
  return cuenta;
}

export async function activarSegundoFactorApi(cuenta: CuentaE2E): Promise<string> {
  const api = await request.newContext({ baseURL });
  await iniciarSesion(api, cuenta);
  const activacion = (await mutar(api, 'POST', '/api/auth/segundo-factor', {})) as {
    claveManual: string;
  };
  await mutar(api, 'POST', '/api/auth/segundo-factor/activacion', {
    codigo: codigoTotp(activacion.claveManual),
  });
  await api.dispose();
  return activacion.claveManual;
}

const OFERTA_E2E = {
  revisionVista: 0,
  importe: 450,
  unidadPrecio: 'TRABAJO',
  alcance: 'Revisar la instalación y dejarla funcionando.',
  fechaServicio: '2099-01-20T09:00:00-06:00',
};

/** El precio que tendría delante quien solicita: solo los campos económicos. */
async function precioPublicado(api: APIRequestContext, idServicio: number) {
  const servicio = (await consultar(api, `/api/servicios/${idServicio}`)) as Record<
    string,
    unknown
  >;
  return {
    precioReferencia: servicio.precioReferencia,
    moneda: servicio.moneda,
    modalidadPrecio: servicio.modalidadPrecio,
    unidadPrecio: servicio.unidadPrecio,
    unidadPersonalizada: servicio.unidadPersonalizada,
    precioNegociable: servicio.precioNegociable,
  };
}

export async function crearCasoModeracionApi(prefijo: string) {
  const servicio = await crearPrestadorApi(`caso-${prefijo}`);
  const apiCliente = await request.newContext({ baseURL });
  const cliente = await registrar(
    apiCliente,
    `Cliente ${prefijo}`,
    `${identificadorUnico(`cliente-${prefijo}`)}@example.org`
  );
  await iniciarSesion(apiCliente, cliente);
  const departamentos = (await consultar(
    apiCliente,
    '/api/catalogos/departamentos'
  )) as CatalogoDepartamento[];
  const idMunicipio = departamentos[0]?.municipios[0]?.idMunicipio;
  if (idMunicipio === undefined) {
    await apiCliente.dispose();
    throw new Error('El catálogo E2E no tiene municipio');
  }

  const solicitud = (await mutar(apiCliente, 'POST', '/api/solicitudes', {
    idServicioPublicado: servicio.idServicio,
    descripcionNecesidad: 'Necesito revisar una instalación del hogar.',
    idMunicipio,
    indicacionUbicacion: 'Barrio E2E, casa con portón azul.',
    fechaPreferida: null,
    precioVisto: await precioPublicado(apiCliente, servicio.idServicio),
  })) as { idSolicitudServicio: number };
  await apiCliente.dispose();

  const apiPrestador = await request.newContext({ baseURL });
  await iniciarSesion(apiPrestador, servicio);
  await mutar(
    apiPrestador,
    'POST',
    `/api/solicitudes/${solicitud.idSolicitudServicio}/oferta`,
    OFERTA_E2E
  );
  await apiPrestador.dispose();

  const apiClienteActivo = await request.newContext({ baseURL });
  await iniciarSesion(apiClienteActivo, cliente);
  await mutar(
    apiClienteActivo,
    'POST',
    `/api/solicitudes/${solicitud.idSolicitudServicio}/aceptacion`,
    { revision: 1 }
  );
  await mutar(
    apiClienteActivo,
    'POST',
    `/api/solicitudes/${solicitud.idSolicitudServicio}/mensajes`,
    { contenido: 'Mensaje de evidencia para el expediente.' }
  );
  await mutar(
    apiClienteActivo,
    'POST',
    `/api/solicitudes/${solicitud.idSolicitudServicio}/caso-moderacion`,
    { motivo: 'Trato irrespetuoso', descripcion: 'El caso E2E requiere revisión administrativa.' }
  );
  await apiClienteActivo.dispose();

  await ejecutarSql(
    `INSERT INTO medida_administrativa (codigo, nombre, descripcion, nivel_severidad, estado_cuenta_resultante, requiere_fecha_fin) ` +
      `VALUES ('E2E_SUSPENSION', 'Suspensión E2E', 'Medida de prueba del recorrido administrativo.', 1, 'SUSPENDIDA_PERMANENTE', FALSE) ` +
      `ON CONFLICT (codigo) DO NOTHING;`
  );

  return { servicio, cliente, idSolicitud: solicitud.idSolicitudServicio };
}

/** @param quien quien la pide; por omisión, una cuenta nueva */
export async function crearSolicitudPendienteApi(servicio: ServicioE2E, quien?: CuentaE2E) {
  const api = await request.newContext({ baseURL });
  const cliente =
    quien ??
    (await registrar(api, 'Cliente responsive', `${identificadorUnico('responsive')}@example.org`));
  await iniciarSesion(api, cliente);
  const departamentos = (await consultar(
    api,
    '/api/catalogos/departamentos'
  )) as CatalogoDepartamento[];
  const idMunicipio = departamentos[0]?.municipios[0]?.idMunicipio;
  if (idMunicipio === undefined) {
    await api.dispose();
    throw new Error('El catálogo E2E no tiene municipio');
  }
  const solicitud = (await mutar(api, 'POST', '/api/solicitudes', {
    idServicioPublicado: servicio.idServicio,
    descripcionNecesidad: 'Solicitud para comprobar el detalle responsive.',
    idMunicipio,
    indicacionUbicacion: 'Zona responsive.',
    fechaPreferida: null,
    precioVisto: await precioPublicado(api, servicio.idServicio),
  })) as { idSolicitudServicio: number };
  await api.dispose();
  return { cliente, idSolicitud: solicitud.idSolicitudServicio };
}

/** Deja contratada una solicitud pendiente: el prestador oferta ese importe y el cliente acepta. */
export async function contratarApi(
  servicio: ServicioE2E,
  cliente: CuentaE2E,
  idSolicitud: number,
  importe: number
): Promise<void> {
  const ruta = `/api/solicitudes/${idSolicitud}`;
  const pasos = [
    [servicio, 'oferta', { ...OFERTA_E2E, importe }],
    [cliente, 'aceptacion', { revision: 1 }],
  ] as const;
  for (const [cuenta, paso, cuerpo] of pasos) {
    const api = await request.newContext({ baseURL });
    await iniciarSesion(api, cuenta);
    await mutar(api, 'POST', `${ruta}/${paso}`, cuerpo);
    await api.dispose();
  }
}

/** El prestador da por hecho el servicio, con su primer acuerdo a la vista. */
export async function completarApi(servicio: ServicioE2E, idSolicitud: number): Promise<void> {
  const api = await request.newContext({ baseURL });
  await iniciarSesion(api, servicio);
  await mutar(api, 'POST', `/api/solicitudes/${idSolicitud}/completado`, { acuerdoVisto: 1 });
  await api.dispose();
}

/** Emite una constancia como `cuenta` y devuelve el código que quedó impreso. */
export async function emitirConstanciaApi(cuenta: CuentaE2E, idSolicitud: number): Promise<string> {
  const api = await request.newContext({ baseURL });
  await iniciarSesion(api, cuenta);
  const respuesta = await api.post(`/api/solicitudes/${idSolicitud}/constancias`, {
    headers: { 'x-xsrf-token': await tokenCsrf(api) },
  });
  if (respuesta.status() !== 201) {
    throw new Error(`Emitir la constancia respondió ${respuesta.status()}`);
  }
  await api.dispose();
  return ultimoCodigoEmitido(idSolicitud);
}

/** El código de la última constancia emitida de una solicitud, o vacío si no hay ninguna. */
export async function ultimoCodigoEmitido(idSolicitud: number): Promise<string> {
  const salida = await consultarSql(
    `SELECT codigo FROM constancia_emitida JOIN acuerdo_servicio USING (id_acuerdo_servicio) ` +
      `WHERE id_solicitud_servicio = ${idSolicitud} ORDER BY id_constancia_emitida DESC LIMIT 1;`
  );
  return salida.trim();
}

export async function seedVerificationRequest(idPrestador: number): Promise<number> {
  const salida = await consultarSql(
    `INSERT INTO solicitud_verificacion_prestador (id_prestador, nivel_solicitado) ` +
      `VALUES (${idPrestador}, 'BASICA') RETURNING id_solicitud_verificacion;`
  );
  const id = Number(salida.trim().split(/\r?\n/)[0]);
  if (!Number.isInteger(id)) throw new Error('No se pudo crear la solicitud de verificación E2E');
  await ejecutarSql(
    `INSERT INTO documento_verificacion_prestador ` +
      `(id_solicitud_verificacion, tipo_documento, clave_almacenamiento, nombre_original, tipo_mime, tamano_bytes) ` +
      `VALUES (${id}, 'IDENTIDAD', 'e2e/${randomUUID()}.png', 'documento-e2e.png', 'image/png', 64);`
  );
  return id;
}

export async function iniciarSesionEnPagina(
  page: Page,
  cuenta: CuentaE2E,
  secretoTotp?: string,
  recordarme = false
): Promise<void> {
  await page.goto('/iniciar-sesion');
  await page.getByLabel('Correo electrónico').fill(cuenta.correo);
  await page.getByLabel('Contraseña', { exact: true }).fill(cuenta.clave);
  if (recordarme) {
    await page.getByRole('checkbox', { name: 'Recordarme' }).check();
  }
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  if (secretoTotp !== undefined) {
    await page.waitForURL('**/verificar-segundo-factor');
    await page.getByLabel('Código de verificación').fill(codigoTotp(secretoTotp));
    await page.getByRole('button', { name: 'Verificar y entrar' }).click();
    await page.waitForURL('**/');
  } else {
    await page.waitForURL('**/');
  }
}

/** Sin desborde horizontal en cada ancho y sin violaciones de accesibilidad en esa zona. */
export async function revisarEnCadaAncho(zona: Locator, nombre: string, testInfo: TestInfo) {
  const page = zona.page();
  for (const [ancho, alto] of [
    [320, 700],
    [375, 812],
    [768, 1024],
    [1280, 900],
  ] as const) {
    await page.setViewportSize({ width: ancho, height: alto });
    const desborde = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(desborde, `${nombre} se desborda a ${ancho}`).toBeLessThanOrEqual(0);
    await zona.evaluate((nodo) => nodo.scrollIntoView({ block: 'center' }));
    await page.screenshot({
      path: testInfo.outputPath(`${nombre}-${ancho}.png`),
      animations: 'disabled',
    });
    await zona.evaluate((nodo) => nodo.setAttribute('data-revisada', nodo.tagName));
    const resultado = await new AxeBuilder({ page }).include('[data-revisada]').analyze();
    expect(resultado.violations, `violaciones axe en ${nombre} a ${ancho}`).toEqual([]);
  }
}

/** El contraste entre el texto y el fondo opaco de un elemento, calculado como lo define WCAG. */
export function contraste(elemento: Locator): Promise<number> {
  return elemento.evaluate((nodo) => {
    const { color, backgroundColor } = getComputedStyle(nodo);
    const luminancia = (rgb: string) => {
      const [r = 0, g = 0, b = 0] = (rgb.match(/[\d.]+/g) ?? []).map((canal) => {
        const valor = Number(canal) / 255;
        return valor <= 0.04045 ? valor / 12.92 : ((valor + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const [claro = 0, oscuro = 0] = [luminancia(color), luminancia(backgroundColor)].sort(
      (a, b) => b - a
    );
    return (claro + 0.05) / (oscuro + 0.05);
  });
}

const SESION = '**/api/auth/sesion';

/** Retiene la próxima consulta de una pestaña, por omisión la de sesión, hasta que se decida qué pasa con ella. */
export async function retenerSesion(
  page: Page,
  final: 'fallar' | 'responder',
  consulta: string | RegExp = SESION
) {
  let soltar = () => {};
  const puerta = new Promise<void>((resolver) => (soltar = resolver));
  let pedida = () => {};
  const enVuelo = new Promise<void>((resolver) => (pedida = resolver));
  let terminar = () => {};
  const terminada = new Promise<void>((resolver) => (terminar = resolver));
  await page.route(
    consulta,
    async (ruta) => {
      // La respuesta se obtiene ya, con la cookie de este instante, y se entrega tarde.
      const respuesta = final === 'responder' ? await ruta.fetch() : null;
      pedida();
      await puerta;
      await (respuesta ? ruta.fulfill({ response: respuesta }) : ruta.abort()).catch(
        () => undefined
      );
      terminar();
    },
    { times: 1 }
  );
  return { enVuelo, soltar: () => (soltar(), terminada) };
}

/** La persona vuelve a la ventana. */
export const recuperarFoco = (page: Page) =>
  page.evaluate(() => window.dispatchEvent(new Event('focus')));

/** Retiene la respuesta que ya dio el servidor. `llego` avisa que está lista y `soltar` la entrega. */
export async function retener(pagina: Page, url: string, metodo: string) {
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

/** Pasado este plazo el cliente abandona la petición y el 2xx retenido ya no le sirve. */
const PLAZO_DEL_CLIENTE_MS = 10_000;

export const ACCIONES = {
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

export type Accion = keyof typeof ACCIONES;

export type SesionLeida = { sesion: { fechaInicio: string } };

const inicioDeSesion = async (pagina: Page) => {
  const respuesta = await pagina.context().request.get('/api/auth/sesion');
  return Date.parse(((await respuesta.json()) as SesionLeida).sesion.fechaInicio);
};

export async function volverAEntrar(pagina: Page, cliente: CuentaE2E) {
  const api = pagina.context().request;
  await mutar(api, 'DELETE', '/api/auth/sesion', {});
  await iniciarSesion(api, cliente);
}

/** Vuelve a la pestaña y espera a que lea quién está y se destape. */
export async function leerLaSesion(pagina: Page): Promise<number> {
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

/** Una oferta por responder, con el chat ya autorizado: se puede escribir antes de contratar. */
export async function ofertaConChat(
  contexto: BrowserContext,
  servicio: ServicioE2E,
  quien?: CuentaE2E
) {
  const { cliente, idSolicitud } = await crearSolicitudPendienteApi(servicio, quien);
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
export async function confirmarYRetener(pagina: Page, idSolicitud: number, accion: Accion) {
  const { boton, confirmar, sufijo } = ACCIONES[accion];
  await pagina.goto(`/solicitudes/${idSolicitud}`);
  await pagina.getByRole('button', { name: boton }).press('Enter');
  await pagina.keyboard.press('Tab');
  await expect(pagina.getByRole('button', { name: confirmar })).toBeFocused();
  return retenerYConfirmar(pagina, idSolicitud, sufijo);
}

export const CAMBIOS = {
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

export type Cambio = keyof typeof CAMBIOS;

async function tabHasta(pagina: Page, objetivo: ReturnType<Page['locator']>) {
  await expect(objetivo).toBeVisible();
  for (let i = 0; i < 60; i++) {
    if (await objetivo.evaluate((nodo) => nodo === document.activeElement)) return;
    await pagina.keyboard.press('Tab');
  }
  await expect(objetivo).toBeFocused();
}

/** Deja una solicitud contratada en C$750 y la propuesta que necesita cada operación. */
export async function contratadaPara(
  contexto: BrowserContext,
  servicio: ServicioE2E,
  cambio: Cambio
) {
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
export async function confirmarCambioYRetener(pagina: Page, idSolicitud: number, cambio: Cambio) {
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

export function codigoTotp(secreto: string, instante = Date.now()): string {
  return new TOTP({ secret: secreto, algorithm: 'SHA1', digits: 6, period: 30 }).generate({
    timestamp: instante,
  });
}

async function registrar(
  api: APIRequestContext,
  nombre: string,
  correo: string
): Promise<CuentaE2E> {
  const clave = E2E_PASSWORD;
  const respuesta = await mutar(api, 'POST', '/api/usuarios', {
    nombreCompleto: nombre,
    correoElectronico: correo,
    clave,
  });
  const datos = respuesta as { idUsuario: number };
  return { nombre, correo, clave, idUsuario: datos.idUsuario };
}

export async function iniciarSesion(
  api: APIRequestContext,
  cuenta: CuentaE2E
): Promise<RespuestaDeSesion> {
  return (await mutar(api, 'POST', '/api/auth/sesion', {
    correoElectronico: cuenta.correo,
    clave: cuenta.clave,
  })) as RespuestaDeSesion;
}

async function consultar(api: APIRequestContext, ruta: string): Promise<unknown> {
  const respuesta = await api.get(ruta);
  if (!respuesta.ok()) throw new Error(`GET ${ruta} respondió ${respuesta.status()}`);
  return respuesta.json();
}

/** @param idUsuario la cuenta que declara la pantalla, donde el contrato la exige */
export async function mutar(
  api: APIRequestContext,
  metodo: 'POST' | 'PUT' | 'DELETE',
  ruta: string,
  datos: unknown,
  idUsuario?: number
): Promise<unknown> {
  const token = await tokenCsrf(api);
  const respuesta = await api.fetch(ruta, {
    method: metodo,
    headers: {
      'content-type': 'application/json',
      'x-xsrf-token': token,
      ...(idUsuario === undefined ? {} : { 'x-moica-cuenta': String(idUsuario) }),
    },
    data: datos,
  });
  if (!respuesta.ok()) {
    throw new Error(`${metodo} ${ruta} respondió ${respuesta.status()}: ${await respuesta.text()}`);
  }
  return respuesta.status() === 204 ? null : respuesta.json();
}

async function tokenCsrf(api: APIRequestContext): Promise<string> {
  const sesion = await api.get('/api/auth/sesion');
  const catalogo = await api.get('/api/catalogos/categorias');
  const estado = await api.storageState();
  const cookie = estado.cookies.find((c) => c.name === 'XSRF-TOKEN');

  if (cookie === undefined) {
    throw new Error(
      `El entorno E2E no entregó la cookie CSRF (sesión ${sesion.status()}, ` +
        `Set-Cookie sesión=${sesion.headers()['set-cookie'] !== undefined}, ` +
        `Set-Cookie catálogo=${catalogo.headers()['set-cookie'] !== undefined})`
    );
  }
  return decodeURIComponent(cookie.value);
}

export async function ejecutarSql(sql: string): Promise<void> {
  await execFileAsync(
    'docker',
    [
      ...composeArgs,
      'exec',
      '-T',
      'postgres',
      'psql',
      '-U',
      db.usuario,
      '-d',
      db.nombre,
      '-v',
      'ON_ERROR_STOP=1',
      '-c',
      sql,
    ],
    { cwd: root }
  );
}

async function consultarSql(sql: string): Promise<string> {
  const salida = await execFileAsync(
    'docker',
    [
      ...composeArgs,
      'exec',
      '-T',
      'postgres',
      'psql',
      '-U',
      db.usuario,
      '-d',
      db.nombre,
      '-v',
      'ON_ERROR_STOP=1',
      '-t',
      '-A',
      '-c',
      sql,
    ],
    { cwd: root }
  );
  return salida.stdout;
}

function leerVariablesDeEjemplo(): { usuario: string; nombre: string } {
  const contenido = readFileSync(envFile, 'utf8');
  const valor = (nombre: string): string => {
    const linea = contenido.split(/\r?\n/).find((actual) => actual.startsWith(`${nombre}=`));
    if (linea === undefined) throw new Error(`Falta ${nombre} en .env.example`);
    return linea.slice(nombre.length + 1).trim();
  };
  return { usuario: valor('MOICA_DB_USUARIO'), nombre: valor('MOICA_DB_NOMBRE') };
}
