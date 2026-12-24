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

function confirmada(consulta: { data: unknown; isFetching: boolean; isError: boolean }) {
  return consulta.data !== undefined && !consulta.isFetching && !consulta.isError;
}

/**
 * El acceso principal según la sesión y el perfil de prestador efectivos.
 *
 * Mientras no se sepa cuál corresponde no hay `estado` ni `enlace`: ofrecer uno sería adivinar.
 * Lo que React Query conserva mientras revalida o tras fallar es lo último que se supo, no una
 * identidad ni un perfil confirmados, y tampoco decide. `fallo` distingue «no se pudo averiguar»
 * de «todavía cargando».
 */
export function useAccesoPrincipal() {
  const sesion = useSesionActual();
  const completa = sesion.data?.sesion.pendienteDeSegundoFactor === false;
  const perfil = usePerfilPrestador({ enabled: completa });
  const sesionConfirmada = confirmada(sesion);

  let estado: keyof typeof ACCESOS | undefined;
  if (sesionConfirmada) {
    if (sesion.data === null) estado = 'sin-sesion';
    else if (!completa) estado = 'segundo-factor';
    else if (confirmada(perfil)) estado = perfil.data === null ? 'cliente' : 'prestador';
  }

  const consulta = sesionConfirmada ? perfil : sesion;

  return {
    estado,
    enlace: estado && ACCESOS[estado],
    fallo: estado === undefined && consulta.isError && !consulta.isFetching,
    reintentar: () => void consulta.refetch(),
  };
}
