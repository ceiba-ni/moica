import { useQuery } from '@tanstack/react-query';

import { confirmarSesion } from '../../auth';
import { obtenerAcuerdoDeUnCodigo } from '../api';

/**
 * El acuerdo de un código para quien tiene la sesión iniciada. `null` si no es una de las partes.
 *
 * Lo que llega se entrega recién cuando el servidor confirma quién está: si en otra pestaña ya
 * entró otra cuenta, la respuesta se descarta con todo lo demás de la anterior.
 */
export function useAcuerdoDeUnCodigo(codigo: string, idUsuario: number) {
  return useQuery({
    queryKey: ['constancia', 'acuerdo', codigo, idUsuario],
    queryFn: async ({ client }) => {
      const acuerdo = await obtenerAcuerdoDeUnCodigo(codigo);
      await confirmarSesion(client);
      return acuerdo;
    },
  });
}
