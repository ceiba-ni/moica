package com.moica.solicitud.service;

import com.moica.auth.seguridad.UsuarioAutenticado;
import com.moica.catalogo.dto.UbicacionDeMunicipio;
import com.moica.catalogo.service.CatalogoTerritorialService;
import com.moica.comun.error.ErrorDeAplicacion;
import com.moica.prestador.dto.CondicionDePublicacion;
import com.moica.prestador.dto.ResumenDePerfilPrestador;
import com.moica.prestador.service.PerfilPrestadorService;
import com.moica.servicio.dto.DatosDePrecio;
import com.moica.servicio.dto.ReferenciaDeServicio;
import com.moica.servicio.entity.EstadoServicio;
import com.moica.servicio.service.ServicioPublicadoService;
import com.moica.solicitud.dto.DatosDeAcuerdo;
import com.moica.solicitud.dto.DatosDeAjuste;
import com.moica.solicitud.dto.DatosDeCambioEstadoSolicitud;
import com.moica.solicitud.dto.DatosDeOferta;
import com.moica.solicitud.dto.DatosDePeticionContacto;
import com.moica.solicitud.dto.DatosDeSolicitudServicio;
import com.moica.solicitud.dto.ParticipacionEnSolicitud;
import com.moica.solicitud.dto.ResumenDeSolicitudServicio;
import com.moica.solicitud.dto.SolicitudDeCancelacion;
import com.moica.solicitud.dto.SolicitudDeCompletado;
import com.moica.solicitud.dto.SolicitudDeContratacion;
import com.moica.solicitud.entity.AcuerdoServicio;
import com.moica.solicitud.entity.AjusteDeAcuerdo;
import com.moica.solicitud.entity.CambioEstadoSolicitud;
import com.moica.solicitud.entity.EstadoAjuste;
import com.moica.solicitud.entity.EstadoPeticionContacto;
import com.moica.solicitud.entity.EstadoSolicitud;
import com.moica.solicitud.entity.OfertaSolicitud;
import com.moica.solicitud.entity.PartesDelAcuerdo;
import com.moica.solicitud.entity.SolicitudServicio;
import com.moica.solicitud.repository.AcuerdoServicioRepository;
import com.moica.solicitud.repository.AjusteDeAcuerdoRepository;
import com.moica.solicitud.repository.CambioEstadoSolicitudRepository;
import com.moica.solicitud.repository.OfertaSolicitudRepository;
import com.moica.solicitud.repository.PeticionContactoRepository;
import com.moica.solicitud.repository.SolicitudServicioRepository;
import com.moica.solicitud.repository.SolicitudServicioRepository.PartesDeSolicitud;
import com.moica.usuario.entity.EstadoCuenta;
import com.moica.usuario.service.UsuarioService;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Objects;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Ciclo de una solicitud de servicio y de su historial.
 *
 * <p>Crear y cada transición ocurren en una sola transacción: actualizan {@code estadoActual} y
 * dejan el {@link CambioEstadoSolicitud} correspondiente con el mismo instante. Las transiciones
 * bloquean la fila para que dos acciones simultáneas no dejen estado e historial divergentes.
 *
 * <p>Solo los dos participantes leen la solicitud. Un tercero recibe 404, igual que en el resto de
 * recursos propios. Ni los mensajes ni los contactos viajan en estos DTO: viven en su propia
 * superficie autorizada, que atiende la capacidad {@code chat}.
 *
 * <p>Ofertar, autorizar el contacto y contratar viven en {@link NegociacionDeSolicitudService}, y
 * cambiar lo acordado en {@link AjusteDeAcuerdoService}. Los dos comparten el bloqueo de la fila,
 * el registro de transiciones y el detalle de esta clase.
 */
@Service
public class SolicitudServicioService {

  private final SolicitudServicioRepository solicitudes;
  private final CambioEstadoSolicitudRepository cambios;
  private final OfertaSolicitudRepository ofertas;
  private final PeticionContactoRepository peticiones;
  private final AcuerdoServicioRepository acuerdos;
  private final AjusteDeAcuerdoRepository ajustes;
  private final ServicioPublicadoService servicios;
  private final PerfilPrestadorService perfiles;
  private final CatalogoTerritorialService catalogo;
  private final UsuarioService usuarios;

