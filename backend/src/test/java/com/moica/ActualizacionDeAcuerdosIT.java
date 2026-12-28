package com.moica;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;
import java.util.Map;
import java.util.Objects;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

/**
 * Aplica {@code V47} y {@code V48} sobre una base desechable que ya tiene acuerdos aceptados.
 *
 * <p>Los acuerdos no admiten {@code UPDATE}: la migración tiene que completarlos sin tocarlos, y
 * dejar sin nombre lo que nunca se guardó.
 */
class ActualizacionDeAcuerdosIT {

  private static final String COLUMNAS_PREVIAS =
      "id_acuerdo_servicio, id_solicitud_servicio, numero, id_cliente, id_prestador, id_autor,"
          + " id_aceptante, revision_aceptada, nombre_servicio, importe, moneda, unidad_precio,"
          + " unidad_personalizada, cantidad, alcance, fecha_servicio, fecha_propuesta,"
          + " fecha_aceptacion";

  @Test
  void losAcuerdosPreviosSiguenIgualSinNombresInventadosNiConstanciasQueNadieRecibio() {
    var datos = baseNueva("actualizacion_de_acuerdos");
    Flyway.configure()
        .dataSource(datos)
        .locations("classpath:db/migration")
        .target("46")
        .load()
        .migrate();
    JdbcTemplate jdbc = new JdbcTemplate(datos);
    contratarTres(jdbc);
    List<Map<String, Object>> antes = previas(jdbc);

    Flyway.configure()
        .dataSource(datos)
        .locations("classpath:db/migration")
        .outOfOrder(true)
        .load()
        .migrate();

    assertThat(antes).hasSize(3);
    assertThat(previas(jdbc)).isEqualTo(antes);
    assertThat(
            jdbc.queryForList(
                "SELECT DISTINCT motivo, nombre_cliente, nombre_prestador FROM acuerdo_servicio"))
        .singleElement()
        .satisfies(fila -> assertThat(fila.values()).allMatch(Objects::isNull));

    for (String tabla : List.of("ajuste_acuerdo", "constancia_emitida")) {
      assertThat(jdbc.queryForObject("SELECT count(*) FROM " + tabla, Integer.class))
          .as(tabla)
          .isZero();
    }

    // Lo que se acepte desde ahora ya no puede quedar sin nombres.
    assertThatThrownBy(() -> repetirConNumero(jdbc, "motivo", "'Cambio'"))
        .hasMessageContaining("ck_acuerdo_servicio_nombres");

    // Y una constancia no puede llevar un código a medias ni decir que nadie contrató.
    assertThatThrownBy(() -> registrarConstancia(jdbc, "MOI-2222-2222", "ACEPTADA"))
        .hasMessageContaining("ck_constancia_emitida_codigo");
    assertThatThrownBy(() -> registrarConstancia(jdbc, "MOI-2222-2222-2222", "PENDIENTE"))
        .hasMessageContaining("ck_constancia_emitida_estado");
    registrarConstancia(jdbc, "MOI-2222-2222-2222", "ACEPTADA");
    assertThatThrownBy(() -> registrarConstancia(jdbc, "MOI-2222-2222-2222", "COMPLETADA"))
        .hasMessageContaining("uq_constancia_emitida_codigo");
  }

  private static void registrarConstancia(JdbcTemplate jdbc, String codigo, String estado) {
    jdbc.update(
        """
        INSERT INTO constancia_emitida (id_acuerdo_servicio, codigo, estado_al_emitir,
            fecha_emision)
        SELECT min(id_acuerdo_servicio), ?, ?, now() FROM acuerdo_servicio
        """,
        codigo,
        estado);
  }

  private static DriverManagerDataSource baseNueva(String nombre) {
    var postgres = PruebaDeIntegracionConPostgres.POSTGRES;
    new JdbcTemplate(
            new DriverManagerDataSource(
                postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword()))
        .execute("CREATE DATABASE " + nombre);
    return new DriverManagerDataSource(
        postgres.getJdbcUrl().replace("/" + postgres.getDatabaseName(), "/" + nombre),
        postgres.getUsername(),
        postgres.getPassword());
  }

  private static void contratarTres(JdbcTemplate jdbc) {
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
        INSERT INTO categoria_servicio (nombre) VALUES ('Hogar previo');
        INSERT INTO subcategoria_servicio (id_categoria_servicio, nombre)
        SELECT id_categoria_servicio, 'Plomería previa' FROM categoria_servicio;
        INSERT INTO servicio_publicado (id_prestador, id_subcategoria_servicio, nombre, descripcion,
            estado)
        SELECT id_prestador, (SELECT min(id_subcategoria_servicio) FROM subcategoria_servicio),
            'Servicio', 'Descripción', 'ACTIVO' FROM perfil_prestador;
        INSERT INTO solicitud_servicio (id_cliente, id_servicio_publicado, id_municipio,
            descripcion_necesidad, indicacion_ubicacion, estado_actual)
        SELECT u.id_usuario, s.id_servicio_publicado, p.id_municipio_principal, 'Necesidad',
            'Lugar', 'ACEPTADA'
        FROM usuario u, servicio_publicado s, perfil_prestador p, generate_series(1, 3)
        WHERE u.nombre_completo = 'Cliente';
        INSERT INTO acuerdo_servicio (id_solicitud_servicio, numero, id_cliente, id_prestador,
            id_autor, id_aceptante, revision_aceptada, nombre_servicio, importe, moneda,
            unidad_precio, alcance, fecha_servicio, fecha_propuesta, fecha_aceptacion)
        SELECT s.id_solicitud_servicio, 1, s.id_cliente, p.id_prestador, p.id_prestador,
            s.id_cliente, 1, 'Servicio', 750, 'NIO', 'TRABAJO', 'Todo incluido', now(), now(), now()
        FROM solicitud_servicio s, perfil_prestador p
        """);
  }

  private static void repetirConNumero(JdbcTemplate jdbc, String columnas, String valores) {
    jdbc.update(
        """
        INSERT INTO acuerdo_servicio (id_solicitud_servicio, numero, id_cliente, id_prestador,
            id_autor, id_aceptante, revision_aceptada, nombre_servicio, importe, moneda,
            unidad_precio, alcance, fecha_servicio, fecha_propuesta, fecha_aceptacion, COLUMNAS)
        SELECT id_solicitud_servicio, 2, id_cliente, id_prestador, id_autor, id_aceptante, 1,
            nombre_servicio, 900, moneda, unidad_precio, alcance, fecha_servicio, fecha_propuesta,
            fecha_aceptacion, VALORES
        FROM acuerdo_servicio LIMIT 1
        """
            .replace("COLUMNAS", columnas)
            .replace("VALORES", valores));
  }

  private static List<Map<String, Object>> previas(JdbcTemplate jdbc) {
    return jdbc.queryForList("SELECT " + COLUMNAS_PREVIAS + " FROM acuerdo_servicio ORDER BY 1");
  }
}
