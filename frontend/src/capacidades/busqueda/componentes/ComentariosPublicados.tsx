import { useRef, useState } from 'react';
import { Link } from 'react-router';

import { EstrellasCalificacion } from '../../../comun/componentes/ui';
import estilos from '../../../comun/estilos/formulario.module.css';
import secciones from '../../../comun/estilos/secciones.module.css';
import { ConSesionConfirmada, rutaDeInicioSesion, useSesionActual } from '../../auth';
import { useIdUsuario } from '../../auth/hooks/useSesionActual';
import { FormularioDeReporte } from '../../solicitud';
import {
  useComentarios,
  useReporteDeComentario,
  yaNoEstaPublicado,
} from '../hooks/useBusquedaPublica';
import type { ComentarioPublico } from '../tipos';
import propios from './comentarios.module.css';

const YA_NO_ESTA =
  'Este comentario ya no está publicado, así que no se puede reportar. Lo que escribiste sigue aquí por si lo querés copiar.';

/**
 * Los comentarios que sus autores decidieron publicar sobre un prestador.
 *
 * Al abrirla no enseña la copia que haya quedado de una visita anterior, y si no se puede releer deja
 * de mostrarse: alguno pudo volverse privado y no hay forma de saber cuál. Que falle solo la página
 * siguiente no pone en duda las que ya se leyeron.
 *
 * Un reporte a medias sobrevive a su comentario: si la lista no se puede releer, o si vuelve sin él,
 * queda el formulario con lo escrito y sin poder enviarse. Va atado a la referencia, que cambia con la
 * privacidad, y a la cuenta: ni se pasa a otro comentario ni lo hereda otra persona.
 */
export default function ComentariosPublicados({ idPrestador }: { idPrestador: number }) {
  const { comentarios, verMas } = useComentarios(idPrestador);
  const marco = useRef<HTMLDivElement>(null);
  const falloLaLista = comentarios.isError && !comentarios.isFetchNextPageError;

  const cuenta = useIdUsuario();
  const [reportes, setReportes] = useState({ cuenta, referencias: [] as string[] });
  if (reportes.cuenta !== cuenta) {
    setReportes({ cuenta, referencias: [] });
  }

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

  const sinComentario = reportes.referencias.filter(
    (referencia) => !publicados.some((comentario) => comentario.referencia === referencia)
  );
  const porQueNo = enDuda
    ? 'No sabemos si este comentario sigue publicado. Vas a poder enviarlo cuando se vuelva a cargar la lista.'
    : comentarios.hasNextPage
      ? 'Este comentario ya no aparece entre los de esta página. Buscalo con «Ver más comentarios» para enviar el reporte.'
      : YA_NO_ESTA;

  function alAbrir(referencia: string, abierto: boolean) {
    setReportes(({ referencias }) => ({
      cuenta,
      referencias: [
        ...referencias.filter((otra) => otra !== referencia),
        ...(abierto ? [referencia] : []),
      ],
    }));
    if (!abierto && sinComentario.includes(referencia)) {
      marco.current?.focus({ preventScroll: true });
    }
  }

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
      {publicados.length + sinComentario.length > 0 ? (
        <ul className={propios.lista}>
          {[
            ...sinComentario.map((referencia) => ({ referencia, comentario: null })),
            ...publicados.map((comentario) => ({ referencia: comentario.referencia, comentario })),
          ].map(({ referencia, comentario }) => (
            <Comentario
              key={referencia}
              referencia={referencia}
              comentario={comentario}
              porQueNo={porQueNo}
              abierto={reportes.referencias.includes(referencia)}
              alAbrir={(abierto) => alAbrir(referencia, abierto)}
            />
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

interface EstadoDelReporte {
  /** Por qué no se puede enviar un reporte cuyo comentario no está a la vista. */
  porQueNo: string;
  abierto: boolean;
  alAbrir: (abierto: boolean) => void;
}

/** Un comentario y su reporte. Sin `comentario` no se dice nada de él: queda solo lo que escribió quien reporta. */
function Comentario({
  referencia,
  comentario,
  ...reporte
}: EstadoDelReporte & { referencia: string; comentario: ComentarioPublico | null }) {
  const sesion = useSesionActual();
  const autor = comentario?.nombreAutor ?? 'Cliente anónimo';

  return (
    <li className={propios.comentario}>
      {comentario === null ? null : (
        <>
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
        </>
      )}
      {sesion.data != null && !sesion.data.sesion.pendienteDeSegundoFactor ? (
        // La clave descarta lo escrito si cambia la cuenta con la pantalla abierta.
        <Reporte
          key={sesion.data.usuario.idUsuario}
          referencia={referencia}
          autor={comentario === null ? null : autor}
          {...reporte}
        />
      ) : null}
    </li>
  );
}

function Reporte({
  referencia,
  autor,
  porQueNo,
  abierto,
  alAbrir,
}: EstadoDelReporte & { referencia: string; autor: string | null }) {
  const envio = useReporteDeComentario(referencia);
  // Si lo contestó el servidor no hace falta esperar a la lista, ni mandar a buscarlo en ella.
  const rechazado = yaNoEstaPublicado(envio.error);
  const motivo = rechazado ? YA_NO_ESTA : porQueNo;

  if (envio.isSuccess) {
    return autor === null ? null : (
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
      {autor === null ? null : (
        <button
          className={propios.reportar}
          type="button"
          aria-expanded={abierto}
          aria-label={`Reportar el comentario de ${autor}`}
          disabled={envio.isPending}
          onClick={() => alAbrir(!abierto)}
        >
          Reportar
        </button>
      )}
      {abierto ? (
        <ConSesionConfirmada>
          <FormularioDeReporte
            envio={envio}
            explicacion="Se abrirá un caso para que una persona del equipo revise este comentario. Quien lo escribió no sabrá quién lo reportó. Reportar no lo quita automáticamente y no se puede deshacer."
            bloqueo={autor === null ? motivo : undefined}
            bloqueoPorElFallo={rechazado}
            textoDeCancelar={autor === null ? 'Descartar' : 'Volver'}
            alCancelar={() => alAbrir(false)}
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
