import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';

import { ErrorDeApi } from '../../../comun/api';
import { CLAVE_DE_SESION } from '../../auth/cacheDeSesion';
import { cambiarGuardado, listarGuardados } from '../api';
import type { ListaDeGuardados, TipoDeGuardado } from '../tipos';

/** La clave lleva la cuenta: la lista de una persona nunca sirve de respuesta para otra. */
function claveDeGuardados(idUsuario: number | undefined) {
  return ['guardados', idUsuario] as const;
}

export function esCuentaCambiada(fallo: unknown): boolean {
  return fallo instanceof ErrorDeApi && fallo.codigo === 'CUENTA_CAMBIADA';
}

/** El servidor avisó que la cookie es de otra cuenta: hay que volver a preguntar quién está. */
function revisarSesion(cliente: QueryClient, fallo: unknown): void {
  if (esCuentaCambiada(fallo)) {
    void cliente.invalidateQueries({ queryKey: CLAVE_DE_SESION });
  }
}

export function useGuardados(idUsuario: number | undefined) {
  return useQuery({
    queryKey: claveDeGuardados(idUsuario),
    queryFn: async ({ client }) => {
      try {
        return await listarGuardados(idUsuario!);
      } catch (fallo) {
        revisarSesion(client, fallo);
        throw fallo;
      }
    },
    enabled: idUsuario !== undefined,
    retry: false,
  });
}

/** Aplica a la lista en caché lo que el servidor ya confirmó, aunque luego no se pueda releer. */
function reconciliar(
  lista: ListaDeGuardados,
  tipo: TipoDeGuardado,
  id: number,
  accion: 'guardar' | 'quitar'
): ListaDeGuardados {
  const nuevo = accion === 'guardar';
  if (tipo === 'servicio') {
    const resto = lista.servicios.filter((item) => item.idServicioPublicado !== id);
    return {
      ...lista,
      servicios: nuevo ? [{ idServicioPublicado: id, servicio: undefined }, ...resto] : resto,
    };
  }
  const resto = lista.prestadores.filter((item) => item.idPrestador !== id);
  return {
    ...lista,
    prestadores: nuevo ? [{ idPrestador: id, prestador: undefined }, ...resto] : resto,
  };
}

/**
 * Guarda o quita un elemento. No adelanta el resultado: solo cuando el servidor confirma se
 * ajusta la lista en caché, y sigue pendiente hasta que se intenta releerla.
 */
export function useCambioDeGuardado(
  idUsuario: number,
  tipo: TipoDeGuardado,
  id: number,
  alConfirmar?: () => void,
  alFallar?: (fallo: Error) => void
) {
  const cliente = useQueryClient();
  const clave = claveDeGuardados(idUsuario);

  return useMutation({
    mutationFn: (accion: 'guardar' | 'quitar') => cambiarGuardado(idUsuario, tipo, id, accion),
    onSuccess: async (_, accion) => {
      // Una lectura iniciada antes del cambio no puede pisar lo confirmado.
      await cliente.cancelQueries({ queryKey: clave });
      cliente.setQueryData<ListaDeGuardados>(
        clave,
        (lista) => lista && reconciliar(lista, tipo, id, accion)
      );
      alConfirmar?.();
    },
    onError: (fallo) => {
      revisarSesion(cliente, fallo);
      alFallar?.(fallo);
    },
    onSettled: () => cliente.invalidateQueries({ queryKey: clave }),
  });
}
