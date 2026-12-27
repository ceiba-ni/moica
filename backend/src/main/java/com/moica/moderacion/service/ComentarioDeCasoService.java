package com.moica.moderacion.service;

import com.moica.auth.seguridad.UsuarioAutenticado;
import com.moica.calificacion.service.ComentariosPublicosService;
import com.moica.comun.error.ErrorDeAplicacion;
import com.moica.moderacion.dto.DatosDeExpedienteDeCaso;
import com.moica.moderacion.entity.CasoModeracion;
import com.moica.moderacion.entity.EstadoCasoModeracion;
import com.moica.moderacion.entity.ResultadoCasoModeracion;
import com.moica.moderacion.entity.TipoEventoHistorial;
import com.moica.moderacion.repository.CasoModeracionRepository;
import com.moica.usuario.service.UsuarioService;
import java.time.Clock;
import java.time.OffsetDateTime;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Retirar y volver a mostrar el comentario que originó un caso.
 *
 * <p>Sigue las reglas de {@link MedidasDeCasoService}: decide la persona responsable, se retira
 * desde un caso cerrado como procedente y se restaura en cualquier momento. No toca la cuenta del
 * autor ni el promedio del prestador: las estrellas siguen contando.
 *
 * <p>Se bloquea primero el caso y después el comentario. Reportar bloquea solo el comentario y crea
 * un caso nuevo, así que no hay un orden inverso con el que cruzarse.
 */
@Service
public class ComentarioDeCasoService {

  private final CasoModeracionRepository casos;
  private final ComentariosPublicosService comentarios;
  private final RevisionDeCasosService expedientes;
  private final ImparcialidadEnCasos imparcialidad;
  private final VersionadoDeCasos versionado;
  private final UsuarioService usuarios;
  private final Clock reloj;

  public ComentarioDeCasoService(
      CasoModeracionRepository casos,
      ComentariosPublicosService comentarios,
      RevisionDeCasosService expedientes,
      ImparcialidadEnCasos imparcialidad,
      VersionadoDeCasos versionado,
      UsuarioService usuarios,
      Clock reloj) {
    this.casos = casos;
    this.comentarios = comentarios;
    this.expedientes = expedientes;
    this.imparcialidad = imparcialidad;
    this.versionado = versionado;
    this.usuarios = usuarios;
    this.reloj = reloj;
  }

  /**
   * Deja de mostrar el comentario reportado.
   *
   * @throws ErrorDeAplicacion 404 si el caso no existe; 403 {@code CASO_DE_OTRO_ADMINISTRADOR}; 409
   *     {@code CASO_SIN_RESPONSABLE}, {@code CASO_SIN_COMENTARIO}, {@code RETIRO_NO_APLICABLE} o
   *     {@code COMENTARIO_YA_RETIRADO}
   */
  @Transactional
  public DatosDeExpedienteDeCaso retirar(UsuarioAutenticado sujeto, Long idCaso, String motivo) {
    CasoModeracion caso = bloquearParaDecidir(sujeto, idCaso);
    if (caso.getEstadoActual() != EstadoCasoModeracion.CERRADO
        || caso.getResultadoActual() != ResultadoCasoModeracion.PROCEDENTE) {
      throw new ErrorDeAplicacion(
          HttpStatus.CONFLICT,
          "RETIRO_NO_APLICABLE",
          "Solo se retira un comentario desde un caso cerrado como procedente. El caso está en"
              + " estado "
              + caso.getEstadoActual()
              + ".");
    }
    comentarios.retirar(caso.getIdCalificacionUsuario(), idCaso);
    return versionar(
        caso,
        sujeto,
        TipoEventoHistorial.COMENTARIO_RETIRADO,
        "Se retiró el comentario del perfil público. " + motivo);
  }

  /**
   * Levanta el retiro que decidió este caso. El comentario vuelve a verse solo si su autor lo
   * mantiene publicado.
   *
   * @throws ErrorDeAplicacion los mismos que al retirar, con {@code COMENTARIO_NO_RETIRADO} si este
   *     caso no lo tenía retirado
   */
  @Transactional
  public DatosDeExpedienteDeCaso restaurar(UsuarioAutenticado sujeto, Long idCaso, String motivo) {
    CasoModeracion caso = bloquearParaDecidir(sujeto, idCaso);
    comentarios.restaurar(caso.getIdCalificacionUsuario(), idCaso);
    return versionar(
        caso,
        sujeto,
        TipoEventoHistorial.COMENTARIO_RESTAURADO,
        "Se levantó el retiro del comentario. " + motivo);
  }

  private CasoModeracion bloquearParaDecidir(UsuarioAutenticado sujeto, Long idCaso) {
    GuardiasDeCaso.exigirPermisoAdministrativo(sujeto);
    CasoModeracion caso = casos.bloquearPorId(idCaso).orElseThrow(GuardiasDeCaso::casoNoEncontrado);
    imparcialidad.exigirQuePuedaDecidir(caso, sujeto);
    if (caso.getIdCalificacionUsuario() == null) {
      throw new ErrorDeAplicacion(
          HttpStatus.CONFLICT,
          "CASO_SIN_COMENTARIO",
          "Este caso no nació del reporte de un comentario.");
    }
    return caso;
  }

  private DatosDeExpedienteDeCaso versionar(
      CasoModeracion caso, UsuarioAutenticado sujeto, TipoEventoHistorial evento, String detalle) {
    versionado.versionar(
        caso,
        sujeto.idUsuario(),
        evento,
        usuarios.obtener(caso.getIdReportado()).estadoCuenta(),
        detalle,
        OffsetDateTime.now(reloj));
    return expedientes.consultarExpediente(sujeto, caso.getIdCasoModeracion());
  }
}
