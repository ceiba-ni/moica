import { useState } from 'react';
import { Link } from 'react-router';

import { EstrellasCalificacion } from '../../../comun/componentes/ui';
import estilos from '../../../comun/estilos/formulario.module.css';
import secciones from '../../../comun/estilos/secciones.module.css';
import { rutaDeInicioSesion, useSesionActual } from '../../auth';
import { FormularioDeReporte } from '../../solicitud';
import { useComentarios, useReporteDeComentario } from '../hooks/useBusquedaPublica';
import type { ComentarioPublico } from '../tipos';
import propios from './comentarios.module.css';

/** Los comentarios que sus autores decidieron publicar sobre un prestador. */
export default function ComentariosPublicados({ idPrestador }: { idPrestador: number }) {
  const comentarios = useComentarios(idPrestador);

  if (comentarios.isPending) {
    return (
      <p className={secciones.explicacion} role="status">
        Cargando los comentarios…
      </p>
    );
  }

  const publicados = comentarios.data?.pages.flatMap((pagina) => pagina.comentarios) ?? [];

  return (
    <>
      {publicados.length > 0 ? (
        <ul className={propios.lista}>
          {publicados.map((comentario) => (
            <Comentario key={comentario.referencia} comentario={comentario} />
          ))}
        </ul>
      ) : null}
      {comentarios.isError ? (
        <p className={`${estilos.aviso} ${estilos.avisoDeError}`} role="alert">
          No pudimos cargar los comentarios.{' '}
          <button
            className={estilos.enlaceDeTexto}
            type="button"
            onClick={() =>
              void (publicados.length > 0 ? comentarios.fetchNextPage() : comentarios.refetch())
            }
          >
            Reintentar
          </button>
        </p>
      ) : null}
      {comentarios.hasNextPage && !comentarios.isError ? (
        <button
          className={secciones.botonSecundario}
          type="button"
          disabled={comentarios.isFetchingNextPage}
          onClick={() => void comentarios.fetchNextPage()}
        >
          {comentarios.isFetchingNextPage ? 'Cargando…' : 'Ver más comentarios'}
        </button>
      ) : null}
      {!comentarios.isError ? (
        <p className={propios.nota}>
          {publicados.length === 0 ? 'Todavía no hay comentarios publicados. ' : ''}
          El promedio cuenta todas las calificaciones, también las que no tienen un comentario
          público.
        </p>
      ) : null}
    </>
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
      <p className={estilos.aviso} role="status">
        Recibimos tu reporte. Una persona del equipo lo va a revisar; mientras tanto el comentario
        sigue publicado.
      </p>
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
        <FormularioDeReporte
          envio={envio}
          explicacion="Se abrirá un caso para que una persona del equipo revise este comentario. Quien lo escribió no sabrá quién lo reportó. Reportar no lo quita automáticamente y no se puede deshacer."
          alCancelar={() => setAbierto(false)}
        />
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
