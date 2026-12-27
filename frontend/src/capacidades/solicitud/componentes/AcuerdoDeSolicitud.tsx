import type { RefObject } from 'react';

import { DescargaDeConstancia } from '../../constancia';
import { useIdUsuario } from '../../auth/hooks/useSesionActual';
import { cambioPendiente, desgloseDe, firmasDe, montoDe, nombreDelMonto } from '../acuerdos';
import propios from '../paginas/solicitudes.module.css';
import { horarioVisible, nombreDeContraparte } from '../presentacion';
import type { Acuerdo, DatosDeSolicitudServicio } from '../tipos';
import estilos from './acuerdo.module.css';
import CambiosDelAcuerdo from './CambiosDelAcuerdo';
import HistorialDeAcuerdos from './HistorialDeAcuerdos';
import Plegable from './Plegable';
import PreciosDelCaso from './PreciosDelCaso';
import Sello from './Sello';

/** El acuerdo que rige, el cambio que espera respuesta y cómo se llegó hasta acá. */
export default function AcuerdoDeSolicitud({
  solicitud,
  titulo,
}: {
  solicitud: DatosDeSolicitudServicio;
  /** Para llevar el foco acá cuando se contrata desde esta pantalla. */
  titulo: RefObject<HTMLHeadingElement | null>;
}) {
  const { acuerdo } = solicitud;
  const abierta = solicitud.estadoActual === 'ACEPTADA';

  return (
    <section className={propios.tarjetaOferta} aria-labelledby="titulo-acuerdo">
      <div className={estilos.cabecera}>
        <h2 className={propios.tituloDeSeccion} id="titulo-acuerdo" ref={titulo} tabIndex={-1}>
          Acuerdo
        </h2>
        {acuerdo !== null ? (
          <Sello tono={abierta ? 'vigente' : 'cerrado'}>
            Acuerdo {acuerdo.numero}, {abierta ? 'vigente' : 'el último'}
          </Sello>
        ) : null}
      </div>
      {acuerdo === null ? (
        <SinCondiciones solicitud={solicitud} />
      ) : (
        <Condiciones solicitud={solicitud} acuerdo={acuerdo} abierta={abierta} />
      )}
    </section>
  );
}

function SinCondiciones({ solicitud }: { solicitud: DatosDeSolicitudServicio }) {
  return (
    <>
      <p>No hay condiciones registradas.</p>
      <p className={propios.explicacion}>
        Esta solicitud se contrató antes de que Moica guardara los acuerdos. Por eso no se pueden
        proponer cambios ni descargar una constancia desde acá.
      </p>
      <PreciosDelCaso solicitud={solicitud} />
    </>
  );
}

function Condiciones({
  solicitud,
  acuerdo,
  abierta,
}: {
  solicitud: DatosDeSolicitudServicio;
  acuerdo: Acuerdo;
  abierta: boolean;
}) {
  const idUsuario = useIdUsuario();
  const contraparte = nombreDeContraparte(solicitud, idUsuario);
  const acuerdos = [...solicitud.acuerdosAnteriores, acuerdo];

  return (
    <>
      <div>
        <p className={estilos.suave}>{nombreDelMonto(acuerdo, abierta)}</p>
        <p className={estilos.monto}>{montoDe(acuerdo)}</p>
        <p className={estilos.suave}>{desgloseDe(acuerdo)}</p>
      </div>

      {cambioPendiente(solicitud) === null ? (
        <>
          <Detalle acuerdo={acuerdo} />
          <p className={propios.explicacion}>{firmasDe(acuerdo, idUsuario, contraparte)}</p>
        </>
      ) : (
        <Plegable titulo="Ver todo lo que está vigente">
          <Detalle acuerdo={acuerdo} />
        </Plegable>
      )}

      {abierta ? null : (
        <p className={propios.explicacion}>
          El acuerdo ya no admite cambios, pero la constancia sigue disponible.
        </p>
      )}
      <CambiosDelAcuerdo
        // Lo que se estaba decidiendo en una solicitud no pasa a otra.
        key={solicitud.idSolicitudServicio}
        solicitud={solicitud}
        vigente={acuerdo}
      >
        <DescargaDeConstancia
          className={propios.botonDeAccion}
          idSolicitud={solicitud.idSolicitudServicio}
        />
      </CambiosDelAcuerdo>

      <Plegable titulo={`Historial del acuerdo (${acuerdos.length})`}>
        <HistorialDeAcuerdos acuerdos={acuerdos} idUsuario={idUsuario} contraparte={contraparte} />
        <div className={estilos.referencia}>
          <PreciosDelCaso solicitud={solicitud} />
          <p className={estilos.suave}>Es lo que decía el anuncio. Vale lo acordado.</p>
        </div>
      </Plegable>
    </>
  );
}

function Detalle({ acuerdo }: { acuerdo: Acuerdo }) {
  return (
    <dl className={propios.condiciones}>
      <div className={propios.datoDeInfo}>
        <dt className={propios.etiquetaDeDato}>Horario</dt>
        <dd className={propios.valorDeDato}>{horarioVisible(acuerdo.fechaServicio)}</dd>
      </div>
      <div className={propios.datoDeInfo}>
        <dt className={propios.etiquetaDeDato}>Qué incluye</dt>
        <dd className={`${propios.valorDeDato} ${propios.necesidad}`}>{acuerdo.alcance}</dd>
      </div>
    </dl>
  );
}
