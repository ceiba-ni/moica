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
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Aplica {@code V24} y de {@code V44} a {@code V48} fuera de orden sobre una base desechable con
 * solicitudes en todos los estados, mensajes, un reporte, contactos y guardados.
 *
 * <p>Solo se apartan esas: cualquier otra migración presente, venga de donde venga, queda aplicada
 * antes. Lo histórico no recibe precio visto, oferta, autorización ni acuerdo.
 *
 * <p>La actualización la hace la propia aplicación al arrancar sobre esa base, y después se le
 * pregunta por HTTP: lo que cada persona podía leer o hacer antes sigue siendo lo mismo.
 */
class ActualizacionDeNegociacionIT {

  private static final List<String> PROPIAS =
      List.of("V24__", "V44__", "V45__", "V46__", "V47__", "V48__");
  private static final String CLAVE = "Moica2026$segura";

  @Test
  void laNegociacionNoInventaNadaNiCambiaPermisosEnLoQueYaExistia(@TempDir Path previas)
      throws IOException {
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
    jdbc.update(
        """
        INSERT INTO usuario (nombre_completo, correo_electronico, clave_hash)
        SELECT nombre, 'previo.' || lower(nombre) || '@moica.test', ?
        FROM unnest(ARRAY['Cliente', 'Restringida', 'Prestador', 'Administradora']) AS u(nombre)
        """,
        new BCryptPasswordEncoder().encode(CLAVE));
    jdbc.execute(
        """
        INSERT INTO administrador (id_administrador)
        SELECT id_usuario FROM usuario WHERE nombre_completo = 'Administradora';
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
        SELECT u.id_usuario, s.id_servicio_publicado, p.id_municipio_principal, e.caso,
            'Lugar', e.estado
        FROM (VALUES ('Cliente', 'Pendiente', 'PENDIENTE'),
                     ('Cliente', 'Rechazada', 'RECHAZADA'),
                     ('Cliente', 'Cancelada antes', 'CANCELADA'),
                     ('Cliente', 'Contratada', 'ACEPTADA'),
                     ('Cliente', 'Completada', 'COMPLETADA'),
                     ('Cliente', 'Cancelada después', 'CANCELADA'),
                     ('Restringida', 'Con medida', 'ACEPTADA')) AS e(cliente, caso, estado)
        JOIN usuario u ON u.nombre_completo = e.cliente, servicio_publicado s, perfil_prestador p;
        INSERT INTO cambio_estado_solicitud (id_solicitud_servicio, estado_anterior, estado_nuevo,
            id_actor, motivo, fecha_cambio)
        SELECT s.id_solicitud_servicio, t.anterior, t.nuevo,
            CASE WHEN t.del_cliente THEN s.id_cliente ELSE p.id_prestador END, t.motivo,
            CURRENT_TIMESTAMP - INTERVAL '60 days' + t.dia * INTERVAL '1 day'
        FROM solicitud_servicio s, perfil_prestador p,
            (VALUES ('%', NULL, 'PENDIENTE', TRUE, NULL, 0),
                    ('Rechazada', 'PENDIENTE', 'RECHAZADA', FALSE, NULL, 1),
                    ('Cancelada antes', 'PENDIENTE', 'CANCELADA', TRUE, NULL, 1),
                    ('Contratada', 'PENDIENTE', 'ACEPTADA', FALSE, NULL, 1),
                    ('Completada', 'PENDIENTE', 'ACEPTADA', FALSE, NULL, 1),
                    ('Completada', 'ACEPTADA', 'COMPLETADA', FALSE, NULL, 2),
                    ('Cancelada después', 'PENDIENTE', 'ACEPTADA', FALSE, NULL, 1),
                    ('Cancelada después', 'ACEPTADA', 'CANCELADA', TRUE, 'Me mudé', 2),
                    ('Con medida', 'PENDIENTE', 'ACEPTADA', FALSE, NULL, 1))
                AS t(caso, anterior, nuevo, del_cliente, motivo, dia)
        WHERE s.descripcion_necesidad LIKE t.caso
        ORDER BY s.id_solicitud_servicio, t.dia;
        INSERT INTO mensaje_solicitud (id_solicitud_servicio, id_remitente, contenido)
        SELECT id_solicitud_servicio, id_cliente, 'Mensaje previo' FROM solicitud_servicio
        WHERE descripcion_necesidad
            IN ('Contratada', 'Completada', 'Cancelada después', 'Con medida');
        INSERT INTO caso_moderacion (id_solicitud_servicio, id_reportante, id_reportado, motivo,
            descripcion)
        SELECT id_solicitud_servicio, id_cliente, (SELECT id_prestador FROM perfil_prestador),
            'Motivo', 'Descripción'
        FROM solicitud_servicio WHERE descripcion_necesidad = 'Contratada';
        INSERT INTO medida_administrativa (codigo, nombre, nivel_severidad,
            estado_cuenta_resultante, requiere_fecha_fin)
        VALUES ('RESTRICCION', 'Restricción', 2, 'RESTRINGIDA_TEMPORAL', TRUE);
        INSERT INTO caso_moderacion (id_solicitud_servicio, id_reportante, id_reportado,
            id_administrador_responsable, id_medida_administrativa_actual, motivo, descripcion,
            estado_actual, resultado_actual, resolucion_actual, fecha_fin_medida_actual,
            fecha_apertura, fecha_cierre_actual)
        SELECT s.id_solicitud_servicio, p.id_prestador, s.id_cliente, a.id_administrador,
            m.id_medida_administrativa, 'Motivo', 'Descripción', 'CERRADO', 'PROCEDENTE',
            'Acreditado', CURRENT_TIMESTAMP + INTERVAL '30 days',
            CURRENT_TIMESTAMP - INTERVAL '50 days', CURRENT_TIMESTAMP - INTERVAL '47 days'
        FROM solicitud_servicio s, perfil_prestador p, administrador a, medida_administrativa m
        WHERE s.descripcion_necesidad = 'Con medida' AND m.codigo = 'RESTRICCION';
        INSERT INTO historial_caso (id_caso_moderacion, id_usuario_afectado, id_actor,
            id_administrador_responsable, id_medida_administrativa, numero_version, tipo_actor,
            tipo_evento, estado_caso, resultado_caso, estado_cuenta, resolucion, fecha_fin_medida,
            detalle_cambio, fecha_inicio_vigencia, fecha_fin_vigencia, es_version_actual)
        SELECT c.id_caso_moderacion, c.id_reportado,
            CASE WHEN v.n = 1 THEN c.id_reportante ELSE c.id_administrador_responsable END,
            CASE WHEN v.n > 1 THEN c.id_administrador_responsable END,
            CASE WHEN v.n = 5 THEN c.id_medida_administrativa_actual END, v.n,
            CASE WHEN v.n = 1 THEN 'USUARIO' ELSE 'ADMINISTRADOR' END, v.evento, v.estado,
            CASE WHEN v.n > 3 THEN 'PROCEDENTE' END,
            CASE WHEN v.n = 5 THEN 'RESTRINGIDA_TEMPORAL' ELSE 'ACTIVA' END,
            CASE WHEN v.n > 3 THEN 'Acreditado' END,
            CASE WHEN v.n = 5 THEN c.fecha_fin_medida_actual END, v.evento,
            c.fecha_apertura + (v.n - 1) * INTERVAL '1 day',
            CASE WHEN v.n < 5 THEN c.fecha_apertura + v.n * INTERVAL '1 day' END, v.n = 5
        FROM caso_moderacion c,
            (VALUES (1, 'CASO_ABIERTO', 'ABIERTO'), (2, 'RESPONSABLE_ASIGNADO', 'ABIERTO'),
                    (3, 'ESTADO_CASO_CAMBIADO', 'EN_REVISION'),
                    (4, 'RESOLUCION_REGISTRADA', 'CERRADO'), (5, 'MEDIDA_APLICADA', 'CERRADO'))
                AS v(n, evento, estado)
        WHERE c.estado_actual = 'CERRADO';
        UPDATE usuario u SET estado_cuenta = 'RESTRINGIDA_TEMPORAL',
            fecha_fin_estado_cuenta = c.fecha_fin_medida_actual
        FROM caso_moderacion c
        WHERE c.id_reportado = u.id_usuario AND c.id_medida_administrativa_actual IS NOT NULL;
        INSERT INTO servicio_guardado (id_usuario, id_servicio_publicado)
        SELECT id_usuario, id_servicio_publicado FROM usuario, servicio_publicado
        WHERE nombre_completo = 'Cliente'
        """);
    var antes = instantanea(jdbc);

    try (var aplicacion = arrancarSobre(datos)) {
      assertThat(
              jdbc.queryForObject(
                  "SELECT count(*) FROM flyway_schema_history WHERE version IN"
                      + " ('24', '44', '45', '46', '47', '48') AND success",
                  Integer.class))
          .isEqualTo(PROPIAS.size());
      assertThat(instantanea(jdbc)).isEqualTo(antes);
      comprobarPermisos(aplicacion, jdbc);
    }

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
        .isEqualTo(7);
    assertThat(
            jdbc.queryForObject(
                "SELECT (SELECT count(*) FROM oferta_solicitud)"
                    + " + (SELECT count(*) FROM peticion_contacto)"
                    + " + (SELECT count(*) FROM acuerdo_servicio)"
                    + " + (SELECT count(*) FROM ajuste_acuerdo)",
                Integer.class))
        .isZero();
  }

