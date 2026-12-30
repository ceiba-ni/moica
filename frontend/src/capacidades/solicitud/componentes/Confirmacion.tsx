import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';

import { Boton } from '../../../comun/componentes/ui';
import propios from '../paginas/solicitudes.module.css';

/**
 * El segundo paso de una acción que no se deshace.
 *
 * Recibe el foco al aparecer: el botón que la abrió ya no está y, sin esto, quien usa teclado o
 * lector de pantalla volvería al principio de la página sin enterarse de la pregunta.
 */
export default function Confirmacion({
  titulo,
  advertencia,
  textoDeAccion,
  enCurso,
  ocupada,
  alConfirmar,
  alCancelar,
  alDesaparecer,
}: {
  titulo: string;
  advertencia: ReactNode;
  textoDeAccion: string;
  /** Se está guardando esta acción. */
  enCurso: boolean;
  /** Hay una orden en curso sobre la solicitud, esta u otra: no se puede confirmar ni volver. */
  ocupada: boolean;
  alConfirmar: () => void;
  alCancelar: () => void;
  /** Se llama al quitarla, diciendo si el foco se iba con ella. */
  alDesaparecer?: (conElFoco: boolean) => void;
}) {
  const grupo = useRef<HTMLDivElement>(null);
  const conElFoco = useRef(false);
  useEffect(() => grupo.current?.focus(), []);
  // Layout y no efecto: corre antes de que React quite el nodo, que al irse perdería el foco.
  useLayoutEffect(() => () => alDesaparecer?.(conElFoco.current), [alDesaparecer]);

  return (
    <div
      className={propios.confirmacion}
      role="group"
      aria-label={titulo}
      ref={grupo}
      tabIndex={-1}
      onFocus={() => {
        conElFoco.current = true;
      }}
      // Si la pantalla se tapa para comprobar la sesión, el foco se lo quitan: sigue siendo suyo.
      onBlur={({ currentTarget }) => {
        conElFoco.current = currentTarget.closest('[inert]') !== null;
      }}
    >
      <p>
        <strong>{titulo}</strong>
      </p>
      <p className={propios.avisoDeConfirmacion}>{advertencia}</p>
      <div className={propios.acciones}>
        {/* `aria-disabled` y no `disabled`: si la acción falla, el foco sigue acá para reintentar. */}
        <Boton
          className={propios.botonDeAccion}
          type="button"
          aria-disabled={ocupada}
          onClick={() => {
            if (!ocupada) alConfirmar();
          }}
        >
          {enCurso ? 'Guardando…' : textoDeAccion}
        </Boton>
        <Boton
          className={propios.botonDeAccion}
          variante="secundario"
          type="button"
          disabled={ocupada}
          onClick={alCancelar}
        >
          Volver
        </Boton>
      </div>
    </div>
  );
}
