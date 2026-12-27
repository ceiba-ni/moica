import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { grupoDePrecio } from '../../../comun/precio';
import type { PaginaDeBusqueda, ResumenPublicoDeServicio } from '../tipos';
import propios from './resultados.module.css';
import lista from './tarjeta.module.css';
import TarjetaDeServicio from './TarjetaDeServicio';

/**
 * Los dos bloques de una página de resultados y cómo pasar a otra.
 *
 * El orden y los bloques los decide la API. Aquí solo se nombran, y al ordenar por precio se separa
 * lo que no se puede comparar entre sí.
 */
export default function ResultadosDeBusqueda({
  resultado,
  hayTexto,
  vacio,
  rutaDePagina,
  onCambiarDePagina,
}: {
  resultado: PaginaDeBusqueda;
  hayTexto: boolean;
  /** Qué decir cuando nada coincide. */
  vacio: ReactNode;
  rutaDePagina: (pagina: number) => string;
  onCambiarDePagina: () => void;
}) {
  const { completos, parciales, totalCompletos, totalParciales, pagina, tamano } = resultado;
  const total = totalCompletos + totalParciales;
  const paginas = Math.ceil(total / tamano);
  const porPrecio = resultado.orden === 'PRECIO_ASC' || resultado.orden === 'PRECIO_DESC';

  if (total === 0) {
    return (
      <p className={propios.nota} role="status">
        {vacio}
      </p>
    );
  }
  if (completos.length + parciales.length === 0) {
    return (
      <p className={propios.nota} role="status">
        Esta página ya no tiene resultados.{' '}
        <Link to={rutaDePagina(1)} onClick={onCambiarDePagina}>
          Ir a la primera
        </Link>
      </p>
    );
  }

  return (
    <>
      <p className={propios.nota} role="status">
        {conteo(totalCompletos, totalParciales, hayTexto)}
      </p>

      {completos.length > 0 && <Bloque servicios={completos} porPrecio={porPrecio} nivel={2} />}

      {parciales.length > 0 && (
        <section className={propios.bloque} aria-labelledby="titulo-parciales">
          <header>
            <h2 className={propios.titulo} id="titulo-parciales">
              Otros resultados relacionados
            </h2>
            <p className={propios.nota}>Cumplen solo una parte de lo que escribiste.</p>
          </header>
          <Bloque servicios={parciales} porPrecio={porPrecio} nivel={3} />
        </section>
      )}

      {paginas > 1 && (
        <nav className={propios.paginas} aria-label="Páginas de resultados">
          {pagina > 1 && (
            <Link
              className={propios.pagina}
              to={rutaDePagina(pagina - 1)}
              onClick={onCambiarDePagina}
            >
              Anterior
            </Link>
          )}
          <span>
            Página {pagina} de {paginas}
          </span>
          {pagina < paginas && (
            <Link
              className={propios.pagina}
              to={rutaDePagina(pagina + 1)}
              onClick={onCambiarDePagina}
            >
              Siguiente
            </Link>
          )}
        </nav>
      )}
    </>
  );
}

/** Con `porPrecio`, un encabezado cada vez que cambia con qué se puede comparar el precio. */
function Bloque({
  servicios,
  porPrecio,
  nivel,
}: {
  servicios: ResumenPublicoDeServicio[];
  porPrecio: boolean;
  nivel: 2 | 3;
}) {
  if (!porPrecio) {
    return <Lista servicios={servicios} titulo={`h${nivel}`} />;
  }
  const Encabezado = `h${nivel}` as const;
  return agrupar(servicios).map((grupo) => (
    <div className={propios.bloque} key={grupo.nombre}>
      <Encabezado className={propios.grupo}>{grupo.nombre}</Encabezado>
      <Lista servicios={grupo.servicios} titulo={nivel === 2 ? 'h3' : 'h4'} />
    </div>
  ));
}

function Lista({
  servicios,
  titulo,
}: {
  servicios: ResumenPublicoDeServicio[];
  titulo: 'h2' | 'h3' | 'h4';
}) {
  return (
    <ul className={lista.lista}>
      {servicios.map((servicio) => (
        <TarjetaDeServicio key={servicio.idServicioPublicado} servicio={servicio} titulo={titulo} />
      ))}
    </ul>
  );
}

function agrupar(servicios: ResumenPublicoDeServicio[]) {
  const grupos: Array<{ nombre: string; servicios: ResumenPublicoDeServicio[] }> = [];
  for (const servicio of servicios) {
    const nombre = grupoDePrecio(servicio);
    const ultimo = grupos.at(-1);
    // «Persona» y «persona» son la misma unidad propia, también para la API.
    if (ultimo?.nombre.localeCompare(nombre, 'es', { sensitivity: 'base' }) === 0) {
      ultimo.servicios.push(servicio);
    } else {
      grupos.push({ nombre, servicios: [servicio] });
    }
  }
  return grupos;
}

function conteo(completos: number, parciales: number, hayTexto: boolean): string {
  const servicios = (cantidad: number) => (cantidad === 1 ? '1 servicio' : `${cantidad} servicios`);
  if (!hayTexto) {
    return servicios(completos);
  }
  if (completos === 0) {
    return `Ningún servicio cumple todo lo que escribiste. ${parciales === 1 ? 'Hay 1 que cumple' : `Hay ${parciales} que cumplen`} una parte.`;
  }
  const todo = `${servicios(completos)} ${completos === 1 ? 'cumple' : 'cumplen'} todo lo que escribiste`;
  return parciales === 0
    ? `${todo}.`
    : `${todo} y ${parciales} ${parciales === 1 ? 'cumple' : 'cumplen'} una parte.`;
}
