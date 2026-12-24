import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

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
 * Ofertar, responder una oferta, contratar y todo lo del contacto previo.
 *
 * Cada acción devuelve el detalle nuevo, que se pinta sin esperar otra petición. Un 409 significa
 * que la otra persona se adelantó: se vuelve a pedir para mostrar lo que cambió.
 */
export function useNegociacion(idSolicitud: number) {
  const idUsuario = useIdUsuario();
  const cliente = useQueryClient();
  const invalidar = useInvalidarSolicitudes();
  return useMutation({
    mutationFn: (accion: () => Promise<DatosDeSolicitudServicio>) => accion(),
    onSuccess: (detalle) => {
      cliente.setQueryData(claveDeSolicitud(idSolicitud, idUsuario), detalle);
      invalidar();
    },
    onError: (fallo) => {
      if (fallo instanceof ErrorDeApi && fallo.estado === 409) {
        invalidar();
      }
    },
  });
}

export function useRechazoDeSolicitud() {
  const invalidar = useInvalidarSolicitudes();
  return useMutation({ mutationFn: rechazarSolicitud, onSuccess: invalidar });
}

export function useCancelacionDeSolicitud() {
  const invalidar = useInvalidarSolicitudes();
  return useMutation({
    mutationFn: ({ idSolicitud, motivo }: { idSolicitud: number; motivo?: string }) =>
      cancelarSolicitud(idSolicitud, motivo),
    onSuccess: invalidar,
  });
}

export function useCompletadoDeSolicitud() {
  const invalidar = useInvalidarSolicitudes();
  return useMutation({ mutationFn: completarSolicitud, onSuccess: invalidar });
}

function useInvalidarSolicitudes() {
  const cliente = useQueryClient();
  return () => {
    void cliente.invalidateQueries({ queryKey: ['solicitud', 'enviadas'] });
    void cliente.invalidateQueries({ queryKey: ['solicitud', 'recibidas'] });
    void cliente.invalidateQueries({ queryKey: ['solicitud', 'detalle'] });
  };
}
