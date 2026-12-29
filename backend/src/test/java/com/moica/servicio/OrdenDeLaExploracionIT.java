package com.moica.servicio;

import static org.assertj.core.api.Assertions.assertThat;

import com.moica.servicio.dto.OrdenDeBusqueda;
import com.moica.servicio.repository.BusquedaDeServiciosRepository;
import com.moica.servicio.repository.BusquedaDeServiciosRepository.Criterios;
import jakarta.persistence.EntityManagerFactory;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.beans.factory.annotation.Autowired;
import tools.jackson.databind.JsonNode;

/** Órdenes, paginación y etiquetas relacionadas (#118, C6 a C13). */
class OrdenDeLaExploracionIT extends EscenarioDeBusqueda {

  @Autowired private BusquedaDeServiciosRepository busquedas;
  @Autowired private EntityManagerFactory fabrica;

  // --- Mejor calificados (C8 y C9) ---------------------------------------------

  @Test
  void ordenaPorLaNotaPonderadaYMuestraLaReal() {
    prepararCasoDeControl();

    JsonNode pagina = explorar("?orden=CALIFICACION");

    assertThat(completos(pagina)).containsExactly("María", "José", "Andrea", "Carlos", "Daniel");
    JsonNode carlos = pagina.get("completos").get(3).get("reputacionPrestador");
    assertThat(carlos.get("promedio").asDouble()).isEqualTo(5.0);
    assertThat(carlos.get("cantidad").asInt()).isEqualTo(1);
    JsonNode daniel = pagina.get("completos").get(4).get("reputacionPrestador");
    assertThat(daniel.get("promedio").isNull()).isTrue();
    assertThat(daniel.get("cantidad").asInt()).isZero();
  }

  @Test
  void elPesoDeLaMediaCambiaElOrdenYVariosAnunciosNoMultiplicanLasReseñas() {
    prepararCasoDeControl();
    // Con más peso cuenta más la cantidad; casi sin peso, el promedio a secas.
    assertThat(ordenCon("1000")).startsWith("José", "María", "Andrea", "Carlos");
    assertThat(ordenCon("0.0001")).startsWith("Andrea", "Carlos", "María", "José");

    for (int i = 0; i < 5; i++) {
      publicarDe(prestador("Carlos"), "Fontanería", "Carlos " + i, "X", "Bodas", "HP");
    }
    assertThat(completos(explorar("?orden=CALIFICACION")))
        .startsWith("María", "José", "Andrea")
        .endsWith("Daniel");
  }

  @Test
  void laMediaGeneralNoDependeDeLosFiltrosNiDeLaReputacionComoCliente() {
    prepararCasoDeControl();
    long daniel = prestador("Daniel");
    long servicio = publicarDe(daniel, "Mecánica", "Daniel mecánico", "X");
    calificar(daniel, "CLIENTE", servicio, 50, 250);

    // Con «Carlos» y «Andrea» solos, la media del filtro sería 5 y empatarían.
    assertThat(completos(explorar("?orden=CALIFICACION&etiqueta=pocas")))
        .containsExactly("Andrea", "Carlos");
    assertThat(completos(explorar("?orden=CALIFICACION")).subList(4, 6))
        .containsExactlyInAnyOrder("Daniel", "Daniel mecánico");
  }

  @Test
  void empatesYCatalogoSinCalificacionesQuedanPorPublicacion() {
    long uno = publicarDe(prestador("Uno"), "Fontanería", "Uno", "X");
    long dos = publicarDe(prestador("Dos"), "Fontanería", "Dos", "X");
    publicadoEl(uno, "2026-02-01T00:00:00Z");
    publicadoEl(dos, "2026-01-01T00:00:00Z");
    assertThat(completos(explorar("?orden=CALIFICACION"))).containsExactly("Uno", "Dos");

    calificar(prestador("Uno"), "PRESTADOR", uno, 2, 9);
    calificar(prestador("Dos"), "PRESTADOR", dos, 2, 9);
    assertThat(completos(explorar("?orden=CALIFICACION"))).containsExactly("Uno", "Dos");
  }

