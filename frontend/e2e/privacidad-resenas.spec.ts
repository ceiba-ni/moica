import { expect, test, type Browser, type Page } from '@playwright/test';

import {
  activarSegundoFactorApi,
  completarApi,
  contraste,
  crearAdministradorApi,
  crearCasoModeracionApi,
  crearCuentaApi,
  crearSolicitudPendienteApi,
  identificadorUnico,
  iniciarSesionEnPagina,
  mutar,
  recuperarFoco,
  retenerSesion,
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
  await completarApi(servicio, idSolicitud);
  const prestador = await paginaDe(browser, servicio);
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
    await completarApi(servicio, idOtra);
    await mutar(
      paginaDeOtra.request,
      'POST',
      `${ruta}/calificacion`,
      {
        puntuacion: 1,
        comentario: 'No recomiendo. Es un inútil.',
        visibilidad: 'PUBLICO_CON_NOMBRE',
      },
      otra.idUsuario
    );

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
    // El caso recién abierto no tiene responsable: esa insignia se mide aquí, con la fila real.
    const sinAsignar = moderacion
      .getByRole('row')
      .filter({ hasText: motivo })
      .getByText('Sin asignar');
    expect(await contraste(sinAsignar)).toBeGreaterThanOrEqual(4.5);
    await revisarEnCadaAncho(moderacion.getByRole('main'), 'evidencia-sin-asignar', testInfo);
    // Axe solo mide lo que se pinta: la misma fila, en cada estado que puede tener un caso.
    const lista = /\/api\/admin\/casos(\?.*)?$/;
    await moderacion.route(lista, async (ruta) => {
      const respuesta = await ruta.fetch();
      const [caso] = (await respuesta.json()) as object[];
      const estados = [
        ['ABIERTO', null],
        ['EN_REVISION', null],
        ['REABIERTO', null],
        ['CERRADO', 'PROCEDENTE'],
        ['CERRADO', 'DESESTIMADO'],
      ];
      await ruta.fulfill({
        response: respuesta,
        json: estados.map(([estadoActual, resultadoActual], indice) => ({
          ...caso,
          idCasoModeracion: indice + 1,
          estadoActual,
          resultadoActual,
        })),
      });
    });
    await moderacion.reload();
    await expect(moderacion.getByRole('cell', { name: 'Cerrado Desestimado' })).toBeVisible();
    await revisarEnCadaAncho(moderacion.getByRole('main'), 'evidencia-estados', testInfo);
    await moderacion.unroute(lista);
    await moderacion.reload();
    await moderacion.getByRole('link', { name: motivo }).click();
    await expect(moderacion.getByRole('heading', { name: motivo })).toBeVisible();
    await revisarEnCadaAncho(moderacion.getByRole('main'), 'evidencia-expediente', testInfo);
    await moderacion
      .getByRole('combobox', { name: 'Asignar responsable' })
      .selectOption(String(admin.idUsuario));
    await moderacion.getByRole('button', { name: 'Asignar', exact: true }).click();
    await moderacion.getByRole('button', { name: 'Iniciar la revisión' }).click();
    await moderacion.getByRole('radio', { name: /Procedente/ }).check();
    await moderacion.getByRole('textbox', { name: 'Resolución' }).fill('Contiene un insulto.');
    await moderacion.getByRole('button', { name: 'Cerrar el caso' }).click();

    // Sin saber quién mira no se pinta a la autora; con la misma cuenta vuelve lo escrito.
    const escribir = moderacion.getByRole('textbox', { name: 'Motivo para retirar el comentario' });
    await escribir.fill('Borrador.');
    const consulta = await retenerSesion(moderacion, 'responder');
    await recuperarFoco(moderacion);
    await consulta.enVuelo;
    await expect(moderacion.getByText(/reportó a/)).toBeHidden();
    const comprobando = moderacion.getByText('Comprobando tu sesión…');
    await expect(comprobando).toBeVisible();
    await revisarEnCadaAncho(comprobando, 'evidencia-expediente-sin-confirmar', testInfo);
    await consulta.soltar();
    await expect(escribir).toHaveValue('Borrador.');
    await expect(escribir).toBeFocused();

    // Quien lo lleva reporta el mismo comentario: desde ahí es parte y lo termina otra persona.
    // Lo hace en otra pestaña: esta se tapa sin recuperar el foco y no vuelve a enseñar a la autora.
    const segunda = await moderacion.context().newPage();
    await segunda.goto(perfil);
    await segunda
      .getByRole('button', { name: /Reportar el comentario de Cliente responsive/ })
      .click();
    await segunda.getByRole('textbox', { name: 'Motivo' }).fill('Insulto');
    await segunda.getByRole('textbox', { name: 'Descripción' }).fill('También lo reporto.');
    const permiso = await retenerSesion(moderacion, 'responder', /\/api\/admin\/casos\/\d+$/);
    await segunda.getByRole('button', { name: 'Enviar reporte' }).click();
    await permiso.enVuelo;
    await expect(segunda.getByText(/Recibimos tu reporte/)).toBeVisible();
    await expect(moderacion.getByText('Cargando el expediente…')).toBeVisible();
    await expect(moderacion.getByText(/reportó a/)).toBeHidden();
    await expect(moderacion.getByText(/inútil/)).toBeHidden();
    await permiso.soltar();
    const denegado = moderacion.getByRole('alert').filter({ hasText: /Eres parte de este caso/ });
    await expect(denegado).toBeVisible();
    await expect(moderacion.getByText(/reportó a|inútil/)).toHaveCount(0);
    await revisarEnCadaAncho(denegado, 'evidencia-permiso-perdido', testInfo);
    await segunda.close();
    const expediente = moderacion.url();
    await moderacion.reload();
    await expect(moderacion.getByText(/Eres parte de este caso/)).toBeVisible();
    await expect(moderacion.getByText(/inútil/)).toHaveCount(0);

    const relevo = await crearAdministradorApi('relevo');
    const secretoDelRelevo = await activarSegundoFactorApi(relevo);
    const quienSigue = await paginaDe(browser);
    await iniciarSesionEnPagina(quienSigue, relevo, secretoDelRelevo);
    await quienSigue.goto(expediente);
    const revision = quienSigue.getByRole('region', { name: 'Revisión' });
    await expect(revision.getByText(/ya no puede decidir sobre él/)).toBeVisible();
    await revisarEnCadaAncho(revision, 'evidencia-traspaso', testInfo);
    await revision
      .getByRole('combobox', { name: 'Reasignar a otra persona' })
      .selectOption(String(relevo.idUsuario));
    await revision.getByRole('button', { name: 'Asignar', exact: true }).click();
    await quienSigue
      .getByRole('textbox', { name: 'Motivo para retirar el comentario' })
      .fill('Contiene un insulto.');
    const reportado = quienSigue.getByRole('region', { name: 'Comentario reportado' });
    await revisarEnCadaAncho(reportado, 'evidencia-moderar', testInfo);
    await quienSigue.getByRole('button', { name: 'Retirar el comentario' }).click();
    await expect(reportado.getByText('Este caso lo retiró del perfil público.')).toBeVisible();

    // La bandeja nombra a las mismas personas: tampoco se ve mientras entra otra cuenta.
    await quienSigue.goto('/admin/casos');
    await quienSigue.getByRole('button', { name: 'Cerrados' }).click();
    const fila = quienSigue.getByRole('row').filter({ hasText: motivo });
    await expect(fila.getByText(/reportó a Cliente responsive/)).toBeVisible();
    const cambio = await retenerSesion(quienSigue, 'responder');
    await iniciarSesionEnPagina(
      await quienSigue.context().newPage(),
      await crearCuentaApi('sin-rol', 'Persona Sin Rol')
    );
    await cambio.enVuelo;
    await expect(quienSigue.getByText('Comprobando tu sesión…')).toBeVisible();
    await expect(quienSigue.getByText(/reportó a/).first()).toBeHidden();
    await expect(quienSigue.getByRole('link', { name: motivo })).toHaveCount(0);
    await revisarEnCadaAncho(
      quienSigue.getByRole('main'),
      'evidencia-bandeja-sin-confirmar',
      testInfo
    );
    await cambio.soltar();
    await expect(quienSigue.getByText(/reportó a/)).toHaveCount(0);
    await expect(quienSigue.getByText(motivo)).toHaveCount(0);

    await visitante.reload();
    await expect(visitante.getByText('Llegó a la hora y dejó todo limpio.')).toBeVisible();
    await expect(visitante.getByText(/inútil/)).toHaveCount(0);
    await expect(
      visitante.getByLabel('Calificación 2.5 de 5, 2 calificaciones').first()
    ).toBeVisible();
  });
});

