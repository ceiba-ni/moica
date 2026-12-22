import { Link, useNavigate } from 'react-router';

import {
  RUTA_EXPLORAR,
  useCategoriasPublicas,
  useDepartamentosPublicos,
} from '../capacidades/busqueda';
import { Boton, Entrada, IconoLupa, IconoPin, PieDePagina } from '../comun/componentes/ui';
import { EncabezadoDeInicio } from './EncabezadoDeInicio';
import estilos from './Inicio.module.css';

/**
 * Pantalla de aterrizaje de Moica.
 *
 * El encabezado reacciona a la sesión porque el acceso actual sigue viviendo
 * aquí. El hero envía el texto y el municipio a `/explorar`; las categorías y
 * los municipios salen del catálogo de la API, sin listas de respaldo.
 */
export default function Inicio() {
  return (
    <div className={estilos.pagina}>
      <EncabezadoDeInicio />
      <main className={estilos.principal}>
        <SeccionHero />
        <hr className={estilos.divisorDeSeccion} />
        <SeccionCategorias />
      </main>
      <PieDePagina />
    </div>
  );
}

function SeccionHero() {
  const navegar = useNavigate();
  const departamentos = useDepartamentosPublicos();

  return (
    <section className={estilos.hero} aria-labelledby="titulo-hero">
      <h1 id="titulo-hero" className={estilos.tituloHero}>
        Encuentra servicios confiables en tu comunidad
      </h1>
      <p className={estilos.subtituloHero}>
        Conectamos personas con trabajadores independientes y negocios locales.
      </p>

      <form
        className={estilos.barraDeBusqueda}
        role="search"
        onSubmit={(evento) => {
          evento.preventDefault();
          const datos = new FormData(evento.currentTarget);
          const consulta = new URLSearchParams();
          const texto = String(datos.get('servicio') ?? '').trim();
          const municipio = String(datos.get('ubicacion') ?? '');
          if (texto !== '') consulta.set('texto', texto);
          if (municipio !== '') consulta.set('idMunicipio', municipio);
          const cadena = consulta.toString();
          void navegar(cadena === '' ? RUTA_EXPLORAR : `${RUTA_EXPLORAR}?${cadena}`);
        }}
      >
        <div className={estilos.campoDeBarra}>
          <Entrada
            variante="fusionada"
            type="search"
            name="servicio"
            autoComplete="off"
            aria-label="Qué servicio necesitas"
            placeholder="¿Qué servicio necesitas?"
            icono={<IconoLupa />}
          />
        </div>
        <span className={estilos.divisorDeBarra} aria-hidden="true" />
        <div className={`${estilos.campoDeBarra} ${estilos.campoDeUbicacion}`}>
          <span className={estilos.iconoDeUbicacion} aria-hidden="true">
            <IconoPin />
          </span>
          <select className={estilos.selectDeUbicacion} name="ubicacion" aria-label="Ubicación">
            <option value="">Todo el país</option>
            {(departamentos.data ?? []).flatMap((departamento) =>
              departamento.municipios.map((municipio) => (
                <option key={municipio.idMunicipio} value={municipio.idMunicipio}>
                  {municipio.nombre}, NIC
                </option>
              ))
            )}
          </select>
        </div>
        <Boton type="submit" forma="pildora">
          Buscar
        </Boton>
      </form>
    </section>
  );
}

function SeccionCategorias() {
  const categorias = useCategoriasPublicas();

  // Sin categorías (cargando, error o catálogo vacío) la sección no se dibuja:
  // el resto de la portada sigue siendo útil y no se inventa una lista.
  if (categorias.data === undefined || categorias.data.length === 0) {
    return null;
  }

  return (
    <section className={estilos.categorias} aria-labelledby="titulo-categorias">
      <h2 id="titulo-categorias" className={estilos.tituloDeCategorias}>
        Categorías populares
      </h2>
      <ul className={estilos.cuadricula}>
        {categorias.data.map((categoria) => (
          <li key={categoria.idCategoriaServicio} className={estilos.tarjeta}>
            <Link
              className={estilos.etiquetaDeCategoria}
              to={`${RUTA_EXPLORAR}?idCategoria=${categoria.idCategoriaServicio}`}
            >
              {categoria.nombre}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
