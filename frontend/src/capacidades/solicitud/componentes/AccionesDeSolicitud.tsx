import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { useSesionActual } from '../../auth';
import { ErrorDeApi } from '../../../comun/api';
import { Boton } from '../../../comun/componentes/ui';
import { claseDeEntrada } from '../../../comun/estilos/estilosDeFormulario';
import estilos from '../../../comun/estilos/formulario.module.css';
import { esquemaDeCancelacion, type CamposDeCancelacion } from '../esquemas';
import {
  useCancelacionDeSolicitud,
  useCompletadoDeSolicitud,
  useRechazoDeSolicitud,
} from '../hooks/useSolicitudes';
import { cuentaEstaActiva } from '../presentacion';
import type { DatosDeSolicitudServicio } from '../tipos';
import propios from '../paginas/solicitudes.module.css';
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
  const [pendiente, setPendiente] = useState<'rechazar' | 'cancelar' | 'completar' | null>(null);

  const rechazo = useRechazoDeSolicitud(solicitud.idSolicitudServicio);
  const cancelacion = useCancelacionDeSolicitud(solicitud.idSolicitudServicio);
  const completado = useCompletadoDeSolicitud(solicitud.idSolicitudServicio);
  const enCurso = rechazo.isPending || cancelacion.isPending || completado.isPending;
  const { ocupada } = cancelacion;
  const fallo = rechazo.error ?? cancelacion.error ?? completado.error;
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

function CancelacionConMotivo({
  enCurso,
  alConfirmar,
  alCancelar,
}: {
  enCurso: boolean;
  alConfirmar: (motivo: string) => void;
  alCancelar: () => void;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CamposDeCancelacion>({
    resolver: zodResolver(esquemaDeCancelacion),
    defaultValues: { motivo: '' },
  });

  return (
    <form
      className={estilos.formulario}
      onSubmit={(evento) => void handleSubmit((campos) => alConfirmar(campos.motivo))(evento)}
      noValidate
    >
      <p>
        <strong>¿Cancelar este servicio contratado?</strong>
      </p>
      <p className={propios.avisoDeConfirmacion}>
        Debes indicar el motivo. Esta acción no se puede deshacer.
      </p>
      <div className={estilos.campo}>
        <label className={estilos.etiqueta} htmlFor="motivo-cancelacion">
          Motivo
        </label>
        <textarea
          className={claseDeEntrada(errors.motivo !== undefined)}
          id="motivo-cancelacion"
          rows={3}
          disabled={enCurso}
          aria-invalid={errors.motivo !== undefined}
          aria-describedby={errors.motivo === undefined ? undefined : 'error-motivo-cancelacion'}
          {...register('motivo')}
        />
        {errors.motivo !== undefined && (
          <p className={estilos.error} id="error-motivo-cancelacion" role="alert">
            {errors.motivo.message}
          </p>
        )}
      </div>
      <div className={propios.acciones}>
        <Boton className={propios.botonDeAccion} type="submit" disabled={enCurso}>
          {enCurso ? 'Cancelando…' : 'Confirmar cancelación'}
        </Boton>
        <Boton
          className={propios.botonDeAccion}
          variante="secundario"
          type="button"
          disabled={enCurso}
          onClick={alCancelar}
        >
          Volver
        </Boton>
      </div>
    </form>
  );
}
