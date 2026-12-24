import { useEffect } from 'react';

import { RUTA_REGISTRO, useSesionActual } from '../../capacidades/auth';
import { RUTA_EXPLORAR } from '../../capacidades/busqueda';
import { RUTA_PANEL } from '../../capacidades/panel';
import { Boton, PieDePagina } from '../../comun/componentes/ui';
import { RUTA_CONVERTITE_EN_PRESTADOR } from '../../comun/rutas';
import { EncabezadoDeInicio } from '../EncabezadoDeInicio';
import cierre from '../sobreMoica/SeccionInvitacion.module.css';
import base from '../sobreMoica/SobreMoica.module.css';
import estilos from './ParaEmpresas.module.css';

const RECORRIDOS = [
  {
    id: 'contratar',
    etiqueta: 'Necesito un servicio',
    titulo: 'Tu empresa busca mantenimiento para su local',
    pasos: [
      'Buscá el servicio que necesitás, por ejemplo «mantenimiento», y mirá quién lo ofrece.',
      'Compará perfiles: nivel de verificación, portafolio y calificaciones de trabajos que sí se completaron.',
      'Enviá solicitudes con tu cuenta y compará las ofertas que te respondan. Contratás cuando aceptás una; ahí se abren el chat y los contactos.',
    ],
    accion: 'Buscá un servicio',
    destino: RUTA_EXPLORAR,
    variante: 'primario',
  },
  {
    id: 'ofrecer',
    etiqueta: 'Quiero ofrecer el mío',
    titulo: 'Tu taller presta servicios de reparación',
    pasos: [
      'Creá tu perfil de prestador con el nombre de tu taller y tu municipio. Podés armarlo completo antes de que lo vea nadie.',
      'Preparate el servicio: nombre, descripción y precio (fijo, desde un mínimo o a convenir). Queda guardado sin publicarse.',
      'Pedí la verificación básica. Cuando la aprueban, podés activar el servicio y empezar a recibir solicitudes.',
    ],
    accion: 'Convertite en prestador',
    destino: RUTA_CONVERTITE_EN_PRESTADOR,
    variante: 'secundario',
  },
] as const;

const PUNTOS = [
  {
    titulo: 'Un solo registro',
    texto:
      'No hay cuenta empresarial ni planes aparte. Con la misma cuenta contratás, ofrecés o hacés las dos cosas.',
  },
  {
    titulo: 'Ofrecer no te quita lo de contratar',
    texto:
      'Al crear tu perfil de prestador seguís pudiendo buscar y pedir servicios a otros, cuando los necesités.',
  },
  {
    titulo: 'Podés contratar a quien ofrece lo mismo que vos',
    texto: 'Lo único que no se puede es pedir un servicio publicado por tu propia cuenta.',
  },
] as const;

/**
 * Página institucional «Para empresas».
 *
 * Ayuda a decidir entre contratar y ofrecer servicios con dos recorridos concretos. No existe una
 * cuenta empresarial: es la misma cuenta, con y sin perfil de prestador, así que la página solo
 * explica y deriva a la búsqueda, a «Convertite en prestador» y al registro.
 */
export default function ParaEmpresas() {
  const sesion = useSesionActual();
  const haySesion = Boolean(sesion.data);

  // Se llega desde el pie de página: sin esto la página abriría por el final.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className={base.pagina}>
      <EncabezadoDeInicio />
      <main className={base.principal}>
        <section className={base.seccion} aria-labelledby="titulo-para-empresas">
          <div className={base.cabecera}>
            <p className={base.antetitulo}>Para empresas</p>
            <h1 id="titulo-para-empresas" className={base.titulo}>
              Contratá o ofrecé servicios con la misma cuenta
            </h1>
            <p className={base.entradilla}>
              Si tu empresa necesita resolver algo, buscá a quien lo haga. Si tu negocio presta un
              servicio, dejá que te encuentren. En Moica son dos usos de una sola cuenta.
            </p>
          </div>
        </section>

        <section className={base.seccion} aria-labelledby="titulo-recorridos">
          <div className={base.cabecera}>
            <h2 id="titulo-recorridos" className={base.titulo}>
              Elegí por dónde empezar
            </h2>
          </div>
          <ul className={estilos.recorridos}>
            {RECORRIDOS.map((recorrido) => (
              <li key={recorrido.id} className={`${estilos.recorrido} ${base.revelar}`}>
                <p className={base.antetitulo}>{recorrido.etiqueta}</p>
                <h3 className={estilos.tituloDeRecorrido}>{recorrido.titulo}</h3>
                <ol className={estilos.pasos}>
                  {recorrido.pasos.map((paso) => (
                    <li key={paso}>{paso}</li>
                  ))}
                </ol>
                <Boton to={recorrido.destino} variante={recorrido.variante} forma="pildora">
                  {recorrido.accion}
                </Boton>
              </li>
            ))}
          </ul>
        </section>

        <section className={base.seccion} aria-labelledby="titulo-una-cuenta">
          <div className={base.cabecera}>
            <p className={base.antetitulo}>Una cuenta, dos usos</p>
            <h2 id="titulo-una-cuenta" className={base.titulo}>
              No tenés que elegir para siempre
            </h2>
          </div>
          <ul className={estilos.puntos}>
            {PUNTOS.map((punto) => (
              <li key={punto.titulo} className={`${estilos.punto} ${base.revelar}`}>
                <h3 className={estilos.tituloDePunto}>{punto.titulo}</h3>
                <p>{punto.texto}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className={base.seccion} aria-labelledby="titulo-cierre-empresas">
          <div className={`${cierre.panel} ${base.revelar}`}>
            <h2 id="titulo-cierre-empresas" className={cierre.titulo}>
              {haySesion ? 'Ya tenés tu cuenta' : 'Empezá con una cuenta'}
            </h2>
            <p className={cierre.texto}>
              {haySesion
                ? 'Desde tu panel seguís tus solicitudes y, si ofrecés servicios, administrás tu perfil.'
                : 'El registro es el mismo para contratar y para ofrecer.'}
            </p>
            <div className={cierre.acciones}>
              <Boton
                to={haySesion ? RUTA_PANEL : RUTA_REGISTRO}
                forma="pildora"
                className={cierre.accion}
              >
                {haySesion ? 'Ir a mi panel' : 'Creá tu cuenta'}
              </Boton>
            </div>
          </div>
        </section>
      </main>
      <PieDePagina />
    </div>
  );
}
