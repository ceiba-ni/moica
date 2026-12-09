import iconoMoica from '../../assets/logos/moica-icono.svg';
import { IconoEstrella, IconoMensaje, InsigniaVerificado } from '../../comun/componentes/ui';
import base from './SobreMoica.module.css';
import estilos from './SeccionPresentacion.module.css';

const DATOS = [
  { cifra: '2', etiqueta: 'niveles de verificación, revisados a mano' },
  { cifra: 'C$0', etiqueta: 'por contactar o por adelantado' },
  { cifra: '1 a 5', etiqueta: 'estrellas, y se califican ambas partes' },
] as const;

const PIEZAS = [
  estilos.piezaCapsula,
  estilos.piezaCirculo,
  estilos.piezaColumna,
  estilos.piezaBloque,
  estilos.piezaCuarto,
  estilos.piezaBase,
  estilos.piezaPunto,
  estilos.piezaEsquina,
] as const;

export function SeccionPresentacion() {
  return (
    <section className={estilos.presentacion} aria-labelledby="titulo-sobre-moica">
      <div className={estilos.texto}>
        <p className={base.antetitulo}>Sobre Moica</p>
        <h1 id="titulo-sobre-moica" className={estilos.titulo}>
          La confianza se construye <span className={estilos.resalte}>entre todos</span>
        </h1>
        <p className={estilos.entradilla}>
          Moica conecta a quienes necesitan un servicio con trabajadores independientes, oficios
          técnicos y emprendimientos de Managua. Detrás de cada servicio hay una persona real, y
          queremos que su trabajo se vea.
        </p>
        <ul className={estilos.datos}>
          {DATOS.map((dato) => (
            <li key={dato.cifra} className={estilos.dato}>
              <span className={estilos.cifra}>{dato.cifra}</span>
              <span className={estilos.etiqueta}>{dato.etiqueta}</span>
            </li>
          ))}
        </ul>
      </div>

      <EscenaDeMosaico />
    </section>
  );
}

/**
 * Mosaico que se arma al cargar, con tres fichas de la interfaz real flotando
 * alrededor. Es decoración: lo que cuentan ya está en el texto.
 */
function EscenaDeMosaico() {
  return (
    <div className={estilos.escena} aria-hidden="true">
      <div className={estilos.mosaico}>
        {PIEZAS.map((clase) => (
          <span key={clase} className={`${estilos.pieza} ${clase}`} />
        ))}
        <span className={`${estilos.pieza} ${estilos.piezaCentral}`}>
          <img className={estilos.isotipo} src={iconoMoica} alt="" />
        </span>
      </div>

      <span className={`${estilos.ficha} ${estilos.fichaVerificada}`}>
        <InsigniaVerificado />
        Identidad revisada
      </span>
      <span className={`${estilos.ficha} ${estilos.fichaResena}`}>
        <span className={estilos.estrellas}>
          {[1, 2, 3, 4, 5].map((estrella) => (
            <IconoEstrella key={estrella} />
          ))}
        </span>
        Servicio completado
      </span>
      <span className={`${estilos.ficha} ${estilos.fichaChat}`}>
        <span className={estilos.burbuja}>
          <IconoMensaje />
        </span>
        Solicitud aceptada
      </span>
    </div>
  );
}
