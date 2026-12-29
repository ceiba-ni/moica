import { useQueryClient, type UseQueryResult } from '@tanstack/react-query';
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';

import { ErrorDeApi } from '../../../comun/api';
import estilos from '../../../comun/estilos/formulario.module.css';
import { alCambiarEnOtraPestania, alPreguntarPorLaSesion, revalidarSesion } from '../cacheDeSesion';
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
 * Se tapa antes de que salga la pregunta y sin esperar el próximo pintado: entre volver a la ventana
 * y quedar tapado no hay ningún momento en que se pueda ver ni tocar.
 *
 * Saber que es la misma cuenta no basta si entretanto pudo perder el permiso: con `lectura`, lo que
 * salió de esa consulta tampoco se enseña hasta que el servidor la vuelva a contestar bien. Si la
 * deniega se desmonta; si solo falla se conserva tapado, para no perder lo escrito.
 *
 * No sustituye al servidor, que comprueba la cuenta en cada petición.
 */
export default function ConSesionConfirmada({
  children,
  lectura,
  cargando,
}: {
  children: ReactNode;
  lectura?: Pick<UseQueryResult, 'isFetching' | 'isError' | 'error' | 'refetch'>;
  cargando?: string;
}) {
  const cliente = useQueryClient();
  const sesion = useSesionActual();
  const contenido = useRef<HTMLDivElement>(null);
  const foco = useRef<HTMLElement | null>(null);
  const [porPreguntar, setPorPreguntar] = useState(false);
  const preguntando = porPreguntar || sesion.isFetching;
  const comprobando = preguntando || lectura?.isFetching === true;
  const falloDeLectura = lectura?.isError === true ? lectura.error : null;
  const confirmada = !comprobando && !sesion.isError && falloDeLectura === null;
  const denegada =
    falloDeLectura instanceof ErrorDeApi &&
    falloDeLectura.estado >= 400 &&
    falloDeLectura.estado < 500;

  useEffect(
    () =>
      alPreguntarPorLaSesion(cliente, () => {
        flushSync(() => setPorPreguntar(true));
        // Este se pinta después, con la consulta ya en marcha: desde ahí la que tapa es ella.
        setPorPreguntar(false);
      }),
    [cliente]
  );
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
          {comprobando ? (
            <p className={estilos.explicacion} role="status">
              {preguntando ? 'Comprobando tu sesión…' : cargando}
            </p>
          ) : (
            <p className={`${estilos.aviso} ${estilos.avisoDeError}`} role="alert">
              {sesion.isError
                ? `No pudimos comprobar tu sesión. ${sesion.error.message}`
                : falloDeLectura?.message}{' '}
              <button
                className={estilos.enlaceDeTexto}
                type="button"
                onClick={() => {
                  if (sesion.isError) void sesion.refetch();
                  if (falloDeLectura !== null) void lectura?.refetch();
                }}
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
        {sesion.data && !denegada ? (
          <Fragment key={sesion.data.usuario.idUsuario}>{children}</Fragment>
        ) : null}
      </div>
    </div>
  );
}
