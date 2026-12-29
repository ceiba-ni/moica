import type { QueryClient, QueryKey, RefetchOptions } from '@tanstack/react-query';

import { MOTIVO_SESION_VENCIDA } from './rutas';
import type { SesionActual } from './tipos';

/** Clave con la que React Query guarda la sesión en curso. */
export const CLAVE_DE_SESION = ['auth', 'sesion'] as const;

/**
 * Qué se olvida cuando una sesión termina, y cómo se explica esa salida.
 *
 * Moica es una sola aplicación que no se recarga entre una cuenta y la siguiente: cerrar sesión y
 * volver a entrar con otra cuenta ocurre sin que el navegador vacíe nada. La caché de React Query,
 * en cambio, sobrevive a esa transición, y todo lo que guarda de una ruta autenticada pertenece a
 * la cuenta que la pidió.
 *
 * Por eso el criterio no es una lista de claves conocidas —que habría que acordarse de ampliar en
 * cada incremento— sino el contrario: **se descarta todo menos la sesión**. Una consulta que se
 * olvide de más se vuelve a pedir; una que se olvide de menos enseña datos ajenos.
 *
 * La sesión se conserva y se pone en `null` en lugar de retirarse: es la consulta que todas las
 * pantallas observan, y quitarla las dejaría creyendo que todavía se está comprobando.
 */

/** Cómo se explica la salida en la pantalla de inicio de sesión. `null` es «sin explicación». */
export type MotivoDeSalida = string | null;

/**
 * El motivo que dejó anotado quien terminó la sesión, hasta que alguien lo recoge.
 *
 * Va por cliente y no en una variable suelta del módulo porque cada prueba estrena el suyo y
 * ninguna debe heredar lo que anotó otra.
 */
const motivosPendientes = new WeakMap<QueryClient, MotivoDeSalida>();

function esConsultaDeSesion(clave: QueryKey): boolean {
  return (
    clave.length === CLAVE_DE_SESION.length &&
    clave.every((parte, posicion) => parte === CLAVE_DE_SESION[posicion])
  );
}

/** Cuántas veces se olvidó lo privado. Lo que se pidió antes de la última ya no tiene dueño aquí. */
const olvidos = new WeakMap<QueryClient, number>();

/**
 * Descarta toda la respuesta privada que quede en memoria, sin tocar la sesión.
 *
 * Se usa al entrar: aunque la salida anterior debió limpiarlo todo, quien empieza una sesión no
 * puede heredar nada de la anterior por un camino que no se previó.
 *
 * Retirar una consulta cancela también la que estuviera en vuelo. Una mutación no se puede
 * cancelar: se olvida su resultado y, si todavía no respondió, {@link seguirLaSesion} lo descarta.
 */
export function olvidarDatosPrivados(cliente: QueryClient): void {
  olvidos.set(cliente, (olvidos.get(cliente) ?? 0) + 1);
  cliente.removeQueries({ predicate: (consulta) => !esConsultaDeSesion(consulta.queryKey) });
  cliente.getMutationCache().clear();
}

/**
 * Anota quién está ahora y devuelve cómo saber, más tarde, si sigue siendo la misma sesión.
 *
 * Releer la sesión de la misma persona no la cambia. Salir y volver a entrar sí, aunque sea con la
 * misma cuenta: ya se olvidó todo lo anterior.
 */
export function seguirLaSesion(cliente: QueryClient): () => boolean {
  const quien = () => cliente.getQueryData<SesionActual | null>(CLAVE_DE_SESION)?.usuario.idUsuario;
  const antes = { quien: quien(), olvidos: olvidos.get(cliente) };
  return () =>
    olvidos.get(cliente) === antes.olvidos &&
    // Sin nadie al empezar no hay a quién perder: enterarse de quién está no es un cambio.
    (antes.quien === undefined || quien() === antes.quien);
}

/** Quién tiene algo privado a la vista y debe taparlo antes de que salga la pregunta. */
const pantallasPorTapar = new WeakMap<QueryClient, Set<() => void>>();

/**
 * Llama a `tapar` justo antes de volver a preguntar quién está.
 *
 * React Query también cuenta que la consulta empezó, pero lo hace un instante después de pedirla: en
 * ese rato lo privado seguiría a la vista y con el foco puesto.
 */
export function alPreguntarPorLaSesion(cliente: QueryClient, tapar: () => void): () => void {
  const pantallas = pantallasPorTapar.get(cliente) ?? new Set();
  pantallasPorTapar.set(cliente, pantallas.add(tapar));
  return () => void pantallas.delete(tapar);
}

