import { useQuery } from '@tanstack/react-query';

import { obtenerSesionActual } from '../api';
import { CLAVE_DE_SESION, olvidarDatosPrivados } from '../cacheDeSesion';

/**
 * Estado de la sesión de quien está usando Moica.
 *
 * `data` vale `null` cuando no hay sesión vigente, que es lo que responde la API con 401. No se
 * reintenta: la ausencia de sesión no es un fallo pasajero.
 *
 * La cookie es de todo el navegador: si en otra pestaña salió una cuenta y entró otra, esta se
 * entera porque `useVigilanciaDeSesion` vuelve a preguntar al recuperar el foco. Mientras
 * `isFetching` o `isError`, `data` es lo último que se supo, no una identidad confirmada. Cuando la respuesta trae a otra
 * persona, lo que quedaba en caché de la anterior se descarta **antes** de publicar la sesión
 * nueva, para que ninguna pantalla llegue a pintarlo bajo la cuenta que acaba de llegar.
 */
export function useSesionActual() {
  return useQuery({
    queryKey: CLAVE_DE_SESION,
    queryFn: async ({ client, signal }) => {
      const sesion = await obtenerSesionActual(signal);
      const anterior = client.getQueryData<typeof sesion>(CLAVE_DE_SESION);
      // Una respuesta cancelada llega tarde: tampoco puede borrar lo de quien está ahora.
      if (
        !signal.aborted &&
        anterior &&
        sesion &&
        anterior.usuario.idUsuario !== sesion.usuario.idUsuario
      ) {
        olvidarDatosPrivados(client);
      }
      return sesion;
    },
    retry: false,
    staleTime: 60_000,
    // Lo hace la vigilancia, que además descarta la consulta anterior.
    refetchOnWindowFocus: false,
  });
}

/**
 * De quién es lo que se pide, para llevarlo en la clave de cada consulta privada.
 *
 * Con la cuenta en la clave, lo que se leyó para una nunca sirve de respuesta para otra, ni
 * durante el primer pintado. Con `undefined` todavía no se sabe quién está y no se pide nada.
 */
export function useIdUsuario(): number | undefined {
  return useSesionActual().data?.usuario.idUsuario;
}
