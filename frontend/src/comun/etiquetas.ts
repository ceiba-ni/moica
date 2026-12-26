/**
 * Cómo se lee una etiqueta y cuándo dos grafías son la misma.
 *
 * Es la misma función que `ClaveDeEtiqueta` en el backend y ambas leen la misma tabla de casos en
 * sus pruebas. Aquí solo sirve para avisar al escribir: qué se guarda lo decide el servidor.
 */

export const MAXIMO_DE_ETIQUETAS = 5;
export const MAXIMO_DE_CARACTERES = 40;

/** De la clave de cada grafía a la clave de la etiqueta con la que se une. */
export type Equivalencias = Record<string, string>;

/** Lo que se ve: sin # inicial, sin caracteres invisibles y con espacios simples. */
export function limpiarEtiqueta(escrita: string): string {
  return escrita
    .normalize('NFC')
    .replace(/(?![\t\n\v\f\r\x85])\p{C}/gu, '')
    .replace(/[\s\p{Z}\x85]+/gu, ' ')
    .replace(/^[# ]+/, '')
    .trim();
}

/** La clave ignora mayúsculas y tildes; conserva la ñ, los espacios y los signos. */
export function claveDeEtiqueta(visible: string): string {
  return (
    visible
      .normalize('NFKC')
      .toLowerCase()
      .normalize('NFD')
      .replaceAll('n\u0303', '\u00f1')
      .replace(/\p{M}+/gu, '')
      .replaceAll('\u2019', "'")
      // Sin «lookbehind»: los Safari que no lo entienden no cargarían la aplicación.
      .replace(/(\p{L})-(?=\p{L})/gu, '$1 ')
      .replace(/[\s\p{Z}]+/gu, ' ')
      .trim()
  );
}

/** Deja la primera grafía de cada grupo, como hace el servidor al guardar. */
export function unaPorGrupo(etiquetas: string[], equivalencias: Equivalencias): string[] {
  const vistos = new Set<string>();
  return etiquetas.filter((texto) => {
    const grupo = grupoDeEtiqueta(texto, equivalencias);
    return !vistos.has(grupo) && vistos.add(grupo);
  });
}

/** Dos etiquetas del mismo grupo cuentan como una. */
export function grupoDeEtiqueta(visible: string, equivalencias: Equivalencias): string {
  const clave = claveDeEtiqueta(visible);
  return Object.hasOwn(equivalencias, clave) ? (equivalencias[clave] ?? clave) : clave;
}
