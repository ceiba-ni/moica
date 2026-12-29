import { useState } from 'react';

import { useSesionActual } from '../../auth';
import { ErrorDeApi } from '../../../comun/api';
import { Boton } from '../../../comun/componentes/ui';
import estilos from '../../../comun/estilos/formulario.module.css';
import { useCancelacionDeSolicitud, useRechazoDeSolicitud } from '../hooks/useSolicitudes';
import { cuentaEstaActiva } from '../presentacion';
import type { DatosDeSolicitudServicio } from '../tipos';
import propios from '../paginas/solicitudes.module.css';
import AccionesDeContratada from './AccionesDeContratada';
import Confirmacion from './Confirmacion';

/**
 * Acciones contextuales según el actor y el estado. El backend vuelve a autorizar cada una.
 */
export default function AccionesDeSolicitud({
  solicitud,
}: {
  solicitud: DatosDeSolicitudServicio;
}) {
  const sesion = useSesionActual();
  const idUsuario = sesion.data?.usuario.idUsuario;
  const cuentaActiva = cuentaEstaActiva(sesion.data?.usuario.estadoCuenta);
  const esCliente = idUsuario === solicitud.idCliente;
  const esPrestador = idUsuario === solicitud.idPrestador;
  const [pendiente, setPendiente] = useState<'rechazar' | 'cancelar' | null>(null);

  const rechazo = useRechazoDeSolicitud(solicitud.idSolicitudServicio);
  const cancelacion = useCancelacionDeSolicitud(solicitud.idSolicitudServicio);
  const enCurso = rechazo.isPending || cancelacion.isPending;
  const { ocupada } = cancelacion;
  const fallo = rechazo.error ?? cancelacion.error;
  const mensaje =
    fallo instanceof ErrorDeApi ? fallo.message : fallo instanceof Error ? fallo.message : null;

  if (solicitud.estadoActual === 'RECHAZADA' || solicitud.estadoActual === 'CANCELADA') {
    return (
      <p className={propios.avisoDeConfirmacion} role="status">
        Esta solicitud ya está cerrada. Un nuevo intento exige otra solicitud.
      </p>
    );
  }

  if (solicitud.estadoActual === 'COMPLETADA') {
    return (
      <p className={propios.avisoDeConfirmacion} role="status">
        El servicio se marcó como completado. Puedes calificar a la contraparte más abajo; hacerlo
        es opcional.
      </p>
    );
  }

  if (solicitud.estadoActual === 'PENDIENTE') {
    return (
      <div className={propios.confirmacion}>
        {mensaje !== null && (
          <p className={`${estilos.aviso} ${estilos.avisoDeError}`} role="alert">
            {mensaje}
          </p>
        )}
        {esPrestador && cuentaActiva && pendiente === 'rechazar' ? (
          <Confirmacion
            titulo="¿Rechazar esta solicitud?"
            advertencia="Se cierra el caso completo, haya o no una oferta. Esta acción no se puede deshacer."
            textoDeAccion="Sí, rechazar"
            enCurso={enCurso}
            ocupada={ocupada}
            alConfirmar={() =>
              rechazo.mutate(undefined, {
                onSuccess: () => setPendiente(null),
              })
            }
            alCancelar={() => setPendiente(null)}
          />
        ) : null}
        {esCliente && pendiente === 'cancelar' ? (
          <Confirmacion
            titulo="¿Cancelar esta solicitud?"
            advertencia="Se cierra el caso completo, haya o no una oferta. Esta acción no se puede deshacer."
            textoDeAccion="Sí, cancelar"
            enCurso={enCurso}
            ocupada={ocupada}
            alConfirmar={() =>
              cancelacion.mutate(undefined, {
                onSuccess: () => setPendiente(null),
              })
            }
            alCancelar={() => setPendiente(null)}
          />
        ) : null}
        {pendiente === null && esPrestador && !cuentaActiva ? (
          <p className={propios.avisoDeConfirmacion} role="status">
            Tu cuenta está restringida y por ahora no puede rechazar solicitudes.
          </p>
        ) : null}
        {pendiente === null && (
          <div className={propios.acciones}>
            {esPrestador && cuentaActiva ? (
              <Boton
                className={propios.botonDeAccion}
                variante="secundario"
                type="button"
                disabled={ocupada}
                onClick={() => setPendiente('rechazar')}
              >
                Rechazar solicitud
              </Boton>
            ) : null}
            {esCliente ? (
              <Boton
                className={propios.botonDeAccion}
                variante="secundario"
                type="button"
                disabled={ocupada}
                onClick={() => setPendiente('cancelar')}
              >
                Cancelar solicitud
              </Boton>
            ) : null}
          </div>
        )}
      </div>
    );
  }

  // Con `key`, lo que se estaba decidiendo en una solicitud no pasa a otra.
  return <AccionesDeContratada key={solicitud.idSolicitudServicio} solicitud={solicitud} />;
}
