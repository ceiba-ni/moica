import { expect, test, type Page } from '@playwright/test';

import {
  completarApi,
  contratarApi,
  crearCuentaApi,
  crearPrestadorApi,
  crearSolicitudPendienteApi,
  emitirConstanciaApi,
  iniciarSesion,
  mutar,
  retener,
  type CuentaE2E,
} from './support';

/** Lo que dura cada respuesta retenida: tiempo de sobra para que se pinte algo que no debía. */
const INTERVALO = 400;

type Conteo = {
  muestras: number;
  conDatos: number;
  conFoco: number;
};

/**
 * Desde la señal —volver a la ventana o el aviso de otra pestaña— cuenta las veces que se ve algo de
 * `privado` o de lo que se estaba escribiendo, y las que el teclado sigue sobre esa parte.
 *
 * No espera a que la pantalla se tape: mira apenas termina de atenderse la señal, cuando sale el
 * pedido de la sesión y después en cada fotograma. Si la señal es un 409 del servidor, el primer
 * momento observable es ese pedido.
 */
async function vigilarDesde(
  pagina: Page,
  senal: 'volver' | 'otra pestaña' | 'cuenta cambiada',
  privado: string[]
) {
  await pagina.evaluate(
    ([senal, textos]) => {
      const conteo: Conteo = { muestras: 0, conDatos: 0, conFoco: 0 };
      Object.assign(window, { conteo });
      const mirar = () => {
        const principal = document.querySelector('main');
        // `innerText` deja fuera lo que no se pinta.
        const seLee = textos.some((texto) => principal?.innerText.includes(texto));
        const seEscribe = [...document.querySelectorAll<HTMLElement>('main textarea')].some(
          (campo) => campo.checkVisibility({ visibilityProperty: true })
        );
        conteo.muestras += 1;
        if (seLee || seEscribe) conteo.conDatos += 1;
        if (document.activeElement?.matches('main button, main textarea')) conteo.conFoco += 1;
      };
      const seguir = () => {
        mirar();
        requestAnimationFrame(seguir);
      };
      const pedir = window.fetch;
      const empezar = () => {
        window.fetch = (...pedido) => {
          mirar();
          return pedir(...pedido);
        };
      };
      if (senal === 'volver') {
        empezar();
        window.dispatchEvent(new Event('focus'));
        seguir();
        return;
      }
      if (senal === 'cuenta cambiada') {
        window.fetch = (...pedido) => {
          if (pedido[0] !== '/api/auth/sesion') return pedir(...pedido);
          mirar();
          const respuesta = pedir(...pedido);
          window.fetch = pedir;
          seguir();
          return respuesta;
        };
        return;
      }
      // El navegador lo entrega primero al canal de Moica, que se abrió antes que este.
      new BroadcastChannel('moica-sesion').addEventListener('message', seguir, { once: true });
    },
    [senal, privado] as const
  );
}

const conteo = (pagina: Page) =>
  pagina.evaluate(() => ({ ...(window as unknown as { conteo: Conteo }).conteo }));

