import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page, type TestInfo } from '@playwright/test';

import { crearPrestadorApi, ejecutarSql, type ServicioE2E } from './support';

/**
 * Explorar de extremo a extremo (#118).
 *
 * La base se comparte con otras pruebas: cada recorrido busca una palabra propia, que nadie más
 * publica. Los servicios se insertan por SQL porque hacen falta muchos.
 */
type Publicado = {
  nombre: string;
  descripcion?: string;
  /** Texto y clave. */
  etiquetas?: Array<[string, string]>;
  /** Modalidad, unidad, importe y, con «OTRA», la unidad propia; sin él, a convenir. */
  precio?: [modalidad: 'FIJO' | 'DESDE', unidad: string, importe: number, propia?: string];
  idCategoriaSecundaria?: number;
};

const palabraPropia = () => `zeta${Date.now().toString(36)}`;

async function publicar(prestador: ServicioE2E, servicios: Publicado[]) {
  const texto = (valor: string) => `'${valor.replaceAll("'", "''")}'`;
  await ejecutarSql(
    servicios
      .map((servicio) => {
        const { nombre, descripcion = 'Trabajo de prueba.', etiquetas = [], precio } = servicio;
        const [modalidad, unidad, importe, propia] = precio ?? [];
        return `WITH nuevo AS (
          INSERT INTO servicio_publicado (id_prestador, id_subcategoria_servicio, nombre,
              descripcion, estado, precio_referencia, modalidad_precio, unidad_precio,
              precio_negociable, unidad_personalizada, id_categoria_secundaria)
          SELECT id_prestador, id_subcategoria_servicio, ${texto(nombre)}, ${texto(descripcion)},
              'ACTIVO', ${importe ?? 'NULL'}, ${modalidad ? texto(modalidad) : 'NULL'},
              ${unidad ? texto(unidad) : 'NULL'}, ${precio ? 'FALSE' : 'NULL'},
              ${propia ? texto(propia) : 'NULL'}, ${servicio.idCategoriaSecundaria ?? 'NULL'}
          FROM servicio_publicado WHERE id_servicio_publicado = ${prestador.idServicio}
          RETURNING id_servicio_publicado
        )
        INSERT INTO etiqueta_servicio_publicado (id_servicio_publicado, posicion, texto, clave)
        SELECT nuevo.id_servicio_publicado, e.posicion, e.texto, e.clave
        FROM nuevo, (VALUES ${
          etiquetas.length === 0
            ? "(1, '', '')"
            : etiquetas.map(([t, c], i) => `(${i + 1}, ${texto(t)}, ${texto(c)})`).join(', ')
        }) AS e (posicion, texto, clave) WHERE e.clave <> '';`;
      })
      .join('\n')
  );
}

/** Calificaciones reales, cada una de su solicitud completada. */
async function calificar(prestador: ServicioE2E, cliente: ServicioE2E, puntuaciones: number[]) {
  await ejecutarSql(
    puntuaciones
      .map(
        (puntuacion) => `WITH pedida AS (
          INSERT INTO solicitud_servicio (id_cliente, id_servicio_publicado, id_municipio,
              descripcion_necesidad, indicacion_ubicacion, estado_actual)
          SELECT ${cliente.idUsuario}, ${prestador.idServicio}, min(id_municipio), 'Necesidad',
              'Ubicación', 'COMPLETADA' FROM municipio
          RETURNING id_solicitud_servicio AS id
        )
        INSERT INTO calificacion_usuario (id_solicitud_servicio, id_calificador, id_calificado,
            rol_calificado, puntuacion)
        SELECT id, ${cliente.idUsuario}, ${prestador.idUsuario}, 'PRESTADOR', ${puntuacion}
        FROM pedida;`
      )
      .join('\n')
  );
}

/** Los nombres de las tarjetas, en orden. */
const tarjetas = (page: Page) =>
  page.getByRole('main').locator('a[href*="/explorar/servicios/"]').getByRole('heading');

async function revisarEnCadaAncho(page: Page, nombre: string, testInfo: TestInfo, fullPage = true) {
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
    await page.screenshot({
      path: testInfo.outputPath(`evidencia-${nombre}-${ancho}.png`),
      fullPage,
      animations: 'disabled',
    });
  }
  const resultado = await new AxeBuilder({ page }).include('main').analyze();
  expect(resultado.violations, `violaciones axe en ${nombre}`).toEqual([]);
}

