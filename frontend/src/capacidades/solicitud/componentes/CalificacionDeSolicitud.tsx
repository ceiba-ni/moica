import { useId, useState, type FormEvent } from 'react';
import { Link } from 'react-router';

import { ConSesionConfirmada, useSesionActual } from '../../auth';
import { ErrorDeApi } from '../../../comun/api';
import { IconoEstrella } from '../../../comun/componentes/ui';
import { RUTA_CENTRO_DE_AYUDA } from '../../../comun/rutas';
import { claseDeEntrada } from '../../../comun/estilos/estilosDeFormulario';
import estilos from '../../../comun/estilos/formulario.module.css';
import secciones from '../../../comun/estilos/secciones.module.css';
import {
  useCalificacion,
  useCambioDePrivacidad,
  useEnvioDeCalificacion,
} from '../hooks/useCalificacion';
import {
  NOMBRE_DE_PRIVACIDAD,
  admiteCalificacion,
  cuentaEstaActiva,
  fechaVisible,
  nombreDelRol,
} from '../presentacion';
import type {
  DatosDeCalificacion,
  DatosDeSolicitudServicio,
  RolCalificado,
  VisibilidadComentario,
} from '../tipos';
import propios from './calificacion.module.css';
import EleccionDePrivacidad from './EleccionDePrivacidad';

/** Tope de la aplicación, el mismo que valida `CalificacionAEmitir` en el backend. */
const MAXIMO_CARACTERES = 2000;

const PUNTUACIONES = [1, 2, 3, 4, 5] as const;

/**
 * La calificación de una solicitud completada, dentro de su detalle.
 *
 * No se pinta antes de `COMPLETADA`: hasta entonces no hay nada que calificar. Después, muestra el
 * formulario, o el resumen inmutable si esta persona ya calificó, o la explicación de por qué la
 * acción no está disponible. Ocultar el formulario no autoriza nada: el backend vuelve a decidir
 * quién puede calificar en cada petición.
 *
 * Calificar es opcional y no hacerlo no penaliza; el texto lo dice sin rodeos para que nadie
 * suponga que dejarlo en blanco tiene consecuencias.
 */
export default function CalificacionDeSolicitud({
  solicitud,
}: {
  solicitud: DatosDeSolicitudServicio;
}) {
  const sesion = useSesionActual();
  const cuentaActiva = cuentaEstaActiva(sesion.data?.usuario.estadoCuenta);
  const completada = admiteCalificacion(solicitud);
  const estado = useCalificacion(solicitud.idSolicitudServicio, completada);

  if (!completada) {
    return null;
  }

  return (
    <section className={secciones.seccion} aria-labelledby="titulo-calificacion">
      <h2 className={secciones.tituloDeSeccion} id="titulo-calificacion">
        Calificación
      </h2>

      <ConSesionConfirmada>
        {estado.isPending ? (
          <p className={secciones.estado} role="status">
            Cargando la calificación…
          </p>
        ) : null}

        {estado.isError ? (
          <p className={`${estilos.aviso} ${estilos.avisoDeError}`} role="alert">
            {estado.error instanceof ErrorDeApi
              ? estado.error.message
              : 'No pudimos cargar la calificación.'}{' '}
            <button
              className={estilos.enlaceDeTexto}
              type="button"
              onClick={() => void estado.refetch()}
            >
              Reintentar
            </button>
          </p>
        ) : null}

        {estado.data !== undefined && !estado.isError ? (
          <Contenido
            idSolicitud={solicitud.idSolicitudServicio}
            nombreCalificado={estado.data.nombreCalificado}
            rolCalificado={estado.data.rolCalificado}
            puedeCalificar={estado.data.puedeCalificar}
            cuentaActiva={cuentaActiva}
            emitida={estado.data.calificacionEmitida}
          />
        ) : null}
      </ConSesionConfirmada>
    </section>
  );
}

function Contenido({
  idSolicitud,
  nombreCalificado,
  rolCalificado,
  puedeCalificar,
  cuentaActiva,
  emitida,
}: {
  idSolicitud: number;
  nombreCalificado: string;
  rolCalificado: RolCalificado;
  puedeCalificar: boolean;
  cuentaActiva: boolean;
  emitida: DatosDeCalificacion | null;
}) {
  if (emitida !== null) {
    return (
      <Resumen emitida={emitida} nombreCalificado={nombreCalificado} cuentaActiva={cuentaActiva} />
    );
  }

  if (!cuentaActiva) {
    return (
      <p className={secciones.explicacion} role="status">
        Tu cuenta está restringida: por ahora no puedes calificar. Cuando vuelva a estar activa
        podrás hacerlo.
      </p>
    );
  }

  if (!puedeCalificar) {
    return (
      <p className={secciones.explicacion} role="status">
        Esta solicitud ya no admite tu calificación.
      </p>
    );
  }

  return (
    <Formulario
      idSolicitud={idSolicitud}
      nombreCalificado={nombreCalificado}
      rolCalificado={rolCalificado}
    />
  );
}

