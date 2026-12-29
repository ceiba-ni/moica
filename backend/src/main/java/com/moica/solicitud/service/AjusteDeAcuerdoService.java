package com.moica.solicitud.service;

import com.moica.auth.seguridad.UsuarioAutenticado;
import com.moica.comun.error.ErrorDeAplicacion;
import com.moica.servicio.service.ReglasDePrecio;
import com.moica.solicitud.dto.AjusteAProponer;
import com.moica.solicitud.dto.DatosDeSolicitudServicio;
import com.moica.solicitud.entity.AcuerdoServicio;
import com.moica.solicitud.entity.AjusteDeAcuerdo;
import com.moica.solicitud.entity.CondicionesDeServicio;
import com.moica.solicitud.entity.EstadoAjuste;
import com.moica.solicitud.entity.EstadoSolicitud;
import com.moica.solicitud.entity.SolicitudServicio;
import com.moica.solicitud.repository.AcuerdoServicioRepository;
import com.moica.solicitud.repository.AjusteDeAcuerdoRepository;
import com.moica.usuario.service.UsuarioService;
import java.time.OffsetDateTime;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Cambiar lo acordado después de contratar.
 *
 * <p>Cualquiera de los dos propone y solo la otra persona acepta. Mientras tanto, y también si se
 * rechaza o se retira, rige el último acuerdo aceptado. Aceptar agrega exactamente un acuerdo y no
 * toca los anteriores.
 *
 * <p>Todo ocurre con la fila de la solicitud bloqueada, igual que contratar, cancelar y completar:
 * dos acciones simultáneas se ponen en cola y la segunda decide sobre lo que dejó la primera. Como
 * en {@link NegociacionDeSolicitudService}, repetir una acción ya aplicada devuelve lo mismo.
 *
 * <p>No exige verificación básica: perderla no toca lo ya contratado.
 */
@Service
public class AjusteDeAcuerdoService {

  private static final String CUENTA_RESTRINGIDA =
      "Tu cuenta está restringida y por ahora no puede cambiar acuerdos.";

  private final SolicitudServicioService solicitudes;
  private final AcuerdoServicioRepository acuerdos;
  private final AjusteDeAcuerdoRepository ajustes;
  private final UsuarioService usuarios;
  private final PropiedadesDeNegociacion propiedades;

  public AjusteDeAcuerdoService(
      SolicitudServicioService solicitudes,
      AcuerdoServicioRepository acuerdos,
      AjusteDeAcuerdoRepository ajustes,
      UsuarioService usuarios,
      PropiedadesDeNegociacion propiedades) {
    this.solicitudes = solicitudes;
    this.acuerdos = acuerdos;
    this.ajustes = ajustes;
    this.usuarios = usuarios;
    this.propiedades = propiedades;
  }

