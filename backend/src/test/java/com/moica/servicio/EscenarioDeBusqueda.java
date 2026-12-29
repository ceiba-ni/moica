package com.moica.servicio;

import static org.assertj.core.api.Assertions.assertThat;

import com.moica.catalogo.service.ClaveDeEtiqueta;
import java.net.URLEncoder;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/**
 * Punto de partida de las pruebas de {@code GET /api/servicios/busqueda}.
 *
 * <p>Prestadores, servicios y calificaciones se insertan por SQL porque hacen falta muchos. Que las
 * condiciones que los hacen visibles sean las reales lo comprueba {@code DescubrimientoIT}.
 */
abstract class EscenarioDeBusqueda extends EscenarioDeServicio {

  protected static final String RUTA_BUSQUEDA = "/api/servicios/busqueda";

  /** Un prestador visible, que se crea la primera vez que se nombra. */
  protected long prestador(String nombre) {
    String correo = ClaveDeEtiqueta.de(nombre).replace(' ', '.') + "@moica.test";
    jdbc.update(
        "INSERT INTO usuario (nombre_completo, correo_electronico, clave_hash)"
            + " VALUES (?, ?, 'x') ON CONFLICT DO NOTHING",
        nombre,
        correo);
    long id = idDe(correo);
    jdbc.update(
        """
        INSERT INTO perfil_prestador (id_prestador, nombre_publico, descripcion, tipo_prestador,
            id_municipio_principal, descripcion_cobertura, nivel_verificacion)
        VALUES (?, ?, 'Descripción', 'INDEPENDIENTE', ?, 'Cobertura', 'VERIFICADO_BASICO')
        ON CONFLICT DO NOTHING
        """,
        id,
        nombre,
        idMunicipioManagua());
    return id;
  }

  /** Un servicio visible y a convenir de «Taller», publicado ahora. */
  protected long publicar(String subcategoria, String nombre, String descripcion, String... tags) {
    return publicarDe(prestador("Taller"), subcategoria, nombre, descripcion, tags);
  }

  protected long publicarDe(
      long idPrestador, String subcategoria, String nombre, String descripcion, String... tags) {
    long id =
        Objects.requireNonNull(
            jdbc.queryForObject(
                """
                INSERT INTO servicio_publicado
                    (id_prestador, id_subcategoria_servicio, nombre, descripcion, estado)
                VALUES (?, (SELECT min(id_subcategoria_servicio) FROM subcategoria_servicio
                            WHERE nombre = ?), ?, ?, 'ACTIVO')
                RETURNING id_servicio_publicado
                """,
                Long.class,
                idPrestador,
                subcategoria,
                nombre,
                descripcion));
    for (int i = 0; i < tags.length; i++) {
      jdbc.update(
          "INSERT INTO etiqueta_servicio_publicado (id_servicio_publicado, posicion, texto, clave)"
              + " VALUES (?, ?, ?, ?)",
          id,
          i + 1,
          tags[i],
          ClaveDeEtiqueta.de(tags[i]));
    }
    return id;
  }

  /** Un servicio con precio. La modalidad nula es una referencia anterior a {@code V32}. */
  protected long conPrecio(String nombre, String importe, String modalidad, String unidad) {
    return conPrecio(nombre, importe, modalidad, unidad, null);
  }

  protected long conPrecio(
      String nombre, String importe, String modalidad, String unidad, String propia) {
    long id = publicar("Fontanería", nombre, "Trabajo de prueba");
    jdbc.update(
        """
        UPDATE servicio_publicado
        SET precio_referencia = CAST(? AS NUMERIC), modalidad_precio = ?, unidad_precio = ?,
            unidad_personalizada = ?, precio_negociable = CASE WHEN ? THEN FALSE END
        WHERE id_servicio_publicado = ?
        """,
        importe,
        modalidad,
        unidad,
        propia,
        modalidad != null,
        id);
    return id;
  }

  /** Calificaciones de uno a cinco que suman {@code total}, cada una de su propia solicitud. */
  protected void calificar(long calificado, String rol, long servicio, int cantidad, int total) {
    long calificador = prestador("Quien califica");
    jdbc.update(
        """
        WITH pedidas AS (
          INSERT INTO solicitud_servicio (id_cliente, id_servicio_publicado, id_municipio,
              descripcion_necesidad, indicacion_ubicacion, estado_actual)
          SELECT ?, ?, ?, 'Necesidad', 'Ubicación', 'COMPLETADA' FROM generate_series(1, ?)
          RETURNING id_solicitud_servicio AS id
        )
        INSERT INTO calificacion_usuario
            (id_solicitud_servicio, id_calificador, id_calificado, rol_calificado, puntuacion)
        SELECT id, ?, ?, ?,
               ? / ? + CASE WHEN row_number() OVER (ORDER BY id) <= ? % ? THEN 1 ELSE 0 END
        FROM pedidas
        """,
        calificador,
        servicio,
        idMunicipioManagua(),
        cantidad,
        calificador,
        calificado,
        rol,
        total,
        cantidad,
        total,
        cantidad);
  }

  protected void publicadoEl(long servicio, String fecha) {
    jdbc.update(
        "UPDATE servicio_publicado SET fecha_publicacion = CAST(? AS TIMESTAMPTZ)"
            + " WHERE id_servicio_publicado = ?",
        fecha,
        servicio);
  }

  protected JsonNode explorar(String consulta) {
    HttpResponse<String> respuesta = abrirNavegador().get(RUTA_BUSQUEDA + consulta);
    assertThat(respuesta.statusCode()).as(respuesta.body()).isEqualTo(HttpStatus.OK.value());
    return json(respuesta);
  }

  protected JsonNode porTexto(String texto) {
    return explorar("?texto=" + codificar(texto));
  }

  protected static List<String> completos(JsonNode pagina) {
    return nombres(pagina, "completos");
  }

  protected static List<String> parciales(JsonNode pagina) {
    return nombres(pagina, "parciales");
  }

  protected static List<String> relacionadas(JsonNode pagina) {
    List<String> textos = new ArrayList<>();
    pagina.get("etiquetasRelacionadas").forEach(texto -> textos.add(texto.asString()));
    return textos;
  }

  protected static String codificar(String texto) {
    return URLEncoder.encode(texto, StandardCharsets.UTF_8);
  }

  private static List<String> nombres(JsonNode pagina, String bloque) {
    List<String> nombres = new ArrayList<>();
    pagina.get(bloque).forEach(servicio -> nombres.add(servicio.get("nombre").asString()));
    return nombres;
  }
}
