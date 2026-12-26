package com.moica;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

/**
 * Aplica {@code V33} fuera de orden y {@code V91} sobre una base desechable que ya tiene {@code
 * V90} y un anuncio en cada una de las nueve subcategorías anteriores, con sus referencias.
 */
class ActualizacionDeCatalogoIT {

  @Test
  void v33YV91ReclasificanSinCambiarIdentificadoresNiReferencias(@TempDir Path previas)
      throws IOException {
    JdbcTemplate jdbc = baseConV90(previas, "actualizacion_de_catalogo");
    anunciarEnCadaSubcategoria(jdbc);
    var antes = instantanea(jdbc);

    actualizar(jdbc);
    assertThat(instantanea(jdbc)).isEqualTo(antes);
    assertThat(
            jdbc.queryForList(
                """
                SELECT s.nombre || ' > ' || c.nombre || ' > ' || sc.nombre
                FROM servicio_publicado s
                JOIN subcategoria_servicio sc USING (id_subcategoria_servicio)
                JOIN categoria_servicio c USING (id_categoria_servicio)
                WHERE s.id_categoria_secundaria IS NULL
                """,
                String.class))
        .containsExactlyInAnyOrder(
            "Plomería > Construcción y reparaciones > Fontanería",
            "Electricidad > Construcción y reparaciones > Electricidad",
            "Carpintería > Construcción y reparaciones > Carpintería",
            "Maquillaje > Belleza y cuidado personal > Maquillaje y estética",
            "Barbería/peluquería > Belleza y cuidado personal > Peluquería y barbería",
            "Uñas > Belleza y cuidado personal > Manicura y pedicura",
            "Reparación de computadoras > Tecnología > Reparación de equipos",
            "Diseño gráfico > Diseño y audiovisual > Diseño gráfico",
            "Soporte técnico > Tecnología > Redes y soporte técnico");
  }

  /** Homónimos en otra categoría y destinos ya ocupados: V31 permite ambos. */
  @Test
  void v91NoTocaHomonimosAjenosNiPisaDestinosOcupados(@TempDir Path previas) throws IOException {
    JdbcTemplate jdbc = baseConV90(previas, "actualizacion_con_ajenos");
    jdbc.execute(
        """
        INSERT INTO categoria_servicio (nombre, descripcion)
        VALUES ('Tecnología', 'Ajena'), ('Diseño y audiovisual', 'Ajena');
        INSERT INTO subcategoria_servicio (id_categoria_servicio, nombre)
        SELECT c.id_categoria_servicio, s.nombre
        FROM (VALUES
            ('Belleza y cuidado personal', 'Plomería'),
            ('Belleza y cuidado personal', 'Diseño gráfico'),
            ('Belleza y cuidado personal', 'Soporte técnico'),
            ('Belleza y cuidado personal', 'Maquillaje y estética'),
            ('Hogar y mantenimiento', 'Fontanería'),
            ('Diseño y audiovisual', 'Diseño gráfico')) AS s(categoria, nombre)
        JOIN categoria_servicio c ON c.nombre = s.categoria
        """);
    anunciarEnCadaSubcategoria(jdbc);
    var antes = instantanea(jdbc);
    var clasificacionAntes = clasificacion(jdbc);

    actualizar(jdbc);

    assertThat(instantanea(jdbc)).isEqualTo(antes);
    Map<Integer, String> esperada = new LinkedHashMap<>(clasificacionAntes);
    esperada.replaceAll(
        (id, ruta) ->
            switch (ruta) {
              case "Hogar y mantenimiento > Plomería" -> "Construcción y reparaciones > Plomería";
              case "Hogar y mantenimiento > Fontanería" ->
                  "Construcción y reparaciones > Fontanería";
              case "Hogar y mantenimiento > Electricidad" ->
                  "Construcción y reparaciones > Electricidad";
              case "Hogar y mantenimiento > Carpintería" ->
                  "Construcción y reparaciones > Carpintería";
              case "Belleza y cuidado personal > Barbería/peluquería" ->
                  "Belleza y cuidado personal > Peluquería y barbería";
              case "Belleza y cuidado personal > Uñas" ->
                  "Belleza y cuidado personal > Manicura y pedicura";
              case "Tecnología y servicios digitales > Reparación de computadoras" ->
                  "Tecnología y servicios digitales > Reparación de equipos";
              case "Tecnología y servicios digitales > Soporte técnico" ->
                  "Tecnología y servicios digitales > Redes y soporte técnico";
              default -> ruta;
            });
    assertThat(clasificacion(jdbc)).containsAllEntriesOf(esperada);
    assertThat(
            jdbc.queryForList(
                "SELECT descripcion FROM categoria_servicio WHERE descripcion = 'Ajena'",
                String.class))
        .hasSize(2);
  }