  /**
   * Propone un cambio, o sustituye el que estaba pendiente por una contraoferta.
   *
   * @throws ErrorDeAplicacion si no hay acuerdo registrado, si lo que la persona tenía delante ya
   *     cambió o si lo propuesto no cambia nada
   */
  @Transactional
  public DatosDeSolicitudServicio proponer(
      UsuarioAutenticado sujeto, Long idSolicitudServicio, AjusteAProponer pedido) {
    exigirCuentaActiva(sujeto);
    if (pedido.precio() != null) {
      ReglasDePrecio.exigirUnidad(
          pedido.precio().unidadPrecio(), pedido.precio().unidadPersonalizada());
      NegociacionDeSolicitudService.exigirCantidadCoherente(
          pedido.precio().unidadPrecio(), pedido.precio().cantidad());
    }
    SolicitudServicio solicitud = contratadaBloqueada(sujeto, idSolicitudServicio);
    AcuerdoServicio vigente = acuerdoVigente(idSolicitudServicio);
    CondicionesDeServicio condiciones = pedido.sobre(vigente.getCondiciones());
    Optional<AjusteDeAcuerdo> anterior = ajustes.findById(idSolicitudServicio);

    if (anterior.filter(ultimo -> yaLoPropuso(ultimo, sujeto, pedido, condiciones)).isPresent()) {
      return solicitudes.detalleDe(solicitud, sujeto.idUsuario());
    }
    if (vigente.getNumero() != pedido.acuerdoVisto()) {
      throw acuerdoDesactualizado();
    }
    int revisionActual = anterior.map(AjusteDeAcuerdo::getRevision).orElse(0);
    if (revisionActual != pedido.revisionVista()) {
      throw ajusteDesactualizado();
    }
    OffsetDateTime instante = NegociacionDeSolicitudService.ahora();
    if (vigente.getCondiciones().dicenLoMismoQue(condiciones)) {
      throw sinDiferencias("Eso ya es lo que está acordado. Cambiá algo.");
    }
    anterior.ifPresent(ultimo -> exigirQueAporte(ultimo, sujeto, condiciones, pedido.motivo()));
    anterior.ifPresent(ultimo -> exigirEspera(ultimo, sujeto, instante));

    AjusteDeAcuerdo ajuste = anterior.orElseGet(() -> new AjusteDeAcuerdo(idSolicitudServicio));
    ajuste.proponer(vigente, sujeto.idUsuario(), condiciones, pedido.motivo(), instante);
    ajustes.save(ajuste);
    return solicitudes.detalleDe(solicitud, sujeto.idUsuario());
  }

  /** La contraparte acepta la última propuesta: agrega un acuerdo y conserva los anteriores. */
  @Transactional
  public DatosDeSolicitudServicio aceptar(
      UsuarioAutenticado sujeto, Long idSolicitudServicio, int revision) {
    exigirCuentaActiva(sujeto);
    SolicitudServicio solicitud = contratadaBloqueada(sujeto, idSolicitudServicio);
    AcuerdoServicio vigente = acuerdoVigente(idSolicitudServicio);
    AjusteDeAcuerdo ajuste = ultimaRevision(idSolicitudServicio, revision);
    exigirQueSeaDeLaOtraPersona(ajuste, sujeto);
    if (ajuste.getEstado() == EstadoAjuste.ACEPTADO) {
      return solicitudes.detalleDe(solicitud, sujeto.idUsuario());
    }
    exigirQueEspereRespuesta(ajuste);

    OffsetDateTime instante = NegociacionDeSolicitudService.ahora();
    OffsetDateTime horario = ajuste.getCondiciones().fechaServicio();
    if (!horario.isEqual(vigente.getCondiciones().fechaServicio()) && horario.isBefore(instante)) {
      throw NegociacionDeSolicitudService.conflicto(
          "CAMBIO_NO_VIGENTE", "El horario que se propuso ya pasó. Hace falta otra propuesta.");
    }
    exigirCuentasOperativas(sujeto, ajuste);

    acuerdos.save(
        vigente.siguiente(
            ajuste,
            solicitudes.partesDe(
                vigente.getPartes().idCliente(), vigente.getPartes().idPrestador()),
            sujeto.idUsuario(),
            instante));
    ajuste.responder(EstadoAjuste.ACEPTADO, instante);
    return solicitudes.detalleDe(solicitud, sujeto.idUsuario());
  }

  /** La contraparte rechaza la propuesta. Rige el mismo acuerdo y cualquiera propone otra cosa. */
  @Transactional
  public DatosDeSolicitudServicio rechazar(
      UsuarioAutenticado sujeto, Long idSolicitudServicio, int revision) {
    exigirCuentaActiva(sujeto);
    SolicitudServicio solicitud = contratadaBloqueada(sujeto, idSolicitudServicio);
    AjusteDeAcuerdo ajuste = ultimaRevision(idSolicitudServicio, revision);
    exigirQueSeaDeLaOtraPersona(ajuste, sujeto);
    return cerrar(solicitud, ajuste, EstadoAjuste.RECHAZADO, sujeto);
  }

