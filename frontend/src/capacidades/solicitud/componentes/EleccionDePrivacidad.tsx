import { useId } from 'react';

import { useSesionActual } from '../../auth';
import estilos from '../../../comun/estilos/formulario.module.css';
import secciones from '../../../comun/estilos/secciones.module.css';
import { NOMBRE_DE_PRIVACIDAD } from '../presentacion';
import type { VisibilidadComentario } from '../tipos';
import propios from './calificacion.module.css';

const OPCIONES = ['PUBLICO_CON_NOMBRE', 'PUBLICO_ANONIMO', 'PRIVADO'] as const;

/**
 * Quién puede leer el comentario sobre un prestador, con lo que se verá en cada caso.
 *
 * No marca ninguna opción por su cuenta: publicar algo que alguien escribió es una decisión suya, y
 * una casilla ya marcada la tomaría por esa persona.
 */
export default function EleccionDePrivacidad({
  nombrePrestador,
  elegida,
  deshabilitada,
  soloPrivado = false,
  error,
  alElegir,
}: {
  nombrePrestador: string;
  elegida: VisibilidadComentario | null;
  deshabilitada: boolean;
  /** Una cuenta restringida puede dejar de publicar, pero no publicar. */
  soloPrivado?: boolean;
  error?: string | undefined;
  alElegir: (visibilidad: VisibilidadComentario) => void;
}) {
  const id = useId();
  const sesion = useSesionActual();
  const quienLoVe: Record<VisibilidadComentario, string> = {
    PUBLICO_CON_NOMBRE: `Cualquiera lo lee en el perfil de ${nombrePrestador}, junto a tu nombre: ${sesion.data?.usuario.nombreCompleto ?? ''}.`,
    PUBLICO_ANONIMO: `Cualquiera lo lee en el perfil de ${nombrePrestador}, sin tu nombre, tu foto ni enlaces a tu cuenta.`,
    PRIVADO: `No se publica y ${nombrePrestador} no lo ve. Si alguien lo reportó cuando era público, el equipo de Moica que revisa ese reporte lo sigue leyendo.`,
  };

  return (
    <fieldset
      className={propios.privacidad}
      aria-describedby={error === undefined ? `${id}-nota` : `${id}-error ${id}-nota`}
    >
      <legend className={estilos.etiqueta}>¿Quién puede leer tu comentario?</legend>
      {OPCIONES.map((valor) => (
        <label key={valor} className={propios.opcionDePrivacidad}>
          <input
            type="radio"
            name={id}
            value={valor}
            checked={elegida === valor}
            disabled={deshabilitada || (soloPrivado && valor !== 'PRIVADO')}
            aria-labelledby={`${id}-${valor}`}
            aria-describedby={`${id}-${valor}-ve`}
            onChange={() => alElegir(valor)}
          />
          <span>
            <strong id={`${id}-${valor}`}>{NOMBRE_DE_PRIVACIDAD[valor]}</strong>
            <span className={propios.quienLoVe} id={`${id}-${valor}-ve`}>
              {quienLoVe[valor]}
            </span>
          </span>
        </label>
      ))}
      {elegida === 'PUBLICO_ANONIMO' && (
        <p className={estilos.aviso} role="status">
          Lo que escribes puede revelar quién eres: {nombrePrestador} sabe a quién atendió, y junto
          al comentario se ven tus estrellas y el mes. Evita fechas, direcciones o detalles que solo
          conozcas tú.
        </p>
      )}
      {error !== undefined && (
        <p className={estilos.error} id={`${id}-error`} role="alert">
          {error}
        </p>
      )}
      <p className={secciones.explicacion} id={`${id}-nota`}>
        Con cualquiera de las tres, tus estrellas cuentan en el promedio de {nombrePrestador}. Si
        alguien reporta un comentario publicado, el equipo de Moica que lo revisa sí ve quién lo
        escribió. Puedes cambiar esta elección después, pero no borrar lo que alguien ya haya leído
        o copiado.
      </p>
    </fieldset>
  );
}
