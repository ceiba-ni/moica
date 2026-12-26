import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { ErrorDeApi } from '../../../comun/api';
import { useIdUsuario } from '../../auth/hooks/useSesionActual';
import { enviarReporte, obtenerEstadoDeReporte } from '../api';
import type { ReporteAPresentar } from '../tipos';

export function claveDeReporte(idSolicitud: number, idUsuario: number | undefined) {
  return ['solicitud', 'reporte', idSolicitud, idUsuario] as const;
}

/**
 * El estado del reporte de la sesión sobre una solicitud.
 *
 * No lleva `refetchInterval`: el caso propio solo aparece cuando esta misma persona lo abre, lo que
 * ya invalida la clave.
 */
export function useReporte(idSolicitud: number) {
  const idUsuario = useIdUsuario();
  return useQuery({
    queryKey: claveDeReporte(idSolicitud, idUsuario),
    queryFn: () => obtenerEstadoDeReporte(idSolicitud),
    enabled: idUsuario !== undefined,
    retry: false,
    staleTime: 5 * 60_000,
  });
}

/**
 * Abre el caso y deja pidiendo el estado nuevo.
 *
 * Solo se invalida la clave del reporte: abrir un caso no cambia la solicitud, ninguna cuenta ni
 * ninguna reputación, así que invalidar más caché haría recargar pantallas que no cambiaron.
 *
 * Un conflicto se invalida igual que un acierto. Un 409 significa que el servidor sabe algo que
 * esta pantalla no: que el caso ya existe, porque lo abrió otra pestaña o un envío anterior. Sin volver a preguntar, la caché seguiría ofreciendo un
 * formulario que ya no puede funcionar hasta que venciera `staleTime`.
 */
export function useEnvioDeReporte(idSolicitud: number) {
  const idUsuario = useIdUsuario();
  const cliente = useQueryClient();
  const volverAPedirElEstado = () =>
    void cliente.invalidateQueries({ queryKey: claveDeReporte(idSolicitud, idUsuario) });

  return useMutation({
    mutationFn: (reporte: ReporteAPresentar) => enviarReporte(idSolicitud, reporte),
    onSuccess: volverAPedirElEstado,
    onError: (fallo) => {
      if (fallo instanceof ErrorDeApi && fallo.estado === 409) {
        volverAPedirElEstado();
      }
    },
  });
}
