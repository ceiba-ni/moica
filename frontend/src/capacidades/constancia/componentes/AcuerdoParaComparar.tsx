import type { ReactNode } from 'react';

import { Boton } from '../../../comun/componentes/ui';
import { desgloseDe, montoDe } from '../../solicitud/acuerdos';
import { horarioVisible, nombreDelEstado } from '../../solicitud/presentacion';
import { rutaDeSolicitud } from '../../solicitud/rutas';
import estilos from '../paginas/comprobacion.module.css';
import type { AcuerdoDeUnCodigo } from '../tipos';
import DescargaDeConstancia from './DescargaDeConstancia';

const SIN_REGISTRO = 'No quedó registrado en el acuerdo.';

/** Lo que dice la constancia de ese código, para ponerlo al lado de la copia. */
export default function AcuerdoParaComparar({
  datos: { acuerdo, estadoAlEmitir, idSolicitudServicio },
  esElUltimo,
}: {
  datos: AcuerdoDeUnCodigo;
  /** La descarga emite siempre la del último acuerdo: con uno anterior diría otra cosa. */
  esElUltimo: boolean;
}) {
  return (
    <>
      <section className={estilos.recuadro} aria-labelledby="titulo-comparar">
        <h2 className={estilos.subtitulo} id="titulo-comparar">
          Compará con tu copia
        </h2>
        <p className={estilos.suave}>Ves esto porque sos una de las dos personas del acuerdo.</p>
        <dl className={estilos.datos}>
          <Dato nombre={acuerdo.total === null ? 'Tarifa' : 'Total'}>
            <b className={estilos.monto}>{montoDe(acuerdo)}</b>{' '}
            <span className={estilos.suave}>{desgloseDe(acuerdo)}</span>
          </Dato>
          <Dato nombre="Estado al emitirla">{nombreDelEstado(estadoAlEmitir)}</Dato>
          <Dato nombre="Servicio">{acuerdo.nombreServicio}</Dato>
          <Dato nombre="Cliente">{acuerdo.nombreCliente ?? SIN_REGISTRO}</Dato>
          <Dato nombre="Prestador">{acuerdo.nombrePrestador ?? SIN_REGISTRO}</Dato>
          <Dato nombre="Horario">{horarioVisible(acuerdo.fechaServicio)}</Dato>
          <Dato nombre="Qué incluye">
            <span className={estilos.alcance}>{acuerdo.alcance}</span>
          </Dato>
        </dl>
      </section>
      <div className={estilos.acciones}>
        <Boton to={rutaDeSolicitud(idSolicitudServicio)}>Abrir la solicitud</Boton>
        {esElUltimo ? (
          <>
            <DescargaDeConstancia idSolicitud={idSolicitudServicio} />
            <p className={estilos.suave}>
              La nueva llevará otro código y la fecha de hoy. Esta se sigue reconociendo.
            </p>
          </>
        ) : null}
      </div>
    </>
  );
}

function Dato({ nombre, children }: { nombre: string; children: ReactNode }) {
  return (
    <div>
      <dt>{nombre}</dt>
      <dd>{children}</dd>
    </div>
  );
}
