import { RUTA_SEGURIDAD } from './auth/rutas';
import { RUTA_PANEL } from './panel/rutas';
import { RUTA_PRESTADOR } from './prestador/rutas';
import { RUTA_MENSAJES } from './solicitud/rutas';

export const DESTINOS_DE_BARRA = {
  inicio: RUTA_PANEL,
  mensajes: RUTA_MENSAJES,
  perfil: RUTA_PRESTADOR,
  configuracion: RUTA_SEGURIDAD,
};
