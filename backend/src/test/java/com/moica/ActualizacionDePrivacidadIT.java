package com.moica;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Objects;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

/** Aplica {@code V53} sobre una base con calificaciones y casos escritos antes de ella. */
class ActualizacionDePrivacidadIT {

  private static final String COLUMNAS_PREVIAS =
      "id_calificacion_usuario, id_solicitud_servicio, id_calificador, id_calificado,"
          + " rol_calificado, puntuacion, comentario, fecha_creacion";

  /** La inserción del código anterior: no nombra ninguna de las columnas nuevas. */
  private static final String INSERCION_ANTERIOR =
      """
      INSERT INTO calificacion_usuario (id_solicitud_servicio, id_calificador, id_calificado,
          rol_calificado, puntuacion, comentario)
      SELECT s.id_solicitud_servicio, s.id_cliente, p.id_prestador, 'PRESTADOR', 2, 'Texto previo'
      FROM solicitud_servicio s, perfil_prestador p
      WHERE s.descripcion_necesidad = ?
      """;

  @Test
  void loEscritoAntesQuedaPrivadoIntactoYSePuedeVolverAtras(@TempDir Path previas)
      throws IOException {
    for (Resource migracion :
        new PathMatchingResourcePatternResolver().getResources("classpath:db/migration/V*.sql")) {
      String nombre = Objects.requireNonNull(migracion.getFilename());
      if (!nombre.startsWith("V53__")) {
        try (var contenido = migracion.getInputStream()) {
          Files.copy(contenido, previas.resolve(nombre));
        }
      }
    }
    var postgres = PruebaDeIntegracionConPostgres.POSTGRES;
    new JdbcTemplate(
            new DriverManagerDataSource(
                postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword()))
        .execute("CREATE DATABASE actualizacion_de_privacidad");
    var datos =
        new DriverManagerDataSource(
            postgres
                .getJdbcUrl()
                .replace("/" + postgres.getDatabaseName(), "/actualizacion_de_privacidad"),
            postgres.getUsername(),
            postgres.getPassword());
    Flyway.configure().dataSource(datos).locations("filesystem:" + previas).load().migrate();
    JdbcTemplate jdbc = new JdbcTemplate(datos);
    jdbc.execute(
        """
        INSERT INTO usuario (nombre_completo, correo_electronico, clave_hash)
        VALUES ('Prestador', 'prestador@moica.test', 'x'), ('Cliente', 'cliente@moica.test', 'x');
        INSERT INTO perfil_prestador (id_prestador, nombre_publico, descripcion, tipo_prestador,
            id_municipio_principal, descripcion_cobertura)
        SELECT id_usuario, 'Taller', 'Descripción', 'INDEPENDIENTE',
            (SELECT min(id_municipio) FROM municipio), 'Cobertura'
        FROM usuario WHERE nombre_completo = 'Prestador';
        INSERT INTO servicio_publicado (id_prestador, id_subcategoria_servicio, nombre,
            descripcion, estado)
        SELECT id_prestador, (SELECT min(id_subcategoria_servicio) FROM subcategoria_servicio),
            'Reparación', 'Descripción', 'ACTIVO'
        FROM perfil_prestador;
        INSERT INTO solicitud_servicio (id_cliente, id_servicio_publicado, id_municipio,
            descripcion_necesidad, indicacion_ubicacion, estado_actual)
        SELECT u.id_usuario, s.id_servicio_publicado, m.id_municipio, n, 'Ficticia', 'COMPLETADA'
        FROM usuario u, servicio_publicado s, unnest(ARRAY['antes', 'despues']) n,
            (SELECT min(id_municipio) AS id_municipio FROM municipio) m
        WHERE u.nombre_completo = 'Cliente'
        """);
    jdbc.update(INSERCION_ANTERIOR, "antes");
    jdbc.execute(
        """
        INSERT INTO caso_moderacion (id_solicitud_servicio, id_reportante, id_reportado, motivo,
            descripcion)
        SELECT id_solicitud_servicio, id_calificador, id_calificado, 'Motivo', 'Hechos'
        FROM calificacion_usuario
        """);
    var antes = jdbc.queryForList("SELECT " + COLUMNAS_PREVIAS + " FROM calificacion_usuario");

    var actualizacion =
        Flyway.configure()
            .dataSource(datos)
            .locations("classpath:db/migration")
            .outOfOrder(true)
            .load()
            .migrate();

    assertThat(actualizacion.migrationsExecuted).isEqualTo(1);
    assertThat(jdbc.queryForList("SELECT " + COLUMNAS_PREVIAS + " FROM calificacion_usuario"))
        .isEqualTo(antes);
    jdbc.update(INSERCION_ANTERIOR, "despues");
    assertThat(
            jdbc.queryForObject(
                """
                SELECT count(DISTINCT referencia_publica) FROM calificacion_usuario
                WHERE visibilidad = 'PRIVADO' AND fecha_visibilidad IS NULL
                  AND id_caso_retiro IS NULL
                """,
                Integer.class))
        .as("la previa y la que inserte el código anterior son privadas")
        .isEqualTo(2);
    // Ni a mano se publica en bloque lo que nadie autorizó.
    assertThatThrownBy(
            () -> jdbc.update("UPDATE calificacion_usuario SET visibilidad = 'PUBLICO_ANONIMO'"))
        .isInstanceOf(DataIntegrityViolationException.class);
    // El reporte de solicitud conserva su unicidad.
    assertThatThrownBy(
            () ->
                jdbc.update(
                    """
                    INSERT INTO caso_moderacion (id_solicitud_servicio, id_reportante,
                        id_reportado, motivo, descripcion)
                    SELECT id_solicitud_servicio, id_reportante, id_reportado, 'Otro', 'Hechos'
                    FROM caso_moderacion
                    """))
        .isInstanceOf(DataIntegrityViolationException.class);

    // La vuelta atrás que documenta db/migration/README.md, con un comentario ya retirado.
    jdbc.execute(
        """
        INSERT INTO caso_moderacion (id_solicitud_servicio, id_calificacion_usuario, id_reportante,
            id_reportado, motivo, descripcion)
        SELECT id_solicitud_servicio, id_calificacion_usuario, id_calificado, id_calificador,
            'Motivo', 'Hechos'
        FROM calificacion_usuario;
        UPDATE calificacion_usuario c SET id_caso_retiro = k.id_caso_moderacion
        FROM caso_moderacion k WHERE k.id_calificacion_usuario = c.id_calificacion_usuario;
        INSERT INTO medida_administrativa (codigo, nombre, nivel_severidad,
            estado_cuenta_resultante, requiere_fecha_fin)
        VALUES ('SUSPENSION', 'Suspensión', 3, 'SUSPENDIDA_TEMPORAL', TRUE);
        -- Una medida nacida de un comentario y otra, ajena a él, del reporte de la solicitud.
        UPDATE caso_moderacion SET fecha_fin_medida_actual = now() + interval '7 days',
            id_medida_administrativa_actual = (SELECT id_medida_administrativa
                FROM medida_administrativa)
        WHERE id_caso_moderacion IN (SELECT max(id_caso_moderacion) FROM caso_moderacion
            GROUP BY id_reportado);
        UPDATE usuario SET estado_cuenta = 'SUSPENDIDA_TEMPORAL',
            fecha_fin_estado_cuenta = now() + interval '7 days'
        """);
    jdbc.execute(vueltaAtras());
    assertThat(jdbc.queryForObject("SELECT count(*) FROM caso_moderacion", Integer.class))
        .as("solo queda el reporte de la solicitud")
        .isEqualTo(1);
    assertThat(
            jdbc.queryForList(
                "SELECT " + COLUMNAS_PREVIAS + " FROM calificacion_usuario ORDER BY 1 LIMIT 1"))
        .isEqualTo(antes);
    // La medida se va con su caso: sin él nadie podría levantarla ni vencería sola.
    assertThat(
            jdbc.queryForList(
                """
                SELECT nombre_completo FROM usuario
                WHERE estado_cuenta = 'SUSPENDIDA_TEMPORAL' AND fecha_fin_estado_cuenta IS NOT NULL
                """,
                String.class))
        .as("solo sigue limitada la cuenta cuyo caso sigue existiendo")
        .containsExactly("Prestador");
    Flyway.configure().dataSource(datos).locations("filesystem:" + previas).load().validate();

    // Y se puede volver a aplicar: todo empieza privado, como la primera vez.
    assertThat(
            Flyway.configure()
                .dataSource(datos)
                .locations("classpath:db/migration")
                .outOfOrder(true)
                .load()
                .migrate()
                .migrationsExecuted)
        .isEqualTo(1);
    assertThat(
            jdbc.queryForList(
                "SELECT DISTINCT visibilidad FROM calificacion_usuario", String.class))
        .containsExactly("PRIVADO");
  }

  /** Se lee del propio README para que lo documentado sea lo que se prueba. */
  private static String vueltaAtras() throws IOException {
    String guia = Files.readString(Path.of("src/main/resources/db/migration/README.md"));
    int bloque = guia.indexOf("```sql", guia.indexOf("vuelta-atras-v53"));
    return guia.substring(bloque + "```sql".length(), guia.indexOf("```", bloque + 6));
  }
}
