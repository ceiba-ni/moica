import { useRef } from 'react';
import { Link, useParams } from 'react-router';

import { ConSesionConfirmada, useSesionActual } from '../../auth';
import { ErrorDeApi } from '../../../comun/api';
import { IconoChevronIzquierda } from '../../../comun/componentes/ui';
import estilos from '../../../comun/estilos/formulario.module.css';
import secciones from '../../../comun/estilos/secciones.module.css';
import AccionesDeSolicitud from '../componentes/AccionesDeSolicitud';
import CalificacionDeSolicitud from '../componentes/CalificacionDeSolicitud';
import ChatDeSolicitud from '../componentes/ChatDeSolicitud';
import ContactoPrevio from '../componentes/ContactoPrevio';
import ContactosDelPrestador from '../componentes/ContactosDelPrestador';
import NegociacionDeSolicitud from '../componentes/NegociacionDeSolicitud';
import PildoraDeEstado from '../componentes/PildoraDeEstado';
import ReporteDeSolicitud from '../componentes/ReporteDeSolicitud';
import { useCampoALaVista } from '../hooks/useCampoALaVista';
import { useSolicitud } from '../hooks/useSolicitudes';
import { diaVisible, fechaVisible, nombreDelEstado, seContrato } from '../presentacion';
import type { EstadoSolicitud } from '../tipos';
import { RUTA_SOLICITUDES } from '../rutas';
import MarcoDeSolicitudes from './MarcoDeSolicitudes';
import propios from './solicitudes.module.css';

/**
 * Detalle, historial y acciones de una solicitud de la que la persona es participante.
 *
 * Lleva nombres, ubicación, contactos, mensajes y lo acordado: al volver a la ventana se tapa entero
 * hasta saber que sigue la misma cuenta.
 *
 * El acuerdo, los contactos y los mensajes llegan por encima de donde se escribe: el campo no se va
 * de la vista por eso.
 */
export default function DetalleDeSolicitud() {
  const { idSolicitud } = useParams();
  const detalle = useRef<HTMLDivElement>(null);
  useCampoALaVista(detalle, idSolicitud);

  return (
    <div ref={detalle}>
      <MarcoDeSolicitudes className={propios.contenidoDetalle}>
        <ConSesionConfirmada>
          <ContenidoDelDetalle />
        </ConSesionConfirmada>
      </MarcoDeSolicitudes>
    </div>
  );
}

