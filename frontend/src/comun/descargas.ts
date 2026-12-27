import type { ArchivoRecibido } from './api';

/** Lo mismo que seguir un enlace de descarga, pero con un archivo que ya se recibió. */
export function guardarArchivo({ nombre, contenido }: ArchivoRecibido): void {
  const url = URL.createObjectURL(contenido);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
  // En el mismo turno, algunos navegadores todavía no empezaron a leerla.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
