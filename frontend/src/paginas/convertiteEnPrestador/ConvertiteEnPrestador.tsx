import { useEffect } from 'react';

import { RUTA_REGISTRO, useSesionActual } from '../../capacidades/auth';
import { RUTA_EXPLORAR } from '../../capacidades/busqueda';
import { RUTA_PRESTADOR } from '../../capacidades/prestador';
import { Boton, PieDePagina } from '../../comun/componentes/ui';
import { EncabezadoDeInicio } from '../EncabezadoDeInicio';
import cierre from '../sobreMoica/SeccionInvitacion.module.css';
import base from '../sobreMoica/SobreMoica.module.css';
import estilos from './ConvertiteEnPrestador.module.css';

const PASOS = [
  {
    titulo: 'Creá tu perfil',
    hacés:
      'Elegí un nombre público (el tuyo, el profesional o el de tu negocio), tu tipo de prestador —independiente, emprendimiento o pyme— y tu municipio principal. Después sumás tu presentación, tu cobertura, tus contactos y tu portafolio.',
    revisa:
      'Nada todavía. Tu perfil queda privado: nadie lo ve hasta que tu identidad esté verificada.',
    siguiente: 'Preparar tu primer servicio.',
  },
  {
    titulo: 'Preparate el servicio',
    hacés:
      'Cargá el nombre, la categoría, la descripción y cómo cobrás: precio fijo, desde un mínimo o a convenir. Podés preparar varios.',
    revisa: 'Nada. El servicio queda guardado como inactivo, aunque tu perfil ya esté verificado.',
    siguiente: 'Pedir la verificación básica, si todavía no la tenés.',
  },
  {
    titulo: 'Activalo',
    hacés: 'Activá el servicio desde «Mis servicios». Podés desactivarlo cuando quieras.',
    revisa:
      'Que tu perfil tenga la verificación básica y esté marcado como disponible. Si falta una de las dos cosas, Moica no deja activarlo.',
    siguiente:
      'Con el servicio activo aparece en el catálogo y podés recibir solicitudes. A cada una le respondés con tu oferta o la rechazás.',
  },
] as const;

const NIVELES = [
  {
    id: 'sin-verificar',
    titulo: 'Perfil nuevo',
    revisa: 'Nada. Todo perfil empieza sin verificar.',
    permite:
      'Preparar tu perfil, tu portafolio y tus servicios. No aparecés en el catálogo, no podés activar servicios ni recibir solicitudes.',
    siguiente:
      'Presentar tu expediente en la sección de verificación de tu perfil: tu documento oficial de identidad.',
  },
  {
    id: 'basica',
    titulo: 'Verificación básica',
    revisa:
      'Una persona del equipo revisa a mano tu documento oficial de identidad. Moica no aprueba nada de forma automática.',
    permite:
      'Hacer público tu perfil, activar servicios y recibir solicitudes. Mostrás la insignia «Verificado Básico».',
    siguiente:
      'Si la aprueban, activá tu servicio. Si no, vas a ver el motivo y podés presentar de nuevo con los documentos corregidos.',
  },
  {
    id: 'profesional',
    titulo: 'Verificación profesional',
    revisa:
      'Necesitás la básica vigente. Se revisa documentación adicional que respalde tu actividad: certificaciones, constancias de experiencia o el registro de tu negocio.',
    permite:
      'Sumar la insignia «Profesional Verificado». Es opcional: no hace falta para publicar. Tampoco garantiza la calidad del trabajo; eso lo muestran tu portafolio y tus calificaciones.',
    siguiente:
      'Pedila cuando ya tengas la básica. Si la rechazan, conservás la básica y todo lo que permite.',
  },
] as const;

/**
 * Página institucional «Convertite en prestador».
 *
 * Explica el camino de la cuenta al perfil y de ahí a una oferta visible, y qué revisa Moica en
 * cada nivel de verificación. Todo lo que afirma sale de las reglas del producto: la básica abre
 * la publicación, la profesional es opcional y no sustituye a la básica.
 *
 * La acción principal depende de la sesión: sin sesión lleva al registro; con sesión, a la
 * pantalla donde se crea o se administra el perfil, que es la misma.
 */
