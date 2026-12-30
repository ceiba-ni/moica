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
import com.moica.servicio.dto.FiltrosDeBusqueda;
import com.moica.servicio.dto.OrdenDeBusqueda;
import com.moica.servicio.dto.PaginaDeBusqueda;
import com.moica.servicio.dto.PerfilPublicoDePrestador;
import com.moica.servicio.dto.ResumenPublicoDeServicio;
import com.moica.servicio.entity.EstadoServicio;
import com.moica.servicio.entity.ImagenServicioPublicado;
import com.moica.servicio.entity.ServicioPublicado;
import com.moica.servicio.repository.BusquedaDeServiciosRepository;
import com.moica.servicio.repository.BusquedaDeServiciosRepository.Criterios;
import com.moica.servicio.repository.BusquedaDeServiciosRepository.Fila;
import com.moica.servicio.repository.ImagenServicioPublicadoRepository;
import com.moica.servicio.repository.ServicioPublicadoRepository;
import com.moica.solicitud.service.SolicitudServicioService;
import com.moica.usuario.service.UsuarioService;
import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.QueryTimeoutException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.TransactionTimedOutException;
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
 * servicio concreto. Quien todavía no tiene calificaciones recibe el agregado vacío, con promedio
 * nulo; no se inventa un cero que rebajaría una nota inexistente.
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

  private static final Logger LOG = LoggerFactory.getLogger(DescubrimientoDeServiciosService.class);

  /** Un título completo cabe entero. Más que eso no es una búsqueda. */
  private static final int MAXIMO_DE_TEXTO = 150;

  /**
   * Cada concepto se compara con todos los textos de cada servicio visible, así que el costo crece
   * con ellos. En 150 caracteres caben cincuenta palabras de dos letras; una búsqueda real no pasa
   * de unas pocas.
   */
  private static final int MAXIMO_DE_CONCEPTOS = 12;

  /**
   * La web abandona a los diez segundos. Con cuatro, a quien espera una conexión ocupada por otra
   * búsqueda le alcanza el tiempo para recibir su respuesta.
   */
  private static final int SEGUNDOS_POR_BUSQUEDA = 4;

  /**
   * Las búsquedas que se atienden a la vez. Las demás esperan sin ocupar una conexión: Moica tiene
   * diez, y las que sobran son para abrir un servicio, un perfil o cualquier otra cosa.
   *
   * <p>Cuenta por instancia; con varias, cada una tiene también sus propias conexiones.
   */
  private static final int BUSQUEDAS_A_LA_VEZ = 6;

  /** Sumados a los de la búsqueda, siguen por debajo de los diez que espera la web. */
  private static final int SEGUNDOS_DE_ESPERA = 3;

  static final int MAXIMO_POR_PAGINA = 50;

  /** El mayor importe que admite {@code precio_referencia}. */
  private static final BigDecimal PRECIO_MAXIMO = new BigDecimal("9999999999.99");

  private final ServicioPublicadoRepository servicios;
  private final BusquedaDeServiciosRepository busquedas;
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
  private final PropiedadesDeBusqueda propiedades;
  private final TransactionTemplate unSoloMomento;
  private final TransactionTemplate unaBusqueda;
  private final Semaphore turnos = new Semaphore(BUSQUEDAS_A_LA_VEZ, true);

  public DescubrimientoDeServiciosService(
      ServicioPublicadoRepository servicios,
      BusquedaDeServiciosRepository busquedas,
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
      PropiedadesDeBusqueda propiedades,
      PlatformTransactionManager transacciones) {
    this.servicios = servicios;
    this.busquedas = busquedas;
    this.propiedades = propiedades;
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
    this.unSoloMomento = lecturaDeUnSoloMomento(transacciones);
    this.unaBusqueda = lecturaDeUnSoloMomento(transacciones);
    this.unaBusqueda.setTimeout(SEGUNDOS_POR_BUSQUEDA);
  }

  private static TransactionTemplate lecturaDeUnSoloMomento(
      PlatformTransactionManager transacciones) {
    TransactionTemplate lectura = new TransactionTemplate(transacciones);
    lectura.setReadOnly(true);
    lectura.setIsolationLevel(TransactionDefinition.ISOLATION_REPEATABLE_READ);
    return lectura;
  }

  /**
   * Una página de la exploración pública, ya filtrada, separada en bloques y ordenada.
   *
   * <p>Todo —filtros, orden, totales y etiquetas relacionadas— se decide en la base sobre el
   * catálogo visible completo, nunca sobre una página ya cortada. Las reglas de nivel, puntuación y
   * desempate están en {@link BusquedaDeServiciosRepository}.
   *
   * <p>Espera su turno antes de tomar una conexión. Si no lo consigue en {@value
   * #SEGUNDOS_DE_ESPERA} segundos, no llega a empezar. Si después no termina en {@value
   * #SEGUNDOS_POR_BUSQUEDA}, PostgreSQL la cancela y la conexión queda libre.
   *
   * @throws ErrorDeAplicacion si el texto, el tope o la página no son válidos, o si tardó demasiado
   */
  @Transactional(propagation = Propagation.NOT_SUPPORTED)
  public PaginaDeBusqueda explorar(FiltrosDeBusqueda filtros) {
    exigirFiltrosValidos(filtros);
    if (!consigueTurno()) {
      LOG.warn("Una búsqueda pública esperó {} segundos sin conseguir turno", SEGUNDOS_DE_ESPERA);
      throw busquedaDemorada();
    }
    try {
      return Objects.requireNonNull(unaBusqueda.execute(estado -> buscarPagina(filtros)));
    } catch (RuntimeException fallo) {
      if (!seAgotoElTiempo(fallo)) {
        throw fallo;
      }
      LOG.warn("Una búsqueda pública superó los {} segundos", SEGUNDOS_POR_BUSQUEDA);
      throw busquedaDemorada();
    } finally {
      turnos.release();
    }
  }

  private boolean consigueTurno() {
    try {
      return turnos.tryAcquire(SEGUNDOS_DE_ESPERA, TimeUnit.SECONDS);
    } catch (InterruptedException interrumpida) {
      Thread.currentThread().interrupt();
      return false;
    }
  }

  private static ErrorDeAplicacion busquedaDemorada() {
    return new ErrorDeAplicacion(
        HttpStatus.SERVICE_UNAVAILABLE,
        "BUSQUEDA_DEMORADA",
        "La búsqueda tardó demasiado. Probá con menos palabras o intentalo de nuevo.");
  }

  /** Según en qué paso se agote, la causa llega sola o envuelta por Spring Data. */
  static boolean seAgotoElTiempo(Throwable fallo) {
    for (Throwable causa = fallo; causa != null; causa = causa.getCause()) {
      if (causa instanceof QueryTimeoutException || causa instanceof TransactionTimedOutException) {
        return true;
      }
    }
    return false;
  }

  private PaginaDeBusqueda buscarPagina(FiltrosDeBusqueda filtros) {
    boolean hayTexto = filtros.texto() != null && !filtros.texto().isBlank();
    boolean hayEtiqueta = filtros.etiqueta() != null && !filtros.etiqueta().isBlank();
    OrdenDeBusqueda orden = ordenPara(filtros.orden(), hayTexto);

    ConceptosDeBusqueda.Lectura lectura =
        hayTexto
            ? ConceptosDeBusqueda.leer(
                busquedas.palabrasDe(filtros.texto()), busquedas.equivalencias())
            : new ConceptosDeBusqueda.Lectura("", List.of());
    if (lectura.conceptos().size() > MAXIMO_DE_CONCEPTOS) {
      throw ErrorDeAplicacion.deCampo(
          "texto",
          "La búsqueda tiene demasiadas palabras: usá hasta "
              + MAXIMO_DE_CONCEPTOS
              + " palabras clave.");
    }
    Set<String> clavesDeEtiqueta =
        hayEtiqueta ? equivalencias.clavesDelGrupo(filtros.etiqueta()) : Set.<String>of();
    if ((hayTexto && lectura.conceptos().isEmpty())
        || (hayEtiqueta && clavesDeEtiqueta.isEmpty())) {
      // «para la» y «#» no piden nada concreto: es ningún resultado, no el catálogo entero.
      return new PaginaDeBusqueda(
          List.of(), List.of(), 0, 0, 0, orden, filtros.pagina(), filtros.tamano(), List.of());
    }

    Criterios criterios =
        new Criterios(
            lectura.frase(),
            lectura.conceptos(),
            filtros.idCategoria(),
            filtros.idSubcategoria(),
            filtros.idMunicipio(),
            clavesDeEtiqueta,
            filtros.precioMaximo());
    List<Fila> filas =
        busquedas.pagina(
            criterios,
            orden.name(),
            propiedades.pesoDeLaMedia(),
            (filtros.pagina() - 1L) * filtros.tamano(),
            filtros.tamano());
    Map<Boolean, List<ResumenPublicoDeServicio>> bloques =
        tarjetasPorBloque(filas, clavesDeEtiqueta);
    Fila totales = filas.get(0);
    return new PaginaDeBusqueda(
        bloques.get(false),
        bloques.get(true),
        totales.completos(),
        totales.parciales(),
        totales.sinTotalComparable(),
        orden,
        filtros.pagina(),
        filtros.tamano(),
        hayEtiqueta ? busquedas.relacionadas(criterios) : List.of());
  }

  /** Sin texto no hay relevancia que medir: se ven primero los más recientes. */
  private static OrdenDeBusqueda ordenPara(OrdenDeBusqueda pedido, boolean hayTexto) {
    if (pedido == null || (pedido == OrdenDeBusqueda.RELEVANCIA && !hayTexto)) {
      return hayTexto ? OrdenDeBusqueda.RELEVANCIA : OrdenDeBusqueda.RECIENTES;
    }
    return pedido;
  }

  /** PostgreSQL no admite el carácter nulo en un texto: respondería un fallo interno. */
  private static void exigirSinCaracterNulo(String texto) {
    if (texto != null && texto.indexOf('\0') >= 0) {
      throw ErrorDeAplicacion.deCampo(
          "texto", "La búsqueda tiene un carácter que no se puede leer. Escribila de nuevo.");
    }
  }

  private static void exigirFiltrosValidos(FiltrosDeBusqueda filtros) {
    exigirSinCaracterNulo(filtros.texto());
    if (filtros.texto() != null && filtros.texto().strip().length() > MAXIMO_DE_TEXTO) {
      throw ErrorDeAplicacion.deCampo(
          "texto", "La búsqueda es muy larga: usá hasta " + MAXIMO_DE_TEXTO + " caracteres.");
    }
    BigDecimal tope = filtros.precioMaximo();
    if (tope != null
        && (tope.signum() <= 0
            || tope.scale() < 0
            || tope.scale() > 2
            || tope.compareTo(PRECIO_MAXIMO) > 0)) {
      throw ErrorDeAplicacion.deCampo("precioMaximo", "El precio máximo no es un importe válido.");
    }
    if (filtros.pagina() < 1) {
      throw ErrorDeAplicacion.deCampo("pagina", "La primera página es la 1.");
    }
    if (filtros.tamano() < 1 || filtros.tamano() > MAXIMO_POR_PAGINA) {
      throw ErrorDeAplicacion.deCampo(
          "tamano", "El tamaño de página va de 1 a " + MAXIMO_POR_PAGINA + ".");
    }
  }

  /** Las tarjetas de la página en su orden: en {@code true}, las que cumplen solo una parte. */
  private Map<Boolean, List<ResumenPublicoDeServicio>> tarjetasPorBloque(
      List<Fila> filas, Set<String> clavesDeEtiqueta) {
    List<Fila> conServicio = filas.stream().filter(fila -> fila.id() != null).toList();
    List<Long> ids = conServicio.stream().map(Fila::id).toList();
    Map<Long, ServicioPublicado> porId =
        servicios.findAllById(ids).stream()
            .collect(
                Collectors.toMap(ServicioPublicado::getIdServicioPublicado, Function.identity()));

    // Al filtrar por etiqueta se nombra esa; si no, la que explica parte de lo escrito.
    Map<Long, String> explicadas = new HashMap<>();
    if (clavesDeEtiqueta.isEmpty()) {
      conServicio.forEach(fila -> explicadas.put(fila.id(), fila.etiqueta()));
    } else {
      explicadas.putAll(etiquetas.coincidentesEn(ids, clavesDeEtiqueta));
    }

    Set<Long> parciales =
        conServicio.stream().filter(Fila::parcial).map(Fila::id).collect(Collectors.toSet());
    return aResumenes(ids.stream().map(porId::get).toList(), explicadas).stream()
        .collect(
            Collectors.partitioningBy(
                resumen -> parciales.contains(resumen.idServicioPublicado())));
  }

  /**
   * El listado completo, sin páginas, para los clientes anteriores a {@link #explorar}.
   *
   * <p>Combina texto, categoría o subcategoría, municipio y etiqueta.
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
    exigirSinCaracterNulo(texto);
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

    return aResumenes(encontrados, coincidentes);
  }

  /**
   * Las tarjetas de varios servicios, en el mismo orden.
   *
   * <p>Imágenes, perfiles, clasificaciones y reputaciones se leen una vez para todos: el número de
   * consultas no depende de cuántas tarjetas sean.
   */
  private List<ResumenPublicoDeServicio> aResumenes(
      List<ServicioPublicado> encontrados, Map<Long, String> coincidentes) {
    if (encontrados.isEmpty()) {
      return List.of();
    }
    List<Long> idsPrestador =
        encontrados.stream().map(ServicioPublicado::getIdPrestador).distinct().toList();
    Map<Long, DatosPublicosDePrestador> prestadores =
        perfiles.describirPerfilesPublicables(idsPrestador);
    catalogo.precargar(
        encontrados.stream().map(ServicioPublicado::getIdSubcategoriaServicio).distinct().toList());
    Map<Long, List<DatosDeImagenDeServicio>> imagenesPorServicio =
        imagenes
            .findByIdServicioPublicadoInOrderByOrdenVisualizacionAscIdImagenServicioPublicadoAsc(
                idsDe(encontrados.stream()))
            .stream()
            .collect(
                Collectors.groupingBy(
                    ImagenServicioPublicado::getIdServicioPublicado,
                    Collectors.mapping(DatosDeImagenDeServicio::de, Collectors.toList())));

    // Dos servicios del mismo prestador comparten agregado porque la reputación
    // es de la persona.
    Map<Long, ReputacionPorRol> porPrestador = reputaciones.reputacionesDePrestadores(idsPrestador);

    // Un resultado sin perfil publicable se omite, en lugar de tumbar el listado entero.
    return encontrados.stream()
        .filter(servicio -> prestadores.containsKey(servicio.getIdPrestador()))
        .map(
            servicio ->
                ResumenPublicoDeServicio.de(
                    servicio,
                    clasificacionDe(servicio),
                    coincidentes.get(servicio.getIdServicioPublicado()),
                    imagenesPorServicio.getOrDefault(servicio.getIdServicioPublicado(), List.of()),
                    prestadores.get(servicio.getIdPrestador()),
                    porPrestador.get(servicio.getIdPrestador())))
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
