import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { cambiarGuardado, listarGuardados } from '../api';
import type { TipoDeGuardado } from '../tipos';

/** La clave lleva la cuenta: la lista de una persona nunca sirve de respuesta para otra. */
function claveDeGuardados(idUsuario: number | undefined) {
  return ['guardados', idUsuario] as const;
}

export function useGuardados(idUsuario: number | undefined) {
  return useQuery({
    queryKey: claveDeGuardados(idUsuario),
    queryFn: listarGuardados,
    enabled: idUsuario !== undefined,
    retry: false,
  });
}

/**
 * Guarda o quita un elemento. No adelanta el resultado: sigue pendiente hasta que la lista se
 * vuelve a leer, así que la pantalla solo afirma lo que el servidor confirmó.
 */
export function useCambioDeGuardado(
  idUsuario: number | undefined,
  tipo: TipoDeGuardado,
  id: number,
  alConfirmar?: () => void
) {
  const cliente = useQueryClient();

  return useMutation({
    mutationFn: (accion: 'guardar' | 'quitar') => cambiarGuardado(tipo, id, accion),
    onSuccess: alConfirmar,
    onSettled: () => cliente.invalidateQueries({ queryKey: claveDeGuardados(idUsuario) }),
  });
}
