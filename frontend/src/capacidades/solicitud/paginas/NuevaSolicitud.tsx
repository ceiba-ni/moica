import { Link, useNavigate, useParams } from 'react-router';

import { useSesionActual } from '../../auth';
import { useServicioPublico } from '../../busqueda';
import { IconoChevronIzquierda, PrecioDeServicio } from '../../../comun/componentes/ui';
import estilos from '../../../comun/estilos/formulario.module.css';
import { explicacionDelPrecio, negociacionVisible } from '../../../comun/precio';
import FormularioDeSolicitud from '../componentes/FormularioDeSolicitud';
import { cuentaEstaActiva } from '../presentacion';
import { rutaDeSolicitud } from '../rutas';
import MarcoDeSolicitudes from './MarcoDeSolicitudes';
import propios from './solicitudes.module.css';

/** Formulario para solicitar un servicio publicado. */
export default function NuevaSolicitud() {
  const { idServicio } = useParams();
  const identificador = Number(idServicio);
  const navegar = useNavigate();
  const sesion = useSesionActual();
  const identificadorValido = Number.isInteger(identificador) && identificador > 0;

  if (!identificadorValido) {
    return (
      <MarcoDeSolicitudes>
        <p className={propios.vacio} role="alert">
          Esa dirección no corresponde a un servicio.
        </p>
        <p className={propios.pie}>
          <Link className={propios.enlaceVolver} to="/explorar">
            <IconoChevronIzquierda />
            Volver a explorar
          </Link>
        </p>
      </MarcoDeSolicitudes>
    );
  }

  if (sesion.isPending) {
    return (
      <MarcoDeSolicitudes>
        <p className={propios.vacio} role="status">
          Comprobando tu sesión…
        </p>
      </MarcoDeSolicitudes>
    );
  }

  if (!cuentaEstaActiva(sesion.data?.usuario.estadoCuenta)) {
    return (
      <MarcoDeSolicitudes>
        <p className={propios.vacio} role="status">
          Tu cuenta está restringida y por ahora no puede enviar solicitudes.
        </p>
        <p className={propios.pie}>
          <Link className={propios.enlaceVolver} to={`/explorar/servicios/${identificador}`}>
            <IconoChevronIzquierda />
            Volver al servicio
          </Link>
        </p>
      </MarcoDeSolicitudes>
    );
  }

  return (
    <MarcoDeSolicitudes>
      <article className={propios.tarjetaFormulario}>
        <header className={propios.encabezado}>
          <h1 className={propios.titulo}>Solicitar este servicio</h1>
          <p className={propios.explicacion}>
            Contale al prestador qué necesitás, dónde y cuándo te vendría bien. Te responde con una
            oferta y solo se contrata cuando la aceptás.
          </p>
        </header>
        <PedidoConPrecio
          key={identificador}
          idServicio={identificador}
          alCrear={(idSolicitud) => navegar(rutaDeSolicitud(idSolicitud))}
        />
        <p className={propios.pie}>
          <Link className={propios.enlaceVolver} to={`/explorar/servicios/${identificador}`}>
            <IconoChevronIzquierda />
            Volver al servicio
          </Link>
        </p>
      </article>
    </MarcoDeSolicitudes>
  );
}

/**
 * Qué se está pidiendo y a qué precio, a la vista mientras se escribe la solicitud.
 *
 * Sin el precio no hay formulario: la solicitud guarda el que la persona tuvo delante.
 */
function PedidoConPrecio({
  idServicio,
  alCrear,
}: {
  idServicio: number;
  alCrear: (idSolicitud: number) => void;
}) {
  const { data: servicio, isError, refetch } = useServicioPublico(idServicio);

  if (servicio === undefined) {
    return isError ? (
      <p className={`${estilos.aviso} ${estilos.avisoDeError}`} role="alert">
        No pudimos cargar el precio de este servicio.{' '}
        <button className={estilos.enlaceDeTexto} type="button" onClick={() => void refetch()}>
          Reintentar
        </button>
      </p>
    ) : (
      <p className={propios.explicacion} role="status">
        Cargando el servicio…
      </p>
    );
  }
  return (
    <>
      <section className={propios.precioDelServicio} aria-label="Precio publicado">
        <p>{servicio.nombre}</p>
        <PrecioDeServicio precio={servicio} />
        <p className={propios.explicacion}>
          {[explicacionDelPrecio(servicio), negociacionVisible(servicio)].filter(Boolean).join(' ')}
        </p>
      </section>
      <FormularioDeSolicitud
        idServicioPublicado={idServicio}
        precio={servicio}
        alCambiarPrecio={() => void refetch()}
        alCrear={alCrear}
      />
    </>
  );
}
