import { useQuery } from '@tanstack/react-query';

import { obtenerAcuerdoDeUnCodigo } from '../api';

/** El acuerdo de un código para quien tiene la sesión iniciada. `null` si no es una de las partes. */
export function useAcuerdoDeUnCodigo(codigo: string, idUsuario: number | undefined) {
  return useQuery({
    queryKey: ['constancia', 'acuerdo', codigo, idUsuario],
    queryFn: () => obtenerAcuerdoDeUnCodigo(codigo),
    enabled: idUsuario !== undefined,
  });
}
