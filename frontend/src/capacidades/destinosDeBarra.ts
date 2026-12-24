import { useAccesoPrincipal } from './accesoPrincipal';
import { RUTA_SEGURIDAD } from './auth/rutas';
import { RUTA_EXPLORAR } from './busqueda/rutas';
import { RUTA_PANEL } from './panel/rutas';
import { RUTA_PRESTADOR } from './prestador/rutas';
import { RUTA_MENSAJES } from './solicitud/rutas';

/** Destinos de la barra lateral. «Inicio» evita pasar por el panel a quien no es prestador. */
export function useDestinosDeBarra() {
  const { estado } = useAccesoPrincipal();

  return {
    // Sin resolver se deja el panel: su propia ruta ya sabe a dónde mandar a cada quien.
    inicio: estado === 'cliente' ? RUTA_EXPLORAR : RUTA_PANEL,
    mensajes: RUTA_MENSAJES,
    perfil: RUTA_PRESTADOR,
    configuracion: RUTA_SEGURIDAD,
  };
}