export default function ConvertiteEnPrestador() {
  const sesion = useSesionActual();
  const haySesion = Boolean(sesion.data);
  const accion = haySesion
    ? { texto: 'Ir a mi perfil de prestador', destino: RUTA_PRESTADOR }
    : { texto: 'Creá tu cuenta', destino: RUTA_REGISTRO };

  // Se llega desde el pie de página: sin esto la página abriría por el final.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className={base.pagina}>
      <EncabezadoDeInicio />
      <main className={base.principal}>
        <section className={base.seccion} aria-labelledby="titulo-convertite">
          <div className={base.cabecera}>
            <p className={base.antetitulo}>Para independientes, emprendimientos y pymes</p>
            <h1 id="titulo-convertite" className={base.titulo}>
              Convertite en prestador
            </h1>
            <p className={base.entradilla}>
              Con tu cuenta armás tu perfil, preparás tus servicios y los activás cuando tu
              identidad esté verificada. No necesitás otra cuenta.
            </p>
          </div>
          <div className={estilos.accionPrincipal}>
            <Boton to={accion.destino} forma="pildora">
              {accion.texto}
            </Boton>
          </div>
        </section>

        <section className={base.seccion} aria-labelledby="titulo-pasos">
          <div className={base.cabecera}>
            <p className={base.antetitulo}>Tres pasos</p>
            <h2 id="titulo-pasos" className={base.titulo}>
              De tu cuenta a una oferta visible
            </h2>
          </div>
          <ol className={estilos.lista}>
            {PASOS.map((paso) => (
              <li key={paso.titulo} className={`${estilos.tarjeta} ${base.revelar}`}>
                <h3 className={estilos.titulo}>{paso.titulo}</h3>
                <Detalle hacés={paso.hacés} revisa={paso.revisa} siguiente={paso.siguiente} />
              </li>
            ))}
          </ol>
        </section>

        <section className={base.seccion} aria-labelledby="titulo-niveles">
          <div className={base.cabecera}>
            <p className={base.antetitulo}>Verificación</p>
            <h2 id="titulo-niveles" className={base.titulo}>
              Qué se revisa en cada nivel
            </h2>
            <p className={base.entradilla}>
              Las insignias indican que Moica revisó documentos en un momento determinado. No
              garantizan la calidad del trabajo futuro.
            </p>
          </div>
          <ul className={estilos.lista}>
            {NIVELES.map((nivel) => (
              <li key={nivel.id} className={`${estilos.tarjeta} ${base.revelar}`}>
                <h3 className={estilos.titulo}>{nivel.titulo}</h3>
                <Detalle
                  revisa={nivel.revisa}
                  permite={nivel.permite}
                  siguiente={nivel.siguiente}
                />
              </li>
            ))}
          </ul>
        </section>

        <section className={base.seccion} aria-labelledby="titulo-cierre-prestador">
          <div className={`${cierre.panel} ${base.revelar}`}>
            <h2 id="titulo-cierre-prestador" className={cierre.titulo}>
              Armá tu perfil
            </h2>
            <p className={cierre.texto}>
              Podés preparar todo desde el primer día. La verificación solo hace falta para salir al
              público.
            </p>
            <div className={cierre.acciones}>
              <Boton to={accion.destino} forma="pildora" className={cierre.accion}>
                {accion.texto}
              </Boton>
              <Boton
                to={RUTA_EXPLORAR}
                variante="secundario"
                forma="pildora"
                className={cierre.accion}
              >
                Buscá un servicio
              </Boton>
            </div>
          </div>
        </section>
      </main>
      <PieDePagina />
    </div>
  );
}

function Detalle({
  hacés,
  revisa,
  permite,
  siguiente,
}: {
  hacés?: string;
  revisa: string;
  permite?: string;
  siguiente: string;
}) {
  return (
    <dl className={estilos.detalle}>
      {hacés !== undefined && <Fila termino="Qué hacés" texto={hacés} />}
      <Fila termino="Qué se revisa" texto={revisa} />
      {permite !== undefined && <Fila termino="Qué permite" texto={permite} />}
      <Fila termino="Siguiente paso" texto={siguiente} />
    </dl>
  );
}

function Fila({ termino, texto }: { termino: string; texto: string }) {
  return (
    <div className={estilos.fila}>
      <dt className={estilos.termino}>{termino}</dt>
      <dd className={estilos.texto}>{texto}</dd>
    </div>
  );
}
