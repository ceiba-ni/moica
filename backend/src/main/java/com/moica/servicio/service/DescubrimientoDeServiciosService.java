package com.moica.servicio.service;

import com.moica.calificacion.dto.ReputacionPorRol;
import com.moica.calificacion.entity.RolCalificado;
import com.moica.calificacion.service.ReputacionService;
import com.moica.catalogo.dto.ClasificacionDeServicio;
import com.moica.catalogo.service.CatalogoDeServiciosService;
import com.moica.catalogo.service.EquivalenciasDeEtiquetasService;
import com.moica.comun.error.ErrorDeAplicacion;
import com.moica.portafolio.service.TrabajoPortafolioService;
import com.moica.prestador.dto.DatosPublicosDePrestador;
import com.moica.prestador.entity.EstadoDisponibilidad;
import com.moica.prestador.service.MedioContactoService;
import com.moica.prestador.service.PerfilPrestadorService;
import com.moica.servicio.dto.DatosDeImagenDeServicio;
import com.moica.servicio.dto.DetallePublicoDeServicio;
import com.moica.servicio.dto.PerfilPublicoDePrestador;
import com.moica.servicio.dto.ResumenPublicoDeServicio;
import com.moica.servicio.entity.EstadoServicio;
import com.moica.servicio.entity.ServicioPublicado;
import com.moica.servicio.repository.ImagenServicioPublicadoRepository;
import com.moica.servicio.repository.ServicioPublicadoRepository;
import com.moica.solicitud.service.SolicitudServicioService;
import com.moica.usuario.service.UsuarioService;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Stream;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Lectura pública de servicios y prestadores.
 *
 * <p>El listado y el detalle solo entregan un servicio {@code ACTIVO} de cuenta {@code ACTIVA},
 * prestador {@code DISPONIBLE} y verificación al menos básica. Un identificador que no cumpla eso
 * responde 404, igual que uno inexistente.
 *
 * <p>El perfil de un prestador verificado con cuenta operativa sigue visible si no está disponible:
 * el portafolio permanece, los servicios no se listan y {@code admiteContratacion} queda en falso.
 *
 * <p>Cada superficie lleva además la reputación real del prestador, que es de la persona y no del
 * servicio concreto. El listado la resuelve <em>en bloque</em>, con una consulta agrupada para
 * todos los prestadores de la página: pedirla tarjeta por tarjeta añadiría una consulta por
 * tarjeta. Quien todavía no tiene calificaciones recibe el agregado vacío, con promedio nulo; no se
 * inventa un cero que rebajaría una nota inexistente.
 *
 * <p>Cada operación lee un <b>único momento</b> de la base ({@code REPEATABLE_READ}). Con el
 * aislamiento por omisión, la visibilidad se comprobaría en una consulta y el contenido se leería
 * en otra posterior: si entre ambas el prestador oculta el servicio y lo edita, un visitante
 * recibiría un texto que nunca fue público. Así recibe lo que ya era público o un 404. Son
 * transacciones de solo lectura: no toman bloqueos ni pueden fallar por serialización. Quien
 * muestre este contenido desde una transacción propia debe abrirla con el mismo aislamiento.
 *
 * <p>Los contactos del perfil son la excepción: se leen después, en otra transacción. Protegerlos
 * también debe alcanzar a quien ya estaba cargando la página.
 */
@Service
@Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
public class DescubrimientoDeServiciosService {

  private final ServicioPublicadoRepository servicios;
  private final ImagenServicioPublicadoRepository imagenes;
  private final PerfilPrestadorService perfiles;
  private final CatalogoDeServiciosService catalogo;
  private final TrabajoPortafolioService portafolio;
  private final UsuarioService usuarios;
  private final ReputacionService reputaciones;
  private final SolicitudServicioService solicitudes;
  private final MedioContactoService contactos;
  private final EtiquetasDeServicioService etiquetas;
  private final EquivalenciasDeEtiquetasService equivalencias;
  private final TransactionTemplate unSoloMomento;

  public DescubrimientoDeServiciosService(
      ServicioPublicadoRepository servicios,
      ImagenServicioPublicadoRepository imagenes,
      PerfilPrestadorService perfiles,
      CatalogoDeServiciosService catalogo,
      TrabajoPortafolioService portafolio,
      UsuarioService usuarios,
      ReputacionService reputaciones,
      SolicitudServicioService solicitudes,
      MedioContactoService contactos,
      EtiquetasDeServicioService etiquetas,
      EquivalenciasDeEtiquetasService equivalencias,
      PlatformTransactionManager transacciones) {
    this.servicios = servicios;
    this.imagenes = imagenes;
    this.perfiles = perfiles;
    this.catalogo = catalogo;
    this.portafolio = portafolio;
    this.usuarios = usuarios;
    this.reputaciones = reputaciones;
    this.solicitudes = solicitudes;
    this.contactos = contactos;
    this.etiquetas = etiquetas;
    this.equivalencias = equivalencias;
    this.unSoloMomento = new TransactionTemplate(transacciones);
    this.unSoloMomento.setReadOnly(true);
    this.unSoloMomento.setIsolationLevel(TransactionDefinition.ISOLATION_REPEATABLE_READ);
  }

