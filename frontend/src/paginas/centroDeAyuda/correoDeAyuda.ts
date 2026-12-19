/**
 * Correo público de ayuda, leído al construir el frontend (`VITE_MOICA_CORREO_DE_AYUDA`).
 *
 * Hoy no existe una fuente pública confirmada: el canal de `MOICA_SOPORTE_CANAL` es para
 * apelaciones y solo llega a quien está sancionado. Por eso el valor es opcional: sin él la
 * página no muestra contacto en vez de inventar uno. Cuando haya un buzón atendido, basta con
 * definir la variable al construir.
 */

/** El marcador del proyecto: no es un buzón atendido y nunca debe publicarse. */
const MARCADOR_DE_EJEMPLO = 'soporte@moica.ni';
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function correoPublicoDeAyuda(valor: unknown): string | null {
  if (typeof valor !== 'string') {
    return null;
  }
  const correo = valor.trim();
  if (!CORREO.test(correo) || correo.toLowerCase() === MARCADOR_DE_EJEMPLO) {
    return null;
  }
  return correo;
}

export const CORREO_DE_AYUDA = correoPublicoDeAyuda(import.meta.env.VITE_MOICA_CORREO_DE_AYUDA);