  /** C = 4,2: los cuatro suman 1225 en 253 y el relleno, que no es visible, 875 en 247. */
  private void prepararCasoDeControl() {
    calificado("Daniel", 0, 0);
    calificado("Carlos", 1, 5, "Pocas");
    calificado("Andrea", 12, 60, "Pocas");
    calificado("José", 153, 734);
    calificado("María", 87, 426);
    calificado("Relleno", 247, 875);
    jdbc.update(
        "UPDATE perfil_prestador SET disponibilidad = 'NO_DISPONIBLE' WHERE id_prestador = ?",
        prestador("Relleno"));
    assertThat(
            jdbc.queryForObject("SELECT avg(puntuacion) FROM calificacion_usuario", Double.class))
        .isEqualTo(4.2);
  }

  private void calificado(String nombre, int cantidad, int total, String... tags) {
    long servicio = publicarDe(prestador(nombre), "Fontanería", nombre, "X", tags);
    if (cantidad > 0) {
      calificar(prestador(nombre), "PRESTADOR", servicio, cantidad, total);
    }
  }

  private List<String> ordenCon(String peso) {
    return busquedas
        .pagina(
            new Criterios("", List.of(), null, null, null, Set.of(), null),
            "CALIFICACION",
            new BigDecimal(peso),
            0,
            50)
        .stream()
        .map(
            fila ->
                jdbc.queryForObject(
                    "SELECT nombre FROM servicio_publicado WHERE id_servicio_publicado = ?",
                    String.class,
                    fila.id()))
        .toList();
  }

  // --- Precio (C10 y C11) --------------------------------------------------------

  @Test
  void elPrecioSeOrdenaPorGruposSinCompararUnidadesDistintas() {
    conPrecio("A convenir", null, null, null);
    conPrecio("Referencia 1", "1", null, null);
    conPrecio("Visita 50", "50", "FIJO", "OTRA", "visita");
    conPrecio("Metro 25", "25", "FIJO", "METRO_CUADRADO");
    conPrecio("Desde hora 90", "90", "DESDE", "HORA");
    conPrecio("Hora 150", "150", "FIJO", "HORA");
    conPrecio("Hora 200", "200", "FIJO", "HORA");
    conPrecio("Desde 400", "400", "DESDE", "TRABAJO");
    conPrecio("Desde 300", "300", "DESDE", "TRABAJO");
    conPrecio("Fijo 600", "600", "FIJO", "TRABAJO");
    conPrecio("Fijo 500", "500", "FIJO", "TRABAJO");

    assertThat(completos(explorar("?orden=PRECIO_ASC")))
        .containsExactly(
            "Fijo 500",
            "Fijo 600",
            "Desde 300",
            "Desde 400",
            "Hora 150",
            "Hora 200",
            "Desde hora 90",
            "Metro 25",
            "Visita 50",
            "Referencia 1",
            "A convenir");
    assertThat(completos(explorar("?orden=PRECIO_DESC")))
        .containsExactly(
            "Fijo 600",
            "Fijo 500",
            "Desde 400",
            "Desde 300",
            "Hora 200",
            "Hora 150",
            "Desde hora 90",
            "Metro 25",
            "Visita 50",
            "Referencia 1",
            "A convenir");
  }