  /**
   * Listado público combinando texto, categoría o subcategoría, municipio y etiqueta.
   *
   * <p>El texto encuentra nombres y descripciones que lo contengan y, si <em>completo</em> equivale
   * a una etiqueta, también los servicios que la llevan. «maquillaje para bodas» no se interpreta
   * por partes. Nada de esto cambia el orden.
   */
  public List<ResumenPublicoDeServicio> buscar(
      String texto,
      Short idCategoria,
      Integer idSubcategoria,
      Integer idMunicipio,
      String etiqueta) {
    boolean filtraPorEtiqueta = etiqueta != null && !etiqueta.isBlank();
    Set<String> clavesDeEtiqueta =
        filtraPorEtiqueta ? equivalencias.clavesDelGrupo(etiqueta) : Set.of();
    if (filtraPorEtiqueta && clavesDeEtiqueta.isEmpty()) {
      // «#» pide una etiqueta que no existe: es ningún resultado, no el catálogo entero.
      return List.of();
    }
    String literal = textoDeBusqueda(texto);
    Set<String> clavesDelTexto = literal == null ? Set.of() : equivalencias.clavesDelGrupo(texto);

    List<ServicioPublicado> encontrados =
        servicios.buscarPublicos(
            literal,
            idCategoria,
            idSubcategoria,
            idMunicipio,
            sinQuedarVacia(clavesDelTexto),
            filtraPorEtiqueta,
            sinQuedarVacia(clavesDeEtiqueta));
    Map<Long, String> coincidentes =
        filtraPorEtiqueta
            ? etiquetas.coincidentesEn(idsDe(encontrados.stream()), clavesDeEtiqueta)
            : etiquetas.coincidentesEn(
                idsDe(encontrados.stream().filter(servicio -> !contiene(servicio, texto))),
                clavesDelTexto);

    // Una sola consulta agrupada para todos los prestadores de la página, antes
    // de armar las tarjetas. Dos servicios del mismo prestador comparten
    // agregado porque la reputación es de la persona.
    Map<Long, ReputacionPorRol> porPrestador =
        reputaciones.reputacionesDePrestadores(
            encontrados.stream().map(ServicioPublicado::getIdPrestador).distinct().toList());

    // Un resultado sin perfil publicable se omite, en lugar de tumbar el listado entero.
    return encontrados.stream()
        .flatMap(
            servicio ->
                perfiles.describirPerfilPublicable(servicio.getIdPrestador()).stream()
                    .map(
                        prestador ->
                            aResumen(
                                servicio,
                                prestador,
                                porPrestador.get(servicio.getIdPrestador()),
                                coincidentes.get(servicio.getIdServicioPublicado()))))
        .toList();
  }

  /** Detalle público de un servicio visible. */
  public DetallePublicoDeServicio detallar(Long idServicio) {
    ServicioPublicado servicio =
        servicios.buscarPublicoPorId(idServicio).orElseThrow(this::servicioNoEncontrado);
    DatosPublicosDePrestador prestador =
        perfiles
            .describirPerfilPublicable(servicio.getIdPrestador())
            .orElseThrow(this::servicioNoEncontrado);
    return DetallePublicoDeServicio.de(
        servicio,
        clasificacionDe(servicio),
        etiquetas.visiblesDe(idServicio),
        imagenesDe(servicio),
        prestador,
        reputaciones.reputacionDe(servicio.getIdPrestador(), RolCalificado.PRESTADOR));
  }

  /**
   * Perfil público de un prestador verificado con cuenta operativa.
   *
   * <p>Si no está disponible, el perfil y el portafolio siguen visibles, los servicios no se listan
   * y {@code admiteContratacion} queda en falso.
   *
   * <p>Son dos transacciones propias y seguidas, y nunca la de quien llama, que queda suspendida.
   * La primera lee el perfil en un solo momento. La segunda decide después si los contactos siguen
   * siendo públicos. Heredar una transacción abierta rompería una de las dos: con {@code
   * REPEATABLE_READ} el permiso sería el de una instantánea anterior y con {@code READ_COMMITTED}
   * el contenido mezclaría momentos.
   *
   * <p>Por eso solo se ve lo confirmado: los cambios pendientes de quien llama todavía no son
   * públicos.
   */
  @Transactional(propagation = Propagation.NOT_SUPPORTED)
  public PerfilPublicoDePrestador perfilPublico(Long idPrestador) {
    PerfilPublicoDePrestador perfil =
        Objects.requireNonNull(unSoloMomento.execute(estado -> perfilSinContactos(idPrestador)));
    return perfil.conContactos(contactos.publicadosPor(idPrestador).orElse(null));
  }