  public SolicitudServicioService(
      SolicitudServicioRepository solicitudes,
      CambioEstadoSolicitudRepository cambios,
      OfertaSolicitudRepository ofertas,
      PeticionContactoRepository peticiones,
      AcuerdoServicioRepository acuerdos,
      AjusteDeAcuerdoRepository ajustes,
      ServicioPublicadoService servicios,
      PerfilPrestadorService perfiles,
      CatalogoTerritorialService catalogo,
      UsuarioService usuarios) {
    this.solicitudes = solicitudes;
    this.cambios = cambios;
    this.ofertas = ofertas;
    this.peticiones = peticiones;
    this.acuerdos = acuerdos;
    this.ajustes = ajustes;
    this.servicios = servicios;
    this.perfiles = perfiles;
    this.catalogo = catalogo;
    this.usuarios = usuarios;
  }

  /**
   * Envía una solicitud a un servicio ajeno y conserva el precio publicado en ese momento.
   *
   * <p>Si el precio que la persona tenía a la vista ya no es el publicado, no crea nada: primero
   * tiene que ver las condiciones nuevas.
   *
   * @throws ErrorDeAplicacion si la cuenta no está activa, el servicio no admite contratación, el
   *     municipio no está disponible, el servicio es propio o cambió el precio
   */
  @Transactional
  public DatosDeSolicitudServicio crear(UsuarioAutenticado sujeto, SolicitudDeContratacion pedido) {
    exigirCuentaActiva(
        sujeto, "Tu cuenta está restringida y por ahora no puede enviar solicitudes.");

    Long idPrestador =
        servicios
            .idPrestadorDe(pedido.idServicioPublicado())
            .orElseThrow(SolicitudServicioService::servicioInexistente);

    if (idPrestador.equals(sujeto.idUsuario())) {
      throw new ErrorDeAplicacion(
          HttpStatus.CONFLICT,
          "SERVICIO_PROPIO",
          "No puedes solicitar un servicio publicado por tu propia cuenta.");
    }

    // Primero el perfil y después el servicio, y todo lo que decide se lee tras los dos bloqueos:
    // el precio que se compara es el que se guarda y el que se responde.
    CondicionDePublicacion condicion =
        perfiles.bloquearParaContratacion(idPrestador).orElseThrow(this::noEncontrada);
    ReferenciaDeServicio servicio =
        servicios
            .bloquearParaSolicitar(pedido.idServicioPublicado())
            .orElseThrow(SolicitudServicioService::servicioInexistente);

    if (servicio.estado() != EstadoServicio.ACTIVO) {
      throw new ErrorDeAplicacion(
          HttpStatus.CONFLICT, "SERVICIO_INACTIVO", "Ese servicio no admite solicitudes ahora.");
    }
    if (!condicion.tieneVerificacionBasica()) {
      throw new ErrorDeAplicacion(
          HttpStatus.CONFLICT,
          "VERIFICACION_BASICA_REQUERIDA",
          "Ese prestador todavía no tiene la verificación básica.");
    }
    if (!condicion.estaDisponible() || !usuarios.esCuentaOperativa(idPrestador)) {
      throw new ErrorDeAplicacion(
          HttpStatus.CONFLICT,
          "PRESTADOR_NO_DISPONIBLE",
          "Ese prestador no está disponible para nuevas solicitudes.");
    }

    if (!pedido.precioVisto().describe(servicio.precio())) {
      throw new ErrorDeAplicacion(
          HttpStatus.CONFLICT,
          "PRECIO_CAMBIADO",
          "El precio de este servicio cambió. Revisá las condiciones nuevas antes de enviar.");
    }

    UbicacionDeMunicipio municipio = municipioDisponible(pedido.idMunicipio());
    OffsetDateTime instante = OffsetDateTime.now();

    SolicitudServicio solicitud =
        solicitudes.save(
            new SolicitudServicio(
                sujeto.idUsuario(),
                servicio.idServicioPublicado(),
                municipio.idMunicipio(),
                pedido.descripcionNecesidad(),
                pedido.indicacionUbicacion(),
                pedido.fechaPreferida(),
                servicio.precio(),
                instante));
    cambios.save(
        CambioEstadoSolicitud.inicial(
            solicitud.getIdSolicitudServicio(), sujeto.idUsuario(), instante));

    return detalleDe(solicitud, sujeto.idUsuario());
  }