test('quien cumple los tres conceptos sale primero y los demás quedan aparte', async ({
  page,
}, testInfo) => {
  const marca = palabraPropia();
  const prestador = await crearPrestadorApi('relevancia');
  await publicar(prestador, [
    { nombre: `Repuestos ${marca} originales` },
    {
      nombre: 'Mecánica general del taller',
      etiquetas: [
        [marca, marca],
        ['A domicilio', 'a domicilio'],
      ],
    },
  ]);

  await page.goto('/explorar');
  await page
    .getByRole('searchbox', { name: 'Buscar servicios' })
    .fill(`mecánico ${marca} a domicilio`);
  await page.keyboard.press('Enter');

  await expect(tarjetas(page).first()).toHaveText('Mecánica general del taller');
  const parciales = page.getByRole('region', { name: 'Otros resultados relacionados' });
  await expect(
    parciales.getByRole('heading', { name: `Repuestos ${marca} originales` })
  ).toBeVisible();
  await expect(parciales.getByText('Mecánica general del taller')).toHaveCount(0);
  await revisarEnCadaAncho(page, 'parciales', testInfo);

  // Volver del detalle deja la misma búsqueda.
  const direccion = page.url();
  await page.getByRole('link', { name: /Mecánica general del taller/ }).click();
  await expect(page).toHaveURL(/\/explorar\/servicios\/\d+/);
  await page.goBack();
  await expect(page).toHaveURL(direccion);
  await expect(tarjetas(page).first()).toHaveText('Mecánica general del taller');

  await page.getByRole('searchbox', { name: 'Buscar servicios' }).fill(`astronauta ${marca}`);
  await page.keyboard.press('Enter');
  await expect(page.getByText(/Ningún servicio cumple todo lo que escribiste/)).toBeVisible();
  await revisarEnCadaAncho(page, 'solo-parciales', testInfo);
});

test('una etiqueta relacionada reemplaza la activa con el teclado y conserva los filtros', async ({
  page,
}, testInfo) => {
  const palabra = palabraPropia();
  const prestador = await crearPrestadorApi('relacionadas');
  await publicar(prestador, [
    { nombre: `Fotos ${palabra} de boda`, etiquetas: [['Bodas', 'bodas']] },
    { nombre: `Maquillaje ${palabra}`, etiquetas: [['Maquillaje social', 'maquillaje social']] },
  ]);
  await page.goto(`/explorar?texto=${palabra}&etiqueta=Bodas&orden=RECIENTES`);

  const relacionadas = page.getByRole('navigation', { name: 'Etiquetas relacionadas' });
  // «Vestidos de novia» también está relacionada, pero no daría ningún resultado con ese texto.
  await expect(relacionadas.getByRole('link')).toHaveText(['Maquillaje social']);
  await revisarEnCadaAncho(page, 'antes-de-cambiar-etiqueta', testInfo);

  await relacionadas.getByRole('link', { name: 'Maquillaje social' }).focus();
  await page.keyboard.press('Enter');

  await expect(tarjetas(page)).toHaveText([`Maquillaje ${palabra}`]);
  await expect(page).toHaveURL(
    new RegExp(`texto=${palabra}&etiqueta=Maquillaje\\+social&orden=RECIENTES$`)
  );
  await expect(page.getByRole('heading', { name: 'Explorar servicios' })).toBeFocused();
  await revisarEnCadaAncho(page, 'despues-de-cambiar-etiqueta', testInfo);
  await page.goBack();
  await expect(tarjetas(page)).toHaveText([`Fotos ${palabra} de boda`]);
});

test('ordena por calificación sin que una sola reseña supere a una trayectoria', async ({
  page,
}, testInfo) => {
  const palabra = palabraPropia();
  const cliente = await crearPrestadorApi('califica');
  const trayectorias: Array<[string, number[]]> = [
    ['Nueva', []],
    ['Una reseña', [5]],
    ['Trayectoria', [...Array<number>(19).fill(5), 4]],
    // Sin ella, la media general sería casi la de la trayectoria.
    ['Regular', Array<number>(20).fill(2)],
  ];
  for (const [nombre, puntuaciones] of trayectorias) {
    const prestador = await crearPrestadorApi('orden');
    await publicar(prestador, [{ nombre: `${nombre} ${palabra}` }]);
    if (puntuaciones.length > 0) await calificar(prestador, cliente, puntuaciones);
  }

  await page.goto(`/explorar?texto=${palabra}`);
  await page.getByLabel('Ordenar por').selectOption('CALIFICACION');

  await expect(tarjetas(page)).toHaveText([
    `Trayectoria ${palabra}`,
    `Una reseña ${palabra}`,
    `Regular ${palabra}`,
    `Nueva ${palabra}`,
  ]);
  // La nota que se lee es la real, no la que ordena.
  await expect(page.getByLabel('Calificación 5.0 de 5, 1 calificación')).toBeVisible();
  await expect(page.getByLabel('Sin calificaciones todavía')).toBeVisible();
  await revisarEnCadaAncho(page, 'calificaciones', testInfo);
});

