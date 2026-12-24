package com.moica;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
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
 * Aplica {@code V24}, {@code V44} y {@code V45} fuera de orden sobre una base desechable con
 * solicitudes en todos los estados, mensajes, un reporte, contactos y guardados.
 *
 * <p>Solo se apartan esas tres: cualquier otra migración presente, venga de donde venga, queda
 * aplicada antes. Lo histórico no recibe precio visto, oferta, autorización ni acuerdo.
 */
class ActualizacionDeNegociacionIT {

  private static final List<String> PROPIAS = List.of("V24__", "V44__", "V45__");

  @Test
  void laNegociacionNoInventaNadaEnLoQueYaExistia(@TempDir Path previas) throws IOException {
    for (Resource migracion :
        new PathMatchingResourcePatternResolver().getResources("classpath:db/migration/V*.sql")) {
      String nombre = Objects.requireNonNull(migracion.getFilename());
      if (PROPIAS.stream().noneMatch(nombre::startsWith)) {
        try (var contenido = migracion.getInputStream()) {
          Files.copy(contenido, previas.resolve(nombre));
        }
      }
    }
    var postgres = PruebaDeIntegracionConPostgres.POSTGRES;
    new JdbcTemplate(
            new DriverManagerDataSource(
                postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword()))
        .execute("CREATE DATABASE actualizacion_de_negociacion");
    var datos =
        new DriverManagerDataSource(
            postgres
                .getJdbcUrl()
                .replace("/" + postgres.getDatabaseName(), "/actualizacion_de_negociacion"),
            postgres.getUsername(),
            postgres.getPassword());
    Flyway.configure().dataSource(datos).locations("filesystem:" + previas).load().migrate();
    JdbcTemplate jdbc = new JdbcTemplate(datos);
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
        INSERT INTO medio_contacto_prestador (id_prestador, contenido, orden_visualizacion)
        SELECT id_prestador, 'WhatsApp 8888-8888', 0 FROM perfil_prestador;
        INSERT INTO servicio_publicado (id_prestador, id_subcategoria_servicio, nombre, descripcion,
            precio_referencia, estado)
        SELECT id_prestador, (SELECT min(id_subcategoria_servicio) FROM subcategoria_servicio),
            'Servicio', 'Descripción', 800.00, 'ACTIVO' FROM perfil_prestador;
        INSERT INTO solicitud_servicio (id_cliente, id_servicio_publicado, id_municipio,
            descripcion_necesidad, indicacion_ubicacion, estado_actual)
        SELECT u.id_usuario, s.id_servicio_publicado, p.id_municipio_principal, 'Necesidad',
            'Lugar', e.estado
        FROM usuario u, servicio_publicado s, perfil_prestador p,
            (VALUES ('PENDIENTE'), ('RECHAZADA'), ('CANCELADA'), ('ACEPTADA'), ('COMPLETADA'))
                AS e(estado)
        WHERE u.nombre_completo = 'Cliente';
        INSERT INTO cambio_estado_solicitud (id_solicitud_servicio, estado_anterior, estado_nuevo,
            id_actor)
        SELECT id_solicitud_servicio, NULL, 'PENDIENTE', id_cliente FROM solicitud_servicio;
        INSERT INTO mensaje_solicitud (id_solicitud_servicio, id_remitente, contenido)
        SELECT id_solicitud_servicio, id_cliente, 'Mensaje previo'
        FROM solicitud_servicio WHERE estado_actual IN ('ACEPTADA', 'COMPLETADA');
        INSERT INTO caso_moderacion (id_solicitud_servicio, id_reportante, id_reportado, motivo,
            descripcion)
        SELECT id_solicitud_servicio, id_cliente,
            (SELECT id_prestador FROM perfil_prestador), 'Motivo', 'Descripción'
        FROM solicitud_servicio WHERE estado_actual = 'ACEPTADA';
        INSERT INTO servicio_guardado (id_usuario, id_servicio_publicado)
        SELECT id_usuario, id_servicio_publicado FROM usuario, servicio_publicado
        WHERE nombre_completo = 'Cliente'
        """);
    var antes = instantanea(jdbc);

    var actualizacion =
        Flyway.configure()
            .dataSource(datos)
            .locations("classpath:db/migration")
            .outOfOrder(true)
            .load()
            .migrate();

    assertThat(actualizacion.migrationsExecuted).isEqualTo(PROPIAS.size());
    assertThat(instantanea(jdbc)).isEqualTo(antes);
    assertThat(
            jdbc.queryForList(
                "SELECT DISTINCT visibilidad_contactos FROM perfil_prestador", String.class))
        .containsExactly("TRAS_CONTRATAR");
    assertThat(
            jdbc.queryForObject(
                """
                SELECT count(*) FROM solicitud_servicio
                WHERE precio_visto IS NULL AND moneda_vista IS NULL AND modalidad_vista IS NULL
                  AND unidad_vista IS NULL AND negociable_visto IS NULL
                """,
                Integer.class))
        .isEqualTo(5);
    assertThat(
            jdbc.queryForObject(
                "SELECT (SELECT count(*) FROM oferta_solicitud)"
                    + " + (SELECT count(*) FROM peticion_contacto)"
                    + " + (SELECT count(*) FROM acuerdo_servicio)",
                Integer.class))
        .isZero();
  }

  private static List<List<Map<String, Object>>> instantanea(JdbcTemplate jdbc) {
    return List.of(
        jdbc.queryForList(
            "SELECT id_solicitud_servicio, id_cliente, id_servicio_publicado, id_municipio,"
                + " descripcion_necesidad, indicacion_ubicacion, fecha_preferida, estado_actual,"
                + " fecha_creacion, fecha_actualizacion FROM solicitud_servicio ORDER BY 1"),
        jdbc.queryForList("SELECT * FROM cambio_estado_solicitud ORDER BY 1"),
        jdbc.queryForList("SELECT * FROM mensaje_solicitud ORDER BY 1"),
        jdbc.queryForList("SELECT * FROM caso_moderacion ORDER BY 1"),
        jdbc.queryForList("SELECT * FROM medio_contacto_prestador ORDER BY 1"),
        jdbc.queryForList("SELECT * FROM servicio_publicado ORDER BY 1"),
        jdbc.queryForList("SELECT * FROM servicio_guardado ORDER BY 1, 2"),
        jdbc.queryForList("SELECT * FROM usuario ORDER BY 1"));
  }
}
