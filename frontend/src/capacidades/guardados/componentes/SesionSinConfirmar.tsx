import { Boton } from '../../../comun/componentes/ui';
import type { useSesionActual } from '../../auth';
import estilos from './botonDeGuardar.module.css';

/**
 * Lo único que se muestra mientras no se sabe quién usa el navegador: la comprobación en curso o
 * su fallo, con reintento. Un fallo de red no equivale a no tener sesión.
 */
export default function SesionSinConfirmar({
  sesion,
}: {
  sesion: ReturnType<typeof useSesionActual>;
}) {
  if (sesion.isFetching || !sesion.isError) {
    return (
      <p className={estilos.nota} role="status">
        Comprobando tu sesión…
      </p>
    );
  }

  return (
    <>
      <p className={estilos.error} role="alert">
        No pudimos comprobar tu sesión. {sesion.error.message}
      </p>
      <Boton variante="contorno" onClick={() => void sesion.refetch()}>
        Reintentar
      </Boton>
    </>
  );
}
