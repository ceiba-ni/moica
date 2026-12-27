import { Link, useLocation } from 'react-router';

import {
  EstrellasCalificacion,
  IconoDeCategoria,
  InsigniaVerificado,
  PrecioDeServicio,
} from '../../../comun/componentes/ui';
import { rutaDeDetalleDeServicio } from '../rutas';
import type { ResumenPublicoDeServicio } from '../tipos';
import estilos from './tarjeta.module.css';

/**
 * Tarjeta de un servicio visible: foto o icono, nota, precio e insignia.
 *
 * La nota es la del **prestador que publica**, no la del servicio: no existe una
 * reputación por servicio, así que todas las tarjetas de un mismo prestador
 * muestran la misma cifra.
 */
export default function TarjetaDeServicio({
  servicio,
  titulo: Titulo = 'h2',
}: {
  servicio: ResumenPublicoDeServicio;
  /** Un nivel por debajo del encabezado bajo el que queda. */
  titulo?: 'h2' | 'h3' | 'h4';
}) {
  // El detalle la necesita para que una etiqueta conserve los filtros vigentes.
  const busqueda = useLocation().search;
  const estaVerificado = servicio.prestador.nivelVerificacion !== 'SIN_VERIFICAR';

  return (
    <li>
      <Link
        className={estilos.tarjeta}
        to={rutaDeDetalleDeServicio(servicio.idServicioPublicado)}
        state={{ busqueda }}
      >
        {servicio.imagenPrincipal === null ? (
          <div className={estilos.sinImagen}>
            <span className={estilos.iconoDeRespaldo}>
              <IconoDeCategoria nombreCategoria={servicio.nombreCategoria} />
            </span>
          </div>
        ) : (
          <img
            className={estilos.imagen}
            src={servicio.imagenPrincipal.urlImagen}
            alt={servicio.imagenPrincipal.textoAlternativo ?? servicio.nombre}
            loading="lazy"
          />
        )}
        <div className={estilos.cuerpo}>
          <div className={estilos.titular}>
            <Titulo className={estilos.nombre}>{servicio.nombre}</Titulo>
            {estaVerificado ? <InsigniaVerificado /> : null}
          </div>
          {servicio.etiquetaCoincidente ? (
            <p className={estilos.etiqueta}>Etiqueta: {servicio.etiquetaCoincidente}</p>
          ) : null}
          <div className={estilos.filaMeta}>
            <EstrellasCalificacion
              calificacion={servicio.reputacionPrestador.promedio}
              totalCalificaciones={
                servicio.reputacionPrestador.cantidad === 0
                  ? undefined
                  : servicio.reputacionPrestador.cantidad
              }
            />
            <PrecioDeServicio precio={servicio} className={estilos.precio} />
          </div>
        </div>
      </Link>
    </li>
  );
}
