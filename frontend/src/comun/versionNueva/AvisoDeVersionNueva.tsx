import { useRef, type FocusEvent } from 'react';

import { Boton } from '../componentes/ui';
import estilos from './AvisoDeVersionNueva.module.css';
import { devolverElFoco } from './devolverElFoco';
import { useSinTaparElFoco } from './useSinTaparElFoco';
import { useVersionNueva } from './useVersionNueva';

/**
 * Ofrece usar la versión nueva de Moica sin interrumpir lo que se esté haciendo.
 *
 * La región existe siempre, aunque esté vacía: un lector de pantalla solo anuncia lo que aparece
 * dentro de una región que ya conocía. No toma el foco, porque nadie pidió este aviso, y al
 * posponerlo lo devuelve a donde estaba o, si ya no se puede, a la página que se ve.
 */
export default function AvisoDeVersionNueva() {
  const { hayVersionNueva, actualizar, posponer } = useVersionNueva();
  const region = useRef<HTMLDivElement>(null);
  const focoAnterior = useRef<HTMLElement | null>(null);
  useSinTaparElFoco(region, hayVersionNueva);

  const recordarFoco = ({ currentTarget, relatedTarget }: FocusEvent) => {
    if (!currentTarget.contains(relatedTarget)) {
      focoAnterior.current = relatedTarget instanceof HTMLElement ? relatedTarget : null;
    }
  };

  return (
    <div ref={region} className={estilos.region} aria-live="polite" onFocus={recordarFoco}>
      {hayVersionNueva && (
        <div className={estilos.aviso}>
          <p className={estilos.texto}>
            Hay una versión nueva de Moica. Al actualizar, se pierde lo que no hayas enviado.
          </p>
          <div className={estilos.acciones}>
            <Boton onClick={actualizar}>Actualizar</Boton>
            <Boton
              variante="fantasma"
              onClick={() => {
                devolverElFoco(focoAnterior.current);
                posponer();
              }}
            >
              Ahora no
            </Boton>
          </div>
        </div>
      )}
    </div>
  );
}