  @Test
  void lasUnidadesPropiasDistintasNoSeIntercalanAunqueSeEscribanParecido() {
    conPrecio("Fijo 500", "500", "FIJO", "TRABAJO");
    conPrecio("Desde 400", "400", "DESDE", "TRABAJO");
    conPrecio("Medio 100", "100", "FIJO", "OTRA", "1/2 kg");
    conPrecio("Rango 200", "200", "FIJO", "OTRA", "1-2 kg");
    conPrecio("Medio 300", "300", "FIJO", "OTRA", "1/2  KG");
    conPrecio("Rango 50", "50", "FIJO", "OTRA", "1-2 kg");
    conPrecio("Desde medio 10", "10", "DESDE", "OTRA", "1/2 kg");
    conPrecio("Sesión 30", "30", "FIJO", "OTRA", "Sesión");
    conPrecio("Sesion 20", "20", "FIJO", "OTRA", "sesion");
    conPrecio("A convenir", null, null, null);

    List<String> ascendente =
        List.of(
            "Fijo 500",
            "Desde 400",
            "Rango 50",
            "Rango 200",
            "Medio 100",
            "Medio 300",
            "Desde medio 10",
            "Sesion 20",
            "Sesión 30",
            "A convenir");
    assertThat(completos(explorar("?orden=PRECIO_ASC"))).isEqualTo(ascendente);
    assertThat(completos(explorar("?orden=PRECIO_DESC")))
        .containsExactly(
            "Fijo 500",
            "Desde 400",
            "Rango 200",
            "Rango 50",
            "Medio 300",
            "Medio 100",
            "Desde medio 10",
            "Sesión 30",
            "Sesion 20",
            "A convenir");
    // Los grupos también quedan enteros al pasar de una página a otra.
    List<String> recorridos = new ArrayList<>();
    for (int pagina = 1; pagina <= 4; pagina++) {
      recorridos.addAll(completos(explorar("?orden=PRECIO_ASC&tamano=3&pagina=" + pagina)));
    }
    assertThat(recorridos).isEqualTo(ascendente);
  }

  @Test
  void elTopeSoloAdmiteTotalesFijosAunqueQuedenEnOtraPagina() {
    conPrecio("Fijo 500", "500", "FIJO", "TRABAJO");
    conPrecio("Fijo 500.01", "500.01", "FIJO", "TRABAJO");
    conPrecio("Desde 400", "400", "DESDE", "TRABAJO");
    conPrecio("Hora 150", "150", "FIJO", "HORA");
    conPrecio("Metro 25", "25", "FIJO", "METRO_CUADRADO");
    conPrecio("Referencia 100", "100", null, null);
    conPrecio("A convenir", null, null, null);

    // El de 500 es el más antiguo: con páginas de uno, filtrar después de cortar lo perdería.
    JsonNode pagina = explorar("?precioMaximo=500&tamano=1");

    assertThat(completos(pagina)).containsExactly("Fijo 500");
    assertThat(pagina.get("totalCompletos").asInt()).isEqualTo(1);
    assertThat(pagina.get("sinTotalComparable").asInt()).isEqualTo(5);
    assertThat(explorar("").get("sinTotalComparable").asInt()).isZero();
  }

  @Test
  void elOrdenElegidoSeAplicaDentroDeCadaBloque() {
    renombrar(conPrecio("x", "900", "FIJO", "TRABAJO"), "Destape de baño");
    renombrar(conPrecio("x", "800", "FIJO", "TRABAJO"), "Baño: destape");
    renombrar(conPrecio("x", "100", "FIJO", "TRABAJO"), "Baño nuevo");
    renombrar(conPrecio("x", "50", "FIJO", "TRABAJO"), "Destape");

    JsonNode pagina = explorar("?orden=PRECIO_ASC&texto=" + codificar("destape de baño"));

    assertThat(completos(pagina)).containsExactly("Baño: destape", "Destape de baño");
    assertThat(parciales(pagina)).containsExactly("Destape", "Baño nuevo");
  }

  private void renombrar(long servicio, String nombre) {
    jdbc.update(
        "UPDATE servicio_publicado SET nombre = ? WHERE id_servicio_publicado = ?",
        nombre,
        servicio);
  }

  // --- Más recientes (C12) ---------------------------------------------------------

  @Test
  void sinTextoVaPrimeroLoPublicadoHaceMenosYEditarOReactivarNoLoCambia() {
    aprobarBasica(administradora(CORREO_ADMIN));
    long borradorAntiguo = idDe(crearServicio("Borrador antiguo"));
    assertThat(fechaDePublicacion(borradorAntiguo)).isNull();
    long primero = idDe(crearServicio("Publicado primero"));
    activar(primero);
    activar(borradorAntiguo);

    JsonNode pagina = explorar("");
    assertThat(pagina.get("orden").asString()).isEqualTo("RECIENTES");
    assertThat(completos(pagina)).containsExactly("Borrador antiguo", "Publicado primero");

    Object original = fechaDePublicacion(primero);
    navegador.put(
        RUTA_SERVICIOS_PROPIOS + "/" + primero,
        solicitudDeServicio("Editado", idSubcategoria("Fontanería")));
    desactivar(primero);
    activar(primero);

    assertThat(fechaDePublicacion(primero)).isEqualTo(original);
    assertThat(completos(explorar(""))).containsExactly("Borrador antiguo", "Editado");
  }