test('ordena por precio sin mezclar totales, mínimos, tarifas y a convenir', async ({
  page,
}, testInfo) => {
  const palabra = palabraPropia();
  const prestador = await crearPrestadorApi('grupos');
  await publicar(prestador, [
    { nombre: `Convenir ${palabra}` },
    { nombre: `Hora ${palabra}`, precio: ['FIJO', 'HORA', 50] },
    { nombre: `Mínimo ${palabra}`, precio: ['DESDE', 'TRABAJO', 100] },
    { nombre: `Fijo alto ${palabra}`, precio: ['FIJO', 'TRABAJO', 900] },
    { nombre: `Fijo bajo ${palabra}`, precio: ['FIJO', 'TRABAJO', 400] },
  ]);

  await page.goto(`/explorar?texto=${palabra}&orden=PRECIO_ASC`);
  const enOrden = ['Fijo bajo', 'Fijo alto', 'Mínimo', 'Hora', 'Convenir'];
  await expect(tarjetas(page)).toHaveText(enOrden.map((nombre) => `${nombre} ${palabra}`));
  await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveText([
    'Total fijo por trabajo',
    'Desde, por trabajo',
    'Por hora',
    'A convenir',
  ]);
  await revisarEnCadaAncho(page, 'precios', testInfo);

  await page.getByLabel('Total del trabajo').selectOption('500');
  await expect(tarjetas(page)).toHaveText([`Fijo bajo ${palabra}`]);
  await expect(page.getByText(/Fuera de la comparación: 3 servicios/)).toBeVisible();
});

test('dos unidades propias escritas parecido no se mezclan en ningún sentido', async ({
  page,
}, testInfo) => {
  const palabra = palabraPropia();
  const prestador = await crearPrestadorApi('unidades');
  await publicar(prestador, [
    { nombre: `Medio barato ${palabra}`, precio: ['FIJO', 'OTRA', 10, '1/2 kg'] },
    { nombre: `Rango barato ${palabra}`, precio: ['FIJO', 'OTRA', 20, '1-2 kg'] },
    { nombre: `Medio caro ${palabra}`, precio: ['FIJO', 'OTRA', 30, '1/2 kg'] },
    { nombre: `Rango caro ${palabra}`, precio: ['FIJO', 'OTRA', 40, '1-2 kg'] },
  ]);

  await page.goto(`/explorar?texto=${palabra}&orden=PRECIO_ASC`);
  const grupos = page.getByRole('main').getByRole('heading', { level: 2 });
  await expect(tarjetas(page)).toHaveText(
    ['Rango barato', 'Rango caro', 'Medio barato', 'Medio caro'].map((n) => `${n} ${palabra}`)
  );
  await expect(grupos).toHaveCount(2);
  await revisarEnCadaAncho(page, 'unidades-propias', testInfo);

  await page.getByLabel('Ordenar por').selectOption('PRECIO_DESC');
  await expect(tarjetas(page)).toHaveText(
    ['Rango caro', 'Rango barato', 'Medio caro', 'Medio barato'].map((n) => `${n} ${palabra}`)
  );
  await expect(grupos).toHaveCount(2);
});

test('un nombre técnico no encuentra otro que solo se le parece al escribirlo', async ({
  page,
}, testInfo) => {
  const marca = palabraPropia();
  const prestador = await crearPrestadorApi('tecnicos');
  const nombres = ['Java', 'Java Script', 'C', 'C ++', 'C Sharp', 'Node JS'];
  await publicar(
    prestador,
    nombres.map((nombre) => ({ nombre: `Clases ${marca} ${nombre}` }))
  );

  const parciales = page.getByRole('region', { name: 'Otros resultados relacionados' });
  for (const [buscado, unico] of [
    ['Java', 'Java'],
    ['C', 'C'],
    ['C#', 'C Sharp'],
    ['C++', 'C ++'],
    ['Node.js', 'Node JS'],
    ['JavaScript', 'Java Script'],
  ] as const) {
    await page.goto(`/explorar?texto=${encodeURIComponent(`${buscado} ${marca}`)}`);
    // Los otros cinco cumplen solo la marca: están aparte y ninguno es una coincidencia completa.
    await expect(parciales.getByRole('heading', { level: 3 })).toHaveCount(5);
    await expect(tarjetas(page)).toHaveCount(6);
    await expect(tarjetas(page).first()).toHaveText(`Clases ${marca} ${unico}`);
  }
  await revisarEnCadaAncho(page, 'nombres-tecnicos', testInfo);
});

