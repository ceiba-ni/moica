import { useQuery } from '@tanstack/react-query';

import { comprobarCodigo } from '../api';

/** Si Moica reconoce un código. Es pública: no depende de quién pregunte. */
export function useComprobacion(codigo: string) {
  return useQuery({
    queryKey: ['constancia', 'codigo', codigo],
    queryFn: () => comprobarCodigo(codigo),
  });
}
