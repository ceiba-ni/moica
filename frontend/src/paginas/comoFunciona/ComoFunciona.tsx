import { useEffect } from 'react';
import { Link } from 'react-router';

import { PieDePagina } from '../../comun/componentes/ui';
import { RUTA_CENTRO_DE_AYUDA } from '../../comun/rutas';
import { EncabezadoDeInicio } from '../EncabezadoDeInicio';
import base from '../sobreMoica/SobreMoica.module.css';
import { SeccionInvitacion } from '../sobreMoica/SeccionInvitacion';
import estilos from './ComoFunciona.module.css';
import { RECORRIDO_DE_CLIENTE, RECORRIDO_DE_PRESTADOR, type PasoDeRecorrido } from './recorridos';

/**
 * Página pública «Cómo funciona».
 *
 * Es una guía de consulta, no un tutorial: los dos recorridos están siempre completos en la página
 * y los enlaces de arriba solo saltan al que interesa. Cada paso dice quién puede darlo y, cuando
 * existe, enlaza a la pantalla real; las rutas protegidas llevan a iniciar sesión si hace falta.
 */
export default function ComoFunciona() {
  // Se llega desde el pie de página: sin esto la página abriría por el final.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className={base.pagina}>
      <EncabezadoDeInicio />
      <main className={base.principal}>
        <section className={base.seccion} aria-labelledby="titulo-como-funciona">
          <div className={base.cabecera}>
            <p className={base.antetitulo}>Guía opcional</p>
            <h1 id="titulo-como-funciona" className={base.titulo}>
              Cómo funciona Moica
            </h1>
            <p className={base.entradilla}>
              No necesitas leer esto para usar Moica. Elige el recorrido que te sirva y úsalo como
              consulta. Las dos son la misma cuenta: puedes ser cliente y prestador a la vez.
            </p>
          </div>
          <nav aria-label="Elegir recorrido" className={estilos.selector}>
            <a className={estilos.opcion} href="#recorrido-cliente">
              Busco un servicio
            </a>
            <a className={estilos.opcion} href="#recorrido-prestador">
              Ofrezco mis servicios
            </a>
          </nav>
          <p className={estilos.aviso}>
            <strong>Enviar una solicitud no es contratar.</strong> Se contrata cuando uno de los dos
            acepta la última oferta del otro; pedir precio o conversar no compromete a nadie.
          </p>
        </section>

        <Recorrido
          id="recorrido-cliente"
          antetitulo="Como cliente"
          titulo="Del buscador a la calificación"
          pasos={RECORRIDO_DE_CLIENTE}
        />
        <Recorrido
          id="recorrido-prestador"
          antetitulo="Como prestador"
          titulo="De tu perfil a tu primer trabajo"
          pasos={RECORRIDO_DE_PRESTADOR}
        />

        <section className={base.seccion} aria-labelledby="titulo-reglas">
          <div className={base.cabecera}>
            <p className={base.antetitulo}>Para tener claro</p>
            <h2 id="titulo-reglas" className={base.titulo}>
              Tres reglas que dudan todos
            </h2>
          </div>
          <dl className={estilos.reglas}>
            <Regla
              termino="¿Cuándo se habilita el chat?"
              definicion="Al contratar o antes, si uno lo pide y el otro lo autoriza. Solo participan el cliente y el prestador, y solo hay mensajes de texto. Al completarse o cancelarse queda en solo lectura."
            />
            <Regla
              termino="¿Quién ve los contactos?"
              definicion="El cliente, cuando contrata. El prestador puede elegir mostrarlos también en su perfil público. El prestador nunca ve los contactos externos del cliente."
            />
            <Regla
              termino="¿Cuándo se puede calificar?"
              definicion="Después de que el prestador marque la solicitud como completada. Es opcional, una vez por parte y exige cuenta activa."
            />
          </dl>
          <p className={estilos.pie}>
            ¿Te quedó una duda concreta?{' '}
            <Link to={RUTA_CENTRO_DE_AYUDA}>Visita el Centro de ayuda</Link>.
          </p>
        </section>

        <SeccionInvitacion />
      </main>
      <PieDePagina />
    </div>
  );
}

function Recorrido({
  id,
  antetitulo,
  titulo,
  pasos,
}: {
  id: string;
  antetitulo: string;
  titulo: string;
  pasos: readonly PasoDeRecorrido[];
}) {
  const idTitulo = `${id}-titulo`;
  return (
    <section id={id} className={`${base.seccion} ${estilos.recorrido}`} aria-labelledby={idTitulo}>
      <div className={base.cabecera}>
        <p className={base.antetitulo}>{antetitulo}</p>
        <h2 id={idTitulo} className={base.titulo}>
          {titulo}
        </h2>
      </div>
      <ol className={estilos.pasos}>
        {pasos.map((paso) => (
          <li key={paso.titulo} className={estilos.paso}>
            <h3 className={estilos.tituloDePaso}>{paso.titulo}</h3>
            <p className={estilos.quien}>
              <span className={base.soloLectores}>Quién puede hacerlo: </span>
              {paso.quien}
            </p>
            <p className={estilos.texto}>{paso.texto}</p>
            {paso.enlace ? (
              <Link className={estilos.enlace} to={paso.enlace.destino}>
                {paso.enlace.etiqueta}
              </Link>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}

function Regla({ termino, definicion }: { termino: string; definicion: string }) {
  return (
    <div className={estilos.regla}>
      <dt className={estilos.termino}>{termino}</dt>
      <dd className={estilos.definicion}>{definicion}</dd>
    </div>
  );
}
