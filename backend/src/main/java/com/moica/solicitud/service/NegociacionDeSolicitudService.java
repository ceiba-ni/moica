package com.moica.solicitud.service;

import com.moica.auth.seguridad.UsuarioAutenticado;
import com.moica.comun.error.ErrorDeAplicacion;
import com.moica.prestador.service.PerfilPrestadorService;
import com.moica.servicio.entity.UnidadPrecio;
import com.moica.servicio.service.ReglasDePrecio;
import com.moica.servicio.service.ServicioPublicadoService;
import com.moica.solicitud.dto.DatosDeSolicitudServicio;
import com.moica.solicitud.dto.OfertaAProponer;
import com.moica.solicitud.dto.ParticipacionEnSolicitud;
import com.moica.solicitud.entity.AcuerdoServicio;
import com.moica.solicitud.entity.CondicionesDeServicio;
import com.moica.solicitud.entity.EstadoOferta;
import com.moica.solicitud.entity.EstadoPeticionContacto;
import com.moica.solicitud.entity.EstadoSolicitud;
import com.moica.solicitud.entity.OfertaSolicitud;
import com.moica.solicitud.entity.PartesDelAcuerdo;
import com.moica.solicitud.entity.PeticionContacto;
import com.moica.solicitud.entity.SolicitudServicio;
import com.moica.solicitud.repository.AcuerdoServicioRepository;
import com.moica.solicitud.repository.OfertaSolicitudRepository;
import com.moica.solicitud.repository.PeticionContactoRepository;
import com.moica.usuario.service.UsuarioService;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Ofertar, autorizar el contacto y contratar.
 *
 * <p>Son decisiones independientes: conversar no compromete a nadie, rechazar el contacto no toca
 * la oferta y rechazar la oferta no cierra el caso. Solo {@link #aceptar} contrata.
 *
 * <p>Todas bloquean la fila de la solicitud antes de leer la oferta o la petición, de modo que dos
 * acciones simultáneas se ponen en cola y la segunda decide sobre lo que dejó la primera. Repetir
 * una acción ya aplicada por la misma persona devuelve el mismo resultado: así una respuesta
 * perdida no se convierte en un error ni en un efecto doble.
 */
@Service
public class NegociacionDeSolicitudService {

  private static final String CUENTA_RESTRINGIDA =
      "Tu cuenta está restringida y por ahora no puede negociar ni contratar.";

  private final SolicitudServicioService solicitudes;
  private final OfertaSolicitudRepository ofertas;
  private final PeticionContactoRepository peticiones;
  private final AcuerdoServicioRepository acuerdos;
  private final ServicioPublicadoService servicios;
  private final PerfilPrestadorService perfiles;
  private final UsuarioService usuarios;
  private final PropiedadesDeNegociacion propiedades;

  public NegociacionDeSolicitudService(
      SolicitudServicioService solicitudes,
      OfertaSolicitudRepository ofertas,
      PeticionContactoRepository peticiones,
      AcuerdoServicioRepository acuerdos,
      ServicioPublicadoService servicios,
      PerfilPrestadorService perfiles,
      UsuarioService usuarios,
      PropiedadesDeNegociacion propiedades) {
    this.solicitudes = solicitudes;
    this.ofertas = ofertas;
    this.peticiones = peticiones;
    this.acuerdos = acuerdos;
    this.servicios = servicios;
    this.perfiles = perfiles;
    this.usuarios = usuarios;
    this.propiedades = propiedades;
  }

  /**
   * Sustituye la propuesta por otra revisión.
   *
   * <p>La primera la hace el prestador; desde ahí cualquiera de los dos puede contraofertar, sin
   * tope de rondas y sin que lo condicione la preferencia de negociación del anuncio, que es
   * informativa.
   */
  @Transactional
  public DatosDeSolicitudServicio proponer(
      UsuarioAutenticado sujeto, Long idSolicitudServicio, OfertaAProponer pedido) {
    exigirCuentaActiva(sujeto);
    ReglasDePrecio.exigirUnidad(pedido.unidadPrecio(), pedido.unidadPersonalizada());
    if (pedido.cantidad() != null && pedido.unidadPrecio() == UnidadPrecio.TRABAJO) {
      throw ErrorDeAplicacion.deCampo(
          "cantidad", "Un importe por trabajo ya es el total: no lleva cantidad.");
    }

    SolicitudServicio solicitud = pendienteBloqueada(sujeto, idSolicitudServicio);
    Optional<OfertaSolicitud> anterior = ofertas.findById(idSolicitudServicio);
    if (anterior.isEmpty() && solicitud.getIdCliente().equals(sujeto.idUsuario())) {
      throw conflicto("SIN_OFERTA", "El prestador todavía no envió su oferta.");
    }

    CondicionesDeServicio condiciones = pedido.condiciones();
    int revision = anterior.map(OfertaSolicitud::getRevision).orElse(0);
    OffsetDateTime instante = ahora();
    if (anterior.isPresent()) {
      OfertaSolicitud oferta = anterior.get();
      boolean esPropia = oferta.getIdAutor().equals(sujeto.idUsuario());
      boolean sinCambios = oferta.getCondiciones().dicenLoMismoQue(condiciones);
      if (esPropia && sinCambios && pedido.revisionVista() == revision - 1) {
        return solicitudes.detalleDe(solicitud, sujeto.idUsuario());
      }
      exigirUltimaRevision(oferta, pedido.revisionVista());
      if (sinCambios) {
        throw conflicto(
            "OFERTA_SIN_CAMBIOS", "Esas condiciones ya son las de la última oferta. Cambiá algo.");
      }
      if (esPropia
          && oferta.getEstado() == EstadoOferta.VIGENTE
          && instante.isBefore(oferta.getFechaPropuesta().plus(propiedades.esperaEntreOfertas()))) {
        throw new ErrorDeAplicacion(
            HttpStatus.TOO_MANY_REQUESTS,
            "OFERTAS_MUY_SEGUIDAS",
            "Acabás de enviar una oferta. Esperá un momento antes de cambiarla.");
      }
    } else if (pedido.revisionVista() != 0) {
      throw ofertaDesactualizada();
    }

    OfertaSolicitud oferta = anterior.orElseGet(() -> new OfertaSolicitud(idSolicitudServicio));
    oferta.proponer(sujeto.idUsuario(), condiciones, instante);
    ofertas.save(oferta);
    return solicitudes.detalleDe(solicitud, sujeto.idUsuario());
  }

  /** La contraparte rechaza la última revisión. El caso sigue abierto y admite otra oferta. */
  @Transactional
  public DatosDeSolicitudServicio rechazarOferta(
      UsuarioAutenticado sujeto, Long idSolicitudServicio, int revision) {
    exigirCuentaActiva(sujeto);
    SolicitudServicio solicitud = pendienteBloqueada(sujeto, idSolicitudServicio);
    OfertaSolicitud oferta = ofertaDe(idSolicitudServicio);
    exigirUltimaRevision(oferta, revision);
    exigirAjena(oferta.getIdAutor(), sujeto, "OFERTA_PROPIA", "Esa oferta es tuya.");
    if (oferta.getEstado() == EstadoOferta.VIGENTE) {
      oferta.responder(EstadoOferta.RECHAZADA, ahora());
    }
    return solicitudes.detalleDe(solicitud, sujeto.idUsuario());
  }

  /**
   * La contraparte de la última revisión la acepta: contrata y deja el acuerdo 1.
   *
   * <p>El perfil se bloquea antes que la solicitud, en el mismo orden que la revocación, y todo lo
   * que decide se lee después de los dos bloqueos. Acuerdo, estado e historial se confirman juntos
   * o no queda ninguno.
   */
  @Transactional
  public DatosDeSolicitudServicio aceptar(
      UsuarioAutenticado sujeto, Long idSolicitudServicio, int revision) {
    exigirCuentaActiva(sujeto);
    Long idPrestador = solicitudes.idPrestadorDe(sujeto, idSolicitudServicio);
    boolean tieneBasica =
        perfiles.bloquearParaContratacion(idPrestador).orElseThrow().tieneVerificacionBasica();
    SolicitudServicio solicitud = solicitudes.solicitudBloqueada(sujeto, idSolicitudServicio);

    if (solicitud.getEstadoActual() == EstadoSolicitud.ACEPTADA
        && yaLaAcepto(sujeto, idSolicitudServicio, revision)) {
      return solicitudes.detalleDe(solicitud, sujeto.idUsuario());
    }
    exigirPendiente(solicitud);

    OfertaSolicitud oferta = ofertaDe(idSolicitudServicio);
    exigirUltimaRevision(oferta, revision);
    exigirAjena(
        oferta.getIdAutor(),
        sujeto,
        "OFERTA_PROPIA",
        "Esa oferta es tuya: la tiene que aceptar la otra persona.");
    if (oferta.getEstado() != EstadoOferta.VIGENTE) {
      throw conflicto("OFERTA_NO_VIGENTE", "Esa oferta ya fue rechazada. Hace falta una nueva.");
    }
    if (oferta.getCondiciones().fechaServicio().isBefore(ahora())) {
      throw conflicto(
          "OFERTA_NO_VIGENTE", "El horario de esa oferta ya pasó. Hace falta una nueva.");
    }
    if (!tieneBasica) {
      throw conflicto(
          "VERIFICACION_BASICA_REQUERIDA", "El prestador no tiene la verificación básica vigente.");
    }
    // Ambas cuentas, releídas aquí: la sesión pudo empezar antes de una medida.
    if (!usuarios.esCuentaOperativa(sujeto.idUsuario())) {
      throw cuentaRestringida();
    }
    if (!usuarios.esCuentaOperativa(oferta.getIdAutor())) {
      throw conflicto("CONTRAPARTE_NO_DISPONIBLE", "La otra persona no puede contratar por ahora.");
    }

    OffsetDateTime instante = ahora();
    String nombreServicio =
        servicios.referenciar(solicitud.getIdServicioPublicado()).orElseThrow().nombre();
    acuerdos.save(
        AcuerdoServicio.primero(
            oferta,
            partesDe(solicitud.getIdCliente(), idPrestador),
            sujeto.idUsuario(),
            nombreServicio,
            instante));
    oferta.responder(EstadoOferta.ACEPTADA, instante);
    solicitudes.registrarTransicion(
        solicitud,
        sujeto,
        EstadoSolicitud.PENDIENTE,
        EstadoSolicitud.ACEPTADA,
        null,
        instante,
        false);
    return solicitudes.detalleDe(solicitud, sujeto.idUsuario());
  }

  /**
   * Pide conversar antes de contratar. Solo la otra persona puede autorizarlo.
   *
   * <p>Se decide con la solicitud bloqueada, igual que ofertar y rechazar: una oferta simultánea
   * cuenta entera como anterior o entera como posterior al rechazo.
   */
  @Transactional
  public DatosDeSolicitudServicio pedirContacto(
      UsuarioAutenticado sujeto, Long idSolicitudServicio) {
    exigirCuentaActiva(sujeto);
    SolicitudServicio solicitud = pendienteBloqueada(sujeto, idSolicitudServicio);
    ParticipacionEnSolicitud participacion = solicitudes.participacionDe(solicitud);

    if (!participacion.contactoAutorizado()) {
      Optional<PeticionContacto> abierta =
          peticiones
              .findFirstByIdSolicitudServicioOrderByIdPeticionContactoDesc(idSolicitudServicio)
              .filter(ultima -> ultima.getEstado() == EstadoPeticionContacto.PENDIENTE);
      if (abierta.isPresent()) {
        exigirPropia(abierta.get(), sujeto);
      } else if (solicitudes.puedePedirContacto(participacion, sujeto.idUsuario())) {
        peticiones.save(new PeticionContacto(idSolicitudServicio, sujeto.idUsuario(), ahora()));
      } else {
        throw conflicto(
            "CONTACTO_RECHAZADO",
            "La otra persona prefirió no conversar todavía. Podés volver a pedirlo cuando te envíe"
                + " una nueva oferta.");
      }
    }
    return solicitudes.detalleDe(solicitud, sujeto.idUsuario());
  }

  /**
   * Autoriza o rechaza una petición concreta.
   *
   * <p>Se responde por identificador: una pestaña vieja no puede autorizar una petición posterior a
   * la que mostraba.
   */
  @Transactional
  public DatosDeSolicitudServicio responderContacto(
      UsuarioAutenticado sujeto,
      Long idSolicitudServicio,
      Long idPeticionContacto,
      EstadoPeticionContacto respuesta) {
    exigirCuentaActiva(sujeto);
    SolicitudServicio solicitud = pendienteBloqueada(sujeto, idSolicitudServicio);
    PeticionContacto peticion =
        peticiones
            .findByIdPeticionContactoAndIdSolicitudServicio(idPeticionContacto, idSolicitudServicio)
            .orElseThrow(
                () ->
                    new ErrorDeAplicacion(
                        HttpStatus.NOT_FOUND,
                        "RECURSO_NO_ENCONTRADO",
                        "Esa petición de contacto no existe."));
    exigirAjena(
        peticion.getIdSolicitante(),
        sujeto,
        "PETICION_PROPIA",
        "Esa petición es tuya: la responde la otra persona.");

    if (peticion.getEstado() == EstadoPeticionContacto.PENDIENTE) {
      peticion.responder(respuesta, solicitudes.revisionVigente(idSolicitudServicio), ahora());
    } else if (peticion.getEstado() != respuesta) {
      throw conflicto("PETICION_YA_RESPONDIDA", "Ya habías respondido esa petición.");
    }
    return solicitudes.detalleDe(solicitud, sujeto.idUsuario());
  }

  /** Las dos personas con el nombre que tienen ahora, que es el que conserva el acuerdo. */
  private PartesDelAcuerdo partesDe(Long idCliente, Long idPrestador) {
    return new PartesDelAcuerdo(
        idCliente,
        usuarios.obtener(idCliente).nombreCompleto(),
        idPrestador,
        perfiles.resumirPerfil(idPrestador).orElseThrow().nombrePublico());
  }

  /** Con la precisión que guarda PostgreSQL: la respuesta repetida es idéntica a la primera. */
  private static OffsetDateTime ahora() {
    return OffsetDateTime.now(ZoneOffset.UTC).truncatedTo(ChronoUnit.MICROS);
  }

  private boolean yaLaAcepto(UsuarioAutenticado sujeto, Long idSolicitudServicio, int revision) {
    return acuerdos
        .findByIdSolicitudServicioAndNumero(idSolicitudServicio, AcuerdoServicio.PRIMERO)
        .filter(
            acuerdo ->
                acuerdo.getRevisionAceptada() == revision
                    && acuerdo.getIdAceptante().equals(sujeto.idUsuario()))
        .isPresent();
  }

  private SolicitudServicio pendienteBloqueada(
      UsuarioAutenticado sujeto, Long idSolicitudServicio) {
    SolicitudServicio solicitud = solicitudes.solicitudBloqueada(sujeto, idSolicitudServicio);
    exigirPendiente(solicitud);
    return solicitud;
  }

  private OfertaSolicitud ofertaDe(Long idSolicitudServicio) {
    return ofertas
        .findById(idSolicitudServicio)
        .orElseThrow(() -> conflicto("SIN_OFERTA", "Todavía no hay una oferta que responder."));
  }

  private static void exigirPendiente(SolicitudServicio solicitud) {
    if (solicitud.getEstadoActual() != EstadoSolicitud.PENDIENTE) {
      throw SolicitudServicioService.transicionNoPermitida();
    }
  }

  private static void exigirUltimaRevision(OfertaSolicitud oferta, int revision) {
    if (oferta.getRevision() != revision) {
      throw ofertaDesactualizada();
    }
  }

  private static void exigirAjena(
      Long idAutor, UsuarioAutenticado sujeto, String codigo, String mensaje) {
    if (idAutor.equals(sujeto.idUsuario())) {
      throw conflicto(codigo, mensaje);
    }
  }

  private static void exigirPropia(PeticionContacto abierta, UsuarioAutenticado sujeto) {
    if (!abierta.getIdSolicitante().equals(sujeto.idUsuario())) {
      throw conflicto(
          "PETICION_POR_RESPONDER",
          "La otra persona ya te pidió conversar: respondé esa petición.");
    }
  }

  private static void exigirCuentaActiva(UsuarioAutenticado sujeto) {
    SolicitudServicioService.exigirCuentaActiva(sujeto, CUENTA_RESTRINGIDA);
  }

  private static ErrorDeAplicacion cuentaRestringida() {
    return new ErrorDeAplicacion(HttpStatus.FORBIDDEN, "CUENTA_RESTRINGIDA", CUENTA_RESTRINGIDA);
  }

  private static ErrorDeAplicacion ofertaDesactualizada() {
    return conflicto(
        "OFERTA_DESACTUALIZADA",
        "La oferta cambió. Revisá las condiciones nuevas y decidí otra vez.");
  }

  private static ErrorDeAplicacion conflicto(String codigo, String mensaje) {
    return new ErrorDeAplicacion(HttpStatus.CONFLICT, codigo, mensaje);
  }
}
