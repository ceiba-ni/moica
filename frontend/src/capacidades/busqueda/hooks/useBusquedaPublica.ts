import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { ErrorDeApi } from '../../../comun/api';
import { useAlVolver } from '../../../comun/useAlVolver';
import { avisarAOtrasPestanias } from '../../auth';
import { useIdUsuario } from '../../auth/hooks/useSesionActual';
import {
  buscarServiciosPublicos,
  listarCategoriasPublicas,
  listarComentarios,
  listarDepartamentosPublicos,
  obtenerPrestadorPublico,
  obtenerServicioPublico,
  reportarComentario,
} from '../api';
import type { ReporteAPresentar } from '../../solicitud';
import type { FiltrosDeBusqueda } from '../tipos';

export const CLAVE_DE_BUSQUEDA = ['busqueda', 'servicios'] as const;
export const CLAVE_DE_CATEGORIAS_PUBLICAS = ['catalogo', 'categorias'] as const;
export const CLAVE_DE_DEPARTAMENTOS_PUBLICOS = ['catalogo', 'departamentos'] as const;

export function claveDeServicioPublico(idServicio: number) {
  return ['busqueda', 'servicio', idServicio] as const;
}

export function claveDePrestadorPublico(idPrestador: number) {
  return ['busqueda', 'prestador', idPrestador] as const;
}

export function useServiciosPublicos(filtros: FiltrosDeBusqueda) {
  return useQuery({
    queryKey: [...CLAVE_DE_BUSQUEDA, filtros],
    queryFn: () => buscarServiciosPublicos(filtros),
    retry: false,
  });
}

export function useServicioPublico(idServicio: number | undefined) {
  return useQuery({
    queryKey: claveDeServicioPublico(idServicio ?? 0),
    queryFn: () => obtenerServicioPublico(idServicio as number),
    enabled: idServicio !== undefined,
    retry: false,
  });
}

export function usePrestadorPublico(idPrestador: number | undefined) {
  return useQuery({
    queryKey: claveDePrestadorPublico(idPrestador ?? 0),
    queryFn: () => obtenerPrestadorPublico(idPrestador as number),
    enabled: idPrestador !== undefined,
    retry: false,
  });
}

/**
 * Los comentarios publicados, de diez en diez. Son los mismos con cualquier sesión.
 *
 * Se vuelven a pedir al volver a la página: entretanto su autor pudo hacerlos privados. Releer pide
 * otra vez todas las páginas abiertas, así que no se pierde por dónde iba la lectura.
 */
export function useComentarios(idPrestador: number) {
  const cliente = useQueryClient();
  const queryKey = ['busqueda', 'comentarios', idPrestador];
  const comentarios = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam }) => listarComentarios(idPrestador, pageParam),
    initialPageParam: 0,
    getNextPageParam: (ultima, todas) => (ultima.hayMas ? todas.length : undefined),
    retry: false,
  });
  const { refetch, fetchNextPage } = comentarios;
  useAlVolver(useCallback(() => void refetch(), [refetch]));

  /** Espera a la relectura que haya en curso: pedir otra página la cancelaría. */
  async function verMas() {
    if (cliente.isFetching({ queryKey }) > 0) {
      const releidos = await refetch({ cancelRefetch: false });
      if (releidos.isError || !releidos.data?.pages.at(-1)?.hayMas) {
        return;
      }
    }
    await fetchNextPage();
  }

  return { comentarios, verMas };
}

/**
 * Quien administra y reporta deja de poder ver los casos sobre ese comentario, también en las demás
 * pestañas: allí se vuelve a comprobar, sin decir qué se reportó ni quién.
 */
export function useReporteDeComentario(referencia: string) {
  const idUsuario = useIdUsuario();
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (reporte: ReporteAPresentar) => reportarComentario(idUsuario, referencia, reporte),
    onSuccess: () => {
      cliente.removeQueries({ queryKey: ['admin'] });
      avisarAOtrasPestanias();
    },
    onError: (fallo) => {
      // Dejó de publicarse mientras se redactaba: la lista que lo enseña ya no vale.
      if (fallo instanceof ErrorDeApi && fallo.codigo === 'COMENTARIO_NO_ENCONTRADO') {
        void cliente.invalidateQueries({ queryKey: ['busqueda', 'comentarios'] });
      }
    },
  });
}

export function useCategoriasPublicas() {
  return useQuery({
    queryKey: CLAVE_DE_CATEGORIAS_PUBLICAS,
    queryFn: listarCategoriasPublicas,
    staleTime: Infinity,
  });
}

export function useDepartamentosPublicos() {
  return useQuery({
    queryKey: CLAVE_DE_DEPARTAMENTOS_PUBLICOS,
    queryFn: listarDepartamentosPublicos,
    staleTime: Infinity,
  });
}
