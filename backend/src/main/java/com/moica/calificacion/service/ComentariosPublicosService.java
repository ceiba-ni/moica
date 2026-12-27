package com.moica.calificacion.service;

import com.moica.calificacion.dto.ComentarioEnModeracion;
import com.moica.calificacion.dto.ComentarioPublico;
import com.moica.calificacion.dto.PaginaDeComentarios;
import com.moica.calificacion.entity.CalificacionUsuario;
import com.moica.calificacion.repository.CalificacionUsuarioRepository;
import com.moica.comun.error.ErrorDeAplicacion;
import com.moica.prestador.service.PerfilPrestadorService;
import com.moica.servicio.service.DescubrimientoDeServiciosService;
import com.moica.usuario.service.UsuarioService;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Slice;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Los comentarios que sus autores decidieron publicar, y su retiro cuando la moderación lo decide.
 *
 * <p>Un comentario se ve si lo eligió su autor, ningún caso lo retiró y el perfil del prestador es
 * visible. Los que no cumplen algo de eso responden todos el mismo 404: quien pregunta no distingue
 * uno privado de uno que no existe.
 */
@Service
public class ComentariosPublicosService {

  private static final int POR_PAGINA = 10;

  private final CalificacionUsuarioRepository calificaciones;
  private final DescubrimientoDeServiciosService descubrimiento;
  private final PerfilPrestadorService perfiles;
  private final UsuarioService usuarios;

  public ComentariosPublicosService(
      CalificacionUsuarioRepository calificaciones,
      DescubrimientoDeServiciosService descubrimiento,
      PerfilPrestadorService perfiles,
      UsuarioService usuarios) {
    this.calificaciones = calificaciones;
    this.descubrimiento = descubrimiento;
    this.perfiles = perfiles;
    this.usuarios = usuarios;
  }

  /**
   * Una página de comentarios, idéntica para cualquiera que la pida.
   *
   * <p>No recibe la sesión a propósito: decirle a alguien cuál es el suyo permitiría, mirando la
   * misma pantalla, ponerle autor a un anónimo.
   *
   * <p>El permiso del perfil, la página y los nombres salen de <b>una sola instantánea</b>, propia
   * y recién tomada. Con varias, si el perfil se oculta y el comentario se publica a la vez, se
   * entregaría un texto que nadie pudo leer en ningún momento. No se hereda la de quien llama: la
   * suya puede ser de {@code READ COMMITTED}, que mezcla instantes, o de hace rato.
   */
  @Transactional(
      propagation = Propagation.REQUIRES_NEW,
      isolation = Isolation.REPEATABLE_READ,
      readOnly = true)
  public PaginaDeComentarios publicadosSobre(Long idPrestador, int pagina) {
    if (descubrimiento.prestadorVisible(idPrestador).isEmpty()) {
      throw new ErrorDeAplicacion(
          HttpStatus.NOT_FOUND, "RECURSO_NO_ENCONTRADO", "Ese prestador no existe.");
    }
    Slice<CalificacionUsuario> encontrados =
        calificaciones.publicadosSobre(idPrestador, PageRequest.of(pagina, POR_PAGINA));

    return new PaginaDeComentarios(
        encontrados.stream()
            .map(
                calificacion ->
                    ComentarioPublico.de(
                        calificacion,
                        () -> usuarios.obtener(calificacion.getIdCalificador()).nombreCompleto()))
            .toList(),
        encontrados.hasNext());
  }

  /**
   * Bloquea un comentario que ahora mismo puede leer cualquiera, para reportarlo.
   *
   * <p>El bloqueo dura lo que la transacción de quien llama: si el autor lo está haciendo privado a
   * la vez, uno espera al otro y no se abre un caso sobre algo que ya no se ve.
   *
   * @throws ErrorDeAplicacion 404 si no existe, es privado, está retirado o su prestador no es
   *     visible
   */
  @Transactional(propagation = Propagation.MANDATORY)
  public ComentarioEnModeracion bloquearPublicado(UUID referencia) {
    return calificaciones
        .bloquearPorReferencia(referencia)
        .filter(CalificacionUsuario::estaPublicado)
        .flatMap(
            calificacion ->
                descubrimiento
                    .prestadorVisible(calificacion.getIdCalificado())
                    .map(
                        prestador ->
                            ComentarioEnModeracion.de(calificacion, prestador.nombrePublico())))
        .orElseThrow(
            () ->
                new ErrorDeAplicacion(
                    HttpStatus.NOT_FOUND,
                    "COMENTARIO_NO_ENCONTRADO",
                    "Ese comentario ya no está publicado."));
  }

  /**
   * Si esa cuenta escribió el comentario o es el prestador del que habla.
   *
   * <p>No carga la calificación: se pregunta justo antes de bloquearla para decidir sobre ella.
   */
  @Transactional(readOnly = true)
  public boolean involucraA(Long idCalificacionUsuario, Long idUsuario) {
    return calificaciones.involucraA(idCalificacionUsuario, idUsuario);
  }

  /** El comentario de un caso, siga publicado o no. Solo lo llama la moderación. */
  @Transactional(readOnly = true)
  public ComentarioEnModeracion paraModeracion(Long idCalificacionUsuario) {
    CalificacionUsuario calificacion = calificaciones.findById(idCalificacionUsuario).orElseThrow();
    return ComentarioEnModeracion.de(
        calificacion,
        perfiles.resumirPerfil(calificacion.getIdCalificado()).orElseThrow().nombrePublico());
  }

  /**
   * Deja de mostrar el comentario por la decisión de un caso.
   *
   * <p>También vale si el autor ya lo hizo privado: así no puede volver a publicarlo.
   */
  @Transactional(propagation = Propagation.MANDATORY)
  public void retirar(Long idCalificacionUsuario, Long idCaso) {
    CalificacionUsuario calificacion = bloquear(idCalificacionUsuario);
    if (calificacion.getIdCasoRetiro() != null) {
      throw new ErrorDeAplicacion(
          HttpStatus.CONFLICT,
          "COMENTARIO_YA_RETIRADO",
          "Este comentario ya está retirado por el caso " + calificacion.getIdCasoRetiro() + ".");
    }
    calificacion.retirar(idCaso);
  }

  /** Levanta el retiro que decidió ese mismo caso. */
  @Transactional(propagation = Propagation.MANDATORY)
  public void restaurar(Long idCalificacionUsuario, Long idCaso) {
    CalificacionUsuario calificacion = bloquear(idCalificacionUsuario);
    if (!idCaso.equals(calificacion.getIdCasoRetiro())) {
      throw new ErrorDeAplicacion(
          HttpStatus.CONFLICT,
          "COMENTARIO_NO_RETIRADO",
          "Este caso no tiene retirado el comentario.");
    }
    calificacion.restaurar();
  }

  private CalificacionUsuario bloquear(Long idCalificacionUsuario) {
    return calificaciones.bloquearPorId(idCalificacionUsuario).orElseThrow();
  }
}
