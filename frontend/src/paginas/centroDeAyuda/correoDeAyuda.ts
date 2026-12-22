/**
 * Correo público de ayuda, leído al construir el frontend (`VITE_MOICA_CORREO_DE_AYUDA`).
 *
 * Es la fuente pública del contacto general. No se reutiliza `MOICA_SOPORTE_CANAL`: ese canal es
 * del backend, es para apelaciones y solo llega a quien está sancionado. El valor es opcional:
 * sin él (o con uno que no sea un correo) la página no muestra contacto en vez de inventar uno.
 * Se incrusta al construir, así que activarlo o quitarlo exige reconstruir el frontend; los pasos
 * están en `Docs/Dev/DespliegueProduccion.md`.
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