test('una subcategoría de otra categoría se ve en los filtros y se puede quitar', async ({
  page,
  request,
}, testInfo) => {
  const palabra = palabraPropia();
  const categorias = (await (await request.get('/api/catalogos/categorias')).json()) as Array<{
    idCategoriaServicio: number;
    nombre: string;
    subcategorias: Array<{ idSubcategoriaServicio: number; nombre: string }>;
  }>;
  const [principal, secundaria] = categorias;
  const subcategoria = principal?.subcategorias[0];
  if (!principal || !secundaria || !subcategoria) throw new Error('Falta el catálogo');
  const prestador = await crearPrestadorApi('secundaria');
  await publicar(prestador, [
    { nombre: `Con dos ${palabra}`, idCategoriaSecundaria: secundaria.idCategoriaServicio },
    { nombre: `Con una ${palabra}` },
  ]);

  await page.goto(
    `/explorar?texto=${palabra}&idCategoria=${secundaria.idCategoriaServicio}` +
      `&idSubcategoria=${subcategoria.idSubcategoriaServicio}`
  );
  await expect(tarjetas(page)).toHaveText([`Con dos ${palabra}`]);
  const selector = page.getByLabel('Subcategoría');
  await expect(selector.locator('option:checked')).toHaveText(
    `${subcategoria.nombre} (${principal.nombre})`
  );
  await revisarEnCadaAncho(page, 'subcategoria-de-otra', testInfo);

  await selector.selectOption('');
  await expect(page).not.toHaveURL(/idSubcategoria/);
  await expect(tarjetas(page)).toHaveText([`Con dos ${palabra}`]);
});

test('al volver no se ve nada retirado, ni mientras carga ni si falla, y la lista sigue en su lugar', async ({
  page,
}, testInfo) => {
  const palabra = palabraPropia();
  const prestador = await crearPrestadorApi('regreso');
  const nombres = Array.from({ length: 12 }, (_, i) => `Regreso ${palabra} ${i + 1}`);
  await publicar(prestador, [
    ...nombres.map((nombre): Publicado => ({ nombre, etiquetas: [['Bodas', 'bodas']] })),
    { nombre: `Maquillaje ${palabra}`, etiquetas: [['Maquillaje social', 'maquillaje social']] },
  ]);
  const consulta = '**/api/servicios/busqueda*';
  const relacionadas = page.getByRole('navigation', { name: 'Etiquetas relacionadas' });
  const elegida = page.getByRole('heading', { name: nombres[2], exact: true });
  // La dirección cambia antes de que se pinte el detalle: hay que llegar a verlo para volver.
  const abrirDetalle = async () => {
    await elegida.click();
    await expect(page).toHaveURL(/\/explorar\/servicios\/\d+/);
    await expect(tarjetas(page)).toHaveCount(0);
  };

  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(`/explorar?texto=${palabra}&etiqueta=Bodas&orden=RECIENTES`);
  const direccion = page.url();
  await expect(tarjetas(page)).toHaveCount(12);
  await expect(relacionadas).toBeVisible();

  // Volver con la respuesta demorada.
  await elegida.scrollIntoViewIfNeeded();
  const lugar = await page.evaluate(() => window.scrollY);
  expect(lugar).toBeGreaterThan(1000);
  await abrirDetalle();
  let responder = () => {};
  const espera = new Promise<void>((resolver) => (responder = resolver));
  await page.route(consulta, async (ruta) => {
    await espera;
    await ruta.continue();
  });
  await page.goBack();
  await expect(page.getByText('Buscando servicios…')).toBeInViewport();
  await expect(tarjetas(page)).toHaveCount(0);
  await expect(relacionadas).toHaveCount(0);
  responder();
  await expect(tarjetas(page)).toHaveCount(12);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeCloseTo(lugar, -1);
  await page.unroute(consulta);

  // Volver con un 503, cuando el servicio y la etiqueta sugerida ya no son públicos.
  await abrirDetalle();
  await ejecutarSql(
    `UPDATE servicio_publicado SET estado = 'INACTIVO'
     WHERE nombre IN ('${nombres[2]}', 'Maquillaje ${palabra}');`
  );
  await page.route(consulta, (ruta) =>
    ruta.fulfill({
      status: 503,
      contentType: 'application/json',
      body: JSON.stringify({ codigo: 'NO_DISPONIBLE', mensaje: 'Probá de nuevo en un momento.' }),
    })
  );
  await page.goBack();
  await expect(page.getByRole('alert')).toBeInViewport();
  await expect(tarjetas(page)).toHaveCount(0);
  await expect(relacionadas).toHaveCount(0);
  await expect(page).toHaveURL(direccion);
  await revisarEnCadaAncho(page, 'regreso-con-error', testInfo, false);

  await page.unroute(consulta);
  await page.getByRole('button', { name: 'Reintentar' }).click();
  await expect(tarjetas(page)).toHaveCount(11);
  await expect(elegida).toHaveCount(0);
  await expect(relacionadas).toHaveCount(0);
  await expect(page).toHaveURL(direccion);
});