/** Lo que esta persona calificó. No se edita ni se borra; solo cambia quién lee el comentario. */
function Resumen({
  emitida,
  nombreCalificado,
  cuentaActiva,
}: {
  emitida: DatosDeCalificacion;
  nombreCalificado: string;
  cuentaActiva: boolean;
}) {
  return (
    <div className={propios.resumen}>
      <p className={secciones.explicacion}>
        {`Calificaste a ${nombreCalificado} como ${nombreDelRol(emitida.rolCalificado)}.`}
      </p>
      <p
        className={propios.puntuacionEmitida}
        role="img"
        aria-label={etiquetaDePuntuacion(emitida.puntuacion)}
      >
        {PUNTUACIONES.map((valor) => (
          <IconoEstrella
            key={valor}
            className={valor <= emitida.puntuacion ? propios.estrellaLlena : propios.estrellaVacia}
            aria-hidden="true"
          />
        ))}
      </p>
      {emitida.comentario !== null ? (
        <p className={propios.comentarioEmitido}>{emitida.comentario}</p>
      ) : (
        <p className={secciones.explicacion}>Sin comentario.</p>
      )}
      <p className={secciones.metadatoDelElemento}>{fechaVisible(emitida.fechaCreacion)}</p>
      <p className={secciones.explicacion}>Las calificaciones no se editan ni se borran.</p>
      {emitida.comentario !== null && emitida.rolCalificado === 'PRESTADOR' ? (
        <PrivacidadDelComentario
          emitida={emitida}
          nombrePrestador={nombreCalificado}
          cuentaActiva={cuentaActiva}
        />
      ) : null}
    </div>
  );
}

/** Quién lee hoy el comentario y cómo cambiarlo. */
function PrivacidadDelComentario({
  emitida,
  nombrePrestador,
  cuentaActiva,
}: {
  emitida: DatosDeCalificacion;
  nombrePrestador: string;
  cuentaActiva: boolean;
}) {
  const cambio = useCambioDePrivacidad(emitida.idSolicitudServicio);
  // Sin elección nueva se muestra la vigente, también cuando la cambió otra pantalla.
  const [elegida, setElegida] = useState<VisibilidadComentario | null>(null);
  const actual = elegida ?? emitida.visibilidad;

  function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (actual === emitida.visibilidad || cambio.isPending) {
      return;
    }
    cambio.mutate(
      { visibilidad: actual, revision: emitida.revisionVisibilidad },
      { onSuccess: () => setElegida(null) }
    );
  }

  return (
    <div className={propios.bloqueDePrivacidad}>
      <p className={secciones.explicacion} role="status">
        Privacidad del comentario: <strong>{NOMBRE_DE_PRIVACIDAD[emitida.visibilidad]}</strong>.
      </p>
      {emitida.retiradoPorModeracion ? (
        <p className={estilos.aviso}>
          Moica retiró este comentario del perfil público después de revisarlo, así que no se
          muestra aunque lo publiques. Tus estrellas siguen contando. Si no estás de acuerdo,
          escríbenos desde el <Link to={RUTA_CENTRO_DE_AYUDA}>Centro de ayuda</Link>.
        </p>
      ) : null}
      {/* El desplegable nativo ya se abre con el teclado y conserva el foco. */}
      <details>
        <summary className={propios.cambiarPrivacidad}>Cambiar quién puede leerlo</summary>
        <form className={propios.formulario} onSubmit={guardar}>
          <EleccionDePrivacidad
            nombrePrestador={nombrePrestador}
            elegida={actual}
            deshabilitada={cambio.isPending}
            soloPrivado={!cuentaActiva}
            alElegir={setElegida}
          />
          {emitida.visibilidad !== 'PRIVADO' ? (
            <p className={secciones.explicacion}>
              El cambio vale desde ahora: quien ya lo leyó o lo copió puede reconocerlo por el
              texto, las estrellas o el mes, aunque pase a anónimo o a privado.
            </p>
          ) : null}
          {!cuentaActiva ? (
            <p className={secciones.explicacion}>
              Tu cuenta está restringida: puedes hacerlo privado, pero no publicarlo.
            </p>
          ) : null}
          {cambio.error !== null ? (
            <p className={`${estilos.aviso} ${estilos.avisoDeError}`} role="alert">
              {cambio.error instanceof ErrorDeApi
                ? cambio.error.message
                : 'No pudimos cambiar la privacidad. Vuelve a intentarlo.'}
            </p>
          ) : null}
          <button
            className={secciones.botonSecundario}
            type="submit"
            disabled={cambio.isPending || actual === emitida.visibilidad}
          >
            {cambio.isPending ? 'Guardando…' : 'Guardar privacidad'}
          </button>
        </form>
      </details>
    </div>
  );
}

