import { useAccesoPrincipal } from './accesoPrincipal';
import { RUTA_SEGURIDAD } from './auth/rutas';
import { RUTA_EXPLORAR } from './busqueda/rutas';
import { RUTA_PANEL } from './panel/rutas';
import { RUTA_PRESTADOR } from './prestador/rutas';
import { RUTA_MENSAJES } from './solicitud/rutas';

/**
 * Destinos de la barra lateral. «Inicio» solo enlaza cuando se sabe a dónde: sin perfil ni sesión
 * confirmados queda sin destino, para no ofrecer un panel que quizá no corresponda.
 */
export function useDestinosDeBarra() {
  const { estado } = useAccesoPrincipal();

  return {
    inicio: estado === 'prestador' ? RUTA_PANEL : estado === 'cliente' ? RUTA_EXPLORAR : undefined,
    mensajes: RUTA_MENSAJES,
    perfil: RUTA_PRESTADOR,
    configuracion: RUTA_SEGURIDAD,
  };
}
