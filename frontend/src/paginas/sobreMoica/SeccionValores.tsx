import base from './SobreMoica.module.css';
import estilos from './SeccionValores.module.css';

const VALORES = [
  {
    nombre: 'Confianza',
    descripcion: 'La reputación se construye con experiencias reales y verificables.',
    clase: estilos.confianza,
  },
  {
    nombre: 'Comunidad',
    descripcion: 'Las personas generan valor cuando colaboran entre sí.',
    clase: estilos.comunidad,
  },
  {
    nombre: 'Transparencia',
    descripcion: 'La información debe ser clara, visible y accesible.',
    clase: estilos.transparencia,
  },
  {
    nombre: 'Inclusión',
    descripcion: 'Todos los oficios y profesiones tienen un espacio aquí.',
    clase: estilos.inclusion,
  },
  {
    nombre: 'Crecimiento',
    descripcion: 'Cada conexión puede convertirse en una oportunidad.',
    clase: estilos.crecimiento,
  },
] as const;

export function SeccionValores() {
  return (
    <section className={base.seccion} aria-labelledby="titulo-valores">
      <div className={base.cabecera}>
        <p className={base.antetitulo}>Propósito y valores</p>
        <h2 id="titulo-valores" className={base.titulo}>
          Lo que nos mueve
        </h2>
      </div>

      <dl className={estilos.rumbo}>
        <div className={`${estilos.entrada} ${base.revelar}`}>
          <dt className={estilos.termino}>Nuestro propósito</dt>
          <dd className={estilos.definicion}>
            Facilitar conexiones confiables entre personas que necesitan servicios y personas que
            tienen las habilidades para ofrecerlos.
          </dd>
        </div>
        <div className={`${estilos.entrada} ${base.revelar}`}>
          <dt className={estilos.termino}>Nuestra visión</dt>
          <dd className={estilos.definicion}>
            Construir la comunidad digital de servicios más confiable, accesible y diversa de
            Nicaragua.
          </dd>
        </div>
      </dl>

      <ul className={estilos.valores}>
        {VALORES.map((valor, indice) => (
          <li key={valor.nombre} className={`${estilos.valor} ${valor.clase} ${base.revelar}`}>
            <span className={estilos.numero} aria-hidden="true">
              {String(indice + 1).padStart(2, '0')}
            </span>
            <h3 className={estilos.nombre}>{valor.nombre}</h3>
            <p className={estilos.descripcion}>{valor.descripcion}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
