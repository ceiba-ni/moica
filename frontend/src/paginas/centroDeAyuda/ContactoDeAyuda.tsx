import { useState } from 'react';

import { Boton } from '../../comun/componentes/ui';
import estilos from './CentroDeAyuda.module.css';

/**
 * Contacto por correo. Sin dirección no pinta nada: ni sección vacía ni botones sin destino.
 */
export function ContactoDeAyuda({ correo }: { correo: string | null }) {
  const [aviso, setAviso] = useState<string | null>(null);

  if (correo === null) {
    return null;
  }

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(correo);
      setAviso('Dirección copiada.');
    } catch {
      setAviso('No pudimos copiarla; selecciónala y cópiala manualmente.');
    }
  };

  return (
    <section className={estilos.contacto} aria-labelledby="titulo-contacto">
      <h2 id="titulo-contacto" className={estilos.tituloDeGrupo}>
        ¿No encontraste tu respuesta?
      </h2>
      <p>
        Escríbenos a <strong className={estilos.correo}>{correo}</strong> y cuéntanos qué intentabas
        hacer.
      </p>
      <div className={estilos.accionesDeContacto}>
        <Boton to={`mailto:${correo}`} forma="pildora">
          Escribir un correo
        </Boton>
        <Boton variante="secundario" forma="pildora" onClick={() => void copiar()}>
          Copiar dirección
        </Boton>
      </div>
      <p role="status" className={estilos.avisoDeCopia}>
        {aviso}
      </p>
    </section>
  );
}
