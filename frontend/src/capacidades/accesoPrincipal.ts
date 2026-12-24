import { useSesionActual } from './auth/hooks/useSesionActual';
import { RUTA_REGISTRO, RUTA_VERIFICACION_SEGUNDO_FACTOR } from './auth/rutas';
import { RUTA_EXPLORAR } from './busqueda/rutas';
import { RUTA_PANEL } from './panel/rutas';
import { usePerfilPrestador } from './prestador/hooks/usePerfilPrestador';

/** A dónde lleva el acceso principal en cada estado de quien usa Moica. */
const ACCESOS = {
  'sin-sesion': { texto: 'Creá tu cuenta', destino: RUTA_REGISTRO },
  'segundo-factor': {
    texto: 'Verificar segundo factor',
    destino: RUTA_VERIFICACION_SEGUNDO_FACTOR,
  },
  cliente: { texto: 'Explorar servicios', destino: RUTA_EXPLORAR },
  prestador: { texto: 'Ir a mi panel', destino: RUTA_PANEL },
} as const;

/**
 * El acceso principal según la sesión y el perfil de prestador efectivos.
 *
 * Mientras no se sepa cuál corresponde no hay `estado` ni `enlace`: ofrecer uno sería adivinar.
 * `fallo` distingue «no se pudo averiguar» de «todavía cargando».
 */
export function useAccesoPrincipal() {
  const sesion = useSesionActual();
  const completa = sesion.data?.sesion.pendienteDeSegundoFactor === false;
  const perfil = usePerfilPrestador({ enabled: completa });

  let estado: keyof typeof ACCESOS | undefined;
  if (sesion.data === null) estado = 'sin-sesion';
  else if (sesion.data && !completa) estado = 'segundo-factor';
  else if (completa && perfil.data !== undefined)
    estado = perfil.data === null ? 'cliente' : 'prestador';

  const consulta = sesion.data === undefined ? sesion : perfil;

  return {
    estado,
    enlace: estado && ACCESOS[estado],
    fallo: estado === undefined && consulta.isError && !consulta.isFetching,
    reintentar: () => void consulta.refetch(),
  };
}
