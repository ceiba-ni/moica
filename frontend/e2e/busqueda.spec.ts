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
  /** Modalidad, unidad e importe; sin él, a convenir. */
  precio?: [modalidad: 'FIJO' | 'DESDE', unidad: string, importe: number];
};

const palabraPropia = () => `zeta${Date.now().toString(36)}`;

async function publicar(prestador: ServicioE2E, servicios: Publicado[]) {
  const texto = (valor: string) => `'${valor.replaceAll("'", "''")}'`;
  await ejecutarSql(
    servicios
      .map(({ nombre, descripcion = 'Trabajo de prueba.', etiquetas = [], precio }) => {
        const [modalidad, unidad, importe] = precio ?? [];
        return `WITH nuevo AS (
          INSERT INTO servicio_publicado (id_prestador, id_subcategoria_servicio, nombre,
              descripcion, estado, precio_referencia, modalidad_precio, unidad_precio,
              precio_negociable)
          SELECT id_prestador, id_subcategoria_servicio, ${texto(nombre)}, ${texto(descripcion)},
              'ACTIVO', ${importe ?? 'NULL'}, ${modalidad ? texto(modalidad) : 'NULL'},
              ${unidad ? texto(unidad) : 'NULL'}, ${precio ? 'FALSE' : 'NULL'}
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

async function revisarEnCadaAncho(page: Page, nombre: string, testInfo: TestInfo) {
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
      fullPage: true,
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
