import { useState } from 'react';

import { Boton } from '../../../comun/componentes/ui';
import estilos from '../../../comun/estilos/formulario.module.css';
import { useSesionActual } from '../../auth';
import { useCancelacionDeSolicitud, useCompletadoDeSolicitud } from '../hooks/useSolicitudes';
import propios from '../paginas/solicitudes.module.css';
import { cuentaEstaActiva } from '../presentacion';
import type { DatosDeSolicitudServicio } from '../tipos';
import CancelacionConMotivo from './CancelacionConMotivo';
import Confirmacion from './Confirmacion';

/** Completar o cancelar lo contratado. */
export default function AccionesDeContratada({
  solicitud,
}: {
  solicitud: DatosDeSolicitudServicio;
}) {
  const sesion = useSesionActual();
  const idUsuario = sesion.data?.usuario.idUsuario;
  const cuentaActiva = cuentaEstaActiva(sesion.data?.usuario.estadoCuenta);
  const esCliente = idUsuario === solicitud.idCliente;
  const esPrestador = idUsuario === solicitud.idPrestador;
  const [pendiente, setPendiente] = useState<'cancelar' | 'completar' | null>(null);

  const cancelacion = useCancelacionDeSolicitud(solicitud.idSolicitudServicio);
  const completado = useCompletadoDeSolicitud(solicitud.idSolicitudServicio);
  const enCurso = cancelacion.isPending || completado.isPending;
  const { ocupada } = cancelacion;
  const mensaje = (cancelacion.error ?? completado.error)?.message ?? null;

  return (
    <div className={propios.confirmacion}>
      {mensaje !== null && (
        <p className={`${estilos.aviso} ${estilos.avisoDeError}`} role="alert">
          {mensaje}
        </p>
      )}
      {esPrestador && cuentaActiva && pendiente === 'completar' ? (
        <Confirmacion
          titulo="¿Marcar como completada?"
          advertencia="Indica que el servicio ya se realizó. Esta acción no se puede deshacer."
          textoDeAccion="Sí, completar"
          enCurso={enCurso}
          ocupada={ocupada}
          alConfirmar={() =>
            completado.mutate(undefined, {
              onSuccess: () => setPendiente(null),
            })
          }
          alCancelar={() => setPendiente(null)}
        />
      ) : null}
      {pendiente === 'cancelar' ? (
        <CancelacionConMotivo
          enCurso={enCurso}
          alConfirmar={(motivo) =>
            cancelacion.mutate(motivo, {
              onSuccess: () => setPendiente(null),
            })
          }
          alCancelar={() => setPendiente(null)}
        />
      ) : null}
      {pendiente === null && esPrestador && !cuentaActiva ? (
        <p className={propios.avisoDeConfirmacion} role="status">
          Tu cuenta está restringida y por ahora no puede completar solicitudes.
        </p>
      ) : null}
      {pendiente === null && (
        <div className={propios.acciones}>
          {esPrestador && cuentaActiva ? (
            <Boton
              className={propios.botonDeAccion}
              type="button"
              disabled={ocupada}
              onClick={() => setPendiente('completar')}
            >
              Marcar como completada
            </Boton>
          ) : null}
          {esCliente || esPrestador ? (
            <Boton
              className={propios.botonDeAccion}
              variante="secundario"
              type="button"
              disabled={ocupada}
              onClick={() => setPendiente('cancelar')}
            >
              Cancelar con motivo
            </Boton>
          ) : null}
        </div>
      )}
    </div>
  );
}
