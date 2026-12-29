import { precioVisible } from '../../../comun/precio';
import propios from '../paginas/solicitudes.module.css';
import { cambioDelPublicado } from '../presentacion';
import type { DatosDeSolicitudServicio } from '../tipos';

/** El precio que tenía el cliente delante y, si cambió, el publicado ahora. */
export default function PreciosDelCaso({ solicitud }: { solicitud: DatosDeSolicitudServicio }) {
  const cambio = cambioDelPublicado(solicitud);
  return (
    <dl className={propios.preciosDelCaso}>
      <div className={propios.datoDeInfo}>
        <dt className={propios.etiquetaDeDato}>Precio al enviar la solicitud</dt>
        <dd className={propios.valorDeDato}>
          {solicitud.precioVisto === null
            ? 'No quedó registrado'
            : (cambio?.antes ?? precioVisible(solicitud.precioVisto))}
        </dd>
      </div>
      {cambio !== null ? (
        <div className={propios.datoDeInfo}>
          <dt className={propios.etiquetaDeDato}>Precio publicado ahora</dt>
          <dd className={propios.valorDeDato}>{cambio.ahora}</dd>
        </div>
      ) : null}
    </dl>
  );
}
