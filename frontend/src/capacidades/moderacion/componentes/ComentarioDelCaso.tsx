import { useState } from 'react';

import { EstrellasCalificacion } from '../../../comun/componentes/ui';
import estilos from '../../../comun/estilos/formulario.module.css';
import secciones from '../../../comun/estilos/secciones.module.css';
import propiosDelCaso from '../paginas/casos.module.css';
import { nombreDeVisibilidad } from '../etiquetas';
import { useDecisionSobreComentario } from '../hooks/useRevisionDeCasos';
import type { ComentarioReportado, ExpedienteDeCaso } from '../tipos';
import propios from './acciones.module.css';
import AvisoDeAccion from './AvisoDeAccion';

/**
 * El comentario que originó el caso y la decisión de seguir mostrándolo o no.
 *
 * Ocupa el lugar de la solicitud, las evidencias y los mensajes: para decidir sobre algo que ya lee
 * cualquiera no hace falta abrir el trato privado del que salió.
 */
export default function ComentarioDelCaso({
  expediente,
  comentario,
}: {
  expediente: ExpedienteDeCaso;
  comentario: ComentarioReportado;
}) {
  const { caso, puedeResolver } = expediente;
  const decision = useDecisionSobreComentario(caso.idCasoModeracion);
  const loRetiroEsteCaso = comentario.idCasoRetiro === caso.idCasoModeracion;
  const puedeRetirar =
    puedeResolver &&
    comentario.idCasoRetiro === null &&
    caso.estadoActual === 'CERRADO' &&
    caso.resultadoActual === 'PROCEDENTE';

  return (
    <section className={secciones.seccion} aria-labelledby="comentario">
      <h2 className={secciones.tituloDeSeccion} id="comentario">
        Comentario reportado
      </h2>
      <dl className={propiosDelCaso.ficha}>
        <div>
          <dt className={propiosDelCaso.etiqueta}>Lo escribió</dt>
          <dd className={propiosDelCaso.valor}>{caso.nombreReportado}</dd>
        </div>
        <div>
          <dt className={propiosDelCaso.etiqueta}>Sobre</dt>
          <dd className={propiosDelCaso.valor}>{comentario.nombrePrestador}</dd>
        </div>
        <div>
          <dt className={propiosDelCaso.etiqueta}>Privacidad que eligió</dt>
          <dd className={propiosDelCaso.valor}>{nombreDeVisibilidad(comentario.visibilidad)}</dd>
        </div>
      </dl>
      <EstrellasCalificacion calificacion={comentario.puntuacion} />
      <p className={propiosDelCaso.textoLargo}>{comentario.comentario}</p>
      {comentario.visibilidad === 'PUBLICO_ANONIMO' ? (
        <p className={estilos.aviso}>
          Se publicó sin nombre. No le digas a nadie quién lo escribió, tampoco al prestador ni a
          quien lo reportó.
        </p>
      ) : null}

      <p className={secciones.explicacion} role="status">
        {comentario.idCasoRetiro === null
          ? comentario.visibilidad === 'PRIVADO'
            ? 'Su autor ya lo hizo privado: fuera de los casos que lo revisan, nadie más lo lee.'
            : 'Está publicado en el perfil del prestador.'
          : loRetiroEsteCaso
            ? 'Este caso lo retiró del perfil público.'
            : `Lo retiró el caso ${comentario.idCasoRetiro}.`}
      </p>

      {puedeRetirar || (puedeResolver && loRetiroEsteCaso) ? (
        <Decision
          // Cambia de acción al confirmarse: el motivo anterior no debe servir para la contraria.
          key={String(loRetiroEsteCaso)}
          accion={loRetiroEsteCaso ? 'restauracion' : 'retiro'}
          decision={decision}
        />
      ) : comentario.idCasoRetiro === null ? (
        <p className={secciones.explicacion}>
          Un comentario solo se retira desde un caso cerrado como procedente, y solo por quien lo
          tiene asignado.
        </p>
      ) : null}
      <AvisoDeAccion error={decision.error} />
    </section>
  );
}

function Decision({
  accion,
  decision,
}: {
  accion: 'retiro' | 'restauracion';
  decision: ReturnType<typeof useDecisionSobreComentario>;
}) {
  const [motivo, setMotivo] = useState('');
  const vacio = motivo.trim() === '';
  const retira = accion === 'retiro';

  return (
    <form
      className={propios.formularioDeCierre}
      onSubmit={(evento) => {
        evento.preventDefault();
        if (!vacio && !decision.isPending) {
          decision.mutate({ accion, motivo: motivo.trim() });
        }
      }}
    >
      <label className={estilos.etiqueta} htmlFor="motivo-comentario">
        {retira ? 'Motivo para retirar el comentario' : 'Motivo para volver a mostrarlo'}
      </label>
      <textarea
        className={estilos.campo}
        id="motivo-comentario"
        rows={3}
        maxLength={2000}
        value={motivo}
        onChange={(evento) => setMotivo(evento.target.value)}
        aria-describedby="ayuda-comentario"
      />
      <p className={secciones.explicacion} id="ayuda-comentario">
        {retira
          ? 'Deja de verse en el perfil. Las estrellas siguen contando y la cuenta de su autor no cambia.'
          : 'Vuelve a verse solo si su autor lo mantiene publicado.'}
      </p>
      <button
        className={secciones.botonSecundario}
        type="submit"
        disabled={vacio || decision.isPending}
      >
        {decision.isPending
          ? 'Guardando…'
          : retira
            ? 'Retirar el comentario'
            : 'Volver a mostrar el comentario'}
      </button>
    </form>
  );
}
