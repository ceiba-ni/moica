import {
  cambiaAlcance,
  cambiaHorario,
  comoSeCobra,
  diferenciaDe,
  firmasDe,
  montoDe,
} from '../acuerdos';
import propios from '../paginas/solicitudes.module.css';
import { horarioVisible } from '../presentacion';
import type { Acuerdo } from '../tipos';

/** Cada acuerdo que rigió, del más reciente al primero, con lo que cambió respecto del anterior. */
export default function HistorialDeAcuerdos({
  acuerdos,
  idUsuario,
  contraparte,
}: {
  /** Del primero al último. */
  acuerdos: Acuerdo[];
  idUsuario: number | undefined;
  contraparte: string;
}) {
  return (
    <ol className={propios.historial} aria-label="Acuerdos, del más reciente al primero" reversed>
      {acuerdos
        .map((acuerdo, indice) => {
          const previo = acuerdos[indice - 1];
          return { acuerdo, previo, precio: comoSeCobra(previo, acuerdo) };
        })
        .reverse()
        .map(({ acuerdo, previo, precio }, indice) => (
          <li key={acuerdo.numero} className={propios.cambio}>
            <span
              className={`${propios.nodoDeHistorial} ${indice === 0 ? propios.nodoAceptada : ''}`}
              aria-hidden="true"
            />
            <p className={propios.tituloDeCambio}>
              Acuerdo {acuerdo.numero}: {montoDe(acuerdo)}
              {previo === undefined ? '' : ` (${diferenciaDe(previo, acuerdo)})`}
            </p>
            <p className={propios.metaDeCambio}>
              {previo === undefined ? 'Con este se contrató. ' : ''}
              {firmasDe(acuerdo, idUsuario, contraparte)}
            </p>
            {acuerdo.motivo !== null ? (
              <p className={propios.motivoDeCambio}>
                <strong>Motivo:</strong> {acuerdo.motivo}
              </p>
            ) : null}
            {precio !== null ? (
              <p className={propios.motivoDeCambio}>
                <strong>Precio:</strong> {precio}
              </p>
            ) : null}
            {previo === undefined || cambiaHorario(previo, acuerdo) ? (
              <p className={propios.motivoDeCambio}>
                <strong>Horario:</strong> {horarioVisible(acuerdo.fechaServicio)}
              </p>
            ) : null}
            {previo === undefined || cambiaAlcance(previo, acuerdo) ? (
              <p className={`${propios.motivoDeCambio} ${propios.necesidad}`}>
                <strong>Incluye:</strong> {acuerdo.alcance}
              </p>
            ) : null}
          </li>
        ))}
    </ol>
  );
}
