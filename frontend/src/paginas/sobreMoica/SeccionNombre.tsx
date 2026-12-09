import { useEffect, useRef, useState, type CSSProperties } from 'react';

import base from './SobreMoica.module.css';
import estilos from './SeccionNombre.module.css';

/**
 * Cada letra de «mosaico» y la casilla que ocupa en «moica». Las de «moica»
 * se centran en las siete casillas (de la 1 a la 5); `null` es una pieza que
 * sale del mosaico.
 */
const LETRAS = [
  { letra: 'M', destino: 1, tono: estilos.tonoNaranja },
  { letra: 'O', destino: 2, tono: estilos.tonoAmarillo },
  { letra: 'S', destino: null, tono: estilos.tonoTealClaro },
  { letra: 'A', destino: 5, tono: estilos.tonoBlanco },
  { letra: 'I', destino: 3, tono: estilos.tonoDurazno },
  { letra: 'C', destino: 4, tono: estilos.tonoTeal },
  { letra: 'O', destino: null, tono: estilos.tonoCrema },
] as const;

// Lo que tarda la palabra en reordenarse una vez que se ve.
const ESPERA_MS = 900;

export function SeccionNombre() {
  const [referencia, enVista] = useEnVista<HTMLDivElement>();
  const [formada, setFormada] = useState(false);

  useEffect(() => {
    if (!enVista || formada) {
      return;
    }
    const temporizador = window.setTimeout(() => setFormada(true), ESPERA_MS);
    return () => window.clearTimeout(temporizador);
  }, [enVista, formada]);

  return (
    <section className={estilos.nombre} aria-labelledby="titulo-nombre">
      <div className={estilos.interior}>
        <div className={base.cabecera}>
          <p className={`${base.antetitulo} ${estilos.antetitulo}`}>El nombre</p>
          <h2 id="titulo-nombre" className={`${base.titulo} ${estilos.titulo}`}>
            Un nombre hecho de piezas
          </h2>
        </div>

        <div ref={referencia} className={estilos.escenario}>
          <p className={base.soloLectores}>De «mosaico» nace «Moica».</p>
          <div
            className={unirClases(estilos.palabra, formada ? estilos.formada : undefined)}
            aria-hidden="true"
          >
            {LETRAS.map(({ letra, destino, tono }, indice) => (
              <span
                key={indice}
                className={unirClases(estilos.ficha, tono, claseDeMovimiento(indice, destino))}
                style={
                  {
                    '--origen': indice,
                    '--destino': destino ?? indice,
                  } as CSSProperties
                }
              >
                {letra}
              </span>
            ))}
          </div>
          <button
            type="button"
            className={estilos.repetir}
            aria-label="Ver de nuevo cómo nace el nombre"
            onClick={() => setFormada(false)}
          >
            Ver de nuevo
          </button>
        </div>

        <div className={estilos.relato}>
          <p>
            Moica viene de <em>mosaico</em>: una obra hecha de piezas distintas que valen más cuando
            se unen. Cada emprendedor, técnico, artesano y cliente es una pieza; juntas forman una
            comunidad más fuerte, confiable y conectada.
          </p>
          <blockquote className={estilos.cita}>
            Así como un mosaico se construye a partir de muchas piezas, Moica se construye a partir
            de personas, oficios y experiencias que generan valor cuando se conectan entre sí.
          </blockquote>
        </div>
      </div>
    </section>
  );
}

/** Una pieza que sale, una que salta por encima de otras o una que se desliza. */
function claseDeMovimiento(origen: number, destino: number | null): string | undefined {
  if (destino === null) {
    return estilos.sale;
  }
  return destino - origen > 1 ? estilos.salta : undefined;
}

function unirClases(...partes: Array<string | undefined>): string {
  return partes.filter((parte) => parte !== undefined && parte !== '').join(' ');
}

/**
 * Indica si el elemento ya asomó en pantalla. Solo cambia una vez.
 *
 * Sin `IntersectionObserver` (jsdom o un navegador viejo) se da por visto: el
 * contenido nunca debe quedarse esperando una animación.
 */
function useEnVista<T extends Element>() {
  const referencia = useRef<T>(null);
  const [enVista, setEnVista] = useState(() => typeof IntersectionObserver === 'undefined');

  useEffect(() => {
    const nodo = referencia.current;
    if (enVista || nodo === null) {
      return;
    }
    const observador = new IntersectionObserver(
      ([entrada]) => {
        if (entrada?.isIntersecting) {
          setEnVista(true);
          observador.disconnect();
        }
      },
      { threshold: 0.6 }
    );
    observador.observe(nodo);
    return () => observador.disconnect();
  }, [enVista]);

  return [referencia, enVista] as const;
}