  /** La aplicación completa contra la base histórica: es Flyway quien la actualiza al arrancar. */
  private static ConfigurableApplicationContext arrancarSobre(DriverManagerDataSource datos) {
    return new SpringApplicationBuilder(MoicaApplication.class)
        .run(
            "--server.port=0",
            "--spring.datasource.url=" + datos.getUrl(),
            "--spring.datasource.username=" + datos.getUsername(),
            "--spring.datasource.password=" + datos.getPassword(),
            "--MOICA_JWT_SECRETO=" + PruebaDeIntegracionConPostgres.SECRETO_JWT,
            "--MOICA_TOTP_CLAVE_CIFRADO=" + PruebaDeIntegracionConPostgres.CLAVE_DE_CIFRADO_TOTP,
            "--MOICA_SEED_DEMO_ENABLED=false",
            "--moica.moderacion.periodo-de-expiracion=PT24H");
  }

  private static void comprobarPermisos(
      ConfigurableApplicationContext aplicacion, JdbcTemplate jdbc) {
    ObjectMapper mapeador = aplicacion.getBean(ObjectMapper.class);
    int puerto =
        Objects.requireNonNull(
            aplicacion.getEnvironment().getProperty("local.server.port", Integer.class));
    var cliente = entrar(puerto, mapeador, "previo.cliente@moica.test");
    var prestador = entrar(puerto, mapeador, "previo.prestador@moica.test");
    var restringida = entrar(puerto, mapeador, "previo.restringida@moica.test");

    // Sin contratar no hubo hilo ni contactos, y sigue sin haberlos.
    for (String caso : List.of("Pendiente", "Rechazada", "Cancelada antes")) {
      String ruta = rutaDe(jdbc, caso);
      comprobarSinInventar(mapeador, cliente, ruta, false, false);
      assertThat(cliente.get(ruta + "/mensajes").body()).contains("CHAT_NO_HABILITADO");
      assertThat(cliente.get(ruta + "/contactos").body()).contains("CONTACTOS_NO_REVELADOS");
    }

    // Contratada: hilo abierto. Cerrada después: se lee, pero no se escribe.
    for (String caso : List.of("Contratada", "Completada", "Cancelada después")) {
      boolean abierta = caso.equals("Contratada");
      String ruta = rutaDe(jdbc, caso);
      for (NavegadorDePrueba parte : List.of(cliente, prestador)) {
        comprobarSinInventar(mapeador, parte, ruta, true, abierta);
        assertThat(parte.get(ruta + "/mensajes").body()).contains("Mensaje previo");
        var envio = parte.post(ruta + "/mensajes", Map.of("contenido", "Otro"));
        assertThat(envio.statusCode()).isEqualTo(abierta ? 201 : 409);
        assertThat(envio.body()).contains(abierta ? "Otro" : "CHAT_SOLO_LECTURA");
      }
      assertThat(cliente.get(ruta + "/contactos").body()).contains("WhatsApp 8888-8888");
      assertThat(prestador.get(ruta + "/contactos").statusCode()).isEqualTo(404);
      assertThat(restringida.get(ruta).statusCode()).isEqualTo(404);
    }
    JsonNode historial =
        mapeador.readTree(cliente.get(rutaDe(jdbc, "Cancelada después")).body()).get("historial");
    assertThat(historial.findValuesAsString("estadoNuevo"))
        .containsExactly("PENDIENTE", "ACEPTADA", "CANCELADA");
    assertThat(historial.get(2).get("motivo").asString()).isEqualTo("Me mudé");

    // La cuenta con una medida vigente conserva lo que ya podía leer y no actúa.
    String conMedida = rutaDe(jdbc, "Con medida");
    comprobarSinInventar(mapeador, restringida, conMedida, true, true);
    assertThat(restringida.get(conMedida + "/mensajes").body()).contains("Mensaje previo");
    assertThat(restringida.get(conMedida + "/contactos").body()).contains("WhatsApp 8888-8888");
    var intento = restringida.post(conMedida + "/mensajes", Map.of("contenido", "Otro"));
    assertThat(intento.statusCode()).isEqualTo(403);
    assertThat(intento.body()).contains("CUENTA_RESTRINGIDA");
  }