  /** Las solicitudes que la cuenta envió como cliente, de la más reciente a la más antigua. */
  @Transactional(readOnly = true)
  public List<ResumenDeSolicitudServicio> enviadas(UsuarioAutenticado sujeto) {
    return solicitudes
        .findByIdClienteOrderByFechaCreacionDescIdSolicitudServicioDesc(sujeto.idUsuario())
        .stream()
        .map(this::resumenDe)
        .toList();
  }

  /**
   * Las solicitudes dirigidas a los servicios de la cuenta, de la más reciente a la más antigua.
   */
  @Transactional(readOnly = true)
  public List<ResumenDeSolicitudServicio> recibidas(UsuarioAutenticado sujeto) {
    List<Long> ids = servicios.idsDeServiciosDe(sujeto.idUsuario());
    if (ids.isEmpty()) {
      return List.of();
    }
    return solicitudes
        .findByIdServicioPublicadoInOrderByFechaCreacionDescIdSolicitudServicioDesc(ids)
        .stream()
        .map(this::resumenDe)
        .toList();
  }

  /**
   * Cuántas solicitudes completó una persona como prestador, sin contar las que contrató.
   *
   * <p>Se llega por sus servicios, activos o no. Solo sale la cifra: ni clientes ni solicitudes.
   */
  @Transactional(readOnly = true)
  public long trabajosCompletadosDe(Long idPrestador) {
    List<Long> ids = servicios.idsDeServiciosDe(idPrestador);
    return ids.isEmpty()
        ? 0
        : solicitudes.countByIdServicioPublicadoInAndEstadoActual(ids, EstadoSolicitud.COMPLETADA);
  }

  /**
   * Detalle e historial de una solicitud de la que el sujeto es participante.
   *
   * @throws ErrorDeAplicacion 404 si no existe o no le pertenece
   */
  @Transactional(readOnly = true)
  public DatosDeSolicitudServicio consultar(UsuarioAutenticado sujeto, Long idSolicitudServicio) {
    return detalleDe(solicitudVisible(sujeto, idSolicitudServicio), sujeto.idUsuario());
  }

  /**
   * El prestador destinatario rechaza una solicitud {@code PENDIENTE}.
   *
   * <p>Exige cuenta {@code ACTIVA}. Cierra el caso entero, haya o no oferta: rechazar solo la
   * oferta o solo el contacto son acciones de {@link NegociacionDeSolicitudService}.
   */
  @Transactional
  public DatosDeSolicitudServicio rechazar(UsuarioAutenticado sujeto, Long idSolicitudServicio) {
    exigirCuentaActiva(
        sujeto, "Tu cuenta está restringida y por ahora no puede rechazar solicitudes.");
    SolicitudServicio solicitud = solicitudBloqueada(sujeto, idSolicitudServicio);
    exigirPrestador(sujeto, solicitud);
    return transicionar(
        solicitud, sujeto, EstadoSolicitud.PENDIENTE, EstadoSolicitud.RECHAZADA, null);
  }

