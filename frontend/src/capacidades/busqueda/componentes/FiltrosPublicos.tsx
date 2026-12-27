import { IconoDeCategoria } from '../../../comun/componentes/ui';
import { importeVisible } from '../../../comun/precio';
import { topeDePrecio } from '../presentacion';
import { useCategoriasPublicas, useDepartamentosPublicos } from '../hooks/useBusquedaPublica';
import type { CategoriaPublica, FiltrosDeBusqueda } from '../tipos';
import propios from './filtros.module.css';

const TOPES_DE_PRECIO = [200, 500, 1000];

/**
 * Categorías y filtros del descubrimiento público.
 *
 * El texto de búsqueda vive en la barra superior. Aquí se elige oficio, zona y
 * un tope para el total. Las categorías salen del catálogo de la API: no hay lista
 * de respaldo en el cliente.
 */
export default function FiltrosPublicos({
  filtros,
  onCambiar,
  onAplicar,
  onLimpiar,
}: {
  filtros: FiltrosDeBusqueda;
  onCambiar: (filtros: FiltrosDeBusqueda) => void;
  onAplicar: (siguientes?: FiltrosDeBusqueda) => void;
  onLimpiar: () => void;
}) {
  const categorias = useCategoriasPublicas();
  const departamentos = useDepartamentosPublicos();
  const catalogo = categorias.data ?? [];
  const elegida = catalogo.find(
    (categoria) => String(categoria.idCategoriaServicio) === filtros.idCategoria
  );
  // La categoría puede ser la secundaria de un servicio y la subcategoría, de su principal: la API
  // las combina. También puede llegar sola en un enlace. Si filtra, se nombra y se puede quitar.
  const esDeLaElegida = elegida?.subcategorias.some(
    (subcategoria) => String(subcategoria.idSubcategoriaServicio) === filtros.idSubcategoria
  );
  const subcategoriaDeOtra =
    filtros.idSubcategoria === '' || esDeLaElegida
      ? null
      : nombreConCategoria(catalogo, filtros.idSubcategoria);
  const tope = topeDePrecio(filtros.precioMaximo);
  // Un enlace puede traer otro tope: se ofrece también para que la lista diga lo que se aplica.
  const topes =
    tope === null || TOPES_DE_PRECIO.includes(tope)
      ? TOPES_DE_PRECIO
      : [...TOPES_DE_PRECIO, tope].sort((a, b) => a - b);

  function elegirCategoria(idCategoria: string) {
    const siguientes: FiltrosDeBusqueda = {
      ...filtros,
      idCategoria: filtros.idCategoria === idCategoria ? '' : idCategoria,
      idSubcategoria: '',
    };
    onCambiar(siguientes);
    onAplicar(siguientes);
  }

  function verTodas() {
    const siguientes: FiltrosDeBusqueda = { ...filtros, idCategoria: '', idSubcategoria: '' };
    onCambiar(siguientes);
    onAplicar(siguientes);
  }

  return (
    <aside className={propios.barra} aria-label="Categorías y filtros">
      <section className={propios.seccion} aria-labelledby="titulo-categorias-explorar">
        <div className={propios.encabezadoDeSeccion}>
          <h2 className={propios.tituloDeSeccion} id="titulo-categorias-explorar">
            Categorías
          </h2>
          <button className={propios.verTodas} type="button" onClick={verTodas}>
            Ver todas
          </button>
        </div>

        {categorias.isPending ? (
          <p className={propios.estadoDeCategorias} role="status">
            Cargando categorías…
          </p>
        ) : categorias.isError ? (
          <p className={propios.estadoDeCategorias} role="alert">
            No pudimos cargar las categorías.{' '}
            <button
              className={propios.verTodas}
              type="button"
              onClick={() => void categorias.refetch()}
            >
              Reintentar
            </button>
          </p>
        ) : catalogo.length === 0 ? (
          <p className={propios.estadoDeCategorias}>Todavía no hay categorías.</p>
        ) : (
          <ul className={propios.listaDeCategorias}>
            {catalogo.map((categoria) => {
              const id = String(categoria.idCategoriaServicio);
              const activa = filtros.idCategoria === id;
              return (
                <li key={id}>
                  <button
                    type="button"
                    className={unirClases(
                      propios.botonCategoria,
                      activa ? propios.botonCategoriaActivo : undefined
                    )}
                    aria-pressed={activa}
                    onClick={() => elegirCategoria(id)}
                  >
                    <span className={propios.iconoDeCategoria}>
                      <IconoDeCategoria nombreCategoria={categoria.nombre} />
                    </span>
                    {categoria.nombre}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className={propios.seccion} aria-labelledby="titulo-filtros-explorar">
        <h2 className={propios.tituloDeSeccion} id="titulo-filtros-explorar">
          Filtros
        </h2>

        {categorias.isSuccess && (elegida !== undefined || subcategoriaDeOtra !== null) && (
          <div className={propios.campo}>
            <label className={propios.etiqueta} htmlFor="filtro-subcategoria">
              Subcategoría
            </label>
            <select
              id="filtro-subcategoria"
              className={propios.desplegable}
              value={filtros.idSubcategoria}
              onChange={(evento) => {
                const siguientes = { ...filtros, idSubcategoria: evento.target.value };
                onCambiar(siguientes);
                onAplicar(siguientes);
              }}
            >
              <option value="">Todas</option>
              {subcategoriaDeOtra !== null && (
                <option value={filtros.idSubcategoria}>{subcategoriaDeOtra}</option>
              )}
              {elegida?.subcategorias.map((subcategoria) => (
                <option
                  key={subcategoria.idSubcategoriaServicio}
                  value={subcategoria.idSubcategoriaServicio}
                >
                  {subcategoria.nombre}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className={propios.campo}>
          <label className={propios.etiqueta} htmlFor="filtro-municipio">
            Ubicación
          </label>
          <select
            id="filtro-municipio"
            className={propios.desplegable}
            value={filtros.idMunicipio}
            onChange={(evento) => {
              const siguientes = { ...filtros, idMunicipio: evento.target.value };
              onCambiar(siguientes);
              onAplicar(siguientes);
            }}
          >
            <option value="">Todos los municipios</option>
            {(departamentos.data ?? []).flatMap((departamento) =>
              departamento.municipios.map((municipio) => (
                <option key={municipio.idMunicipio} value={municipio.idMunicipio}>
                  {municipio.nombre}, NIC
                </option>
              ))
            )}
          </select>
        </div>

        <div className={propios.campo}>
          <label className={propios.etiqueta} htmlFor="filtro-precio">
            Total del trabajo
          </label>
          <select
            id="filtro-precio"
            className={propios.desplegable}
            value={tope ?? ''}
            aria-describedby="pista-filtro-precio"
            onChange={(evento) => {
              const siguientes = { ...filtros, precioMaximo: evento.target.value };
              onCambiar(siguientes);
              onAplicar(siguientes);
            }}
          >
            <option value="">Cualquiera</option>
            {topes.map((valor) => (
              <option key={valor} value={valor}>
                Hasta {importeVisible(valor)}
              </option>
            ))}
          </select>
          <p className={propios.pista} id="pista-filtro-precio">
            Compara solo precios fijos por trabajo.
          </p>
        </div>

        <button className={propios.quitar} type="button" onClick={onLimpiar}>
          Quitar filtros
        </button>
      </section>
    </aside>
  );
}

function nombreConCategoria(catalogo: CategoriaPublica[], idSubcategoria: string): string {
  for (const categoria of catalogo) {
    const buscada = categoria.subcategorias.find(
      (subcategoria) => String(subcategoria.idSubcategoriaServicio) === idSubcategoria
    );
    if (buscada !== undefined) {
      return `${buscada.nombre} (${categoria.nombre})`;
    }
  }
  return 'Una que ya no existe';
}

function unirClases(...partes: Array<string | undefined>): string {
  return partes.filter((parte) => parte !== undefined && parte !== '').join(' ');
}