test.describe('al volver a una pantalla abierta, nada privado se ve hasta saber quién está', () => {
  let cliente: CuentaE2E;
  let ajena: CuentaE2E;
  let idSolicitud: number;
  let codigo: string;
  let privado: string[];

  test.beforeAll(async () => {
    const servicio = await crearPrestadorApi('pestana');
    ({ cliente, idSolicitud } = await crearSolicitudPendienteApi(servicio));
    await contratarApi(servicio, cliente, idSolicitud, 900);
    codigo = await emitirConstanciaApi(cliente, idSolicitud);
    ajena = await crearCuentaApi('ajena');
    privado = ['C$900', servicio.nombre, servicio.nombreServicio, '2099', 'Revisar la instalación'];
  });

  /** La cookie es de todo el navegador: es lo mismo que hacerlo desde otra pestaña. */
  const enOtraPestana = {
    'entró otra cuenta': (pagina: Page) => iniciarSesion(pagina.context().request, ajena),
    'se cerró la sesión': (pagina: Page) =>
      mutar(pagina.context().request, 'DELETE', '/api/auth/sesion', {}),
    'sigue la misma cuenta': () => Promise.resolve(),
  };

  for (const pantalla of ['el detalle de la solicitud', 'la comparación del QR'] as const) {
    for (const [caso, cambiar] of Object.entries(enOtraPestana)) {
      for (const orden of [
        'sin descargar',
        'llega antes el PDF',
        'llega antes la sesión',
      ] as const) {
        test(`${pantalla}: ${caso}, ${orden}`, async ({ page }) => {
          let descargas = 0;
          page.on('download', () => (descargas += 1));
          await iniciarSesion(page.context().request, cliente);
          const esElDetalle = pantalla === 'el detalle de la solicitud';
          await page.goto(esElDetalle ? `/solicitudes/${idSolicitud}` : `/verificar/${codigo}`);
          const principal = page.locator('main');
          for (const dato of privado) await expect(principal).toContainText(dato);

          const mensaje = page.locator('main textarea');
          if (esElDetalle) await mensaje.fill('Lo que venía escribiendo');
          // Con los dos nombres que tiene: en reposo y mientras se prepara.
          const descargar = page.getByRole('button', {
            name: /(Descargar|Preparando la) constancia/,
          });
          const conElFoco = esElDetalle && orden === 'sin descargar' ? mensaje : descargar;
          await conElFoco.focus();

          const pdf = await retener(page, '**/api/solicitudes/*/constancias', 'POST');
          if (orden !== 'sin descargar') {
            await descargar.press('Enter');
            await pdf.llego;
          }
          await cambiar(page);
          const sesion = await retener(page, '**/api/auth/sesion', 'GET');

          await vigilarDesde(page, 'volver', privado);
          await sesion.llego;
          if (orden === 'llega antes el PDF') pdf.soltar();
          await page.waitForTimeout(INTERVALO);
          const durante = await conteo(page);
          expect(durante.muestras).toBeGreaterThan(5);
          expect(durante).toMatchObject({ conDatos: 0, conFoco: 0 });
          if (caso !== 'sigue la misma cuenta') {
            // Con el teclado tampoco se llega a lo que está tapado.
            for (let i = 0; i < 4; i++) await page.keyboard.press('Tab');
            await page.waitForTimeout(50);
            expect(await conteo(page)).toMatchObject({ conDatos: 0, conFoco: 0 });
          }
          expect(descargas).toBe(0);

          sesion.soltar();
          if (caso === 'sigue la misma cuenta') {
            await expect(principal).toContainText('C$900');
            if (esElDetalle) await expect(mensaje).toHaveValue('Lo que venía escribiendo');
            await expect(conElFoco).toBeFocused();
          }
          await page.waitForTimeout(INTERVALO);
          pdf.soltar();

          const esperadas = caso === 'sigue la misma cuenta' && orden !== 'sin descargar' ? 1 : 0;
          await expect.poll(() => descargas).toBe(esperadas);
          // Y se queda ahí: ni una segunda, ni una que llegue tarde.
          await page.waitForTimeout(INTERVALO);
          expect(descargas).toBe(esperadas);
          if (caso !== 'sigue la misma cuenta') {
            expect(await conteo(page)).toMatchObject({ conDatos: 0 });
          }
        });
      }
    }

    test(`${pantalla}: se tapa con el aviso de otra pestaña, sin recuperar la ventana`, async ({
      page,
      context,
    }) => {
      await iniciarSesion(context.request, cliente);
      const esElDetalle = pantalla === 'el detalle de la solicitud';
      await page.goto(esElDetalle ? `/solicitudes/${idSolicitud}` : `/verificar/${codigo}`);
      const principal = page.locator('main');
      for (const dato of privado) await expect(principal).toContainText(dato);
      await page.getByRole('button', { name: 'Descargar constancia' }).focus();

      const otra = await context.newPage();
      await otra.goto('/para-empresas');
      await otra.getByRole('button', { name: /^Hola,/ }).click();
      const sesion = await retener(page, '**/api/auth/sesion', 'GET');
      await vigilarDesde(page, 'otra pestaña', privado);
      await otra.getByRole('button', { name: 'Cerrar sesión' }).click();
      await sesion.llego;
      await page.waitForTimeout(INTERVALO);

      const durante = await conteo(page);
      expect(durante.muestras).toBeGreaterThan(5);
      expect(durante).toMatchObject({ conDatos: 0, conFoco: 0 });
      sesion.soltar();
      await expect(principal).not.toContainText('C$900');
      expect(await conteo(page)).toMatchObject({ conDatos: 0 });
    });
  }
});

