import { useEffect, useRef } from 'react';

import { Boton } from '../../../comun/componentes/ui';
import estilos from '../../../comun/estilos/formulario.module.css';
import { useSesionActual } from '../../auth';
import {
  cambiaPrecio,
  cambioPendiente,
  comoEstaAhora,
  montoDe,
  nombreDelCambio,
  versionDelAcuerdo,
} from '../acuerdos';
import { useDecision } from '../hooks/useDecision';
import { useCancelacionDeSolicitud, useCompletadoDeSolicitud } from '../hooks/useSolicitudes';
import propios from '../paginas/solicitudes.module.css';
import { cuentaEstaActiva } from '../presentacion';
import type { Acuerdo, Ajuste, DatosDeSolicitudServicio } from '../tipos';
import CancelacionConMotivo from './CancelacionConMotivo';
import Confirmacion from './Confirmacion';

type Paso = 'completar' | 'cancelar';

/**
 * Completar o cancelar lo contratado.
 *
 * Se completa sobre el acuerdo que la persona tenía delante. Si cambia mientras confirma, la
 * pregunta se descarta y hay que ver con cuánto queda; si hay un cambio sin responder, confirma
 * aparte que se pierde.
 */
export default function AccionesDeContratada({
  solicitud,
}: {
  solicitud: DatosDeSolicitudServicio;
}) {
  const sesion = useSesionActual();
  const idUsuario = sesion.data?.usuario.idUsuario;
  const cuentaActiva = cuentaEstaActiva(sesion.data?.usuario.estadoCuenta);
  const esPrestador = idUsuario === solicitud.idPrestador;
  const { acuerdo } = solicitud;
  const pendiente = cambioPendiente(solicitud);
  const cancelacion = useCancelacionDeSolicitud(solicitud.idSolicitudServicio);
  const completado = useCompletadoDeSolicitud(solicitud.idSolicitudServicio);
  const { ocupada } = cancelacion;
  const fallo = cancelacion.error ?? completado.error;
  const { paso, cambioAlDecidir, aviso, ...decision } = useDecision<Paso>({
    version: versionDelAcuerdo(solicitud),
    abierta: true,
    // Cancelar no depende del acuerdo: un cambio que llega no borra el motivo que se escribía.
    deEscribir: 'cancelar',
  });
  const botonDeCompletar = useRef<HTMLButtonElement>(null);
  const botonDeCancelar = useRef<HTMLButtonElement>(null);
  const vueltaDe = useRef<Paso | null>(null);

  // Al volver, el foco regresa al botón que abrió la pregunta, que recién ahora está otra vez. Si la
  // pregunta se cerró sola, no: de eso se ocupa el aviso.
  useEffect(() => {
    if (paso !== null || vueltaDe.current === null) return;
    const boton = vueltaDe.current === 'completar' ? botonDeCompletar : botonDeCancelar;
    vueltaDe.current = null;
    boton.current?.focus();
  }, [paso]);

  function volver() {
    vueltaDe.current = paso;
    decision.cerrar();
  }

  function abrir(tipo: Paso) {
    cancelacion.reset();
    completado.reset();
    decision.abrir(tipo);
  }

  return (
    <div className={propios.confirmacion}>
      {cambioAlDecidir && acuerdo !== null ? (
        <p className={estilos.aviso} role="alert" ref={aviso} tabIndex={-1}>
          Algo cambió mientras confirmabas y no se completó. {comoEstaAhora(acuerdo, pendiente)}
        </p>
      ) : null}
      {fallo !== null && !cambioAlDecidir ? (
        <p className={`${estilos.aviso} ${estilos.avisoDeError}`} role="alert">
          {fallo.message}
        </p>
      ) : null}
      {esPrestador && cuentaActiva && paso === 'completar' ? (
        <Confirmacion
          {...preguntaAlCompletar(acuerdo, pendiente)}
          enCurso={completado.isPending}
          ocupada={ocupada}
          alConfirmar={() => {
            decision.confirmar();
            completado.mutate(
              {
                acuerdoVisto: acuerdo?.numero ?? null,
                cambioADescartar: pendiente?.revision ?? null,
              },
              { onSuccess: decision.cerrar }
            );
          }}
          alCancelar={volver}
          alDesaparecer={decision.alDesaparecer}
        />
      ) : null}
      {paso === 'cancelar' ? (
        <CancelacionConMotivo
          cambioPerdido={
            acuerdo !== null && pendiente !== null ? nombreDelCambio(acuerdo, pendiente) : null
          }
          enCurso={cancelacion.isPending}
          alConfirmar={(motivo) => cancelacion.mutate(motivo, { onSuccess: decision.cerrar })}
          alCancelar={volver}
        />
      ) : null}
      {paso === null && esPrestador && !cuentaActiva ? (
        <p className={propios.avisoDeConfirmacion} role="status">
          Tu cuenta está restringida y por ahora no puede completar solicitudes.
        </p>
      ) : null}
      {paso === null ? (
        <div className={propios.acciones}>
          {esPrestador && cuentaActiva ? (
            <Boton
              className={propios.botonDeAccion}
              type="button"
              ref={botonDeCompletar}
              disabled={ocupada}
              onClick={() => abrir('completar')}
            >
              Marcar como completada
            </Boton>
          ) : null}
          {esPrestador || idUsuario === solicitud.idCliente ? (
            <Boton
              className={propios.botonDeAccion}
              variante="secundario"
              type="button"
              ref={botonDeCancelar}
              disabled={ocupada}
              onClick={() => abrir('cancelar')}
            >
              Cancelar con motivo
            </Boton>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** Con qué importe se cierra. Descartar un cambio se pregunta con los dos montos a la vista. */
function preguntaAlCompletar(acuerdo: Acuerdo | null, pendiente: Ajuste | null) {
  if (acuerdo === null || pendiente === null) {
    const conQue = acuerdo === null ? '' : `, por el acuerdo de ${montoDe(acuerdo)}`;
    return {
      titulo: '¿Marcar como completada?',
      advertencia: `Indica que el servicio ya se realizó${conQue}. Esta acción no se puede deshacer.`,
      textoDeAccion: 'Sí, completar',
    };
  }
  const vigente = montoDe(acuerdo);
  const propuesta = cambiaPrecio(acuerdo, pendiente)
    ? `la propuesta de ${montoDe(pendiente)}`
    : nombreDelCambio(acuerdo, pendiente);
  return {
    titulo: `¿Completar con ${vigente} y descartar el cambio?`,
    advertencia: `Si continuás, se descartará ${propuesta} y seguirá vigente el acuerdo de ${vigente}. No se puede deshacer.`,
    textoDeAccion: `Descartar cambio y continuar con ${vigente}`,
  };
}
