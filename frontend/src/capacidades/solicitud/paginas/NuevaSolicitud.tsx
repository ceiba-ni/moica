import { Link, useNavigate, useParams } from 'react-router';

import { useSesionActual } from '../../auth';
import { useServicioPublico } from '../../busqueda';
import { IconoChevronIzquierda, PrecioDeServicio } from '../../../comun/componentes/ui';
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
            Cuéntale al prestador qué necesitas, dónde y cuándo te vendría bien. Los contactos
            siguen ocultos hasta que acepte.
          </p>
        </header>
        <PrecioDelServicio idServicio={identificador} />
        <FormularioDeSolicitud
          idServicioPublicado={identificador}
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

/** Qué se está pidiendo y a qué precio, a la vista mientras se escribe la solicitud. */
function PrecioDelServicio({ idServicio }: { idServicio: number }) {
  const { data: servicio, isError } = useServicioPublico(idServicio);

  if (isError) {
    return (
      <p className={propios.explicacion} role="status">
        No pudimos cargar el precio. Revisalo en el servicio antes de enviar.
      </p>
    );
  }
  if (servicio === undefined) {
    return null;
  }
  return (
    <section className={propios.precioDelServicio} aria-label="Precio publicado">
      <p>{servicio.nombre}</p>
      <PrecioDeServicio precio={servicio} />
      <p className={propios.explicacion}>
        {[explicacionDelPrecio(servicio), negociacionVisible(servicio)].filter(Boolean).join(' ')}
      </p>
    </section>
  );
}
