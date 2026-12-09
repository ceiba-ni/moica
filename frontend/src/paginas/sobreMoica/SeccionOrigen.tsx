import { IconoCheckCirculo, IconoX } from '../../comun/componentes/ui';
import base from './SobreMoica.module.css';
import estilos from './SeccionOrigen.module.css';

const HASTA_AHORA = [
  'Recomendaciones de boca en boca',
  'Publicaciones dispersas en redes sociales',
  'Ninguna forma de comprobar quién es quién',
  'Plataformas que cobran por cada contacto',
] as const;

const CON_MOICA = [
  'Perfiles con identidad revisada por personas',
  'Un catálogo por oficio y municipio de Managua',
  'Reseñas de servicios que sí ocurrieron',
  'Sin cobros por adelantado ni por contacto',
] as const;

export function SeccionOrigen() {
  return (
    <section className={base.seccion} aria-labelledby="titulo-origen">
      <div className={estilos.encabezado}>
        <div className={base.cabecera}>
          <p className={base.antetitulo}>El origen</p>
          <h2 id="titulo-origen" className={base.titulo}>
            Por qué nació Moica
          </h2>
          <p className={base.entradilla}>
            Encontrar a alguien de confianza para reparar, construir o cuidar casi siempre depende
            de una recomendación, de un contacto cercano o de una publicación perdida en redes
            sociales. El talento existe; lo difícil es poder verlo.
          </p>
          <p className={base.entradilla}>
            Moica convierte la experiencia, la reputación y las recomendaciones en información
            visible y verificable. No reemplaza la confianza entre personas: la amplifica.
          </p>
        </div>

        <figure className={`${estilos.dato} ${base.revelar}`}>
          <div className={estilos.anillo}>
            <svg className={estilos.grafico} viewBox="0 0 120 120" aria-hidden="true">
              <circle className={estilos.fondoDelAnillo} cx="60" cy="60" r="52" />
              <circle className={estilos.progreso} cx="60" cy="60" r="52" pathLength="100" />
            </svg>
            <p className={estilos.cifra}>100 %</p>
          </div>
          <figcaption className={estilos.leyenda}>
            de las personas encuestadas calificó con 3 o más, en una escala del 1 al 5, lo difícil
            que es encontrar a un prestador de confianza sin referencias previas.
            <span className={estilos.fuente}>Investigación de mercado de Nova Studios, 2026.</span>
          </figcaption>
        </figure>
      </div>

      <div className={estilos.comparacion}>
        <article className={`${estilos.columna} ${estilos.antes} ${base.revelar}`}>
          <h3 className={estilos.tituloDeColumna}>Hasta ahora</h3>
          <ul className={estilos.lista}>
            {HASTA_AHORA.map((punto) => (
              <li key={punto} className={estilos.punto}>
                <IconoX className={estilos.icono} />
                {punto}
              </li>
            ))}
          </ul>
        </article>

        <span className={estilos.flecha} aria-hidden="true">
          →
        </span>

        <article className={`${estilos.columna} ${estilos.ahora} ${base.revelar}`}>
          <h3 className={estilos.tituloDeColumna}>Con Moica</h3>
          <ul className={estilos.lista}>
            {CON_MOICA.map((punto) => (
              <li key={punto} className={estilos.punto}>
                <IconoCheckCirculo className={estilos.icono} />
                {punto}
              </li>
            ))}
          </ul>
        </article>
      </div>
    </section>
  );
}
