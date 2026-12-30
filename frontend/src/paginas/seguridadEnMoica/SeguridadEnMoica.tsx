import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router';

import { RUTA_SEGURIDAD } from '../../capacidades/auth';
import { RUTA_EXPLORAR } from '../../capacidades/busqueda';
import { RUTA_SOLICITUDES } from '../../capacidades/solicitud';
import { PieDePagina } from '../../comun/componentes/ui';
import { RUTA_CENTRO_DE_AYUDA } from '../../comun/rutas';
import estilos from '../comoFunciona/ComoFunciona.module.css';
import { EncabezadoDeInicio } from '../EncabezadoDeInicio';
import base from '../sobreMoica/SobreMoica.module.css';

/**
 * Página pública «Seguridad en Moica». No es `/seguridad`, que son los ajustes de la cuenta.
 *
 * Cada afirmación describe comportamiento integrado (`DefinicionProducto.md` §4.5, §5.6, §9 y §11;
 * `DecisionesTecnicas.md` §3; D-SEC-01/02, D-VER-01 a 03, D-CON-01 y D-RES-01 a 04). Las reglas están siempre a la
 * vista, sin desplegables, y distinguen lo que Moica aplica de lo que solo se recomienda.
 */
export default function SeguridadEnMoica() {
  // Se llega desde el pie de página: sin esto la página abriría por el final.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className={base.pagina}>
      <EncabezadoDeInicio />
      <main className={base.principal}>
        <section className={base.seccion} aria-labelledby="titulo-seguridad">
          <div className={base.cabecera}>
            <p className={base.antetitulo}>Guía para clientes y prestadores</p>
            <h1 id="titulo-seguridad" className={base.titulo}>
              Seguridad en Moica
            </h1>
            <p className={base.entradilla}>
              Antes de solicitar un servicio o de aceptar una oferta, revisá qué ve la otra persona,
              qué comprueba Moica y qué te toca cuidar.
            </p>
          </div>
          <div className={estilos.aviso}>
            <h2 className={estilos.termino}>¿Quién puede ver mi contacto?</h2>
            <p>
              Cada prestador elige quién ve los medios de contacto de su perfil.{' '}
              <strong>De entrada, solo quien lo contrata;</strong> si quiere, puede mostrarlos en su
              perfil público. El prestador no recibe contactos externos del cliente.
            </p>
          </div>
          <nav aria-label="Temas de seguridad" className={estilos.selector}>
            <a className={estilos.opcion} href="#antes-de-solicitar">
              Antes de solicitar
            </a>
            <a className={estilos.opcion} href="#al-contratar">
              Antes y después de contratar
            </a>
            <a className={estilos.opcion} href="#tus-comentarios">
              Quién lee tus comentarios
            </a>
            <a className={estilos.opcion} href="#si-algo-sale-mal">
              Si algo sale mal
            </a>
            <a className={estilos.opcion} href="#tu-cuenta">
              Proteger tu cuenta
            </a>
          </nav>
        </section>

        <Apartado id="antes-de-solicitar" antetitulo="Elegir" titulo="Antes de solicitar">
          <div className={estilos.reglas}>
            <Regla titulo="La revisión es manual">
              Una persona administradora de Moica revisa los documentos que envía cada prestador.
              Ninguna verificación se aprueba en automático.
            </Regla>
            <Regla titulo="Verificado Básico">
              Se aprobó la documentación oficial de identidad de la persona responsable del perfil.
              Sin esta verificación, el perfil no aparece en la búsqueda ni recibe solicitudes.
            </Regla>
            <Regla titulo="Profesional Verificado">
              Es opcional. Además de la básica, se aprobó documentación profesional, técnica o
              comercial que respalda la actividad declarada.
            </Regla>
          </div>
          <p className={estilos.aviso}>
            <strong>Una insignia no garantiza la calidad del trabajo.</strong> Acredita que se
            revisaron documentos en un momento determinado. Mirá la experiencia, el portafolio y las
            calificaciones; antes de aceptar una oferta leé bien el precio, qué incluye y el
            horario. Moica no cobra ni procesa pagos.
          </p>
        </Apartado>

        <Apartado id="al-contratar" antetitulo="Privacidad" titulo="Antes y después de contratar">
          <div className={estilos.reglas}>
            <Regla titulo="Antes de contratar">
              El prestador lee la necesidad y la ubicación que escribió el cliente, para poder
              ofertar. El chat se abre solo si uno lo pide y el otro lo autoriza: eso no contrata
              nada ni muestra teléfonos o correos.
            </Regla>
            <Regla titulo="Al contratar">
              Contrata quien acepta la última oferta de la otra persona. Queda abierto el chat y el
              cliente ve los contactos vigentes del prestador, incluso los que cambie después. Los
              sigue viendo si la solicitud se completa o se cancela.
            </Regla>
            <Regla titulo="No se intercambian teléfonos">
              Moica no entrega al prestador los contactos externos del cliente. Para escribirle
              tiene el chat.
            </Regla>
          </div>
          <p className={estilos.aviso}>
            <strong>Recomendación.</strong> Si solo querés dar tu teléfono a quien te contrate, no
            lo escribás en tu presentación, tus servicios ni tu portafolio: guardalo en tus medios
            de contacto y dejá la opción «Solo quien me contrata». Moica no comprueba a dónde llevan
            esos contactos.
          </p>
        </Apartado>

        <Apartado id="tus-comentarios" antetitulo="Reseñas" titulo="Quién lee tus comentarios">
          <div className={estilos.reglas}>
            <Regla titulo="Público con tu nombre">
              Cualquiera lo lee en el perfil del prestador, junto al nombre completo de tu cuenta.
            </Regla>
            <Regla titulo="Público y anónimo">
              Cualquiera lo lee como «Cliente anónimo», sin tu nombre, tu foto ni enlaces a tu
              cuenta. Si alguien lo reporta, la persona del equipo que lo revisa sí ve quién lo
              escribió.
            </Regla>
            <Regla titulo="Privado">
              No se publica y el prestador no lo ve. Si alguien lo reportó cuando era público, el
              equipo que revisa ese reporte lo sigue leyendo; el resto de tus comentarios privados
              no llega a moderación. Así quedan también los que escribiste antes de que existiera
              esta opción, hasta que vos decidas otra cosa.
            </Regla>
          </div>
          <p className={estilos.aviso}>
            <strong>Anónimo no quiere decir imposible de reconocer.</strong> El prestador sabe a
            quién atendió, y junto al comentario se ven tus estrellas y el mes. No escribás fechas,
            direcciones ni detalles que solo conozcás vos. Podés cambiar tu elección cuando querás,
            pero quien ya lo leyó o lo copió lo conserva. Tus estrellas cuentan en el promedio con
            cualquiera de las tres opciones.
          </p>
        </Apartado>

        <Apartado id="si-algo-sale-mal" antetitulo="Reportes" titulo="Si algo sale mal">
          <div className={estilos.reglas}>
            <Regla titulo="Quién puede reportar">
              Cada participante puede reportar a la otra persona una vez por solicitud, en cualquier
              momento: no hace falta haber conversado, recibido una oferta ni contratado.
            </Regla>
            <Regla titulo="Dónde se hace">
              Entrá a{' '}
              <Link className={estilos.enlace} to={RUTA_SOLICITUDES}>
                Mis solicitudes
              </Link>
              , abrí la solicitud y usá «Reportar un problema». Te pide un motivo y una descripción.
            </Regla>
            <Regla titulo="Qué revisa moderación">
              Una persona del equipo revisa tu reporte junto con la solicitud y los mensajes de su
              chat. Reportar no sanciona automáticamente a nadie ni cambia el estado de la
              solicitud, y el reporte no se edita ni se retira.
            </Regla>
            <Regla titulo="Comentarios publicados">
              Con tu sesión iniciada, usá «Reportar» junto al comentario en el perfil del prestador.
              Sigue publicado mientras una persona del equipo lo revisa; si corresponde, lo retira.
              Sus estrellas siguen contando.
            </Regla>
          </div>
        </Apartado>

        <Apartado id="tu-cuenta" antetitulo="Tu acceso" titulo="Proteger tu cuenta">
          <div className={estilos.reglas}>
            <Regla titulo="No compartás tus códigos" tipo="Recomendación para vos">
              ¿Te pidieron un código de inicio de sesión? No lo compartás. Usalo únicamente para
              entrar a tu cuenta. Tampoco compartás tu contraseña.
            </Regla>
            <Regla titulo="Segundo factor" tipo="Protección de Moica, si la activás">
              Además de tu contraseña, al iniciar sesión se te pide un código temporal que genera
              una app autenticadora en tu teléfono. No es una verificación de correo. Es opcional
              para clientes y prestadores.
            </Regla>
            <Regla titulo="Cómo activarlo">
              Con tu sesión iniciada, abrí el menú «Hola» con tu nombre y elegí «Seguridad de la
              cuenta». Conservá la app autenticadora: la vas a necesitar para volver a entrar.
            </Regla>
            <Regla titulo="En equipos compartidos" tipo="Recomendación para vos">
              No marqués «Recordarme» y cerrá sesión al terminar. Usá una contraseña que no repitás
              en otros sitios.
            </Regla>
          </div>
        </Apartado>

        <Apartado id="siguiente-paso" antetitulo="Para continuar" titulo="Siguiente paso">
          <div className={estilos.selector}>
            <Link className={estilos.opcion} to={RUTA_CENTRO_DE_AYUDA}>
              Abrir el Centro de ayuda
            </Link>
            <Link className={estilos.opcion} to={RUTA_SEGURIDAD}>
              Ajustar la seguridad de mi cuenta
            </Link>
            <Link className={estilos.opcion} to={RUTA_EXPLORAR}>
              Explorar servicios
            </Link>
          </div>
          <p className={estilos.pie}>Los ajustes de tu cuenta requieren iniciar sesión.</p>
        </Apartado>
      </main>
      <PieDePagina />
    </div>
  );
}

function Apartado({
  id,
  antetitulo,
  titulo,
  children,
}: {
  id: string;
  antetitulo: string;
  titulo: string;
  children: ReactNode;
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
      {children}
    </section>
  );
}

function Regla({ titulo, tipo, children }: { titulo: string; tipo?: string; children: ReactNode }) {
  return (
    <div className={estilos.regla}>
      <h3 className={estilos.termino}>{titulo}</h3>
      {tipo ? (
        <p className={estilos.definicion}>
          <em>{tipo}</em>
        </p>
      ) : null}
      <p className={estilos.definicion}>{children}</p>
    </div>
  );
}
