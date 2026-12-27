import { expect, test, type Browser, type Page } from '@playwright/test';

import {
  activarSegundoFactorApi,
  crearAdministradorApi,
  crearCasoModeracionApi,
  crearCuentaApi,
  crearSolicitudPendienteApi,
  identificadorUnico,
  iniciarSesionEnPagina,
  mutar,
  revisarEnCadaAncho,
  type CuentaE2E,
} from './support';

async function paginaDe(browser: Browser, cuenta?: CuentaE2E): Promise<Page> {
  const pagina = await (await browser.newContext()).newPage();
  if (cuenta !== undefined) await iniciarSesionEnPagina(pagina, cuenta);
  return pagina;
}

/** Lo que recibe el navegador, no lo que pinta: ahí es donde se filtraría un autor. */
async function comentariosQueRecibe(pagina: Page, idPrestador: number): Promise<string> {
  return (await pagina.request.get(`/api/prestadores/${idPrestador}/comentarios?pagina=0`)).text();
}

test('el autor elige quién lee su comentario y nadie más averigua quién escribió uno anónimo', async ({
  browser,
}, testInfo) => {
  test.slow();
  const { servicio, cliente, idSolicitud } = await crearCasoModeracionApi(
    identificadorUnico('res')
  );
  const perfil = `/explorar/prestadores/${servicio.idUsuario}`;
  const prestador = await paginaDe(browser, servicio);
  await mutar(prestador.request, 'POST', `/api/solicitudes/${idSolicitud}/completado`, {});
  const autor = await paginaDe(browser, cliente);
  const visitante = await paginaDe(browser);

  await test.step('sin elegir no se guarda, y las tres opciones se recorren con el teclado', async () => {
    await autor.goto(`/solicitudes/${idSolicitud}`);
    await autor.getByRole('radio', { name: '4 estrellas' }).press('Space');
    await autor
      .getByRole('textbox', { name: 'Comentario' })
      .fill('Llegó a la hora y dejó todo limpio.');
    const eleccion = autor.getByRole('group', { name: '¿Quién puede leer tu comentario?' });
    await expect(eleccion.getByRole('radio', { checked: true })).toHaveCount(0);
    await autor.getByRole('button', { name: 'Guardar calificación' }).click();
    await expect(eleccion.getByRole('alert')).toContainText('Elige quién puede leer');

    await eleccion.getByRole('radio', { name: 'Público con mi nombre' }).focus();
    await autor.keyboard.press('ArrowDown');
    await expect(eleccion.getByRole('radio', { name: 'Público y anónimo' })).toBeChecked();
    await expect(eleccion.getByText(/puede revelar quién eres/)).toBeVisible();
    await revisarEnCadaAncho(eleccion, 'evidencia-elegir-privacidad', testInfo);
    await autor.keyboard.press('ArrowDown');
    await expect(eleccion.getByRole('radio', { name: 'Privado' })).toBeChecked();
    await autor.getByRole('button', { name: 'Guardar calificación' }).click();
    await expect(autor.getByText('Privacidad del comentario: Privado.')).toBeVisible();
  });

  await test.step('privado: cuentan las estrellas y el texto no sale', async () => {
    await visitante.goto(perfil);
    await expect(visitante.getByText(/Todavía no hay comentarios publicados/)).toBeVisible();
    await expect(
      visitante.getByLabel('Calificación 4.0 de 5, 1 calificación').first()
    ).toBeVisible();
    for (const pagina of [visitante, prestador]) {
      expect(await comentariosQueRecibe(pagina, servicio.idUsuario)).not.toContain('Llegó');
    }
  });

  const cambiarA = async (opcion: string) => {
    await autor.goto(`/solicitudes/${idSolicitud}`);
    await autor.getByText('Cambiar quién puede leerlo').click();
    await autor.getByRole('radio', { name: opcion }).check();
    await autor.getByRole('button', { name: 'Guardar privacidad' }).click();
    await expect(autor.getByText(`Privacidad del comentario: ${opcion}.`)).toBeVisible();
  };

  await test.step('anónimo: la misma respuesta para todos y sin rastro del autor', async () => {
    await cambiarA('Público y anónimo');
    const respuestas = await Promise.all(
      [visitante, prestador, autor].map((pagina) =>
        comentariosQueRecibe(pagina, servicio.idUsuario)
      )
    );
    expect(new Set(respuestas).size).toBe(1);
    expect(respuestas[0]).toContain('Llegó a la hora');
    expect(respuestas[0]).not.toContain(cliente.nombre);
    expect(Object.keys(JSON.parse(respuestas[0] ?? '{}').comentarios[0]).sort()).toEqual([
      'comentario',
      'mes',
      'nombreAutor',
      'puntuacion',
      'referencia',
    ]);
  });

  await test.step('con nombre: lo eligió otra persona y solo su nombre se ve', async () => {
    const { cliente: otra, idSolicitud: idOtra } = await crearSolicitudPendienteApi(servicio);
    const paginaDeOtra = await paginaDe(browser, otra);
    const ruta = `/api/solicitudes/${idOtra}`;
    await mutar(prestador.request, 'POST', `${ruta}/oferta`, {
      revisionVista: 0,
      importe: 300,
      unidadPrecio: 'TRABAJO',
      alcance: 'Cambiar una llave.',
      fechaServicio: '2099-01-20T09:00:00-06:00',
    });
    await mutar(paginaDeOtra.request, 'POST', `${ruta}/aceptacion`, { revision: 1 });
    await mutar(prestador.request, 'POST', `${ruta}/completado`, {});
    await mutar(paginaDeOtra.request, 'POST', `${ruta}/calificacion`, {
      puntuacion: 1,
      comentario: 'No recomiendo. Es un inútil.',
      visibilidad: 'PUBLICO_CON_NOMBRE',
    });

    await visitante.goto(perfil);
    const lista = visitante.getByRole('list').filter({ hasText: 'Cliente anónimo' });
    await expect(lista.getByRole('listitem')).toHaveCount(2);
    await expect(lista.getByText(otra.nombre)).toBeVisible();
    await expect(visitante.getByText(cliente.nombre)).toHaveCount(0);
    await revisarEnCadaAncho(lista, 'evidencia-perfil-publico', testInfo);
  });

  await test.step('un tercero reporta, moderación retira y las estrellas se quedan', async () => {
    const tercero = await paginaDe(browser, await crearCuentaApi('tercero', 'Tercera Persona'));
    await tercero.goto(perfil);
    await tercero
      .getByRole('button', { name: /Reportar el comentario de Cliente responsive/ })
      .click();
    const motivo = `Insulto ${identificadorUnico('m')}`;
    await tercero.getByRole('textbox', { name: 'Motivo' }).fill(motivo);
    await tercero.getByRole('textbox', { name: 'Descripción' }).fill('Insulta al prestador.');
    await revisarEnCadaAncho(
      tercero.getByRole('listitem').filter({ hasText: 'inútil' }),
      'evidencia-reportar',
      testInfo
    );
    await tercero.getByRole('button', { name: 'Enviar reporte' }).click();
    await expect(tercero.getByText(/Recibimos tu reporte/)).toBeVisible();

    const admin = await crearAdministradorApi('resenas');
    const secreto = await activarSegundoFactorApi(admin);
    const moderacion = await paginaDe(browser);
    await iniciarSesionEnPagina(moderacion, admin, secreto);
    await moderacion.goto('/admin/casos');
    await moderacion.getByRole('link', { name: motivo }).click();
    await moderacion
      .getByRole('combobox', { name: 'Asignar responsable' })
      .selectOption(String(admin.idUsuario));
    await moderacion.getByRole('button', { name: 'Asignar', exact: true }).click();
    await moderacion.getByRole('button', { name: 'Iniciar la revisión' }).click();
    await moderacion.getByRole('radio', { name: /Procedente/ }).check();
    await moderacion.getByRole('textbox', { name: 'Resolución' }).fill('Contiene un insulto.');
    await moderacion.getByRole('button', { name: 'Cerrar el caso' }).click();
    await moderacion
      .getByRole('textbox', { name: 'Motivo para retirar el comentario' })
      .fill('Contiene un insulto.');
    const reportado = moderacion.getByRole('region', { name: 'Comentario reportado' });
    await revisarEnCadaAncho(reportado, 'evidencia-moderar', testInfo);
    await moderacion.getByRole('button', { name: 'Retirar el comentario' }).click();
    await expect(reportado.getByText('Este caso lo retiró del perfil público.')).toBeVisible();

    await visitante.reload();
    await expect(visitante.getByText('Llegó a la hora y dejó todo limpio.')).toBeVisible();
    await expect(visitante.getByText(/inútil/)).toHaveCount(0);
    await expect(
      visitante.getByLabel('Calificación 2.5 de 5, 2 calificaciones').first()
    ).toBeVisible();
  });
});