test.describe('si el servidor contesta que la cuenta abierta es otra, el reporte a medias se tapa', () => {
  let ana: CuentaE2E;
  let bruno: CuentaE2E;
  let perfil: string;

  test.beforeAll(async ({ playwright, baseURL }) => {
    const servicio = await crearPrestadorApi('cambiada');
    const { cliente, idSolicitud } = await crearSolicitudPendienteApi(servicio);
    await contratarApi(servicio, cliente, idSolicitud, 900);
    await completarApi(servicio, idSolicitud);
    const autor = await playwright.request.newContext({ baseURL });
    await iniciarSesion(autor, cliente);
    await mutar(
      autor,
      'POST',
      `/api/solicitudes/${idSolicitud}/calificacion`,
      { puntuacion: 4, comentario: 'Llegó puntual.', visibilidad: 'PUBLICO_ANONIMO' },
      cliente.idUsuario
    );
    await autor.dispose();
    ana = await crearCuentaApi('ana');
    bruno = await crearCuentaApi('bruno');
    perfil = `/explorar/prestadores/${servicio.idUsuario}`;
  });

  /** Quién está cuando sale la pregunta, con el rechazo de lo que pidió Ana todavía en camino. */
  const alPreguntar = {
    'está la otra cuenta': () => Promise.resolve(),
    'ya no hay nadie': (pagina: Page) =>
      mutar(pagina.context().request, 'DELETE', '/api/auth/sesion', {}),
    'volvió la misma cuenta': (pagina: Page) => iniciarSesion(pagina.context().request, ana),
  };

  for (const accion of ['Enviar reporte', 'Guardar prestador'] as const) {
    for (const [caso, cambiar] of Object.entries(alPreguntar)) {
      test(`${accion}: ${caso}`, async ({ page }) => {
        await iniciarSesion(page.context().request, ana);
        await page.goto(perfil);
        await page.getByRole('button', { name: /^Reportar el comentario/ }).click();
        const descripcion = page.getByRole('textbox', { name: 'Descripción' });
        await page.getByRole('textbox', { name: 'Motivo' }).fill('Motivo de Ana');
        await descripcion.fill('Hechos de Ana.');
        await expect(descripcion).toBeFocused();

        // Sin pasar por la interfaz: ningún aviso ni retorno llega a esta pestaña.
        await iniciarSesion(page.context().request, bruno);
        const rechazos: number[] = [];
        // Quién está cambia antes de que llegue el rechazo: la pregunta ya sale con la cookie nueva.
        await page.route(/\/reporte$|\/guardados\/prestadores\//, async (ruta) => {
          const respuesta = await ruta.fetch();
          rechazos.push(respuesta.status());
          await cambiar(page);
          await ruta.fulfill({ response: respuesta });
        });
        let llegar = () => {};
        const llego = new Promise<void>((listo) => (llegar = listo));
        let soltar = () => {};
        const permiso = new Promise<void>((listo) => (soltar = listo));
        // Se retienen todas: guardar vuelve a leer Guardados y eso puede preguntar otra vez.
        await page.route('**/api/auth/sesion', async (ruta) => {
          const respuesta = await ruta.fetch();
          llegar();
          await permiso;
          await ruta.fulfill({ response: respuesta });
        });
        await vigilarDesde(page, 'cuenta cambiada', ['Hechos de Ana.']);
        // El foco sigue en lo que se escribía, como cuando la respuesta tarda.
        await page
          .getByRole('button', { name: accion })
          .evaluate((boton) => (boton as HTMLButtonElement).click());

        await llego;
        await page.waitForTimeout(INTERVALO);
        // Primero Intro, con el foco donde lo dejó la pantalla: después de tabular estaría en el menú.
        await page.keyboard.press('Enter');
        for (let i = 0; i < 4; i++) await page.keyboard.press('Tab');
        const durante = await conteo(page);
        expect(durante.muestras).toBeGreaterThan(5);
        expect(durante.conDatos).toBe(0);
        await expect(descripcion).toBeHidden();

        soltar();
        if (caso === 'volvió la misma cuenta') {
          await expect(descripcion).toHaveValue('Hechos de Ana.');
          await expect(descripcion).toBeVisible();
        } else {
          await expect(descripcion).toHaveCount(0);
          await page.waitForTimeout(INTERVALO);
          expect((await conteo(page)).conDatos).toBe(0);
        }
        expect(rechazos).toEqual([409]);
        // El borrador no falta por haber ido a otra pantalla; sin nadie, toca volver a entrar.
        await expect(page).toHaveURL(
          caso === 'ya no hay nadie' ? /\/iniciar-sesion/ : new RegExp(`${perfil}$`)
        );
      });
    }
  }
});