  /**
   * Cancela según el estado y el actor.
   *
   * <p>En {@code PENDIENTE} solo el cliente, sin motivo. En {@code ACEPTADA} cualquiera de los dos,
   * con motivo obligatorio. Una cuenta restringida puede cancelar un compromiso existente.
   */
  @Transactional
  public DatosDeSolicitudServicio cancelar(
      UsuarioAutenticado sujeto, Long idSolicitudServicio, SolicitudDeCancelacion pedido) {
    SolicitudServicio solicitud = solicitudBloqueada(sujeto, idSolicitudServicio);
    String motivo = pedido == null ? null : pedido.motivo();

    if (solicitud.getEstadoActual() == EstadoSolicitud.PENDIENTE) {
      exigirCliente(sujeto, solicitud);
      return transicionar(
          solicitud, sujeto, EstadoSolicitud.PENDIENTE, EstadoSolicitud.CANCELADA, null);
    }
    if (solicitud.getEstadoActual() == EstadoSolicitud.ACEPTADA) {
      if (motivo == null || motivo.isBlank()) {
        throw new ErrorDeAplicacion(
            HttpStatus.BAD_REQUEST, "MOTIVO_OBLIGATORIO", "Indica el motivo de la cancelación.");
      }
      return transicionar(
          solicitud, sujeto, EstadoSolicitud.ACEPTADA, EstadoSolicitud.CANCELADA, motivo);
    }
    throw transicionNoPermitida();
  }

  /**
   * Detalle e historial de una solicitud, sin exigir participación.
   *
   * <p>Existe para el expediente administrativo de un caso de moderación: quien revisa no participa
   * en la solicitud reportada y, sin embargo, necesita verla para decidir. Devuelve exactamente el
   * mismo DTO que ven los dos participantes, ni un campo más: no lleva correos, contactos ni datos
   * de cuenta. Con él ve también la oferta y el acuerdo, si existen.
   *
   * <p><b>No autoriza.</b> Quien lo invoca ya comprobó rol administrativo y segundo factor, y el
   * caso que ampara la lectura. Por eso no recibe sujeto: pedírselo sugeriría que decide con él, y
   * no lo hace.
   *
   * @throws ErrorDeAplicacion 404 si esa solicitud no existe
   */
  @Transactional(readOnly = true)
  public DatosDeSolicitudServicio detalleParaModeracion(Long idSolicitudServicio) {
    return detalleDe(
        solicitudes.findById(idSolicitudServicio).orElseThrow(this::noEncontrada), null);
  }

  /**
   * Quiénes participan en una solicitud y en qué condición está su hilo.
   *
   * <p>Es la colaboración estrecha que consume la capacidad {@code chat}: el hilo de mensajes y la
   * revelación de contactos necesitan decidir sobre participantes y estado, y esa regla vive aquí,
   * donde vive el estado, en lugar de reescribirse en cada superficie. Lo que cruza la frontera es
   * este DTO, no la entidad ni el repositorio.
   *
   * @throws ErrorDeAplicacion 404 si la solicitud no existe o el sujeto no participa en ella
   */
  @Transactional(readOnly = true)
  public ParticipacionEnSolicitud participacionDe(
      UsuarioAutenticado sujeto, Long idSolicitudServicio) {
    return participacionDe(solicitudVisible(sujeto, idSolicitudServicio));
  }

  /**
   * Lo mismo que {@link #participacionDe}, pero con la fila de la solicitud bloqueada hasta el
   * final de la transacción que llama.
   *
   * <p>Es lo que impide que enviar un mensaje y cerrar la solicitud se crucen: ambas operaciones
   * pasan por el mismo bloqueo, así que o el mensaje se confirma antes de la transición o la
   * transición gana y el envío ve el estado nuevo y se rechaza. Exige transacción abierta a
   * propósito: un bloqueo que se suelta al volver no protegería la escritura posterior.
   *
   * @throws ErrorDeAplicacion 404 si la solicitud no existe o el sujeto no participa en ella
   */
  @Transactional(propagation = Propagation.MANDATORY)
  public ParticipacionEnSolicitud participacionBloqueada(
      UsuarioAutenticado sujeto, Long idSolicitudServicio) {
    return participacionDe(solicitudBloqueada(sujeto, idSolicitudServicio));
  }

