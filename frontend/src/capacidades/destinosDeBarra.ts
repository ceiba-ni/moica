import { useAccesoPrincipal, type EstadoDeAcceso } from './accesoPrincipal';
import { RUTA_SEGURIDAD } from './auth/rutas';
import { RUTA_EXPLORAR } from './busqueda/rutas';
import { RUTA_PANEL } from './panel/rutas';
import { RUTA_PRESTADOR } from './prestador/rutas';
import { RUTA_MENSAJES } from './solicitud/rutas';

function destinoDeInicio(estado: EstadoDeAcceso) {
  if (estado === 'prestador') return RUTA_PANEL;
  return estado === 'cliente' ? RUTA_EXPLORAR : undefined;
}

/**
 * Destinos de la barra lateral. «Inicio» solo enlaza cuando se sabe a dónde: sin perfil ni sesión
 * confirmados queda sin destino, para no ofrecer un panel que quizá no corresponda. Al revalidar
 * conserva su sitio, sin `href`, y atiende el clic cuando se confirma.
 */
export function useDestinosDeBarra() {
  const { control } = useAccesoPrincipal(destinoDeInicio);

  return {
    inicio: control,
    mensajes: RUTA_MENSAJES,
    perfil: RUTA_PRESTADOR,
    configuracion: RUTA_SEGURIDAD,
  };
}
