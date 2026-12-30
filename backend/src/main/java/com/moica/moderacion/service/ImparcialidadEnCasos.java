package com.moica.moderacion.service;

import com.moica.auth.seguridad.UsuarioAutenticado;
import com.moica.calificacion.service.ComentariosPublicosService;
import com.moica.comun.error.ErrorDeAplicacion;
import com.moica.moderacion.entity.CasoModeracion;
import com.moica.moderacion.repository.CasoModeracionRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/**
 * Quién no puede ver ni decidir un caso nacido de un comentario, aunque administre.
 *
 * <p>El expediente dice quién escribió un comentario anónimo. Lo sabría por ahí quien lo recibió, y
 * también cualquiera que lo haya reportado: por eso se mira el <b>comentario</b> y no solo quién
 * abrió ese caso. Si dos personas reportan lo mismo, los dos expedientes nombran a la misma autora.
 *
 * <p>Se vuelve a preguntar en cada acción y no solo al asignar: quien ya lleva un caso puede
 * reportar el comentario después.
 */
@Component
class ImparcialidadEnCasos {

  private final CasoModeracionRepository casos;
  private final ComentariosPublicosService comentarios;

  ImparcialidadEnCasos(CasoModeracionRepository casos, ComentariosPublicosService comentarios) {
    this.casos = casos;
    this.comentarios = comentarios;
  }

  /** Si el caso es sobre un comentario y esa cuenta lo escribió, lo recibió o lo reportó. */
  boolean involucraA(CasoModeracion caso, Long idUsuario) {
    Long idComentario = caso.getIdCalificacionUsuario();
    return idComentario != null
        && (casos.existsByIdCalificacionUsuarioAndIdReportante(idComentario, idUsuario)
            || comentarios.involucraA(idComentario, idUsuario));
  }

  void exigirQueNoLeInvolucre(CasoModeracion caso, UsuarioAutenticado sujeto) {
    if (involucraA(caso, sujeto.idUsuario())) {
      throw new ErrorDeAplicacion(
          HttpStatus.FORBIDDEN,
          "CASO_PROPIO",
          "Eres parte de este caso, así que lo tiene que llevar otra persona administradora.");
    }
  }

  /**
   * Exige que quien decide sea quien tiene el caso asignado y no sea parte de él.
   *
   * <p>Asignar y reasignar las puede hacer cualquier administrador, porque repartir trabajo es
   * coordinación. Decidir no: una resolución, una medida o una apelación las firma quien estudió el
   * expediente, igual que aprobar una verificación exige haberla tomado.
   */
  void exigirQuePuedaDecidir(CasoModeracion caso, UsuarioAutenticado sujeto) {
    exigirQueNoLeInvolucre(caso, sujeto);
    if (caso.getIdAdministradorResponsable() == null) {
      throw new ErrorDeAplicacion(
          HttpStatus.CONFLICT,
          "CASO_SIN_RESPONSABLE",
          "Asigna primero una persona responsable del caso.");
    }
    if (!sujeto.idUsuario().equals(caso.getIdAdministradorResponsable())) {
      throw new ErrorDeAplicacion(
          HttpStatus.FORBIDDEN,
          "CASO_DE_OTRO_ADMINISTRADOR",
          "Este caso lo lleva otra persona administradora. Solo quien lo tiene asignado decide"
              + " sobre él.");
    }
  }

  /** Si quien lo lleva dejó de poder decidir y hace falta pasárselo a otra persona. */
  boolean necesitaOtroResponsable(CasoModeracion caso) {
    return caso.getIdAdministradorResponsable() != null
        && involucraA(caso, caso.getIdAdministradorResponsable());
  }
}