test('a 320 px y con el teclado, un error al volver a la segunda página deja el foco en el aviso', async ({
  page,
}, testInfo) => {
  const palabra = palabraPropia();
  const prestador = await crearPrestadorApi('foco');
  const nombres = Array.from({ length: 40 }, (_, i) => `Foco ${palabra} ${i + 1}`);
  const conTotal = nombres.map((nombre): Publicado => ({
    nombre,
    precio: ['FIJO', 'TRABAJO', 300],
  }));
  // En dos partes: en Windows, los cuarenta no caben en una sola orden.
  await publicar(prestador, conTotal.slice(0, 20));
  await publicar(prestador, [
    ...conTotal.slice(20),
    { nombre: `Foco ${palabra} por hora`, precio: ['FIJO', 'HORA', 100] },
  ]);
  const consulta = '**/api/servicios/busqueda*';
  const titulo = page.getByRole('heading', { name: 'Explorar servicios' });
  const aviso = page.getByRole('alert');
  const reintentar = page.getByRole('button', { name: 'Reintentar' });

  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto(`/explorar?texto=${palabra}&precioMaximo=500&pagina=2`);
  const direccion = page.url();
  await expect(tarjetas(page)).toHaveCount(16);
  const elegida = tarjetas(page).nth(13);
  const nombreElegido = (await elegida.textContent()) ?? '';
  await elegida.scrollIntoViewIfNeeded();
  const lugar = await page.evaluate(() => window.scrollY);
  expect(lugar).toBeGreaterThan(1000);
  await elegida.click();
  await expect(page).toHaveURL(/\/explorar\/servicios\/\d+/);
  await expect(tarjetas(page)).toHaveCount(0);

  await ejecutarSql(
    `UPDATE servicio_publicado SET estado = 'INACTIVO' WHERE nombre = '${nombreElegido}';`
  );
  await page.route(consulta, (ruta) => ruta.fulfill({ status: 503, body: '' }));
  await page.goBack();
  await expect(aviso).toBeFocused();
  await expect(aviso).toBeInViewport();
  await expect(tarjetas(page)).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('evidencia-foco-en-el-aviso-320.png') });

  // Una sola tabulación hasta el botón; si vuelve a fallar, el foco vuelve al aviso.
  await page.keyboard.press('Tab');
  await expect(reintentar).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(aviso).toBeFocused();
  await expect(aviso).toBeInViewport();

  await page.unroute(consulta);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(tarjetas(page)).toHaveCount(15);
  await expect(page.getByText(nombreElegido, { exact: true })).toHaveCount(0);
  await expect(page).toHaveURL(direccion);
  // El título queda muy arriba: el foco va a una tarjeta que se ve y el teclado sigue desde ahí.
  const enfocada = page.locator('main a:focus');
  await expect(enfocada).toBeInViewport();
  await expect(titulo).not.toBeInViewport();
  const recuperado = await page.evaluate(() => window.scrollY);
  expect(recuperado).toBeGreaterThan(1000);
  await page.screenshot({ path: testInfo.outputPath('evidencia-foco-recuperado-320.png') });
  await page.keyboard.press('Tab');
  await expect(page.locator('main a:focus')).toBeInViewport();
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(recuperado - 100);

  const quitarTope = page.getByRole('button', { name: 'Quitar el tope' });
  await quitarTope.focus();
  await page.keyboard.press('Enter');
  await expect(quitarTope).toHaveCount(0);
  await expect(titulo).toBeFocused();
  await expect(titulo).toBeInViewport();
  await expect(page).toHaveURL(new RegExp(`texto=${palabra}$`));
});

