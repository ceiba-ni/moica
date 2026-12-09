import { RUTA_REGISTRO } from '../../capacidades/auth';
import { RUTA_EXPLORAR } from '../../capacidades/busqueda';
import { Boton } from '../../comun/componentes/ui';
import base from './SobreMoica.module.css';
import estilos from './SeccionInvitacion.module.css';

const PIEZAS = [
  estilos.piezaCirculo,
  estilos.piezaCapsula,
  estilos.piezaColumna,
  estilos.piezaCuarto,
  estilos.piezaRombo,
  estilos.piezaPunto,
] as const;

export function SeccionInvitacion() {
  return (
    <section className={base.seccion} aria-labelledby="titulo-invitacion">
      <div className={`${estilos.panel} ${base.revelar}`}>
        <div className={estilos.decoracion} aria-hidden="true">
          {PIEZAS.map((clase) => (
            <span key={clase} className={`${estilos.pieza} ${clase}`} />
          ))}
        </div>

        <h2 id="titulo-invitacion" className={estilos.titulo}>
          Forma parte del <span className={estilos.resalte}>mosaico</span>
        </h2>
        <p className={estilos.texto}>
          Encuentra a alguien de confianza o muestra lo que sabes hacer. Cada pieza cuenta.
        </p>
        <div className={estilos.acciones}>
          <Boton to={RUTA_EXPLORAR} forma="pildora" className={estilos.accion}>
            Explorar servicios
          </Boton>
          <Boton
            to={RUTA_REGISTRO}
            variante="secundario"
            forma="pildora"
            className={estilos.accion}
          >
            Ofrecer mis servicios
          </Boton>
        </div>
      </div>
    </section>
  );
}