test('lo que una cuenta deja a medias no lo ve ni lo envía otra del mismo navegador', async ({
  browser,
}, testInfo) => {
  test.slow();
  const { servicio, cliente, idSolicitud } = await crearCasoModeracionApi(
    identificadorUnico('cta')
  );
  await completarApi(servicio, idSolicitud);
  const autor = await paginaDe(browser, cliente);
  const texto = 'Dejó la llave goteando.';

  await test.step('el formulario de calificación se tapa si no se puede confirmar la cuenta', async () => {
    await autor.goto(`/solicitudes/${idSolicitud}`);
    const comentario = autor.getByRole('textbox', { name: 'Comentario (opcional)' });
    await comentario.fill(texto);
    const consulta = await retenerSesion(autor, 'fallar');
    await recuperarFoco(autor);
    await consulta.enVuelo;
    await expect(comentario).toBeHidden();
    await consulta.soltar();
    const detalle = autor.getByRole('main');
    await expect(detalle.getByRole('alert')).toContainText('No pudimos comprobar tu sesión');
    await revisarEnCadaAncho(detalle, 'evidencia-calificacion-sin-confirmar', testInfo);
    await detalle.getByRole('button', { name: 'Reintentar' }).press('Enter');
    await expect(comentario).toHaveValue(texto);
    await expect(comentario).toBeFocused();
  });

  await autor.getByRole('radio', { name: '2 estrellas' }).press('Space');
  await autor.getByRole('radio', { name: 'Público y anónimo' }).check();
  await autor.getByRole('button', { name: 'Guardar calificación' }).click();
  await expect(autor.getByText('Privacidad del comentario: Público y anónimo.')).toBeVisible();

  const perfil = `/explorar/prestadores/${servicio.idUsuario}`;
  const ana = await crearCuentaApi('ana', 'Ana Ficticia');
  const bruno = await crearCuentaApi('bruno', 'Bruno Ficticio');
  const pagina = await paginaDe(browser, ana);
  const reportar = pagina.getByRole('button', { name: /^Reportar el comentario/ });

  await test.step('entra otra cuenta en otra pestaña y el borrador desaparece sin tocar esta', async () => {
    await pagina.goto(perfil);
    await reportar.click();
    const descripcion = pagina.getByRole('textbox', { name: 'Descripción' });
    await pagina.getByRole('textbox', { name: 'Motivo' }).fill('Motivo de Ana');
    await descripcion.fill('Borrador de Ana.');

    const otraPestania = await pagina.context().newPage();
    const consulta = await retenerSesion(pagina, 'responder');
    await iniciarSesionEnPagina(otraPestania, bruno);
    // Sin recuperar el foco: basta el aviso de la otra pestaña para que se tape y se bloquee.
    await consulta.enVuelo;
    await expect(descripcion).toBeHidden();
    await consulta.soltar();
    await expect(descripcion).toHaveCount(0);
    await reportar.click();
    await expect(pagina.getByRole('textbox', { name: 'Motivo' })).toHaveValue('');
    // Aunque la pantalla de Ana hubiera llegado a enviarlo, no quedaría a nombre de Bruno.
    const { comentarios } = JSON.parse(await comentariosQueRecibe(pagina, servicio.idUsuario));
    await expect(
      mutar(
        pagina.request,
        'POST',
        `/api/comentarios/${comentarios[0].referencia}/reporte`,
        { motivo: 'Motivo de Ana', descripcion: 'Borrador de Ana.' },
        ana.idUsuario
      )
    ).rejects.toThrow(/409.*CUENTA_CAMBIADA/);
  });

  const comentarios = '**/api/prestadores/*/comentarios?pagina=0';
  const publicados = pagina.getByRole('group', { name: 'Comentarios publicados' });
  const descripcion = pagina.getByRole('textbox', { name: 'Descripción' });

  await test.step('con la misma cuenta, lo escrito sobrevive a que la lista no se pueda releer', async () => {
    await pagina.getByRole('textbox', { name: 'Motivo' }).fill('Motivo de Bruno');
    await descripcion.fill('Borrador de Bruno.');
    await pagina.route(comentarios, (ruta) => ruta.fulfill({ status: 503, body: '{}' }));
    await recuperarFoco(pagina);
    await expect(publicados.getByRole('alert')).toContainText('No pudimos cargar los comentarios');
    await expect(pagina.getByText(texto)).toHaveCount(0);
    await expect(descripcion).toHaveValue('Borrador de Bruno.');
    await expect(pagina.getByRole('button', { name: 'Enviar reporte' })).toBeDisabled();
    await revisarEnCadaAncho(publicados, 'evidencia-reporte-en-espera', testInfo);
    await pagina.unroute(comentarios);
    await publicados.getByRole('button', { name: 'Reintentar' }).press('Enter');
    await expect(pagina.getByText(texto)).toBeVisible();
    await expect(descripcion).toHaveValue('Borrador de Bruno.');
    await expect(pagina.getByRole('button', { name: 'Enviar reporte' })).toBeEnabled();
  });

  const privacidad = (visibilidad: string, revision: number) =>
    mutar(
      autor.request,
      'PUT',
      `/api/solicitudes/${idSolicitud}/calificacion/visibilidad`,
      { visibilidad, revision },
      cliente.idUsuario
    );
  const enviar = pagina.getByRole('button', { name: 'Enviar reporte' });
  let envios = 0;
  pagina.on('request', (peticion) => {
    envios += Number(peticion.method() === 'POST' && peticion.url().endsWith('/reporte'));
  });

  /** Envía un reporte sobre algo que ya es privado, con la relectura de la lista retenida. */
  async function enviarSobreAlgoYaPrivado() {
    const antes = envios;
    const relectura = await retenerSesion(pagina, 'responder', comentarios);
    await enviar.press('Enter');
    // Un solo aviso: lo anuncia como alerta, dice que se puede copiar y explica el botón apagado.
    const aviso = publicados.getByRole('alert');
    await expect(aviso).toHaveText(/ya no está publicado.*sigue aquí.*copiar/);
    await expect(publicados.getByText(/ya no está publicado/)).toHaveCount(1);
    await expect(enviar).toHaveAccessibleDescription((await aviso.textContent()) ?? '');
    await relectura.enVuelo;
    await expect(pagina.getByText(texto)).toHaveCount(0);
    await expect(publicados.getByText(cliente.nombre)).toHaveCount(0);
    await expect(descripcion).toHaveValue('Borrador de Bruno.');
    await expect(enviar).toBeDisabled();
    await pagina.keyboard.press('Enter');
    await pagina.getByRole('textbox', { name: 'Motivo' }).press('Enter');
    expect(envios).toBe(antes + 1);
    return relectura;
  }

  await test.step('si el servidor contesta que ya no está, se retira sin esperar a la lista', async () => {
    await privacidad('PRIVADO', 1);
    const relectura = await enviarSobreAlgoYaPrivado();
    await revisarEnCadaAncho(publicados, 'evidencia-reporte-rechazado', testInfo);
    await relectura.soltar();
    await expect(publicados).toHaveAttribute('aria-busy', 'false');
    await expect(pagina.getByText(texto)).toHaveCount(0);

    // Publicado otra vez, ahora con firma, es otro comentario: no hereda lo escrito.
    await privacidad('PUBLICO_CON_NOMBRE', 2);
    await recuperarFoco(pagina);
    const elNuevo = pagina.getByRole('button', {
      name: `Reportar el comentario de ${cliente.nombre}`,
    });
    await expect(elNuevo).toHaveAttribute('aria-expanded', 'false');
    await expect(descripcion).toHaveValue('Borrador de Bruno.');
    await expect(enviar).toBeDisabled();
    await pagina.getByRole('button', { name: 'Descartar' }).press('Enter');
    await expect(publicados).toBeFocused();
    await elNuevo.press('Enter');
    await expect(descripcion).toHaveValue('');
    await pagina.getByRole('textbox', { name: 'Motivo' }).fill('Motivo de Bruno');
    await descripcion.fill('Borrador de Bruno.');
  });

  await test.step('una lista que no se pudo releer deja de verse, y Reintentar empieza de nuevo', async () => {
    const visitante = await paginaDe(browser);
    await visitante.goto(perfil);
    await expect(visitante.getByText(texto)).toBeVisible();
    await privacidad('PRIVADO', 3);
    // Quien lo estaba reportando conserva lo escrito, ya sin el comentario ni la firma.
    await (await enviarSobreAlgoYaPrivado()).soltar();
    await expect(publicados).toHaveAttribute('aria-busy', 'false');
    await expect(publicados.getByText(/ya no está publicado, así que/)).toBeVisible();
    await expect(pagina.getByText(texto)).toHaveCount(0);
    await expect(descripcion).toHaveValue('Borrador de Bruno.');
    await expect(pagina.getByRole('button', { name: 'Enviar reporte' })).toBeDisabled();
    await revisarEnCadaAncho(publicados, 'evidencia-reporte-sin-comentario', testInfo);

    await visitante.route(comentarios, (ruta) => ruta.fulfill({ status: 503, body: '{}' }));
    await recuperarFoco(visitante);

    const grupo = visitante.getByRole('group', { name: 'Comentarios publicados' });
    await expect(grupo.getByRole('alert')).toContainText('No pudimos cargar los comentarios');
    await expect(visitante.getByText(texto)).toHaveCount(0);
    await revisarEnCadaAncho(grupo, 'evidencia-lista-sin-releer', testInfo);

    // Entrar al servicio y volver no lo revive mientras la primera página está en camino.
    await visitante.unroute(comentarios);
    // Desde antes de salir: si ya hubiera una lectura en camino, al volver se reutiliza y no sale otra.
    const relectura = await retenerSesion(visitante, 'responder', comentarios);
    await visitante
      .getByRole('region', { name: 'Servicios' })
      .getByRole('link', { name: new RegExp(servicio.nombreServicio) })
      .click();
    await expect(visitante).toHaveURL(/\/explorar\/servicios\//);
    // La dirección cambia antes que la pantalla: si se vuelve sin ver la ficha, la lista nunca se fue
    // y no se vuelve a pedir.
    await expect(
      visitante.getByRole('heading', { level: 1, name: servicio.nombreServicio })
    ).toBeVisible();
    await visitante.goBack();
    await relectura.enVuelo;
    await expect(grupo.getByText('Cargando los comentarios…')).toBeVisible();
    await expect(visitante.getByText(texto)).toHaveCount(0);
    await relectura.soltar();
    await expect(grupo.getByText(/Todavía no hay comentarios publicados/)).toBeVisible();

    await visitante.route(comentarios, (ruta) => ruta.fulfill({ status: 503, body: '{}' }));
    await recuperarFoco(visitante);
    await expect(grupo.getByRole('alert')).toBeVisible();
    await visitante.unroute(comentarios);
    await grupo.getByRole('button', { name: 'Reintentar' }).press('Enter');
    await expect(grupo.getByText(/Todavía no hay comentarios publicados/)).toBeVisible();
    await expect(grupo).toBeFocused();
  });
});
