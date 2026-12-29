import { useEffect, useRef, useState } from 'react';

import { useSesionActual } from '../../auth';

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
  const sesion = useSesionActual();
  const [paso, setPaso] = useState<{ tipo: Tipo; version: string | number } | null>(null);
  const aviso = useRef<HTMLParagraphElement>(null);
  const focoPorRecoger = useRef(false);
  // El instante de entrada identifica la sesión: salir y volver a entrar lo cambia, aun con la misma
  // cuenta. Comparado como número, el mismo instante escrito con otro desfase sigue siendo el mismo.
  const inicioDeSesion = Date.parse(sesion.data?.sesion.fechaInicio ?? '');
  const inicioDeLaDecision = useRef(inicioDeSesion);
  // Mientras se comprueba la sesión el detalle está tapado y nada de adentro puede recibir el foco.
  const tapado = sesion.isFetching || sesion.isError;

  const cambioAlDecidir =
    paso !== null && paso.tipo !== deEscribir && paso.version !== version && abierta;

  // La confirmación se descarta si llega otra versión. Si se llevó el foco, lo recoge el aviso;
  // si la persona ya estaba en otro control, o decidió antes de volver a entrar, no se le mueve.
  useEffect(() => {
    if (!cambioAlDecidir || tapado || !focoPorRecoger.current) return;
    focoPorRecoger.current = false;
    const nadieLoTiene = document.activeElement === document.body;
    if (nadieLoTiene && inicioDeLaDecision.current === inicioDeSesion) aviso.current?.focus();
  }, [cambioAlDecidir, inicioDeSesion, tapado]);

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
    /** Para `Confirmacion.alDesaparecer`. */
    alDesaparecer(conElFoco: boolean) {
      focoPorRecoger.current = conElFoco;
    },
  };
}