  private static Map<Integer, String> clasificacion(JdbcTemplate jdbc) {
    Map<Integer, String> rutas = new LinkedHashMap<>();
    jdbc.query(
        "SELECT sc.id_subcategoria_servicio, c.nombre || ' > ' || sc.nombre"
            + " FROM subcategoria_servicio sc JOIN categoria_servicio c"
            + " USING (id_categoria_servicio) ORDER BY 1",
        fila -> {
          rutas.put(fila.getInt(1), fila.getString(2));
        });
    return rutas;
  }

  private static JdbcTemplate baseConV90(Path previas, String base) throws IOException {
    for (Resource migracion :
        new PathMatchingResourcePatternResolver().getResources("classpath:db/migration/V*.sql")) {
      String nombre = Objects.requireNonNull(migracion.getFilename());
      if (!nombre.startsWith("V33__") && !nombre.startsWith("V91__")) {
        try (var contenido = migracion.getInputStream()) {
          Files.copy(contenido, previas.resolve(nombre));
        }
      }
    }
    var postgres = PruebaDeIntegracionConPostgres.POSTGRES;
    new JdbcTemplate(
            new DriverManagerDataSource(
                postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword()))
        .execute("CREATE DATABASE " + base);
    var datos =
        new DriverManagerDataSource(
            postgres.getJdbcUrl().replace("/" + postgres.getDatabaseName(), "/" + base),
            postgres.getUsername(),
            postgres.getPassword());
    Flyway.configure().dataSource(datos).locations("filesystem:" + previas).load().migrate();
    JdbcTemplate jdbc = new JdbcTemplate(datos);
    return jdbc;
  }

  private static void actualizar(JdbcTemplate jdbc) {
    var actualizacion =
        Flyway.configure()
            .dataSource(Objects.requireNonNull(jdbc.getDataSource()))
            .locations("classpath:db/migration")
            .outOfOrder(true)
            .load()
            .migrate();
    assertThat(actualizacion.migrationsExecuted).isEqualTo(2);
  }

  private static void anunciarEnCadaSubcategoria(JdbcTemplate jdbc) {
    jdbc.execute(
        """
        INSERT INTO usuario (nombre_completo, correo_electronico, clave_hash)
        VALUES ('Cliente', 'previo.cliente@moica.test', 'x'),
               ('Prestador', 'previo.prestador@moica.test', 'x');
        INSERT INTO perfil_prestador (id_prestador, nombre_publico, descripcion, tipo_prestador,
            id_municipio_principal, descripcion_cobertura)
        SELECT id_usuario, 'Taller', 'Descripción', 'INDEPENDIENTE',
            (SELECT min(id_municipio) FROM municipio), 'Cobertura'
        FROM usuario WHERE nombre_completo = 'Prestador';
        INSERT INTO servicio_publicado (id_prestador, id_subcategoria_servicio, nombre, descripcion,
            precio_referencia, estado)
        SELECT p.id_prestador, s.id_subcategoria_servicio, s.nombre, 'Anuncio previo', 499.99,
            'ACTIVO'
        FROM perfil_prestador p, subcategoria_servicio s;
        INSERT INTO imagen_servicio_publicado (id_servicio_publicado, url_imagen)
        SELECT id_servicio_publicado, 'https://imagenes.moica.test/x.png' FROM servicio_publicado;
        INSERT INTO solicitud_servicio (id_cliente, id_servicio_publicado, id_municipio,
            descripcion_necesidad, indicacion_ubicacion, estado_actual)
        SELECT u.id_usuario, s.id_servicio_publicado, p.id_municipio_principal, 'Necesidad',
            'Lugar', 'PENDIENTE'
        FROM usuario u, servicio_publicado s, perfil_prestador p
        WHERE u.nombre_completo = 'Cliente';
        INSERT INTO servicio_guardado (id_usuario, id_servicio_publicado)
        SELECT id_usuario, id_servicio_publicado FROM usuario, servicio_publicado
        WHERE nombre_completo = 'Cliente'
        """);
  }

  private static List<List<Map<String, Object>>> instantanea(JdbcTemplate jdbc) {
    return List.of(
        jdbc.queryForList(
            "SELECT id_servicio_publicado, id_prestador, id_subcategoria_servicio, nombre,"
                + " descripcion, precio_referencia, estado, fecha_creacion, fecha_actualizacion"
                + " FROM servicio_publicado ORDER BY 1"),
        jdbc.queryForList("SELECT * FROM imagen_servicio_publicado ORDER BY 1"),
        jdbc.queryForList("SELECT * FROM solicitud_servicio ORDER BY 1"),
        jdbc.queryForList("SELECT * FROM servicio_guardado ORDER BY 1, 2"));
  }
}
