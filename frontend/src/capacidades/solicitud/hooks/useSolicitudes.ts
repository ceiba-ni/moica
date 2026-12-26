import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { ErrorDeApi } from '../../../comun/api';
import { useIdUsuario } from '../../auth/hooks/useSesionActual';
import {
  cancelarSolicitud,
  completarSolicitud,
  crearSolicitud,
  listarEnviadas,
  obtenerCatalogoTerritorial,
  listarRecibidas,
  obtenerSolicitud,
  rechazarSolicitud,
} from '../api';
import type { DatosDeSolicitudServicio } from '../tipos';

export const CLAVE_DE_CATALOGO = ['catalogo', 'departamentos'] as const;

/**
 * Las tres llevan la cuenta: la ubicación, el acuerdo o la bandeja de una persona nunca sirven de
 * respuesta para otra.
 */
export function claveDeSolicitud(idSolicitud: number, idUsuario: number | undefined) {
  return ['solicitud', 'detalle', idSolicitud, idUsuario] as const;
}

export function claveDeBandeja(bandeja: 'enviadas' | 'recibidas', idUsuario: number | undefined) {
  return ['solicitud', bandeja, idUsuario] as const;
}

export function useCatalogoDeMunicipios() {
  return useQuery({
    queryKey: CLAVE_DE_CATALOGO,
    queryFn: obtenerCatalogoTerritorial,
    staleTime: Infinity,
  });
}

export function useSolicitudesEnviadas() {
  const idUsuario = useIdUsuario();
  return useQuery({
    queryKey: claveDeBandeja('enviadas', idUsuario),
    queryFn: listarEnviadas,
    enabled: idUsuario !== undefined,
    retry: false,
    staleTime: 30_000,
  });
}

export function useSolicitudesRecibidas() {
  const idUsuario = useIdUsuario();
  return useQuery({
    queryKey: claveDeBandeja('recibidas', idUsuario),
    queryFn: listarRecibidas,
    enabled: idUsuario !== undefined,
    retry: false,
    staleTime: 30_000,
  });
}

/**
 * Cada cuánto se vuelve a pedir el detalle mientras la solicitud sigue abierta.
 *
 * Veinte segundos, cuatro veces más espaciado que el hilo: aquí no se persigue una conversación,
 * sino enterarse de que la contraparte aceptó, canceló o completó. Sin esto, quien tiene la
 * pantalla abierta seguiría viendo el estado viejo —y el chat habilitado o no— hasta recargar a
 * mano toda la aplicación.
 */
export const INTERVALO_DE_DETALLE_MS = 20_000;

export function useSolicitud(idSolicitud: number | undefined) {
  const idUsuario = useIdUsuario();
  return useQuery({
    queryKey: claveDeSolicitud(idSolicitud ?? 0, idUsuario),
    queryFn: () => obtenerSolicitud(idSolicitud as number),
    enabled: idSolicitud !== undefined && idUsuario !== undefined,
    retry: false,
    // Un estado definitivo ya no cambia: ahí el temporizador se apaga solo.
    refetchInterval: (consulta) => {
      const estado = consulta.state.data?.estadoActual;
      return estado === 'PENDIENTE' || estado === 'ACEPTADA' ? INTERVALO_DE_DETALLE_MS : false;
    },
    refetchIntervalInBackground: false,
  });
}

export function useCreacionDeSolicitud() {
  const invalidar = useInvalidarSolicitudes();
  return useMutation({ mutationFn: crearSolicitud, onSuccess: invalidar });
}

/**
 * Una orden que cambia la solicitud. **Solo puede haber una en curso por cuenta y solicitud**, venga
 * de la sección que venga: mientras se contrata no se puede cancelar.
 *
 * `isPending` no alcanza para impedirlo: se entera el próximo pintado, y un doble clic manda el
 * segundo antes. `mutate` anota la orden en la caché de mutaciones en el acto, así que preguntarle a
 * la caché ve también la que empezó hace un instante y la que quedó en vuelo al cambiar de pantalla.
 * Termine bien o mal, deja de contar sola y se puede volver a intentar.
 *
 * El detalle que devuelve se pinta sin esperar otra petición: al quedar libre, la pantalla ya no
 * ofrece lo que valía antes.
 *
 * `ocupada` dice si hay una orden en curso, propia o de otra sección; `isPending`, solo la propia.
 */
function useOrden<TVariables>(
  idSolicitud: number,
  mutationFn: (variables: TVariables) => Promise<DatosDeSolicitudServicio>,
  onError?: (fallo: Error) => void
) {
  const idUsuario = useIdUsuario();
  const cliente = useQueryClient();
  const invalidar = useInvalidarSolicitudes();
  const mutationKey = ['solicitud', 'orden', idSolicitud, idUsuario];
  const orden = useMutation({
    mutationKey,
    mutationFn,
    onSuccess: (detalle) => {
      cliente.setQueryData(claveDeSolicitud(idSolicitud, idUsuario), detalle);
      invalidar();
    },
    onError,
  });
  const ocupada = useIsMutating({ mutationKey, exact: true }) > 0;
  const mutate: typeof orden.mutate = (...argumentos) => {
    if (cliente.isMutating({ mutationKey, exact: true }) === 0) {
      orden.mutate(...argumentos);
    }
  };
  return { ...orden, mutate, ocupada };
}

/**
 * Ofertar, responder una oferta, contratar y todo lo del contacto previo.
 *
 * Un 409 significa que la otra persona se adelantó: se vuelve a pedir para mostrar lo que cambió.
 */
export function useNegociacion(idSolicitud: number) {
  const invalidar = useInvalidarSolicitudes();
  return useOrden(
    idSolicitud,
    (accion: () => Promise<DatosDeSolicitudServicio>) => accion(),
    (fallo) => {
      if (fallo instanceof ErrorDeApi && fallo.estado === 409) {
        invalidar();
      }
    }
  );
}

export function useRechazoDeSolicitud(idSolicitud: number) {
  return useOrden<void>(idSolicitud, () => rechazarSolicitud(idSolicitud));
}

export function useCancelacionDeSolicitud(idSolicitud: number) {
  return useOrden<string | undefined>(idSolicitud, (motivo) =>
    cancelarSolicitud(idSolicitud, motivo)
  );
}

export function useCompletadoDeSolicitud(idSolicitud: number) {
  return useOrden<void>(idSolicitud, () => completarSolicitud(idSolicitud));
}

function useInvalidarSolicitudes() {
  const cliente = useQueryClient();
  return () => {
    void cliente.invalidateQueries({ queryKey: ['solicitud', 'enviadas'] });
    void cliente.invalidateQueries({ queryKey: ['solicitud', 'recibidas'] });
    void cliente.invalidateQueries({ queryKey: ['solicitud', 'detalle'] });
  };
}
