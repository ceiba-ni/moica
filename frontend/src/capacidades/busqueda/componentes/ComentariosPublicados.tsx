import { useRef, useState } from 'react';
import { Link } from 'react-router';

import { EstrellasCalificacion } from '../../../comun/componentes/ui';
import estilos from '../../../comun/estilos/formulario.module.css';
import secciones from '../../../comun/estilos/secciones.module.css';
import { ConSesionConfirmada, rutaDeInicioSesion, useSesionActual } from '../../auth';
import { FormularioDeReporte } from '../../solicitud';
import { useComentarios, useReporteDeComentario } from '../hooks/useBusquedaPublica';
import type { ComentarioPublico } from '../tipos';
import propios from './comentarios.module.css';

/**
 * Los comentarios que sus autores decidieron publicar sobre un prestador.
 *
 * Al abrirla no enseña la copia que haya quedado de una visita anterior, y si no se puede releer deja
 * de mostrarse: alguno pudo volverse privado y no hay forma de saber cuál. Que falle solo la página
 * siguiente no pone en duda las que ya se leyeron.
 */
export default function ComentariosPublicados({ idPrestador }: { idPrestador: number }) {
  const { comentarios, verMas } = useComentarios(idPrestador);
  const marco = useRef<HTMLDivElement>(null);
  const falloLaLista = comentarios.isError && !comentarios.isFetchNextPageError;

  // Una lista en duda no se ve mientras se lee, solo cuando se leyó. Toda visita empieza en duda.
  const [enDuda, setEnDuda] = useState(true);
  if (falloLaLista && !comentarios.isFetching && !enDuda) {
    setEnDuda(true);
  }
  if (comentarios.isSuccess && !comentarios.isFetching && enDuda) {
    setEnDuda(false);
  }

  const fallo = comentarios.isFetchNextPageError || (enDuda && !comentarios.isFetching);
  const cargando = enDuda && comentarios.isFetching;
  // Si se publica otro entre dos páginas, el último de una se repite en la siguiente.
  const publicados = enDuda
    ? []
    : [
        ...new Map(
          comentarios.data?.pages
            .flatMap((pagina) => pagina.comentarios)
            .map((comentario) => [comentario.referencia, comentario])
        ).values(),
      ];

  function reintentar() {
    // El botón va a desaparecer: sin esto, el foco volvería al principio de la página.
    marco.current?.focus({ preventScroll: true });
    void (enDuda ? comentarios.refetch() : verMas());
  }

  return (
    <div
      ref={marco}
      className={propios.marco}
      role="group"
      aria-label="Comentarios publicados"
      aria-busy={comentarios.isFetching}
      tabIndex={-1}
    >
      {cargando ? (
        <p className={secciones.explicacion} role="status">
          Cargando los comentarios…
        </p>
      ) : null}
      {publicados.length > 0 ? (
        <ul className={propios.lista}>
          {publicados.map((comentario) => (
            <Comentario key={comentario.referencia} comentario={comentario} />
          ))}
        </ul>
      ) : null}
      {fallo ? (
        <p className={`${estilos.aviso} ${estilos.avisoDeError}`} role="alert">
          No pudimos cargar los comentarios.{' '}
          <button className={estilos.enlaceDeTexto} type="button" onClick={reintentar}>
            Reintentar
          </button>
        </p>
      ) : null}
      {comentarios.hasNextPage && !comentarios.isError && !enDuda ? (
        <button
          className={secciones.botonSecundario}
          type="button"
          disabled={comentarios.isFetchingNextPage}
          onClick={() => void verMas()}
        >
          {comentarios.isFetchingNextPage ? 'Cargando…' : 'Ver más comentarios'}
        </button>
      ) : null}
      {!cargando && !fallo ? (
        <p className={propios.nota}>
          {publicados.length === 0 ? 'Todavía no hay comentarios publicados. ' : ''}
          El promedio cuenta todas las calificaciones, también las que no tienen un comentario
          público.
        </p>
      ) : null}
    </div>
  );
}

function Comentario({ comentario }: { comentario: ComentarioPublico }) {
  const sesion = useSesionActual();
  const autor = comentario.nombreAutor ?? 'Cliente anónimo';

  return (
    <li className={propios.comentario}>
      <div className={propios.cabecera}>
        <strong className={propios.autor}>{autor}</strong>
        <EstrellasCalificacion calificacion={comentario.puntuacion} />
      </div>
      <p className={propios.texto}>{comentario.comentario}</p>
      <div className={propios.pie}>
        <span className={propios.mes}>{mesVisible(comentario.mes)}</span>
        {sesion.data === null ? (
          <Link
            className={propios.enlace}
            to={rutaDeInicioSesion()}
            aria-label={`Iniciá sesión para reportar el comentario de ${autor}`}
          >
            Iniciá sesión para reportar
          </Link>
        ) : null}
      </div>
      {sesion.data != null && !sesion.data.sesion.pendienteDeSegundoFactor ? (
        // La clave descarta lo escrito si cambia la cuenta con la pantalla abierta.
        <Reporte
          key={sesion.data.usuario.idUsuario}
          referencia={comentario.referencia}
          autor={autor}
        />
      ) : null}
    </li>
  );
}

function Reporte({ referencia, autor }: { referencia: string; autor: string }) {
  const [abierto, setAbierto] = useState(false);
  const envio = useReporteDeComentario(referencia);

  if (envio.isSuccess) {
    return (
      <ConSesionConfirmada>
        <p className={estilos.aviso} role="status">
          Recibimos tu reporte. Una persona del equipo lo va a revisar; mientras tanto el comentario
          sigue publicado.
        </p>
      </ConSesionConfirmada>
    );
  }

  return (
    <>
      <button
        className={propios.reportar}
        type="button"
        aria-expanded={abierto}
        aria-label={`Reportar el comentario de ${autor}`}
        disabled={envio.isPending}
        onClick={() => setAbierto(!abierto)}
      >
        Reportar
      </button>
      {abierto ? (
        <ConSesionConfirmada>
          <FormularioDeReporte
            envio={envio}
            explicacion="Se abrirá un caso para que una persona del equipo revise este comentario. Quien lo escribió no sabrá quién lo reportó. Reportar no lo quita automáticamente y no se puede deshacer."
            alCancelar={() => setAbierto(false)}
          />
        </ConSesionConfirmada>
      ) : null}
    </>
  );
}

/** «diciembre de 2026». Se arma en UTC para que la zona del navegador no la corra de mes. */
function mesVisible(mes: string): string {
  return new Intl.DateTimeFormat('es-NI', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${mes}-01T00:00:00Z`));
}
