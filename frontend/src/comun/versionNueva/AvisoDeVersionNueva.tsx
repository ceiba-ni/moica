import { Boton } from '../componentes/ui';
import estilos from './AvisoDeVersionNueva.module.css';
import { useVersionNueva } from './useVersionNueva';

/**
 * Ofrece usar la versión nueva de Moica sin interrumpir lo que se esté haciendo.
 *
 * La región existe siempre, aunque esté vacía: un lector de pantalla solo anuncia lo que aparece
 * dentro de una región que ya conocía. No toma el foco, porque nadie pidió este aviso.
 */
export default function AvisoDeVersionNueva() {
  const { hayVersionNueva, actualizar, posponer } = useVersionNueva();

  return (
    <div className={estilos.region} aria-live="polite">
      {hayVersionNueva && (
        <div className={estilos.aviso}>
          <p className={estilos.texto}>
            Hay una versión nueva de Moica. Al actualizar, se pierde lo que no hayas enviado.
          </p>
          <div className={estilos.acciones}>
            <Boton onClick={actualizar}>Actualizar</Boton>
            <Boton variante="fantasma" onClick={posponer}>
              Ahora no
            </Boton>
          </div>
        </div>
      )}
    </div>
  );
}