  private static void comprobarSinInventar(
      ObjectMapper mapeador,
      NavegadorDePrueba desde,
      String ruta,
      boolean tieneChat,
      boolean admiteMensajes) {
    JsonNode detalle = mapeador.readTree(desde.get(ruta).body());
    for (String dato : List.of("precioVisto", "oferta", "acuerdo", "ajuste", "peticionContacto")) {
      assertThat(detalle.get(dato).isNull()).as("%s de %s", dato, ruta).isTrue();
    }
    assertThat(detalle.get("acuerdosAnteriores")).isEmpty();
    assertThat(detalle.get("precioCambio").asBoolean()).isFalse();
    assertThat(detalle.get("tieneChat").asBoolean()).isEqualTo(tieneChat);
    assertThat(detalle.get("admiteMensajes").asBoolean()).isEqualTo(admiteMensajes);
  }

  private static NavegadorDePrueba entrar(int puerto, ObjectMapper mapeador, String correo) {
    var navegador = new NavegadorDePrueba(puerto, mapeador);
    navegador.get("/api/auth/sesion");
    assertThat(
            navegador
                .post("/api/auth/sesion", Map.of("correoElectronico", correo, "clave", CLAVE))
                .statusCode())
        .isEqualTo(201);
    return navegador;
  }

  private static String rutaDe(JdbcTemplate jdbc, String caso) {
    return "/api/solicitudes/"
        + jdbc.queryForObject(
            "SELECT id_solicitud_servicio FROM solicitud_servicio WHERE descripcion_necesidad = ?",
            Long.class,
            caso);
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
        jdbc.queryForList("SELECT * FROM historial_caso ORDER BY 1"),
        jdbc.queryForList("SELECT * FROM medio_contacto_prestador ORDER BY 1"),
        jdbc.queryForList("SELECT * FROM servicio_publicado ORDER BY 1"),
        jdbc.queryForList("SELECT * FROM servicio_guardado ORDER BY 1, 2"),
        jdbc.queryForList("SELECT * FROM usuario ORDER BY 1"));
  }
}