function ContenidoDelDetalle() {
  const { idSolicitud } = useParams();
  const identificador = Number(idSolicitud);
  const valido = Number.isInteger(identificador) && identificador > 0;
  const sesion = useSesionActual();
  const detalle = useSolicitud(valido ? identificador : undefined);

  // Con un identificador inválido la consulta no llega a habilitarse y se quedaría en «Cargando».
  if (!valido) {
    return (
      <>
        <p className={`${estilos.aviso} ${estilos.avisoDeError}`} role="alert">
          Esa solicitud no existe.
        </p>
        <p className={propios.pie}>
          <Link className={propios.enlaceVolver} to={RUTA_SOLICITUDES}>
            <IconoChevronIzquierda />
            Volver a mis solicitudes
          </Link>
        </p>
      </>
    );
  }

  if (detalle.isPending) {
    return (
      <>
        <p className={secciones.estado} role="status">
          Cargando la solicitud…
        </p>
      </>
    );
  }

  // Si solo falló una actualización, se sigue mostrando lo último que llegó: quitarlo borraría lo que
  // se estaba escribiendo. Un rechazo del servidor, en cambio, dice que ya no se puede ver.
  if (detalle.data === undefined || fueRechazada(detalle.error)) {
    return (
      <>
        <p className={`${estilos.aviso} ${estilos.avisoDeError}`} role="alert">
          {detalle.error instanceof ErrorDeApi
            ? detalle.error.message
            : 'No pudimos cargar esta solicitud.'}{' '}
          <button
            className={estilos.enlaceDeTexto}
            type="button"
            onClick={() => void detalle.refetch()}
          >
            Reintentar
          </button>
        </p>
        <p className={propios.pie}>
          <Link className={propios.enlaceVolver} to={RUTA_SOLICITUDES}>
            <IconoChevronIzquierda />
            Volver a mis solicitudes
          </Link>
        </p>
      </>
    );
  }

  const solicitud = detalle.data;
  const idUsuario = sesion.data?.usuario.idUsuario;
  const contraparte =
    idUsuario === solicitud.idCliente ? solicitud.nombrePublicoPrestador : solicitud.nombreCliente;
  // Contratada, lo primero es lo acordado. Con `key` el bloque se mueve en vez de crearse otra vez:
  // si no, al contratar olvidaría que tiene que llevar el foco al acuerdo.
  const contratada = seContrato(solicitud);
  const necesidad = (
    <section key="necesidad" className={propios.tarjetaInfo} aria-labelledby="titulo-necesidad">
      <h2 className={propios.tituloDeSeccion} id="titulo-necesidad">
        Necesidad
      </h2>
      <p className={propios.necesidad}>{solicitud.descripcionNecesidad}</p>
      <div className={propios.datoDeInfo}>
        <span className={propios.etiquetaDeDato}>Ubicación</span>
        <p className={propios.valorDeDato}>
          {solicitud.indicacionUbicacion}
          {' · '}
          {solicitud.nombreMunicipio}, {solicitud.nombreDepartamento}
        </p>
      </div>
      <div className={propios.datoDeInfo}>
        <span className={propios.etiquetaDeDato}>Fecha preferida</span>
        {solicitud.fechaPreferida !== null ? (
          <p className={propios.valorDeDato}>{diaVisible(solicitud.fechaPreferida)}</p>
        ) : (
          <p className={propios.explicacion}>Sin fecha preferida.</p>
        )}
      </div>
    </section>
  );
  const negociacion = (
    <div
      key="negociacion"
      className={unirClases(propios.bloqueOferta, contratada ? propios.primero : undefined)}
    >
      <NegociacionDeSolicitud solicitud={solicitud} />
    </div>
  );

  return (
    <>
      <header className={propios.encabezado}>
        <Link className={propios.enlaceVolver} to={RUTA_SOLICITUDES}>
          <IconoChevronIzquierda />
          Volver a mis solicitudes
        </Link>
        <div className={propios.cabeceraDeDetalle}>
          <h1 className={`${propios.titulo} ${propios.tituloDeDetalle}`}>
            {solicitud.nombreServicio}
          </h1>
          <PildoraDeEstado estado={solicitud.estadoActual} grande />
        </div>
        <p className={propios.explicacion}>
          {contraparte} · {solicitud.nombreMunicipio}, {solicitud.nombreDepartamento}
        </p>
        {detalle.isError ? (
          <p className={estilos.aviso} role="status">
            No pudimos actualizar la solicitud: puede haber algo nuevo.{' '}
            <button
              className={estilos.enlaceDeTexto}
              type="button"
              onClick={() => void detalle.refetch()}
            >
              Reintentar
            </button>
          </p>
        ) : null}
      </header>

      <div className={propios.cuerpoDetalle}>
        <div className={propios.columnaPrincipal}>
          {contratada ? [negociacion, necesidad] : [necesidad, negociacion]}

          <div className={propios.bloqueContactoPrevio}>
            <ContactoPrevio solicitud={solicitud} />
          </div>

          <div className={propios.bloqueContactos}>
            <ContactosDelPrestador solicitud={solicitud} />
          </div>

          <div className={propios.bloqueChat}>
            <ChatDeSolicitud solicitud={solicitud} />
          </div>

          <div className={propios.bloqueCalificacion}>
            <CalificacionDeSolicitud solicitud={solicitud} />
          </div>

          <div className={propios.bloqueReporte}>
            <ReporteDeSolicitud solicitud={solicitud} />
          </div>
        </div>

        <div className={propios.columnaLateral}>
          <section className={propios.panelAcciones} aria-labelledby="titulo-acciones">
            <h2 className={propios.tituloDeSeccion} id="titulo-acciones">
              Acciones
            </h2>
            <AccionesDeSolicitud solicitud={solicitud} />
          </section>

          <section className={propios.bloqueHistorial} aria-labelledby="titulo-historial">
            <h2 className={propios.tituloDeSeccion} id="titulo-historial">
              Historial de la solicitud
            </h2>
            <ol className={propios.historial} aria-label="Historial">
              {solicitud.historial.map((cambio) => (
                <li key={cambio.idCambioEstadoSolicitud} className={propios.cambio}>
                  <span
                    className={unirClases(propios.nodoDeHistorial, claseDeNodo(cambio.estadoNuevo))}
                    aria-hidden="true"
                  />
                  <p className={propios.tituloDeCambio}>
                    {cambio.porRevocacionBasica
                      ? 'Solicitud cancelada por Moica'
                      : cambio.estadoAnterior === null
                        ? nombreDelEstado(cambio.estadoNuevo)
                        : `${nombreDelEstado(cambio.estadoAnterior)} → ${nombreDelEstado(cambio.estadoNuevo)}`}
                  </p>
                  <p className={propios.metaDeCambio}>
                    {cambio.nombreActor !== null && `${cambio.nombreActor} · `}
                    {fechaVisible(cambio.fechaCambio)}
                  </p>
                  {cambio.motivo !== null && cambio.motivo !== '' ? (
                    <p className={propios.motivoDeCambio}>{cambio.motivo}</p>
                  ) : null}
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </>
  );
}

function fueRechazada(error: Error | null): boolean {
  return error instanceof ErrorDeApi && error.estado >= 400 && error.estado < 500;
}

function claseDeNodo(estado: EstadoSolicitud): string | undefined {
  if (estado === 'ACEPTADA') {
    return propios.nodoAceptada;
  }
  if (estado === 'COMPLETADA') {
    return propios.nodoCompletada;
  }
  if (estado === 'RECHAZADA' || estado === 'CANCELADA') {
    return propios.nodoCerrado;
  }
  return undefined;
}

function unirClases(...partes: Array<string | undefined>): string {
  return partes.filter((parte) => parte !== undefined && parte !== '').join(' ');
}