  /**
   * El prestador destinatario marca una solicitud {@code ACEPTADA} como completada.
   *
   * <p>Cierra sobre el acuerdo que tenía delante: si cambió mientras confirmaba, primero tiene que
   * ver el importe nuevo. Un cambio sin responder se descarta solo si confirmó descartar ese.
   */
  @Transactional
  public DatosDeSolicitudServicio completar(
      UsuarioAutenticado sujeto, Long idSolicitudServicio, SolicitudDeCompletado pedido) {
    exigirCuentaActiva(
        sujeto, "Tu cuenta está restringida y por ahora no puede completar solicitudes.");
    SolicitudServicio solicitud = solicitudBloqueada(sujeto, idSolicitudServicio);
    exigirPrestador(sujeto, solicitud);
    if (solicitud.getEstadoActual() == EstadoSolicitud.ACEPTADA) {
      exigirQueVioLoQueCierra(
          idSolicitudServicio, pedido == null ? new SolicitudDeCompletado(null, null) : pedido);
    }
    return transicionar(
        solicitud, sujeto, EstadoSolicitud.ACEPTADA, EstadoSolicitud.COMPLETADA, null);
  }

  private void exigirQueVioLoQueCierra(Long idSolicitudServicio, SolicitudDeCompletado pedido) {
    Integer vigente =
        acuerdos
            .findFirstByIdSolicitudServicioOrderByNumeroDesc(idSolicitudServicio)
            .map(AcuerdoServicio::getNumero)
            .orElse(null);
    if (!Objects.equals(vigente, pedido.acuerdoVisto())) {
      throw AjusteDeAcuerdoService.acuerdoDesactualizado();
    }
    ajustes
        .findById(idSolicitudServicio)
        .filter(AjusteDeAcuerdo::esperaRespuesta)
        .filter(ajuste -> !Objects.equals(ajuste.getRevision(), pedido.cambioADescartar()))
        .ifPresent(
            ajuste -> {
              throw new ErrorDeAplicacion(
                  HttpStatus.CONFLICT,
                  "CAMBIO_PENDIENTE",
                  "Hay un cambio propuesto sin responder. Si continuás, se descarta: revisalo"
                      + " antes de confirmar.");
            });
  }

  private DatosDeSolicitudServicio transicionar(
      SolicitudServicio solicitud,
      UsuarioAutenticado sujeto,
      EstadoSolicitud origen,
      EstadoSolicitud destino,
      String motivo) {
    registrarTransicion(solicitud, sujeto, origen, destino, motivo, OffsetDateTime.now(), false);
    return detalleDe(solicitud, sujeto.idUsuario());
  }

  /** Solo desde la revocación autorizada, con el perfil bloqueado en la misma transacción. */
  @Transactional(propagation = Propagation.MANDATORY)
  public void cancelarPendientesPorRevocacionBasica(
      Long idPrestador, UsuarioAutenticado administrador, OffsetDateTime instante) {
    List<Long> ids = servicios.idsDeServiciosDe(idPrestador);
    if (ids.isEmpty()) {
      return;
    }
    for (SolicitudServicio solicitud : solicitudes.bloquearPendientes(ids)) {
      registrarTransicion(
          solicitud,
          administrador,
          EstadoSolicitud.PENDIENTE,
          EstadoSolicitud.CANCELADA,
          "El prestador dejó de tener la verificación básica.",
          instante,
          true);
    }
  }

  void registrarTransicion(
      SolicitudServicio solicitud,
      UsuarioAutenticado sujeto,
      EstadoSolicitud origen,
      EstadoSolicitud destino,
      String motivo,
      OffsetDateTime instante,
      boolean porRevocacionBasica) {
    if (solicitud.getEstadoActual() != origen) {
      throw transicionNoPermitida();
    }

    solicitud.cambiarEstado(destino, instante);
    if (origen == EstadoSolicitud.ACEPTADA) {
      // Cerrada la solicitud ya nadie puede responderlo: rige el último acuerdo aceptado.
      ajustes
          .findById(solicitud.getIdSolicitudServicio())
          .filter(AjusteDeAcuerdo::esperaRespuesta)
          .ifPresent(ajuste -> ajuste.responder(EstadoAjuste.DESCARTADO, instante));
    }
    cambios.save(
        new CambioEstadoSolicitud(
            solicitud.getIdSolicitudServicio(),
            origen,
            destino,
            sujeto.idUsuario(),
            porRevocacionBasica,
            motivo,
            instante));
  }

