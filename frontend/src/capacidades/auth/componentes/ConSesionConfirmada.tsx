import { useQueryClient } from '@tanstack/react-query';
import { Fragment, useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';

import estilos from '../../../comun/estilos/formulario.module.css';
import { alCambiarEnOtraPestania, revalidarSesion } from '../cacheDeSesion';
import { useSesionActual } from '../hooks/useSesionActual';
import propios from './sesionConfirmada.module.css';

/**
 * Muestra algo de la cuenta solo mientras se sabe que la sesión sigue siendo suya.
 *
 * En otra pestaña pudo entrar otra persona. Hasta que el servidor conteste quién está —o si no
 * contesta—, el contenido no se pinta, no recibe el foco y no se puede enviar. Tampoco se desmonta:
 * si resulta ser la misma cuenta, lo que estaba escrito, el desplazamiento y el foco siguen donde
 * estaban. Si es otra, la clave lo descarta todo.
 *
 * No sustituye al servidor, que comprueba la cuenta en cada petición.
 */
export default function ConSesionConfirmada({ children }: { children: ReactNode }) {
  const cliente = useQueryClient();
  const sesion = useSesionActual();
  const contenido = useRef<HTMLDivElement>(null);
  const foco = useRef<HTMLElement | null>(null);
  const confirmada = !sesion.isFetching && !sesion.isError;

  useEffect(() => alCambiarEnOtraPestania(() => revalidarSesion(cliente)), [cliente]);

  // Un elemento que no se pinta pierde el foco: se anota antes y se devuelve después.
  useLayoutEffect(() => {
    const activo = document.activeElement;
    if (!confirmada) {
      if (activo instanceof HTMLElement && contenido.current?.contains(activo)) {
        foco.current = activo;
        activo.blur();
      }
      return;
    }
    // Solo si nadie lo tiene ya, o lo tenía el botón de reintentar que acaba de desaparecer.
    if (foco.current?.isConnected && (activo === null || activo === document.body)) {
      foco.current.focus({ preventScroll: true });
    }
    foco.current = null;
  }, [confirmada]);

  return (
    <div className={propios.marco}>
      {confirmada ? null : (
        <div className={propios.aviso}>
          {sesion.isFetching ? (
            <p className={estilos.explicacion} role="status">
              Comprobando tu sesión…
            </p>
          ) : (
            <p className={`${estilos.aviso} ${estilos.avisoDeError}`} role="alert">
              No pudimos comprobar tu sesión. {sesion.error?.message}{' '}
              <button
                className={estilos.enlaceDeTexto}
                type="button"
                onClick={() => void sesion.refetch()}
              >
                Reintentar
              </button>
            </p>
          )}
        </div>
      )}
      <div
        ref={contenido}
        className={propios.contenido}
        style={confirmada ? undefined : { visibility: 'hidden' }}
        inert={!confirmada}
      >
        {sesion.data ? <Fragment key={sesion.data.usuario.idUsuario}>{children}</Fragment> : null}
      </div>
    </div>
  );
}
