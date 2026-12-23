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
 * Aplica {@code V32} fuera de orden sobre una base desechable que ya tiene el resto de las
 * migraciones, {@code V60} y {@code V90} incluidas, servicios publicados con y sin importe y
 * guardados de una cuenta.
 */
class ActualizacionDePreciosIT {

  @Test
  void v32ConservaImportesRelacionesYEstadosSinDeducirLaModalidad(@TempDir Path previas)
      throws IOException {
    for (Resource migracion :
        new PathMatchingResourcePatternResolver().getResources("classpath:db/migration/V*.sql")) {
      String nombre = Objects.requireNonNull(migracion.getFilename());
      if (!nombre.startsWith("V32__")) {
        try (var contenido = migracion.getInputStream()) {
          Files.copy(contenido, previas.resolve(nombre));
        }
      }
    }
    var postgres = PruebaDeIntegracionConPostgres.POSTGRES;
    new JdbcTemplate(
            new DriverManagerDataSource(
                postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword()))
        .execute("CREATE DATABASE actualizacion_de_precios");
    var datos =
        new DriverManagerDataSource(
            postgres
                .getJdbcUrl()
                .replace("/" + postgres.getDatabaseName(), "/actualizacion_de_precios"),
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
        INSERT INTO servicio_publicado (id_prestador, id_subcategoria_servicio, nombre, descripcion,
            precio_referencia, estado)
        SELECT id_prestador, (SELECT min(id_subcategoria_servicio) FROM subcategoria_servicio),
            v.nombre, 'Desde C$250 por hora', v.precio, v.estado
        FROM perfil_prestador, (VALUES ('Corte de cabello y perfilado de barba', 250.00, 'ACTIVO'),
            ('Con centavos', 499.99, 'INACTIVO'), ('Máximo', 9999999999.99, 'ACTIVO'),
            ('Sin precio', NULL, 'ACTIVO')) AS v(nombre, precio, estado);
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
        WHERE nombre_completo = 'Cliente';
        INSERT INTO prestador_guardado (id_usuario, id_prestador)
        SELECT id_usuario, id_prestador FROM usuario, perfil_prestador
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

    assertThat(actualizacion.migrationsExecuted).isEqualTo(1);
    assertThat(instantanea(jdbc)).isEqualTo(antes);
    assertThat(
            jdbc.queryForList(
                "SELECT DISTINCT moneda, modalidad_precio, unidad_precio, unidad_personalizada,"
                    + " precio_negociable FROM servicio_publicado"))
        .singleElement()
        .satisfies(
            fila -> {
              assertThat(fila).containsEntry("moneda", "NIO");
              assertThat(fila.values()).filteredOn(Objects::nonNull).hasSize(1);
            });
  }

  private static List<List<Map<String, Object>>> instantanea(JdbcTemplate jdbc) {
    return List.of(
        jdbc.queryForList(
            "SELECT id_servicio_publicado, id_prestador, id_subcategoria_servicio, nombre,"
                + " descripcion, precio_referencia, estado, fecha_creacion, fecha_actualizacion"
                + " FROM servicio_publicado ORDER BY 1"),
        jdbc.queryForList("SELECT * FROM imagen_servicio_publicado ORDER BY 1"),
        jdbc.queryForList("SELECT * FROM solicitud_servicio ORDER BY 1"),
        jdbc.queryForList("SELECT * FROM servicio_guardado ORDER BY 1, 2"),
        jdbc.queryForList("SELECT * FROM prestador_guardado ORDER BY 1, 2"),
        jdbc.queryForList("SELECT * FROM perfil_prestador ORDER BY 1"),
        jdbc.queryForList("SELECT * FROM usuario ORDER BY 1"));
  }
}
