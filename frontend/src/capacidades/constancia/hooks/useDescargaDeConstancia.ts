import { useMutation, useQueryClient } from '@tanstack/react-query';

import { guardarArchivo } from '../../../comun/descargas';
import { confirmarSesion } from '../../auth';
import { emitirConstancia } from '../api';

/**
 * Emite y descarga la constancia del acuerdo que rige en ese momento.
 *
 * El archivo se guarda recién cuando el servidor confirma que sigue la misma cuenta. Si cambió, el
 * cliente de consultas descarta la respuesta y nada queda en la computadora de quien entró después.
 */
export function useDescargaDeConstancia(idSolicitud: number) {
  const cliente = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const archivo = await emitirConstancia(idSolicitud);
      await confirmarSesion(cliente);
      return archivo;
    },
    onSuccess: guardarArchivo,
  });
}