  private SolicitudServicio solicitudVisible(UsuarioAutenticado sujeto, Long idSolicitudServicio) {
    SolicitudServicio solicitud =
        solicitudes.findById(idSolicitudServicio).orElseThrow(this::noEncontrada);
    if (!esParticipante(sujeto, solicitud)) {
      throw noEncontrada();
    }
    return solicitud;
  }

  /**
   * El prestador destinatario, sin cargar la solicitud ni el servicio en la transacción.
   *
   * <p>Contratar bloquea el perfil antes que la solicitud, así que necesita saber de quién es el
   * perfil primero. Cargar aquí una entidad dejaría obsoleta su lectura posterior al bloqueo.
   */
  Long idPrestadorDe(UsuarioAutenticado sujeto, Long idSolicitudServicio) {
    PartesDeSolicitud partes =
        solicitudes.buscarPartes(idSolicitudServicio).orElseThrow(this::noEncontrada);
    Long idPrestador =
        servicios.idPrestadorDe(partes.idServicioPublicado()).orElseThrow(this::noEncontrada);
    if (!sujeto.idUsuario().equals(partes.idCliente()) && !sujeto.idUsuario().equals(idPrestador)) {
      throw noEncontrada();
    }
    return idPrestador;
  }

  SolicitudServicio solicitudBloqueada(UsuarioAutenticado sujeto, Long idSolicitudServicio) {
    SolicitudServicio solicitud =
        solicitudes.bloquearPorId(idSolicitudServicio).orElseThrow(this::noEncontrada);
    if (!esParticipante(sujeto, solicitud)) {
      throw noEncontrada();
    }
    return solicitud;
  }

  ParticipacionEnSolicitud participacionDe(SolicitudServicio solicitud) {
    return new ParticipacionEnSolicitud(
        solicitud.getIdSolicitudServicio(),
        solicitud.getIdCliente(),
        servicioDe(solicitud).idPrestador(),
        solicitud.getEstadoActual(),
        llegoAAceptada(solicitud),
        peticiones.existsByIdSolicitudServicioAndEstado(
            solicitud.getIdSolicitudServicio(), EstadoPeticionContacto.AUTORIZADA));
  }

  private boolean llegoAAceptada(SolicitudServicio solicitud) {
    return solicitud.getEstadoActual() == EstadoSolicitud.ACEPTADA
        || cambios.existsByIdSolicitudServicioAndEstadoNuevo(
            solicitud.getIdSolicitudServicio(), EstadoSolicitud.ACEPTADA);
  }

  private boolean esParticipante(UsuarioAutenticado sujeto, SolicitudServicio solicitud) {
    if (solicitud.getIdCliente().equals(sujeto.idUsuario())) {
      return true;
    }
    return servicios
        .referenciar(solicitud.getIdServicioPublicado())
        .map(referencia -> referencia.idPrestador().equals(sujeto.idUsuario()))
        .orElse(false);
  }

  private void exigirCliente(UsuarioAutenticado sujeto, SolicitudServicio solicitud) {
    if (!solicitud.getIdCliente().equals(sujeto.idUsuario())) {
      throw transicionNoPermitida();
    }
  }

  private void exigirPrestador(UsuarioAutenticado sujeto, SolicitudServicio solicitud) {
    boolean esDestinatario =
        servicios
            .referenciar(solicitud.getIdServicioPublicado())
            .map(referencia -> referencia.idPrestador().equals(sujeto.idUsuario()))
            .orElse(false);
    if (!esDestinatario) {
      throw transicionNoPermitida();
    }
  }