test('un texto que no se admite dice por qué y se puede editar', async ({ page }, testInfo) => {
  const palabra = palabraPropia();
  const prestador = await crearPrestadorApi('limites');
  await publicar(prestador, [{ nombre: `Límite ${palabra}` }]);
  const campo = page.getByRole('searchbox', { name: 'Buscar servicios' });
  const aviso = page.getByRole('alert');
  // Una sola palabra repetida: lo que se prueba es el largo y no cuántas palabras son.
  const de = (largo: number) => `${palabra} `.repeat(20).slice(0, largo).replace(/ $/, 's');

  for (const largo of [149, 150]) {
    await page.goto(`/explorar?texto=${encodeURIComponent(de(largo))}`);
    await expect(page.getByRole('main').getByRole('status').first()).toBeVisible();
    await expect(aviso).toHaveCount(0);
  }

  // Un enlace con 151 caracteres, y volver a 150 con el teclado.
  await page.goto(`/explorar?texto=${encodeURIComponent(de(151))}`);
  await expect(aviso).toContainText('usá hasta 150 caracteres');
  await expect(aviso).toBeFocused();
  await expect(page.getByRole('button', { name: 'Reintentar' })).toHaveCount(0);
  await revisarEnCadaAncho(page, 'texto-largo', testInfo);
  await page.setViewportSize({ width: 320, height: 700 });
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(campo).toBeFocused();
  await expect(campo).toHaveValue(de(151));
  await page.keyboard.press('End');
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Enter');
  await expect(aviso).toHaveCount(0);

  // Más de doce palabras clave tampoco se recortan.
  const doce = `${palabra} qa qb qc qd qe qf qg qh qi qj qk`;
  await campo.fill(`${doce} ql`);
  await campo.press('Enter');
  await expect(aviso).toContainText('usá hasta 12 palabras clave');
  await expect(campo).toHaveValue(`${doce} ql`);
  await revisarEnCadaAncho(page, 'demasiadas-palabras', testInfo);
  await campo.fill(doce);
  await campo.press('Enter');
  await expect(tarjetas(page).first()).toHaveText(`Límite ${palabra}`);

  await page.goto('/explorar?texto=a%00b');
  await expect(aviso).toContainText('un carácter que no se puede leer');
});

test('recorre las páginas sin repetir ni perder servicios y vuelve al inicio al filtrar', async ({
  page,
}, testInfo) => {
  const palabra = palabraPropia();
  const prestador = await crearPrestadorApi('paginas');
  const nombres = Array.from({ length: 30 }, (_, i) => `Página ${palabra} número ${i + 1}`);
  await publicar(
    prestador,
    nombres.map((nombre) => ({ nombre }))
  );

  await page.goto(`/explorar?texto=${palabra}&orden=RECIENTES`);
  await expect(tarjetas(page)).toHaveCount(24);
  const vistos = await tarjetas(page).allTextContents();
  await page.getByRole('link', { name: 'Siguiente' }).click();
  await expect(tarjetas(page)).toHaveCount(6);
  await expect(page.getByRole('heading', { name: 'Explorar servicios' })).toBeFocused();
  vistos.push(...(await tarjetas(page).allTextContents()));
  expect(vistos.toSorted()).toEqual(nombres.toSorted());
  await revisarEnCadaAncho(page, 'segunda-pagina', testInfo);

  await page.reload();
  await expect(page.getByText('Página 2 de 2')).toBeVisible();
  await page.getByLabel('Ordenar por').selectOption('RELEVANCIA');
  await expect(page).toHaveURL(new RegExp(`/explorar\\?texto=${palabra}$`));
  await expect(page.getByText('Página 1 de 2')).toBeVisible();
});

test('un error se puede reintentar y una búsqueda sin resultados dice cómo seguir', async ({
  page,
}) => {
  const consulta = '**/api/servicios/busqueda*';
  await page.route(consulta, (ruta) => ruta.abort());
  await page.goto(`/explorar?texto=${palabraPropia()}`);
  await expect(page.getByRole('alert')).toBeVisible();
  await page.unroute(consulta);
  await page.getByRole('button', { name: 'Reintentar' }).click();
  await expect(page.getByText(/Probá con menos palabras o quitá algún filtro/)).toBeVisible();
  await page.getByRole('link', { name: 'Ver todos los servicios' }).click();
  await expect(page).toHaveURL(/\/explorar$/);
});
