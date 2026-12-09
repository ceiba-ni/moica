import base from './SobreMoica.module.css';
import estilos from './SeccionEquipo.module.css';

const INTEGRANTES = [
  'Erving Miranda',
  'Hazell Borgen',
  'Leslie Galeano',
  'Reymari Tijerino',
  'Roberto Tercero',
] as const;

export function SeccionEquipo() {
  return (
    <section className={base.seccion} aria-labelledby="titulo-equipo">
      <div className={estilos.disposicion}>
        <div className={base.cabecera}>
          <p className={base.antetitulo}>El equipo</p>
          <h2 id="titulo-equipo" className={base.titulo}>
            Hecho en Nicaragua
          </h2>
          <p className={base.entradilla}>
            Moica nace en Nicaragua de la mano de Nova Studios: cinco personas, cinco piezas de un
            mismo mosaico.
          </p>
        </div>

        <ul className={estilos.integrantes} aria-label="Integrantes de Nova Studios">
          {INTEGRANTES.map((integrante) => (
            <li key={integrante} className={`${estilos.integrante} ${base.revelar}`}>
              <span className={estilos.iniciales} aria-hidden="true">
                {inicialesDe(integrante)}
              </span>
              <span className={estilos.nombre}>{integrante}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function inicialesDe(nombre: string): string {
  return nombre
    .split(/\s+/)
    .map((parte) => parte.charAt(0))
    .join('');
}
