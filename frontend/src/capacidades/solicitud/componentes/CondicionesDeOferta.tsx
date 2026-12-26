import { importeVisible } from '../../../comun/precio';
import propios from '../paginas/solicitudes.module.css';
import { horarioVisible, precioDeCondiciones } from '../presentacion';
import type { CondicionesDeServicio } from '../tipos';

/** Precio, total, alcance y horario. Lo mismo para una oferta y para un acuerdo. */
export default function CondicionesDeOferta({
  condiciones,
}: {
  condiciones: CondicionesDeServicio;
}) {
  return (
    <dl className={propios.condiciones}>
      <div className={propios.datoDeInfo}>
        <dt className={propios.etiquetaDeDato}>Precio</dt>
        <dd className={propios.importeDeOferta}>{precioDeCondiciones(condiciones)}</dd>
      </div>
      {condiciones.unidadPrecio !== 'TRABAJO' && (
        <div className={propios.datoDeInfo}>
          <dt className={propios.etiquetaDeDato}>Total</dt>
          <dd className={propios.valorDeDato}>
            {condiciones.total === null
              ? 'Sin total: es una tarifa y la cantidad no está definida.'
              : `${importeVisible(condiciones.total)} por una cantidad de ${condiciones.cantidad}`}
          </dd>
        </div>
      )}
      <div className={propios.datoDeInfo}>
        <dt className={propios.etiquetaDeDato}>Horario</dt>
        <dd className={propios.valorDeDato}>{horarioVisible(condiciones.fechaServicio)}</dd>
      </div>
      <div className={propios.datoDeInfo}>
        <dt className={propios.etiquetaDeDato}>Qué incluye</dt>
        <dd className={`${propios.valorDeDato} ${propios.necesidad}`}>{condiciones.alcance}</dd>
      </div>
    </dl>
  );
}
