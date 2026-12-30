import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useIdUsuario } from '../../auth/hooks/useSesionActual';
import { cambiarPrivacidad, enviarCalificacion, obtenerEstadoDeCalificacion } from '../api';
import type { CalificacionAEmitir, VisibilidadComentario } from '../tipos';

export function claveDeCalificacion(idSolicitud: number, idUsuario: number | undefined) {
  return ['solicitud', 'calificacion', idSolicitud, idUsuario] as const;
}

/**
 * El estado de la calificación de la sesión sobre una solicitud.
 *
 * `habilitado` es lo que decide si la consulta existe: antes de que la solicitud esté completada no
 * se pide nada, porque no hay nada que decidir todavía.
 *
 * No lleva `refetchInterval`: `COMPLETADA` es un estado definitivo y lo calificado es inmutable. Lo
 * que cambia es que esta persona califique o elija otra privacidad, y eso ya invalida la clave.
 */
export function useCalificacion(idSolicitud: number, habilitado: boolean) {
  const idUsuario = useIdUsuario();
  return useQuery({
    queryKey: claveDeCalificacion(idSolicitud, idUsuario),
    queryFn: () => obtenerEstadoDeCalificacion(idSolicitud),
    enabled: habilitado && idUsuario !== undefined,
    retry: false,
    staleTime: 5 * 60_000,
  });
}

/**
 * Emite la calificación y deja pidiendo el estado nuevo.
 *
 * Se invalida también el detalle de la solicitud: la reputación que se muestra en las pantallas
 * públicas cambió, y la caché de búsqueda debe dejar de dar por buena la anterior.
 */
export function useEnvioDeCalificacion(idSolicitud: number) {
  const idUsuario = useIdUsuario();
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (calificacion: CalificacionAEmitir) =>
      enviarCalificacion(idUsuario, idSolicitud, calificacion),
    onSuccess: () => {
      void cliente.invalidateQueries({ queryKey: claveDeCalificacion(idSolicitud, idUsuario) });
      void cliente.invalidateQueries({ queryKey: ['solicitud', 'detalle'] });
      void cliente.invalidateQueries({ queryKey: ['busqueda'] });
    },
  });
}

/**
 * Cambia quién puede leer el comentario propio.
 *
 * Vuelve a preguntar también si falla: un 409 dice que otra pantalla ya lo cambió, y lo que hay que
 * mostrar es la elección vigente. La búsqueda se invalida para que el perfil público no siga
 * enseñando, desde la caché, algo que se acaba de hacer privado.
 */
export function useCambioDePrivacidad(idSolicitud: number) {
  const idUsuario = useIdUsuario();
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (cambio: { visibilidad: VisibilidadComentario; revision: number }) =>
      cambiarPrivacidad(idUsuario, idSolicitud, cambio),
    onSettled: () =>
      Promise.all([
        cliente.invalidateQueries({ queryKey: claveDeCalificacion(idSolicitud, idUsuario) }),
        cliente.invalidateQueries({ queryKey: ['busqueda'] }),
      ]),
  });
}
