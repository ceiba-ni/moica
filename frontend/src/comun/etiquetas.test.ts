import { describe, expect, it } from 'vitest';

// La tabla vive con las pruebas del backend: así una de las dos funciones no puede cambiar sola.
import tabla from '../../../backend/src/test/resources/etiquetas/claves.json?raw';
import { claveDeEtiqueta, grupoDeEtiqueta, limpiarEtiqueta } from './etiquetas';

const casos = JSON.parse(tabla) as { escrito: string; visible: string; clave: string }[];

describe('Clave de una etiqueta', () => {
  it.each(casos)('$escrito → $clave', ({ escrito, visible, clave }) => {
    expect(limpiarEtiqueta(escrito)).toBe(visible);
    expect(claveDeEtiqueta(visible)).toBe(clave);
  });

  it('une solo las equivalencias declaradas', () => {
    const equivalencias = { boda: 'bodas' };
    expect(grupoDeEtiqueta('Boda', equivalencias)).toBe('bodas');
    expect(grupoDeEtiqueta('BODAS', equivalencias)).toBe('bodas');
    expect(grupoDeEtiqueta('constructor', equivalencias)).toBe('constructor');
  });
});