function preguntarQuienEsta(cliente: QueryClient, opciones?: RefetchOptions): Promise<void> {
  pantallasPorTapar.get(cliente)?.forEach((tapar) => tapar());
  return cliente.refetchQueries({ queryKey: CLAVE_DE_SESION, exact: true }, opciones);
}

/**
 * Espera a que el servidor diga quién está ahora, sin conformarse con lo último que se supo.
 *
 * Una respuesta privada puede llegar después de que en otra pestaña cambió la cuenta y antes de que
 * esta se entere. Quien la recibe confirma primero y recién entonces la muestra o la guarda. Si la
 * vigilancia cancela esta consulta para empezar otra, se espera la nueva.
 */
export async function confirmarSesion(cliente: QueryClient): Promise<void> {
  do {
    await preguntarQuienEsta(cliente, { throwOnError: true });
  } while (cliente.isFetching({ queryKey: CLAVE_DE_SESION, exact: true }) > 0);
}

/**
 * Publica quién está ahora.
 *
 * Antes cancela la consulta que hubiera en curso: salió con la identidad anterior y su respuesta,
 * llegue cuando llegue, no puede deshacer este cambio.
 */
export function fijarSesion(cliente: QueryClient, sesion: SesionActual | null): void {
  void cliente.cancelQueries({ queryKey: CLAVE_DE_SESION, exact: true });
  cliente.setQueryData(CLAVE_DE_SESION, sesion);
  avisarAOtrasPestanias();
}

/** Pide a las demás pestañas que vuelvan a comprobar quién está y qué puede ver, sin decir por qué. */
export function avisarAOtrasPestanias(): void {
  canalDeSesion()?.postMessage(null);
}

/** Vuelve a preguntar quién está, descartando una consulta anterior: puede traer a la de antes. */
export function revalidarSesion(cliente: QueryClient): void {
  void cliente.cancelQueries({ queryKey: CLAVE_DE_SESION, exact: true });
  void preguntarQuienEsta(cliente);
}

let canal: BroadcastChannel | null = null;

/** El canal solo dice «volvé a preguntar»: quién está lo sigue contestando el servidor. */
function canalDeSesion(): BroadcastChannel | null {
  if (typeof BroadcastChannel !== 'undefined') {
    canal ??= new BroadcastChannel('moica-sesion');
  }
  return canal;
}

/**
 * Avisa cuando otra pestaña cambió la sesión o lo que puede ver; un canal no se oye a sí mismo.
 *
 * Lo usa {@link ConSesionConfirmada}: con dos ventanas a la vista, en una puede salir una cuenta
 * mientras la otra sigue enseñando lo suyo sin recuperar nunca el foco. El resto de la aplicación
 * comprueba al volver, igual que esta donde no exista el canal.
 */
export function alCambiarEnOtraPestania(alCambiar: () => void): () => void {
  const abierto = canalDeSesion();
  abierto?.addEventListener('message', alCambiar);
  return () => abierto?.removeEventListener('message', alCambiar);
}

/**
 * Da la sesión por terminada: no queda en memoria nada de la cuenta que la tenía.
 *
 * Quien la termina a propósito anota además **por qué**, pero no navega: de eso se encarga
 * `useVigilanciaDeSesion`, que es el único sitio de la aplicación que lleva a iniciar sesión. Así
 * no hay dos navegaciones compitiendo por la misma salida ni un motivo que dependa de cuál de las
 * dos llegue antes.
 */
export function olvidarSesion(
  cliente: QueryClient,
  motivo: MotivoDeSalida = MOTIVO_SESION_VENCIDA
): void {
  motivosPendientes.set(cliente, motivo);
  olvidarDatosPrivados(cliente);
  fijarSesion(cliente, null);
}

/**
 * Recoge el motivo anotado y lo consume.
 *
 * Sin motivo anotado la sesión desapareció sola —venció, la revocaron desde otro dispositivo o una
 * consulta de fondo recibió un 401—, y eso es exactamente lo que dice {@link MOTIVO_SESION_VENCIDA}.
 */
export function motivoDeLaSalida(cliente: QueryClient): MotivoDeSalida {
  const motivo = motivosPendientes.get(cliente);
  motivosPendientes.delete(cliente);
  return motivo === undefined ? MOTIVO_SESION_VENCIDA : motivo;
}