  private Object fechaDePublicacion(long servicio) {
    return jdbc.queryForMap(
            "SELECT fecha_publicacion FROM servicio_publicado WHERE id_servicio_publicado = ?",
            servicio)
        .get("fecha_publicacion");
  }

  // --- Paginación (C13) --------------------------------------------------------------

  @ParameterizedTest
  @EnumSource
  void lasPaginasRecorrenTodoSinRepetirNiPerderAlCruzarBloquesYEmpates(OrdenDeBusqueda orden) {
    for (int i = 0; i < 7; i++) {
      conPrecio("Destape de baño", "500", "FIJO", "TRABAJO");
      conPrecio("Destape", i % 2 == 0 ? "500" : "400", "DESDE", "TRABAJO");
    }
    jdbc.update("UPDATE servicio_publicado SET fecha_publicacion = '2026-01-01T00:00:00Z'");
    String consulta = "?texto=" + codificar("destape baño") + "&orden=" + orden;
    List<Long> deUnaVez = ids(explorar(consulta + "&tamano=50"));
    assertThat(deUnaVez).hasSize(14);

    for (int tamano : new int[] {1, 3, 5}) {
      List<Long> porPaginas = new ArrayList<>();
      for (int pagina = 1; pagina <= (14 + tamano - 1) / tamano; pagina++) {
        porPaginas.addAll(ids(explorar(consulta + "&tamano=" + tamano + "&pagina=" + pagina)));
      }
      assertThat(porPaginas).as("páginas de %s", tamano).isEqualTo(deUnaVez);
      assertThat(new HashSet<>(porPaginas)).hasSize(14);
    }

    JsonNode cruce = explorar(consulta + "&tamano=5&pagina=2");
    assertThat(completos(cruce)).hasSize(2);
    assertThat(parciales(cruce)).hasSize(3);
    JsonNode despues = explorar(consulta + "&tamano=5&pagina=99");
    assertThat(ids(despues)).isEmpty();
    assertThat(despues.get("totalCompletos").asInt()).isEqualTo(7);
    assertThat(despues.get("totalParciales").asInt()).isEqualTo(7);
  }

  private static List<Long> ids(JsonNode pagina) {
    List<Long> ids = new ArrayList<>();
    for (String bloque : List.of("completos", "parciales")) {
      pagina.get(bloque).forEach(uno -> ids.add(uno.get("idServicioPublicado").asLong()));
    }
    return ids;
  }

  // --- Etiquetas relacionadas (C6 y C7) ------------------------------------------------

  @Test
  void sugiereSoloLasRelacionadasQueDarianResultadosConLosDemasFiltros() {
    publicar("Organización y decoración", "Decoración", "X", "Boda");
    long vestidos = publicar("Confección de prendas", "Vestidos", "X", "Vestido de novia");
    publicarDe(prestador("Otra"), "Maquillaje y estética", "Maquillaje", "X", "Maquillaje social");

    JsonNode bodas = explorar("?etiqueta=bodas");
    // Una relacionada no agrega servicios a la búsqueda exacta.
    assertThat(completos(bodas)).containsExactly("Decoración");
    assertThat(relacionadas(bodas)).containsExactly("Vestidos de novia", "Maquillaje social");
    // Escribir una grafía equivalente da lo mismo.
    assertThat(relacionadas(explorar("?etiqueta=BODA"))).isEqualTo(relacionadas(bodas));

    // El filtro de categoría deja vacío uno de los destinos.
    assertThat(
            relacionadas(
                explorar("?etiqueta=bodas&idCategoria=" + idCategoria("Moda y confección"))))
        .containsExactly("Vestidos de novia");
    assertThat(relacionadas(explorar("?etiqueta=bodas&precioMaximo=500"))).isEmpty();
    assertThat(relacionadas(explorar("?etiqueta=bodas&texto=maquillaje")))
        .containsExactly("Maquillaje social");

    jdbc.update(
        "UPDATE servicio_publicado SET estado = 'INACTIVO' WHERE id_servicio_publicado = ?",
        vestidos);
    assertThat(relacionadas(explorar("?etiqueta=bodas"))).containsExactly("Maquillaje social");
    jdbc.update(
        "UPDATE usuario SET estado_cuenta = 'SUSPENDIDA_PERMANENTE' WHERE id_usuario = ?",
        prestador("Otra"));
    assertThat(relacionadas(explorar("?etiqueta=bodas"))).isEmpty();
  }

