/**
 * Rutas y avisos de la capacidad de acceso.
 *
 * El motivo por el que se llega a la pantalla de inicio de sesión viaja en la dirección y no en un
 * estado global: así el aviso sobrevive a una recarga y se puede comprobar en una prueba sin
 * montar la aplicación entera.
 */

export const RUTA_REGISTRO = '/registro';
export const RUTA_INICIO_SESION = '/iniciar-sesion';
export const RUTA_SEGURIDAD = '/seguridad';
/** Dirección alternativa de la misma pantalla de configuración de la cuenta. */
export const RUTA_CONFIGURACION = '/configuracion';
export const RUTA_VERIFICACION_SEGUNDO_FACTOR = '/verificar-segundo-factor';

export const PARAMETRO_MOTIVO = 'motivo';

/** La sesión venció o fue revocada mientras la persona usaba Moica. */
export const MOTIVO_SESION_VENCIDA = 'sesion-vencida';

/** La cuenta acaba de crearse y falta iniciar sesión. */
export const MOTIVO_CUENTA_CREADA = 'cuenta-creada';

/**
 * Las credenciales acaban de cambiar y todas las sesiones quedaron revocadas.
 *
 * Es lo mismo que ocurre al cambiar la contraseña y al desactivar el segundo factor: el backend
 * revoca todo con motivo `CAMBIO_CREDENCIALES` y hay que volver a entrar.
 */
export const MOTIVO_CREDENCIALES_CAMBIADAS = 'credenciales-cambiadas';

export function rutaDeInicioSesion(motivo?: string): string {
  return motivo === undefined
    ? RUTA_INICIO_SESION
    : `${RUTA_INICIO_SESION}?${PARAMETRO_MOTIVO}=${motivo}`;
}

/**
 * El estado con el que se enlaza a iniciar sesión desde una pantalla a la que hay que volver.
 *
 * Va en el estado de la navegación y no en la dirección: ese solo lo escribe Moica, así que un
 * enlace ajeno no puede elegir a dónde se llega después de entrar.
 */
export function volverDespuesDeEntrar(ruta: string): { volverA: string } {
  return { volverA: ruta };
}

/** A dónde ir al terminar de entrar: a la pantalla que lo pidió o al inicio. */
export function destinoDespuesDeEntrar(estado: unknown): string {
  return typeof estado === 'object' &&
    estado !== null &&
    'volverA' in estado &&
    typeof estado.volverA === 'string'
    ? estado.volverA
    : '/';
}