  private PerfilPublicoDePrestador perfilSinContactos(Long idPrestador) {
    DatosPublicosDePrestador prestador =
        prestadorVisible(idPrestador).orElseThrow(this::prestadorNoEncontrado);

    // El perfil y todas sus tarjetas son del mismo prestador, así que el
    // agregado se calcula una vez y se reparte.
    ReputacionPorRol reputacion = reputaciones.reputacionDe(idPrestador, RolCalificado.PRESTADOR);

    List<ResumenPublicoDeServicio> publicados =
        prestador.disponibilidad() == EstadoDisponibilidad.DISPONIBLE
            ? servicios
                .findByIdPrestadorAndEstadoOrderByNombreAscIdServicioPublicadoAsc(
                    idPrestador, EstadoServicio.ACTIVO)
                .stream()
                .map(servicio -> aResumen(servicio, prestador, reputacion, null))
                .toList()
            : List.of();

    return PerfilPublicoDePrestador.de(
        prestador,
        portafolio.listarPublicos(idPrestador),
        publicados,
        reputacion,
        solicitudes.trabajosCompletadosDe(idPrestador));
  }

  /** La tarjeta de un servicio solo mientras el público pueda verlo. */
  public Optional<ResumenPublicoDeServicio> resumenVisible(Long idServicio) {
    return servicios
        .buscarPublicoPorId(idServicio)
        .flatMap(
            servicio ->
                perfiles
                    .describirPerfilPublicable(servicio.getIdPrestador())
                    .map(
                        prestador ->
                            aResumen(
                                servicio,
                                prestador,
                                reputaciones.reputacionDe(
                                    servicio.getIdPrestador(), RolCalificado.PRESTADOR),
                                null)));
  }

  /** El prestador solo mientras su perfil público exista, esté disponible o no. */
  public Optional<DatosPublicosDePrestador> prestadorVisible(Long idPrestador) {
    return perfiles
        .describirPerfilPublicable(idPrestador)
        .filter(datos -> usuarios.esCuentaOperativa(datos.idPrestador()));
  }

  private ResumenPublicoDeServicio aResumen(
      ServicioPublicado servicio,
      DatosPublicosDePrestador prestador,
      ReputacionPorRol reputacion,
      String etiquetaCoincidente) {
    return ResumenPublicoDeServicio.de(
        servicio,
        clasificacionDe(servicio),
        etiquetaCoincidente,
        imagenesDe(servicio),
        prestador,
        reputacion);
  }

  private static List<Long> idsDe(Stream<ServicioPublicado> encontrados) {
    return encontrados.map(ServicioPublicado::getIdServicioPublicado).toList();
  }

  /** Si el nombre o la descripción ya explican el resultado y no hace falta nombrar la etiqueta. */
  private static boolean contiene(ServicioPublicado servicio, String texto) {
    String buscado = (texto == null) ? "" : texto.strip().toLowerCase(Locale.ROOT);
    return servicio.getNombre().toLowerCase(Locale.ROOT).contains(buscado)
        || servicio.getDescripcion().toLowerCase(Locale.ROOT).contains(buscado);
  }

  /** Una condición {@code IN} necesita algún valor: la clave vacía no la tiene ninguna fila. */
  private static Set<String> sinQuedarVacia(Set<String> claves) {
    return claves.isEmpty() ? Set.of("") : claves;
  }

  private ClasificacionDeServicio clasificacionDe(ServicioPublicado servicio) {
    return catalogo
        .describir(servicio.getIdSubcategoriaServicio(), servicio.getIdCategoriaSecundaria())
        .orElseThrow(
            () ->
                new IllegalStateException(
                    "El servicio "
                        + servicio.getIdServicioPublicado()
                        + " referencia una subcategoría que no existe"));
  }

  private List<DatosDeImagenDeServicio> imagenesDe(ServicioPublicado servicio) {
    return imagenes
        .findByIdServicioPublicadoOrderByOrdenVisualizacionAscIdImagenServicioPublicadoAsc(
            servicio.getIdServicioPublicado())
        .stream()
        .map(DatosDeImagenDeServicio::de)
        .toList();
  }

  private static String textoDeBusqueda(String texto) {
    if (texto == null) {
      return null;
    }
    String normalizado = texto.strip().toLowerCase(Locale.ROOT);
    if (normalizado.isEmpty()) {
      return null;
    }
    // Lo que escribe la persona se busca tal cual: sus % y _ no son comodines.
    String literal = normalizado.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    return "%" + literal + "%";
  }

  private ErrorDeAplicacion servicioNoEncontrado() {
    return new ErrorDeAplicacion(
        HttpStatus.NOT_FOUND, "RECURSO_NO_ENCONTRADO", "Ese servicio no existe.");
  }

  private ErrorDeAplicacion prestadorNoEncontrado() {
    return new ErrorDeAplicacion(
        HttpStatus.NOT_FOUND, "RECURSO_NO_ENCONTRADO", "Ese prestador no existe.");
  }
}
