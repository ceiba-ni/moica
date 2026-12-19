import { useEffect } from 'react';
import { Link } from 'react-router';

import { PieDePagina } from '../../comun/componentes/ui';
import { RUTA_COMO_FUNCIONA } from '../../comun/rutas';
import { EncabezadoDeInicio } from '../EncabezadoDeInicio';
import base from '../sobreMoica/SobreMoica.module.css';
import estilos from './CentroDeAyuda.module.css';
import { ContactoDeAyuda } from './ContactoDeAyuda';
import { CORREO_DE_AYUDA } from './correoDeAyuda';
import { GRUPOS_DE_PREGUNTAS, type Pregunta } from './preguntas';

/**
 * Página pública «Centro de ayuda».
 *
 * Las preguntas se agrupan por tarea y cada respuesta termina en un paso que se puede comprobar en
 * la propia aplicación. Cada pregunta es un `details` nativo: el teclado y el estado expandido los
 * resuelve el navegador. No hay buscador: son pocas preguntas y están todas a la vista.
 *
 * El contacto por correo solo aparece si hay una dirección pública confirmada
 * (`correoDeAyuda.ts`); sin ella la página sigue completa.
 */
export default function CentroDeAyuda({ correo = CORREO_DE_AYUDA }: { correo?: string | null }) {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className={base.pagina}>
      <EncabezadoDeInicio />
      <main className={base.principal}>
        <section className={base.seccion} aria-labelledby="titulo-centro-de-ayuda">
          <div className={base.cabecera}>
            <p className={base.antetitulo}>Preguntas frecuentes</p>
            <h1 id="titulo-centro-de-ayuda" className={base.titulo}>
              Centro de ayuda
            </h1>
            <p className={base.entradilla}>
              Respuestas cortas a lo que más se pregunta, con el siguiente paso para comprobarlo en
              tu cuenta. ¿Primera vez? Mira <Link to={RUTA_COMO_FUNCIONA}>cómo funciona Moica</Link>
              .
            </p>
          </div>
          <nav aria-label="Temas de ayuda" className={estilos.temas}>
            {GRUPOS_DE_PREGUNTAS.map((grupo) => (
              <a key={grupo.id} className={estilos.tema} href={`#${grupo.id}`}>
                {grupo.titulo}
              </a>
            ))}
          </nav>
        </section>

        {GRUPOS_DE_PREGUNTAS.map((grupo) => (
          <section
            key={grupo.id}
            id={grupo.id}
            className={`${base.seccion} ${estilos.grupo}`}
            aria-labelledby={`${grupo.id}-titulo`}
          >
            <h2 id={`${grupo.id}-titulo`} className={estilos.tituloDeGrupo}>
              {grupo.titulo}
            </h2>
            <div className={estilos.preguntas}>
              {grupo.preguntas.map((pregunta) => (
                <TarjetaDePregunta key={pregunta.id} pregunta={pregunta} />
              ))}
            </div>
          </section>
        ))}

        <div className={base.seccion}>
          <ContactoDeAyuda correo={correo} />
        </div>
      </main>
      <PieDePagina />
    </div>
  );
}

function TarjetaDePregunta({ pregunta }: { pregunta: Pregunta }) {
  return (
    <details className={estilos.pregunta}>
      <summary className={estilos.resumen}>{pregunta.pregunta}</summary>
      <div className={estilos.respuesta}>
        {pregunta.respuesta.map((parrafo) => (
          <p key={parrafo}>{parrafo}</p>
        ))}
        {pregunta.puntos ? (
          <ul className={estilos.puntos}>
            {pregunta.puntos.map((punto) => (
              <li key={punto}>{punto}</li>
            ))}
          </ul>
        ) : null}
        <p className={estilos.siguiente}>
          <strong>Siguiente paso.</strong> {pregunta.siguiente.texto}
        </p>
        <ul className={estilos.enlaces}>
          {pregunta.siguiente.enlaces.map((enlace) => (
            <li key={enlace.destino}>
              <Link to={enlace.destino}>{enlace.etiqueta}</Link>
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}
