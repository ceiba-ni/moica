import { useQueryClient, type UseQueryResult } from '@tanstack/react-query';
import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { flushSync } from 'react-dom';

import { ErrorDeApi } from '../../../comun/api';
import estilos from '../../../comun/estilos/formulario.module.css';
import {
  enfocar,
  dejarPendiente,
  enfocarTexto,
  esProvisional,
  recogerPendiente,
  seVeEntero,
} from '../../../comun/foco';
import {
  alCambiarEnOtraPestania,
  alPreguntarPorLaSesion,
  CLAVE_DE_SESION,
  revalidarSesion,
  seguirLaSesion,
} from '../cacheDeSesion';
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
 * Si el botón de reintentar desaparece con el foco puesto, porque se pulsó o porque la sesión se
 * comprobó sola, el foco espera en el aviso y, al destaparse, vuelve al control en el que se estaba.
 * Si no hay ninguno, va a lo que se acaba de destapar.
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
  const aviso = useRef<HTMLDivElement>(null);
  const foco = useRef<HTMLElement | null>(null);
  /** Mientras el foco espera tras «Reintentar», dice si la sesión sigue siendo la de ese momento. */
  const reintento = useRef<(() => boolean) | null>(null);
  // React lo llama antes de quitar el botón, al empezar cada comprobación: después, el foco ya se
  // perdió.
  const alQuitarReintentar = useCallback(
    (boton: HTMLButtonElement) => () => {
      const activo = document.activeElement;
      if (activo === boton || activo === aviso.current) {
        reintento.current = seguirLaSesion(cliente);
      } else if (reintento.current && !esProvisional(activo)) {
        // Esperaba en el aviso y la persona se fue: ya no hay nada que devolverle.
        reintento.current = null;
        if (contenido.current) recogerPendiente(contenido.current);
      }
    },
    [cliente]
  );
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
        dejarPendiente(contenido.current, activo);
        activo.blur();
      }
      return;
    }
    const pendiente = contenido.current && recogerPendiente(contenido.current);
    // Sin pasar por «Reintentar», solo si es el que tenía el foco al taparse.
    const anterior = reintento.current || pendiente === foco.current ? pendiente : null;
    foco.current = null;
    // Solo si nadie lo tiene ya: también lo pierde el aviso, que acaba de desaparecer. Si venía de
    // «Reintentar», tampoco es de nadie donde lo dejó el aviso de versión nueva al posponerlo.
    const libre = nadieTieneElFoco() || (reintento.current && esProvisional(activo));
    if (anterior?.isConnected && libre && !enfocar(anterior)) {
      enfocarTexto(anterior);
    }
  }, [confirmada]);

  useLayoutEffect(() => {
    if (comprobando && reintento.current && aviso.current && nadieTieneElFoco()) {
      enfocarTexto(aviso.current);
    }
  }, [comprobando]);

  // Después de los efectos de adentro: si algo de lo destapado tenía que anunciarse, va primero.
  useEffect(() => {
    if (!confirmada || !reintento.current) {
      return;
    }
    reintento.current = null;
    if (contenido.current && nadieTieneElFoco()) {
      enfocarElPrincipio(contenido.current);
    }
  }, [confirmada]);

  // Otra cuenta suele estrenar la pantalla entera, y este componente se va con la anterior.
  useLayoutEffect(
    () => () => {
      if (reintento.current?.() === false && cliente.getQueryData(CLAVE_DE_SESION)) {
        queueMicrotask(enfocarLaPantallaNueva);
      }
    },
    [cliente]
  );

  return (
    <div className={propios.marco}>
      {confirmada ? null : (
        <div ref={aviso} className={propios.aviso}>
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
                ref={alQuitarReintentar}
                className={estilos.enlaceDeTexto}
                type="button"
                onClick={({ currentTarget }) => {
                  // En algunos navegadores, pulsarlo con el ratón no lo enfoca.
                  enfocar(currentTarget);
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

function nadieTieneElFoco(): boolean {
  return document.activeElement === null || document.activeElement === document.body;
}

/** El primer encabezado, si se ve entero; si no, todo el contenido. */
function enfocarElPrincipio(contenido: HTMLElement): void {
  const titulo = contenido.querySelector<HTMLElement>('h1, h2, h3, h4, h5, h6');
  if (!titulo || !seVeEntero(titulo) || !enfocarTexto(titulo)) {
    enfocarTexto(contenido);
  }
}

function enfocarLaPantallaNueva(): void {
  const principal = document.querySelector('main');
  if (principal && nadieTieneElFoco()) {
    enfocarElPrincipio(principal);
  }
}
