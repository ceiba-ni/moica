import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useIdUsuario } from '../../auth/hooks/useSesionActual';
import {
  actualizarPerfil,
  cambiarDisponibilidad,
  cambiarVisibilidadDeContactos,
  crearPerfil,
  eliminarImagenDePerfil,
  obtenerCatalogoTerritorial,
  obtenerPerfil,
  subirImagenDePerfil,
} from '../api';
import type { PerfilPrestador } from '../tipos';

/**
 * Estado remoto del perfil de prestador propio.
 *
 * Todas las mutaciones devuelven el perfil resultante y lo dejan en la misma clave de consulta,
 * así que ninguna pantalla necesita refetch para verse al día. Al cerrar sesión, la limpieza
 * general de `cacheDeSesion` descarta estas claves como cualquier otra privada.
 */

/** Clave con la que React Query guarda el perfil propio de una cuenta. */
export function claveDePerfil(idUsuario: number | undefined) {
  return ['prestador', 'perfil', idUsuario] as const;
}

/** Clave del catálogo territorial. */
export const CLAVE_DE_CATALOGO = ['catalogo', 'departamentos'] as const;

/** El perfil propio; `data` vale `null` mientras la cuenta no lo haya creado. */
export function usePerfilPrestador({ enabled = true }: { enabled?: boolean } = {}) {
  const idUsuario = useIdUsuario();
  return useQuery({
    queryKey: claveDePerfil(idUsuario),
    queryFn: obtenerPerfil,
    enabled: enabled && idUsuario !== undefined,
    retry: false,
    staleTime: 60_000,
  });
}

/**
 * El catálogo de departamentos habilitados con sus municipios.
 *
 * Cambia por migración, no por uso, así que se conserva fresco durante toda la visita.
 */
export function useCatalogoTerritorial() {
  return useQuery({
    queryKey: CLAVE_DE_CATALOGO,
    queryFn: obtenerCatalogoTerritorial,
    staleTime: Infinity,
  });
}

export function useCreacionDePerfil() {
  const guardar = useGuardarPerfil();
  return useMutation({ mutationFn: crearPerfil, onSuccess: guardar });
}

export function useActualizacionDePerfil() {
  const guardar = useGuardarPerfil();
  return useMutation({ mutationFn: actualizarPerfil, onSuccess: guardar });
}

export function useDisponibilidad() {
  const guardar = useGuardarPerfil();
  return useMutation({ mutationFn: cambiarDisponibilidad, onSuccess: guardar });
}

/** Al cambiarla se descarta el perfil público guardado: no debe seguir mostrando los contactos. */
export function useVisibilidadDeContactos() {
  const cliente = useQueryClient();
  const guardar = useGuardarPerfil();
  return useMutation({
    mutationFn: cambiarVisibilidadDeContactos,
    onSuccess: (perfil) => {
      guardar(perfil);
      cliente.removeQueries({ queryKey: ['busqueda', 'prestador'] });
    },
  });
}

export function useSubidaDeImagenDePerfil() {
  const guardar = useGuardarPerfil();
  return useMutation({ mutationFn: subirImagenDePerfil, onSuccess: guardar });
}

export function useEliminacionDeImagenDePerfil() {
  const guardar = useGuardarPerfil();
  return useMutation({ mutationFn: eliminarImagenDePerfil, onSuccess: guardar });
}

/** Deja el perfil que devolvió la API como estado vigente de la consulta. */
function useGuardarPerfil() {
  const idUsuario = useIdUsuario();
  const cliente = useQueryClient();
  return (perfil: PerfilPrestador) => cliente.setQueryData(claveDePerfil(idUsuario), perfil);
}
