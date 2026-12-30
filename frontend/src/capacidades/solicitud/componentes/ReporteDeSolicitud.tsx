import { useState } from 'react';

import { ErrorDeApi } from '../../../comun/api';
import estilos from '../../../comun/estilos/formulario.module.css';
import secciones from '../../../comun/estilos/secciones.module.css';
import { useEnvioDeReporte, useReporte } from '../hooks/useReporte';
import { fechaVisible, nombreDelEstadoDeCaso } from '../presentacion';
import type { DatosDeCasoModeracion, DatosDeSolicitudServicio } from '../tipos';
import FormularioDeReporte from './FormularioDeReporte';
import propios from './reporte.module.css';

/**
 * El reporte de una solicitud y el caso que abre, dentro de su detalle.
 *
 * Está disponible desde que existe la solicitud, sin exigir oferta, chat ni contratación: un trato
 * abusivo puede ocurrir antes. Muestra el formulario, o el resumen del caso propio si esta persona
 * ya reportó. Ocultar el formulario no autoriza nada: el backend vuelve
 * a decidir quién puede reportar en cada petición.
 *
 * Una cuenta restringida conserva el reporte, al contrario que calificar o contratar: es la vía por
 * la que alguien pide ayuda, y quitársela justo a quien ya arrastra una restricción la dejaría sin
 * recurso frente a la contraparte.
 */
export default function ReporteDeSolicitud({ solicitud }: { solicitud: DatosDeSolicitudServicio }) {
  const estado = useReporte(solicitud.idSolicitudServicio);

  return (
    <section className={secciones.seccion} aria-labelledby="titulo-reporte">
      <h2 className={secciones.tituloDeSeccion} id="titulo-reporte">
        Reportar un problema
      </h2>

      {estado.isPending ? (
        <p className={secciones.estado} role="status">
          Cargando el estado del reporte…
        </p>
      ) : null}

      {estado.isError ? (
        <p className={`${estilos.aviso} ${estilos.avisoDeError}`} role="alert">
          {estado.error instanceof ErrorDeApi
            ? estado.error.message
            : 'No pudimos cargar el estado del reporte.'}{' '}
          <button
            className={estilos.enlaceDeTexto}
            type="button"
            onClick={() => void estado.refetch()}
          >
            Reintentar
          </button>
        </p>
      ) : null}

      {estado.data !== undefined ? (
        estado.data.casoAbierto !== null ? (
          <ResumenDelCaso caso={estado.data.casoAbierto} />
        ) : (
          <Reporte
            idSolicitud={solicitud.idSolicitudServicio}
            nombreReportado={estado.data.nombreReportado}
            puedeReportar={estado.data.puedeReportar}
          />
        )
      ) : null}
    </section>
  );
}

/** El caso que esta persona ya abrió. No se edita ni se retira, y no se presenta dos veces. */
function ResumenDelCaso({ caso }: { caso: DatosDeCasoModeracion }) {
  return (
    <div className={propios.resumen}>
      <p className={secciones.explicacion}>
        {`Reportaste a ${caso.nombreReportado}. Tu caso quedó abierto para revisión.`}
      </p>
      <p>
        <span className={secciones.etiquetaDeEstado}>
          {nombreDelEstadoDeCaso(caso.estadoActual)}
        </span>
      </p>
      <dl className={propios.expediente}>
        <dt className={propios.termino}>Motivo</dt>
        <dd className={propios.definicion}>{caso.motivo}</dd>
        <dt className={propios.termino}>Descripción</dt>
        <dd className={`${propios.definicion} ${propios.textoLargo}`}>{caso.descripcion}</dd>
        <dt className={propios.termino}>Fecha de apertura</dt>
        <dd className={propios.definicion}>{fechaVisible(caso.fechaApertura)}</dd>
      </dl>
      <p className={secciones.explicacion}>
        Una persona del equipo revisará lo que enviaste. Un reporte no se edita ni se retira, y solo
        se presenta uno por solicitud.
      </p>
    </div>
  );
}

/** El formulario, o la explicación de por qué la acción ya no está disponible. */
function Reporte({
  idSolicitud,
  nombreReportado,
  puedeReportar,
}: {
  idSolicitud: number;
  nombreReportado: string;
  puedeReportar: boolean;
}) {
  const [abierto, setAbierto] = useState(false);
  const envio = useEnvioDeReporte(idSolicitud);

  if (!puedeReportar) {
    return (
      <p className={secciones.explicacion} role="status">
        Esta solicitud ya no admite tu reporte.
      </p>
    );
  }

  if (!abierto) {
    return (
      <div className={propios.invitacion}>
        <p className={secciones.explicacion}>
          {`Si algo salió mal con ${nombreReportado}, puedes reportarlo.`} Se abrirá un caso para
          que una persona del equipo lo revise. Reportar no sanciona automáticamente a nadie ni
          cambia el estado de esta solicitud.
        </p>
        <button
          className={secciones.botonSecundario}
          type="button"
          onClick={() => setAbierto(true)}
        >
          Reportar un problema
        </button>
      </div>
    );
  }

  return (
    <FormularioDeReporte
      envio={envio}
      explicacion={`Reportas a ${nombreReportado}. Se abrirá un caso de moderación para que una persona del equipo lo revise. Reportar no sanciona automáticamente a nadie, no cambia el estado de la solicitud y no se puede deshacer.`}
      alCancelar={() => setAbierto(false)}
    />
  );
}
