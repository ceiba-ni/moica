import { useEffect, useReducer, useRef, useState, type RefObject } from 'react';

import { useSesionActual } from '../../auth';

/** Una acción enviada al servidor, con la sesión desde la que salió. */
export interface Envio {
  readonly inicioDeSesion: number;
}

/**
 * Lo que una persona está por decidir sobre algo que la otra puede cambiar mientras tanto.
 *
 * Decide sobre la `version` que tenía delante: si llega otra, la pregunta se descarta y hay que
 * mirar lo nuevo. El paso `deEscribir` no se descarta, porque su formulario avisa sin perder lo
 * escrito.
 */
export function useDecision<Tipo extends string>({
  version,
  abierta,
  deEscribir,
}: {
  version: string | number;
  /** Si todavía se puede decidir algo. */
  abierta: boolean;
  deEscribir: Tipo;
}) {
  const { inicioDeSesion, tapado } = useSesionALaVista();
  const [paso, setPaso] = useState<{ tipo: Tipo; version: string | number } | null>(null);
  const aviso = useRef<HTMLParagraphElement>(null);
  const focoPorRecoger = useRef(false);
  const inicioDeLaDecision = useRef(inicioDeSesion);
  const [destapes, contarDestape] = useReducer(sumarUno, 0);

  const cambioAlDecidir =
    paso !== null && paso.tipo !== deEscribir && paso.version !== version && abierta;

  // La confirmación se descarta si llega otra versión. Si se llevó el foco, lo recoge el aviso;
  // si la persona ya estaba en otro control, o decidió antes de volver a entrar, no se le mueve.
  useEffect(() => {
    if (!cambioAlDecidir || tapado || !focoPorRecoger.current) return;
    const dejarDeEsperar = esperarDestape(aviso, contarDestape);
    if (dejarDeEsperar) return dejarDeEsperar;
    focoPorRecoger.current = false;
    const nadieLoTiene = document.activeElement === document.body;
    if (nadieLoTiene && inicioDeLaDecision.current === inicioDeSesion) aviso.current?.focus();
  }, [cambioAlDecidir, destapes, inicioDeSesion, tapado]);

  return {
    paso: !abierta || cambioAlDecidir || paso === null ? null : paso.tipo,
    /** La pregunta se descartó: hay que mostrar el aviso, con `aviso` como referencia. */
    cambioAlDecidir,
    aviso,
    abrir(tipo: Tipo) {
      focoPorRecoger.current = false;
      inicioDeLaDecision.current = inicioDeSesion;
      setPaso({ tipo, version });
    },
    cerrar() {
      setPaso(null);
    },
    /** Confirmar es decidir ahora, aunque la pregunta se abriera antes de volver a entrar. */
    confirmar() {
      inicioDeLaDecision.current = inicioDeSesion;
    },
    /** Lo que se acaba de confirmar, para {@link useFocoDelResultado}. */
    envio(): Envio {
      return { inicioDeSesion: inicioDeLaDecision.current };
    },
    /** Para `Confirmacion.alDesaparecer`. */
    alDesaparecer(conElFoco: boolean) {
      focoPorRecoger.current = conElFoco;
    },
  };
}

/**
 * Lleva el foco a lo que dejó una acción, una sola vez y solo si sigue la sesión que la envió.
 *
 * Es un efecto y no parte de la respuesta: lo que se ejecuta al responder conserva la sesión de
 * cuando se envió, y acá importa la que hay al mostrar el resultado.
 *
 * @param logrado el envío que salió bien, o `null` si no hay un resultado suyo a la vista
 */
export function useFocoDelResultado(
  destino: RefObject<HTMLElement | null>,
  logrado: Envio | null
): void {
  const { inicioDeSesion, tapado } = useSesionALaVista();
  const atendido = useRef<Envio | null>(null);
  const llegoTapado = useRef<Envio | null>(null);
  const [destapes, contarDestape] = useReducer(sumarUno, 0);

  useEffect(() => {
    if (logrado === null || atendido.current === logrado) return;
    const dejarDeEsperar = esperarDestape(destino, contarDestape);
    if (tapado || dejarDeEsperar) {
      llegoTapado.current = logrado;
      return dejarDeEsperar;
    }
    atendido.current = logrado;
    // Al destaparse, `ConSesionConfirmada` ya le devolvió el foco a quien lo tenía.
    const yaTieneDestino =
      llegoTapado.current === logrado && document.activeElement !== document.body;
    if (logrado.inicioDeSesion === inicioDeSesion && !yaTieneDestino) destino.current?.focus();
  }, [destapes, destino, inicioDeSesion, logrado, tapado]);
}

/** Contar los destapes vuelve a correr el efecto que esperaba uno. */
const sumarUno = (veces: number) => veces + 1;

/**
 * Si `destino` sigue tapado, llama a `alDestapar` cuando cambie y devuelve cómo dejar de esperar.
 *
 * La sesión puede constar como leída un instante antes de que la pantalla se destape, y ahí el
 * navegador descarta el foco: no alcanza con saber de la sesión, hay que mirar la pantalla.
 */
function esperarDestape(
  destino: RefObject<HTMLElement | null>,
  alDestapar: () => void
): (() => void) | undefined {
  const cubierta = destino.current?.closest('[inert]');
  if (!cubierta) return undefined;
  const vigia = new MutationObserver(alDestapar);
  vigia.observe(cubierta, { attributeFilter: ['inert'] });
  return () => vigia.disconnect();
}

function useSesionALaVista() {
  const sesion = useSesionActual();
  return {
    // El instante de entrada identifica la sesión: salir y volver a entrar lo cambia, aun con la
    // misma cuenta. Como número, el mismo instante escrito con otro desfase sigue siendo el mismo.
    inicioDeSesion: Date.parse(sesion.data?.sesion.fechaInicio ?? ''),
    // Mientras se comprueba la sesión el detalle está tapado y nada de adentro recibe el foco.
    tapado: sesion.isFetching || sesion.isError,
  };
}