  /** Quien propuso el cambio lo retira antes de que le respondan. */
  @Transactional
  public DatosDeSolicitudServicio retirar(
      UsuarioAutenticado sujeto, Long idSolicitudServicio, int revision) {
    exigirCuentaActiva(sujeto);
    SolicitudServicio solicitud = contratadaBloqueada(sujeto, idSolicitudServicio);
    AjusteDeAcuerdo ajuste = ultimaRevision(idSolicitudServicio, revision);
    if (!ajuste.getIdAutor().equals(sujeto.idUsuario())) {
      throw NegociacionDeSolicitudService.conflicto(
          "CAMBIO_AJENO", "Ese cambio lo propuso la otra persona: podés aceptarlo o rechazarlo.");
    }
    return cerrar(solicitud, ajuste, EstadoAjuste.RETIRADO, sujeto);
  }

  private DatosDeSolicitudServicio cerrar(
      SolicitudServicio solicitud,
      AjusteDeAcuerdo ajuste,
      EstadoAjuste respuesta,
      UsuarioAutenticado sujeto) {
    if (ajuste.getEstado() != respuesta) {
      exigirQueEspereRespuesta(ajuste);
      ajuste.responder(respuesta, NegociacionDeSolicitudService.ahora());
    }
    return solicitudes.detalleDe(solicitud, sujeto.idUsuario());
  }

  private SolicitudServicio contratadaBloqueada(
      UsuarioAutenticado sujeto, Long idSolicitudServicio) {
    SolicitudServicio solicitud = solicitudes.solicitudBloqueada(sujeto, idSolicitudServicio);
    if (solicitud.getEstadoActual() != EstadoSolicitud.ACEPTADA) {
      throw SolicitudServicioService.transicionNoPermitida();
    }
    return solicitud;
  }

  private AcuerdoServicio acuerdoVigente(Long idSolicitudServicio) {
    return acuerdos
        .findFirstByIdSolicitudServicioOrderByNumeroDesc(idSolicitudServicio)
        .orElseThrow(
            () ->
                NegociacionDeSolicitudService.conflicto(
                    "SIN_ACUERDO_REGISTRADO",
                    "Esta solicitud se contrató antes de que Moica guardara los acuerdos: no hay"
                        + " condiciones que cambiar."));
  }

  private AjusteDeAcuerdo ultimaRevision(Long idSolicitudServicio, int revision) {
    AjusteDeAcuerdo ajuste =
        ajustes
            .findById(idSolicitudServicio)
            .orElseThrow(
                () ->
                    NegociacionDeSolicitudService.conflicto(
                        "SIN_CAMBIO", "No hay ningún cambio propuesto."));
    if (ajuste.getRevision() != revision) {
      throw ajusteDesactualizado();
    }
    return ajuste;
  }

  /** Es la misma petición otra vez, porque la primera respuesta se perdió. */
  private static boolean yaLoPropuso(
      AjusteDeAcuerdo ultimo,
      UsuarioAutenticado sujeto,
      AjusteAProponer pedido,
      CondicionesDeServicio condiciones) {
    return ultimo.esperaRespuesta()
        && ultimo.getRevision() == pedido.revisionVista() + 1
        && ultimo.getNumeroBase() == pedido.acuerdoVisto()
        && ultimo.repite(sujeto.idUsuario(), condiciones, pedido.motivo());
  }