  private ResumenDeSolicitudServicio resumenDe(SolicitudServicio solicitud) {
    Long idSolicitud = solicitud.getIdSolicitudServicio();
    ReferenciaDeServicio servicio = servicioDe(solicitud);
    ResumenDePerfilPrestador prestador = prestadorDe(servicio.idPrestador());
    return ResumenDeSolicitudServicio.de(
        solicitud,
        servicio.nombre(),
        usuarios.obtener(solicitud.getIdCliente()).nombreCompleto(),
        prestador.idPrestador(),
        prestador.nombrePublico(),
        municipioDe(solicitud).nombreMunicipio(),
        participacionDe(solicitud).tieneChat(),
        ofertas.findById(idSolicitud).map(DatosDeOferta::de).orElse(null),
        acuerdos
            .findFirstByIdSolicitudServicioOrderByNumeroDesc(idSolicitud)
            .map(DatosDeAcuerdo::de)
            .orElse(null),
        ajustes.findById(idSolicitud).map(DatosDeAjuste::de).orElse(null));
  }

  /**
   * @param idEspectador el participante que consulta, o nulo si quien mira es la moderación
   */
  DatosDeSolicitudServicio detalleDe(SolicitudServicio solicitud, Long idEspectador) {
    Long idSolicitud = solicitud.getIdSolicitudServicio();
    ReferenciaDeServicio servicio = servicioDe(solicitud);
    ResumenDePerfilPrestador prestador = prestadorDe(servicio.idPrestador());
    UbicacionDeMunicipio municipio = municipioDe(solicitud);
    List<DatosDeCambioEstadoSolicitud> historial =
        cambios
            .findByIdSolicitudServicioOrderByFechaCambioAscIdCambioEstadoSolicitudAsc(idSolicitud)
            .stream()
            .map(
                cambio ->
                    DatosDeCambioEstadoSolicitud.de(
                        cambio,
                        cambio.esPorRevocacionBasica()
                            ? null
                            : usuarios.obtener(cambio.getIdActor()).nombreCompleto()))
            .toList();
    List<DatosDeAcuerdo> acordados =
        acuerdos.findByIdSolicitudServicioOrderByNumeroAsc(idSolicitud).stream()
            .map(DatosDeAcuerdo::de)
            .toList();
    ParticipacionEnSolicitud participacion = participacionDe(solicitud);
    DatosDePrecio precioVisto =
        solicitud.getPrecioVisto() == null ? null : DatosDePrecio.de(solicitud.getPrecioVisto());
    return new DatosDeSolicitudServicio(
        idSolicitud,
        solicitud.getIdServicioPublicado(),
        servicio.nombre(),
        solicitud.getIdCliente(),
        usuarios.obtener(solicitud.getIdCliente()).nombreCompleto(),
        prestador.idPrestador(),
        prestador.nombrePublico(),
        solicitud.getIdMunicipio(),
        municipio.nombreMunicipio(),
        municipio.nombreDepartamento(),
        solicitud.getDescripcionNecesidad(),
        solicitud.getIndicacionUbicacion(),
        solicitud.getFechaPreferida(),
        solicitud.getEstadoActual(),
        solicitud.getFechaCreacion(),
        solicitud.getFechaActualizacion(),
        precioVisto,
        DatosDePrecio.de(servicio.precio()),
        precioVisto != null && !precioVisto.describe(servicio.precio()),
        ofertas.findById(idSolicitud).map(DatosDeOferta::de).orElse(null),
        acordados.isEmpty() ? null : acordados.getLast(),
        acordados.isEmpty() ? List.of() : acordados.subList(0, acordados.size() - 1),
        ajustes.findById(idSolicitud).map(DatosDeAjuste::de).orElse(null),
        peticiones
            .findFirstByIdSolicitudServicioOrderByIdPeticionContactoDesc(idSolicitud)
            .map(DatosDePeticionContacto::de)
            .orElse(null),
        idEspectador != null && puedePedirContacto(participacion, idEspectador),
        participacion.tieneChat(),
        participacion.admiteMensajesNuevos(),
        historial);
  }