  @Test
  void ofreceAlternativasSinResultadosExactosYNadaSiNoHayRelaciones() {
    publicar("Reparación de equipos", "Laptops HP", "X", "HP");

    JsonNode lenovo = explorar("?etiqueta=Lenovo");
    assertThat(completos(lenovo)).isEmpty();
    assertThat(relacionadas(lenovo)).containsExactly("HP");

    assertThat(relacionadas(explorar("?etiqueta=Gypsum"))).isEmpty();
    assertThat(relacionadas(explorar("?etiqueta=" + codificar("Término nuevo")))).isEmpty();
    assertThat(relacionadas(explorar("?etiqueta=" + codificar("#")))).isEmpty();
    assertThat(relacionadas(explorar(""))).isEmpty();
  }

  @Test
  void lasRelacionesCargadasNoRepitenEquivalentesNiLlevanASiMismas() {
    assertThat(jdbc.queryForObject("SELECT count(*) FROM relacion_etiqueta", Integer.class))
        .isEqualTo(48);
    assertThat(
            jdbc.queryForObject(
                """
                SELECT count(*) FROM relacion_etiqueta r
                JOIN equivalencia_etiqueta q ON q.clave IN (r.clave, r.clave_relacionada)
                """,
                Integer.class))
        .isZero();
  }

  // --- Consultas por página ------------------------------------------------------------

  @Test
  void elNumeroDeConsultasNoDependeDeCuantasTarjetasHay() {
    publicarDe(prestador("Uno"), "Fontanería", "Servicio", "X", "Bodas");
    long conUna = consultas("?texto=servicio+x&etiqueta=bodas");
    List<String> subcategorias =
        jdbc.queryForList(
            "SELECT DISTINCT nombre FROM subcategoria_servicio ORDER BY 1 LIMIT 20", String.class);
    for (String subcategoria : subcategorias) {
      publicarDe(prestador("De " + subcategoria), subcategoria, "Servicio", "X", "Bodas");
    }

    assertThat(consultas("?texto=servicio+x&etiqueta=bodas")).isEqualTo(conUna);
  }

  /** Las de Hibernate. Las de la búsqueda usan JDBC y son siempre las mismas cuatro. */
  private long consultas(String consulta) {
    Statistics estadisticas = fabrica.unwrap(SessionFactory.class).getStatistics();
    estadisticas.setStatisticsEnabled(true);
    estadisticas.clear();
    explorar(consulta);
    long cantidad = estadisticas.getPrepareStatementCount();
    estadisticas.setStatisticsEnabled(false);
    return cantidad;
  }

  @Test
  void elListadoAnteriorConservaSuFormaYSuOrden() {
    publicar("Fontanería", "Zeta", "Destape");
    publicar("Fontanería", "Alfa", "Destape");

    JsonNode lista = json(abrirNavegador().get(RUTA_SERVICIOS_PUBLICOS + "?texto=destape"));

    assertThat(lista.isArray()).isTrue();
    assertThat(lista).hasSize(2);
    assertThat(lista.get(0).get("nombre").asString()).isEqualTo("Alfa");
    assertThat(lista.get(1).get("nombre").asString()).isEqualTo("Zeta");
  }
}