function Formulario({
  idSolicitud,
  nombreCalificado,
  rolCalificado,
}: {
  idSolicitud: number;
  nombreCalificado: string;
  rolCalificado: RolCalificado;
}) {
  const envio = useEnvioDeCalificacion(idSolicitud);
  const [puntuacion, setPuntuacion] = useState<number | null>(null);
  const [comentario, setComentario] = useState('');
  const [privacidad, setPrivacidad] = useState<VisibilidadComentario | null>(null);
  const [faltaPrivacidad, setFaltaPrivacidad] = useState(false);
  const grupoDeEstrellas = useId();
  const idDelComentario = useId();

  const falloAlEnviar = envio.error;
  const texto = comentario.trim();
  // Sin texto no hay nada que publicar, y lo que se escribe sobre un cliente nunca se publica.
  const eligePrivacidad = texto !== '' && rolCalificado === 'PRESTADOR';

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (puntuacion === null || envio.isPending) {
      return;
    }
    if (eligePrivacidad && privacidad === null) {
      setFaltaPrivacidad(true);
      return;
    }
    // Nada se limpia hasta que el backend confirma: si falla la red, la
    // puntuación y el comentario siguen ahí para reintentar sin rehacerlos.
    envio.mutate({
      puntuacion,
      comentario: texto === '' ? null : texto,
      ...(eligePrivacidad && privacidad !== null ? { visibilidad: privacidad } : {}),
    });
  }

  return (
    <form className={propios.formulario} onSubmit={enviar} noValidate>
      <p className={secciones.explicacion}>
        {`Calificas a ${nombreCalificado} como ${nombreDelRol(rolCalificado)}.`} Calificar es
        opcional: si no lo haces, no pasa nada ni se penaliza a nadie.
      </p>

      {falloAlEnviar !== null ? (
        <p className={`${estilos.aviso} ${estilos.avisoDeError}`} role="alert">
          {falloAlEnviar instanceof ErrorDeApi
            ? falloAlEnviar.message
            : 'No pudimos guardar la calificación. Lo que escribiste sigue aquí.'}
        </p>
      ) : null}

      {/*
        Un grupo de radios nativo: las flechas del teclado recorren las cinco
        opciones sin código propio y cada una tiene su nombre accesible escrito,
        de modo que la puntuación no depende del color ni de la posición.
      */}
      <fieldset className={propios.grupoDeEstrellas}>
        <legend className={estilos.etiqueta}>Puntuación</legend>
        <div className={propios.estrellas}>
          {PUNTUACIONES.map((valor) => (
            <label key={valor} className={propios.opcion}>
              <input
                className={propios.radio}
                type="radio"
                name={grupoDeEstrellas}
                value={valor}
                checked={puntuacion === valor}
                disabled={envio.isPending}
                onChange={() => setPuntuacion(valor)}
              />
              <IconoEstrella
                className={
                  puntuacion !== null && valor <= puntuacion
                    ? propios.estrellaLlena
                    : propios.estrellaVacia
                }
                aria-hidden="true"
              />
              <span className={propios.textoDeOpcion}>{etiquetaDePuntuacion(valor)}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className={estilos.campo}>
        <label className={estilos.etiqueta} htmlFor={idDelComentario}>
          Comentario (opcional)
        </label>
        <textarea
          className={`${claseDeEntrada(false)} ${propios.area}`}
          id={idDelComentario}
          rows={3}
          maxLength={MAXIMO_CARACTERES}
          value={comentario}
          disabled={envio.isPending}
          onChange={(evento) => setComentario(evento.target.value)}
        />
      </div>

      {eligePrivacidad ? (
        <EleccionDePrivacidad
          nombrePrestador={nombreCalificado}
          elegida={privacidad}
          deshabilitada={envio.isPending}
          error={
            faltaPrivacidad && privacidad === null
              ? 'Elige quién puede leer tu comentario antes de guardar.'
              : undefined
          }
          alElegir={setPrivacidad}
        />
      ) : null}
      {rolCalificado === 'CLIENTE' ? (
        <p className={secciones.explicacion}>
          Lo que escribas sobre un cliente siempre es privado: solo lo lees tú.
        </p>
      ) : null}

      <div className={propios.pie}>
        <span className={propios.contador}>
          {texto.length} de {MAXIMO_CARACTERES} caracteres
        </span>
        <button
          className={estilos.boton}
          type="submit"
          disabled={envio.isPending || puntuacion === null}
        >
          {envio.isPending ? 'Guardando…' : 'Guardar calificación'}
        </button>
      </div>
    </form>
  );
}

function etiquetaDePuntuacion(puntuacion: number): string {
  return puntuacion === 1 ? '1 estrella' : `${puntuacion} estrellas`;
}