  /**
   * Si esa persona puede pedir conversar antes de contratar.
   *
   * <p>Un rechazo cierra la puerta solo a quien lo recibió, y solo la contraparte la reabre, con
   * una oferta posterior. Lo que cambie quien fue rechazado no cuenta, por grande que sea; tampoco
   * le quita el permiso que la contraparte ya le devolvió.
   */
  boolean puedePedirContacto(ParticipacionEnSolicitud participacion, Long idUsuario) {
    if (participacion.estadoActual() != EstadoSolicitud.PENDIENTE
        || participacion.contactoAutorizado()
        || peticiones.existsByIdSolicitudServicioAndEstado(
            participacion.idSolicitudServicio(), EstadoPeticionContacto.PENDIENTE)) {
      return false;
    }
    return peticiones
        .findFirstByIdSolicitudServicioAndIdSolicitanteOrderByIdPeticionContactoDesc(
            participacion.idSolicitudServicio(), idUsuario)
        .map(
            rechazada ->
                ofertas
                    .findById(participacion.idSolicitudServicio())
                    .filter(
                        oferta ->
                            oferta.ultimaRevisionDeLaContraparteDe(idUsuario)
                                > rechazada.getRevisionAlResponder())
                    .isPresent())
        .orElse(true);
  }

  /** Las dos personas con el nombre que tienen ahora, que es el que conserva el acuerdo. */
  PartesDelAcuerdo partesDe(Long idCliente, Long idPrestador) {
    return new PartesDelAcuerdo(
        idCliente,
        usuarios.obtener(idCliente).nombreCompleto(),
        idPrestador,
        prestadorDe(idPrestador).nombrePublico());
  }

  /** La última revisión de la oferta, 0 si nadie ofertó. */
  int revisionVigente(Long idSolicitudServicio) {
    return ofertas.findById(idSolicitudServicio).map(OfertaSolicitud::getRevision).orElse(0);
  }

  private ReferenciaDeServicio servicioDe(SolicitudServicio solicitud) {
    return servicios
        .referenciar(solicitud.getIdServicioPublicado())
        .orElseThrow(
            () ->
                new IllegalStateException(
                    "La solicitud "
                        + solicitud.getIdSolicitudServicio()
                        + " referencia un servicio que no existe"));
  }

  private ResumenDePerfilPrestador prestadorDe(Long idPrestador) {
    return perfiles
        .resumirPerfil(idPrestador)
        .orElseThrow(
            () -> new IllegalStateException("El prestador " + idPrestador + " no tiene perfil"));
  }

  private UbicacionDeMunicipio municipioDe(SolicitudServicio solicitud) {
    return catalogo
        .describirMunicipio(solicitud.getIdMunicipio())
        .orElseThrow(
            () ->
                new IllegalStateException(
                    "La solicitud "
                        + solicitud.getIdSolicitudServicio()
                        + " referencia un municipio que no existe"));
  }

  private UbicacionDeMunicipio municipioDisponible(Integer idMunicipio) {
    return catalogo
        .describirMunicipio(idMunicipio)
        .filter(UbicacionDeMunicipio::departamentoHabilitado)
        .orElseThrow(
            () ->
                new ErrorDeAplicacion(
                    HttpStatus.BAD_REQUEST,
                    "MUNICIPIO_NO_DISPONIBLE",
                    "El municipio elegido no está disponible en Moica."));
  }

  static void exigirCuentaActiva(UsuarioAutenticado sujeto, String mensaje) {
    if (sujeto.estadoCuenta() != EstadoCuenta.ACTIVA) {
      throw new ErrorDeAplicacion(HttpStatus.FORBIDDEN, "CUENTA_RESTRINGIDA", mensaje);
    }
  }

  private ErrorDeAplicacion noEncontrada() {
    return new ErrorDeAplicacion(
        HttpStatus.NOT_FOUND, "RECURSO_NO_ENCONTRADO", "Esa solicitud no existe.");
  }

  private static ErrorDeAplicacion servicioInexistente() {
    return new ErrorDeAplicacion(
        HttpStatus.NOT_FOUND, "RECURSO_NO_ENCONTRADO", "Ese servicio no existe.");
  }

  static ErrorDeAplicacion transicionNoPermitida() {
    return new ErrorDeAplicacion(
        HttpStatus.CONFLICT, "TRANSICION_NO_PERMITIDA", "Esa solicitud ya no admite esta acción.");
  }
}