  /** Insistir con lo mismo que rechazaron, o proponer lo que ya se puede aceptar, no aporta. */
  private static void exigirQueAporte(
      AjusteDeAcuerdo ultimo,
      UsuarioAutenticado sujeto,
      CondicionesDeServicio condiciones,
      String motivo) {
    boolean abierto = ultimo.esperaRespuesta();
    if ((abierto || ultimo.getEstado() == EstadoAjuste.RECHAZADO)
        && ultimo.repite(sujeto.idUsuario(), condiciones, motivo)) {
      throw sinDiferencias("Ya propusiste eso mismo. Cambiá algo o explicá mejor el motivo.");
    }
    if (abierto
        && !ultimo.getIdAutor().equals(sujeto.idUsuario())
        && ultimo.getCondiciones().dicenLoMismoQue(condiciones)) {
      throw sinDiferencias("Eso mismo te propuso la otra persona: podés aceptarlo.");
    }
  }

  /** Corregir o retirar y volver a proponer sin pausa deja a la otra persona sin poder leer. */
  private void exigirEspera(
      AjusteDeAcuerdo ultimo, UsuarioAutenticado sujeto, OffsetDateTime instante) {
    boolean sinRespuesta = ultimo.esperaRespuesta() || ultimo.getEstado() == EstadoAjuste.RETIRADO;
    if (sinRespuesta
        && ultimo.getIdAutor().equals(sujeto.idUsuario())
        && instante.isBefore(ultimo.getFechaPropuesta().plus(propiedades.esperaEntreOfertas()))) {
      throw new ErrorDeAplicacion(
          HttpStatus.TOO_MANY_REQUESTS,
          "CAMBIOS_MUY_SEGUIDOS",
          "Acabás de proponer un cambio. Esperá un momento antes de cambiarlo.");
    }
  }

  /** Las dos, releídas con la solicitud bloqueada: la sesión pudo empezar antes de una medida. */
  private void exigirCuentasOperativas(UsuarioAutenticado sujeto, AjusteDeAcuerdo ajuste) {
    if (!usuarios.esCuentaOperativa(sujeto.idUsuario())) {
      throw new ErrorDeAplicacion(HttpStatus.FORBIDDEN, "CUENTA_RESTRINGIDA", CUENTA_RESTRINGIDA);
    }
    if (!usuarios.esCuentaOperativa(ajuste.getIdAutor())) {
      throw NegociacionDeSolicitudService.conflicto(
          "CONTRAPARTE_NO_DISPONIBLE", "La otra persona no puede cambiar acuerdos por ahora.");
    }
  }

  private static void exigirQueSeaDeLaOtraPersona(
      AjusteDeAcuerdo ajuste, UsuarioAutenticado sujeto) {
    if (ajuste.getIdAutor().equals(sujeto.idUsuario())) {
      throw NegociacionDeSolicitudService.conflicto(
          "CAMBIO_PROPIO", "Ese cambio lo propusiste vos: lo responde la otra persona.");
    }
  }

  private static void exigirQueEspereRespuesta(AjusteDeAcuerdo ajuste) {
    if (!ajuste.esperaRespuesta()) {
      throw NegociacionDeSolicitudService.conflicto(
          "CAMBIO_NO_VIGENTE", "Ese cambio ya no está pendiente. Revisá cómo quedó el acuerdo.");
    }
  }

  private static void exigirCuentaActiva(UsuarioAutenticado sujeto) {
    SolicitudServicioService.exigirCuentaActiva(sujeto, CUENTA_RESTRINGIDA);
  }

  static ErrorDeAplicacion acuerdoDesactualizado() {
    return NegociacionDeSolicitudService.conflicto(
        "ACUERDO_DESACTUALIZADO",
        "El acuerdo cambió. Revisá las condiciones nuevas y decidí otra vez.");
  }

  private static ErrorDeAplicacion ajusteDesactualizado() {
    return NegociacionDeSolicitudService.conflicto(
        "CAMBIO_DESACTUALIZADO",
        "La propuesta de cambio ya no es la misma. Revisala y decidí otra vez.");
  }

  private static ErrorDeAplicacion sinDiferencias(String mensaje) {
    return NegociacionDeSolicitudService.conflicto("CAMBIO_SIN_DIFERENCIAS", mensaje);
  }
}
