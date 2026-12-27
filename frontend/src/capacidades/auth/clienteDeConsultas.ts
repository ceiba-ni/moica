import {
  MutationCache,
  QueryCache,
  QueryClient,
  type Mutation,
  type MutationOptions,
  type MutationState,
} from '@tanstack/react-query';

import { ErrorDeApi } from './api';
import { CLAVE_DE_SESION, fijarSesion, seguirLaSesion } from './cacheDeSesion';

const CODIGO_CREDENCIALES_INVALIDAS = 'CREDENCIALES_INVALIDAS';

/**
 * Marca la única mutación cuyo resultado vale aunque la sesión cambie mientras tanto: entrar, que
 * es precisamente lo que la cambia.
 */
export const ABRE_SESION = { abreSesion: true } as const;

/**
 * Las mutaciones de Moica, con la segunda regla transversal: **lo que pidió una sesión no alcanza a
 * la siguiente**.
 *
 * React Query cancela las consultas retiradas, pero ejecuta el `onSuccess` de una mutación aunque
 * su pantalla ya no exista. Una respuesta lenta escribiría el detalle, la ubicación o el acuerdo de
 * una cuenta en la caché de otra, y un 401 tardío cerraría una sesión que no es la suya. Aquí el
 * resultado, bueno o malo, se cambia por un error neutro antes de llegar a ningún efecto.
 *
 * Está en la caché y no en cada hook para que una mutación nueva no tenga que acordarse.
 *
 * El servidor pudo completar la operación: descartar la respuesta no la deshace, y quien la pidió
 * la verá al volver a entrar.
 */
class MutacionesDeLaSesion extends MutationCache {
  override build<TData, TError, TVariables, TOnMutateResult>(
    cliente: QueryClient,
    opciones: MutationOptions<TData, TError, TVariables, TOnMutateResult>,
    estado?: MutationState<TData, TError, TVariables, TOnMutateResult>
  ): Mutation<TData, TError, TVariables, TOnMutateResult> {
    const { mutationFn: pedir, meta } = opciones;
    if (!pedir || meta === ABRE_SESION) {
      return super.build(cliente, opciones, estado);
    }

    const sigueSiendoLaMisma = seguirLaSesion(cliente);
    return super.build(
      cliente,
      {
        ...opciones,
        mutationFn: async (variables, contexto) => {
          const respuesta = pedir(variables, contexto);
          await Promise.allSettled([respuesta]);
          if (!sigueSiendoLaMisma()) {
            throw sesionCambiada();
          }
          return respuesta;
        },
      },
      estado
    );
  }
}

function sesionCambiada(): ErrorDeApi {
  return new ErrorDeApi(
    0,
    'SESION_CAMBIADA',
    'Tu sesión cambió antes de recibir la respuesta. Revisá cómo quedó antes de repetirlo.'
  );
}

/**
 * El cliente de React Query de Moica, con la única regla transversal que tiene el estado remoto:
 * **un 401 en una operación autenticada significa que la sesión ya no existe**.
 *
 * Sin esta regla, descubrir que la sesión fue revocada dependía de qué pantalla estuviera abierta:
 * el estado del segundo factor mostraba «no pudimos consultarlo» con un botón de reintentar, y el
 * área administrativa se quedaba igual, sin que nadie llevara a iniciar sesión. Al anotarlo aquí,
 * cualquier consulta o mutación que reciba un 401 deja la sesión en `null` y quien la vigila hace
 * lo mismo que ante una expiración.
 *
 * El 401 del inicio de sesión público no entra: lo que falló fueron las credenciales escritas, no
 * la sesión, y confundirlos haría que un intento fallido se explicara como «tu sesión venció». No
 * basta con exigir que hubiera una sesión antes del fallo, porque al formulario de entrada también
 * se vuelve con una sesión abierta —con el botón Atrás, por ejemplo— y esa sesión sigue vigente:
 * el backend responde `CREDENCIALES_INVALIDAS` sin tocar la cookie.
 *
 * Lo construye una función y no un módulo con una instancia suelta para que cada prueba estrene la
 * suya y ninguna herede la caché de otra.
 */
export function crearClienteDeConsultas(): QueryClient {
  const revisarLaSesion = (fallo: unknown): void => {
    // La cookie es de otra cuenta: hay que volver a preguntar quién está.
    if (fallo instanceof ErrorDeApi && fallo.codigo === 'CUENTA_CAMBIADA') {
      void cliente.invalidateQueries({ queryKey: CLAVE_DE_SESION });
      return;
    }
    if (
      !(fallo instanceof ErrorDeApi) ||
      fallo.estado !== 401 ||
      fallo.codigo === CODIGO_CREDENCIALES_INVALIDAS
    ) {
      return;
    }
    if (!cliente.getQueryData(CLAVE_DE_SESION)) {
      return;
    }
    fijarSesion(cliente, null);
  };

  const cliente = new QueryClient({
    queryCache: new QueryCache({ onError: revisarLaSesion }),
    mutationCache: new MutacionesDeLaSesion({ onError: revisarLaSesion }),
    defaultOptions: {
      queries: {
        // La capa HTTP explica el fallo offline; no dejamos la pantalla pausada.
        networkMode: 'always',
        // Una peticion fallida se reintenta una vez; mas reintentos solo
        // retrasarian el mensaje de error en una conexion mala.
        retry: 1,
        refetchOnWindowFocus: false,
      },
      // Nunca encolar una escritura para enviarla al volver la conexión.
      mutations: { networkMode: 'always', retry: false },
    },
  });

  return cliente;
}
