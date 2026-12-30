import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query';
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
import type { FiltrosDeBusqueda, PaginaDeComentarios } from '../tipos';

export const CLAVE_DE_BUSQUEDA = ['busqueda', 'servicios'] as const;
export const CLAVE_DE_CATEGORIAS_PUBLICAS = ['catalogo', 'categorias'] as const;
export const CLAVE_DE_DEPARTAMENTOS_PUBLICOS = ['catalogo', 'departamentos'] as const;

export function claveDeServicioPublico(idServicio: number) {
  return ['busqueda', 'servicio', idServicio] as const;
}

export function claveDePrestadorPublico(idPrestador: number) {
  return ['busqueda', 'prestador', idPrestador] as const;
}

/**
 * Los resultados de una búsqueda, que se vuelven a preguntar al entrar. Lo que ya no se mira se
 * cancela.
 *
 * `data` puede traer lo de una visita anterior, que quizá ya no es público: solo vale con
 * `isFetchedAfterMount`.
 */
export function useServiciosPublicos(filtros: FiltrosDeBusqueda) {
  return useQuery({
    queryKey: [...CLAVE_DE_BUSQUEDA, filtros],
    queryFn: ({ signal }) => buscarServiciosPublicos(filtros, signal),
    staleTime: 0,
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
      if (yaNoEstaPublicado(fallo)) {
        retirarDeLasListas(cliente, referencia);
      }
    },
  });
}

/** El servidor contestó que ese comentario ya no lo puede leer nadie. */
export function yaNoEstaPublicado(fallo: Error | null): boolean {
  return fallo instanceof ErrorDeApi && fallo.codigo === 'COMENTARIO_NO_ENCONTRADO';
}

/**
 * Deja de enseñar un comentario en el momento en que se sabe que ya no está, sin esperar a releer.
 *
 * Los demás siguen a la vista. Lo que se estuviera leyendo salió antes de saberlo y lo traería de
 * vuelta, así que se descarta; solo lo repone una lectura que salga desde ahora. Se cambian los datos
 * y nada más: `setQueryData` daría además por buena una lista que no se pudo releer.
 */
function retirarDeLasListas(cliente: QueryClient, referencia: string) {
  const queryKey = ['busqueda', 'comentarios'];
  type Lista = InfiniteData<PaginaDeComentarios>;
  for (const lista of cliente.getQueryCache().findAll({ queryKey })) {
    void lista.cancel({ silent: true });
    const leida = lista.state.data as Lista | undefined;
    if (leida !== undefined) {
      lista.setState({
        data: {
          ...leida,
          pages: leida.pages.map((pagina) => ({
            ...pagina,
            comentarios: pagina.comentarios.filter((otro) => otro.referencia !== referencia),
          })),
        },
      });
    }
  }
  void cliente.invalidateQueries({ queryKey });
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
