package com.moica.servicio;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;

import com.moica.NavegadorDePrueba;
import com.moica.servicio.service.EtiquetasDeServicioService;
import java.net.http.HttpResponse;
import java.sql.Connection;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.concurrent.CompletableFuture;
import java.util.function.Supplier;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.HttpStatus;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.util.AopTestUtils;

/**
 * Una lectura pública que coincide con la retirada de un servicio (#115, hallazgo H6 de la
 * auditoría de I2).
 *
 * <p>La respuesta puede ser la que ya era pública o ninguna, pero nunca lo que se escribió después
 * de dejar de ser visible. Las carreras se ordenan con bloqueos: la lectura comprueba que el
 * servicio es público y se detiene en {@code municipio}; entonces se oculta y se edita.
 */
class LecturaPublicaCoherenteIT extends EscenarioDeServicio {

  private static final String IMAGEN_PRIVADA = "https://imagenes.moica.test/privada.webp";

  @MockitoSpyBean private EtiquetasDeServicioService etiquetas;

  private long id;

  @BeforeEach
  void publicar() {
    aprobarBasica(administradora(CORREO_ADMIN));
    id = idDe(navegador.post(RUTA_SERVICIOS_PROPIOS, servicio("Público", "Bodas")));
    assertThat(activar(id).statusCode()).isEqualTo(HttpStatus.OK.value());
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "UPDATE servicio_publicado SET estado = 'INACTIVO'",
        "UPDATE perfil_prestador SET disponibilidad = 'NO_DISPONIBLE'",
        "UPDATE perfil_prestador SET nivel_verificacion = 'SIN_VERIFICAR'",
        "UPDATE usuario SET estado_cuenta = 'RESTRINGIDA_TEMPORAL' WHERE correo_electronico = '"
            + CORREO
            + "'"
      })
  void elDetalleNoEntregaLoEscritoDespuesDeOcultarse(String ocultar) throws Exception {
    HttpResponse<String> enCurso =
        mientrasEspera(
            () -> abrirNavegador().get(RUTA_SERVICIOS_PUBLICOS + "/" + id),
            () -> {
              jdbc.update(ocultar);
              escribirEnPrivado();
            });

    assertThat(enCurso.statusCode()).as(enCurso.body()).isEqualTo(HttpStatus.OK.value());
    assertThat(json(enCurso).get("nombre").asString()).isEqualTo("Público");
    assertThat(textos(enCurso)).containsExactly("Bodas");
    assertThat(enCurso.body()).doesNotContain("rivad");
    assertThat(abrirNavegador().get(RUTA_SERVICIOS_PUBLICOS + "/" + id).statusCode())
        .isEqualTo(HttpStatus.NOT_FOUND.value());
  }

  /** Con los mismos pasos que dio la auditoría, por los endpoints del propietario. */
  @Test
  void elDetalleTampocoSiElPropietarioDesactivaYEdita() throws Exception {
    HttpResponse<String> enCurso =
        mientrasEspera(
            () -> abrirNavegador().get(RUTA_SERVICIOS_PUBLICOS + "/" + id),
            () -> desactivarYEditar("Solo privada"));

    assertThat(textos(enCurso)).containsExactly("Bodas");
    assertThat(abrirNavegador().get(RUTA_SERVICIOS_PUBLICOS + "/" + id).statusCode())
        .isEqualTo(HttpStatus.NOT_FOUND.value());
  }

  /** La coincidencia se lee después que los resultados: entre las dos cabe otra edición. */
  @ParameterizedTest
  @ValueSource(strings = {"?etiqueta=bodas", "?texto=bodas"})
  void elListadoNoNombraUnaGrafiaQueNuncaFuePublica(String busqueda) {
    EtiquetasDeServicioService espia = AopTestUtils.getUltimateTargetObject(etiquetas);
    doAnswer(
            lectura -> {
              desactivarYEditar("BoDaS");
              return lectura.callRealMethod();
            })
        .when(espia)
        .coincidentesEn(any(), any());

    var resultados = json(abrirNavegador().get(RUTA_SERVICIOS_PUBLICOS + busqueda));

    assertThat(resultados.size()).isEqualTo(1);
    assertThat(resultados.get(0).get("etiquetaCoincidente").asString()).isEqualTo("Bodas");
  }

  /** Los resultados se eligen en una consulta y sus tarjetas se arman en otras. */
  @Test
  void laExploracionNoArmaTarjetasConLoEscritoDespuesDeOcultarse() {
    EtiquetasDeServicioService espia = AopTestUtils.getUltimateTargetObject(etiquetas);
    doAnswer(
            lectura -> {
              desactivarYEditar("BoDaS");
              return lectura.callRealMethod();
            })
        .when(espia)
        .coincidentesEn(any(), any());

    var pagina = json(abrirNavegador().get(RUTA_SERVICIOS_PUBLICOS + "/busqueda?etiqueta=bodas"));

    assertThat(pagina.get("totalCompletos").asInt()).isEqualTo(1);
    var tarjeta = pagina.get("completos").get(0);
    assertThat(tarjeta.get("nombre").asString()).isEqualTo("Público");
    assertThat(tarjeta.get("etiquetaCoincidente").asString()).isEqualTo("Bodas");
  }

  @Test
  void elPerfilPublicoNoListaLoEditadoCuandoYaNoEstabaDisponible() throws Exception {
    HttpResponse<String> enCurso =
        mientrasEspera(
            () -> abrirNavegador().get(RUTA_PRESTADORES_PUBLICOS + "/" + idDe(CORREO)),
            () -> {
              jdbc.update("UPDATE perfil_prestador SET disponibilidad = 'NO_DISPONIBLE'");
              escribirEnPrivado();
            });

    assertThat(enCurso.statusCode()).isEqualTo(HttpStatus.OK.value());
    assertThat(enCurso.body()).contains("Público").doesNotContain("rivad");
  }

  /** Guardados muestra la misma tarjeta pública dentro de su propia transacción. */
  @Test
  void losGuardadosTampocoMezclanDosMomentos() throws Exception {
    registrar(abrirNavegador(), "ana@moica.test", CLAVE);
    NavegadorDePrueba entrada = abrirNavegador();
    iniciarSesion(entrada, "ana@moica.test", CLAVE);
    NavegadorDePrueba ana = entrada.declarandoCuenta(idDe("ana@moica.test"));
    assertThat(ana.put("/api/guardados/servicios/" + id, Map.of()).statusCode()).isLessThan(300);

    HttpResponse<String> enCurso =
        mientrasEspera(
            () -> ana.get("/api/guardados"),
            () -> {
              jdbc.update("UPDATE servicio_publicado SET estado = 'INACTIVO'");
              escribirEnPrivado();
            });

    assertThat(enCurso.statusCode()).isEqualTo(HttpStatus.OK.value());
    assertThat(enCurso.body()).contains("Público").doesNotContain("rivad");
  }

  // --- Apoyos ----------------------------------------------------------------

  /** Lanza la lectura, la detiene cuando ya pasó el control público, actúa y la deja seguir. */
  private HttpResponse<String> mientrasEspera(
      Supplier<HttpResponse<String>> lectura, Runnable accion) throws Exception {
    CompletableFuture<HttpResponse<String>> enCurso;
    try (Connection retencion = Objects.requireNonNull(jdbc.getDataSource()).getConnection()) {
      retencion.setAutoCommit(false);
      try (Statement bloqueo = retencion.createStatement()) {
        bloqueo.execute("LOCK TABLE municipio IN ACCESS EXCLUSIVE MODE");
        enCurso = CompletableFuture.supplyAsync(lectura);
        esperarAQueAlguienEspereUnBloqueo(jdbc);
        accion.run();
      } finally {
        retencion.rollback();
      }
    }
    return enCurso.get();
  }

  private void desactivarYEditar(String etiqueta) {
    assertThat(desactivar(id).statusCode()).isEqualTo(HttpStatus.OK.value());
    assertThat(
            navegador
                .put(RUTA_SERVICIOS_PROPIOS + "/" + id, servicio("Público", etiqueta))
                .statusCode())
        .isEqualTo(HttpStatus.OK.value());
  }

  /** Por SQL: una cuenta restringida no puede editar y aquí solo importa el orden. */
  private void escribirEnPrivado() {
    jdbc.update(
        "UPDATE servicio_publicado SET nombre = 'Privado' WHERE id_servicio_publicado = ?", id);
    jdbc.update(
        "UPDATE etiqueta_servicio_publicado SET texto = 'Privada', clave = 'privada'"
            + " WHERE id_servicio_publicado = ?",
        id);
    jdbc.update(
        "INSERT INTO imagen_servicio_publicado (id_servicio_publicado, url_imagen) VALUES (?, ?)",
        id,
        IMAGEN_PRIVADA);
  }

  private Map<String, Object> servicio(String nombre, String... etiquetasDelServicio) {
    Map<String, Object> cuerpo = solicitudDeServicio(nombre, idSubcategoria("Fontanería"));
    cuerpo.put("etiquetas", List.of(etiquetasDelServicio));
    return cuerpo;
  }

  private List<String> textos(HttpResponse<String> detalle) {
    List<String> textos = new ArrayList<>();
    json(detalle).get("etiquetas").forEach(etiqueta -> textos.add(etiqueta.asString()));
    return textos;
  }
}
