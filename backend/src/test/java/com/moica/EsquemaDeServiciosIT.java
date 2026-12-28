package com.moica;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * Las migraciones {@code V31}, {@code V32} y {@code V90} sobre PostgreSQL real.
 *
 * <p>Comprueba claves, unicidad, dominios, precio, relaciones y la taxonomía de demostración. Las
 * reglas de activación y visibilidad se prueban en las pruebas de API.
 */
class EsquemaDeServiciosIT extends PruebaDeIntegracionConPostgres {

  @Autowired private JdbcTemplate jdbc;

  private Long idUsuario;

  @BeforeEach
  void prepararUnaCuentaConPerfil() {
    jdbc.update("DELETE FROM historial_caso");
    jdbc.update("DELETE FROM caso_moderacion");
    jdbc.update("DELETE FROM calificacion_usuario");
    jdbc.update("DELETE FROM mensaje_solicitud");
    jdbc.update("DELETE FROM cambio_estado_solicitud");
    jdbc.execute(
        "TRUNCATE constancia_emitida, ajuste_acuerdo, oferta_solicitud, peticion_contacto,"
            + " acuerdo_servicio");
    jdbc.update("DELETE FROM solicitud_servicio");
    jdbc.update("DELETE FROM solicitud_verificacion_prestador");
    jdbc.update("DELETE FROM imagen_servicio_publicado");
    jdbc.update("DELETE FROM servicio_publicado");
    jdbc.update("DELETE FROM usuario");

    idUsuario =
        jdbc.queryForObject(
            """
            INSERT INTO usuario (nombre_completo, correo_electronico, clave_hash)
            VALUES ('Persona de Prueba', 'esquema.servicio@moica.test',
                    '$2a$10$hashDePruebaQueNoCorrespondeANadie')
            RETURNING id_usuario
            """,
            Long.class);

    jdbc.update(
        """
        INSERT INTO perfil_prestador
            (id_prestador, nombre_publico, descripcion, tipo_prestador,
             id_municipio_principal, descripcion_cobertura)
        VALUES (?, 'Taller de Prueba', 'Descripción', 'INDEPENDIENTE', ?, 'Cobertura')
        """,
        idUsuario,
        idMunicipioManagua());
  }

  @Test
  void elCatalogoAprobadoTieneOnceCategoriasYSesentaYUnaOpciones() {
    assertThat(
            jdbc.queryForList(
                """
                SELECT c.nombre || ' ' || count(*) FROM subcategoria_servicio s
                JOIN categoria_servicio c USING (id_categoria_servicio)
                GROUP BY c.nombre ORDER BY c.nombre
                """,
                String.class))
        .containsExactlyInAnyOrder(
            "Automotriz 5",
            "Belleza y cuidado personal 4",
            "Construcción y reparaciones 9",
            "Diseño y audiovisual 5",
            "Educación 5",
            "Eventos 6",
            "Hogar y cuidados 7",
            "Limpieza y mantenimiento 7",
            "Mascotas 4",
            "Moda y confección 4",
            "Tecnología 5");
    assertThat(
            jdbc.queryForObject(
                "SELECT count(*) FROM subcategoria_servicio WHERE nombre = 'Otros'", Integer.class))
        .isEqualTo(11);
    assertThat(subcategoriasDe("Construcción y reparaciones"))
        .contains("Carpintería", "Electricidad", "Fontanería");
    assertThat(subcategoriasDe("Diseño y audiovisual")).contains("Diseño gráfico", "Fotografía");
  }

  @Test
  void elNombreDeCategoriaNoSeRepite() {
    assertThatThrownBy(
            () ->
                jdbc.update(
                    "INSERT INTO categoria_servicio (nombre) VALUES ('Construcción y reparaciones')"))
        .isInstanceOf(DataIntegrityViolationException.class);
  }

  @Test
  void elNombreDeSubcategoriaNoSeRepiteDentroDeLaMismaCategoria() {
    Short idHogar = idCategoria("Construcción y reparaciones");

    assertThatThrownBy(
            () ->
                jdbc.update(
                    "INSERT INTO subcategoria_servicio (id_categoria_servicio, nombre)"
                        + " VALUES (?, 'Fontanería')",
                    idHogar))
        .isInstanceOf(DataIntegrityViolationException.class);
  }

  @Test
  void elMismoNombreDeSubcategoriaSiCabeEnOtraCategoria() {
    Short idBelleza = idCategoria("Belleza y cuidado personal");

    Integer insertada =
        jdbc.queryForObject(
            "INSERT INTO subcategoria_servicio (id_categoria_servicio, nombre)"
                + " VALUES (?, 'Fontanería') RETURNING id_subcategoria_servicio",
            Integer.class,
            idBelleza);

    assertThat(insertada).isNotNull();
    jdbc.update("DELETE FROM subcategoria_servicio WHERE id_subcategoria_servicio = ?", insertada);
  }

  @Test
  void elServicioNaceActivoPorOmisionEnLaBase() {
    Long id =
        jdbc.queryForObject(
            """
            INSERT INTO servicio_publicado
                (id_prestador, id_subcategoria_servicio, nombre, descripcion)
            VALUES (?, ?, 'Reparación de fuga', 'Cambio de empaques')
            RETURNING id_servicio_publicado
            """,
            Long.class,
            idUsuario,
            idSubcategoria("Construcción y reparaciones", "Fontanería"));

    assertThat(
            jdbc.queryForObject(
                "SELECT estado FROM servicio_publicado WHERE id_servicio_publicado = ?",
                String.class,
                id))
        .isEqualTo("ACTIVO");
  }

  @Test
  void elDominioDelEstadoSeImponeEnLaBase() {
    assertThatThrownBy(
            () ->
                jdbc.update(
                    """
                    INSERT INTO servicio_publicado
                        (id_prestador, id_subcategoria_servicio, nombre, descripcion, estado)
                    VALUES (?, ?, 'X', 'Y', 'BORRADOR')
                    """,
                    idUsuario,
                    idSubcategoria("Construcción y reparaciones", "Fontanería")))
        .isInstanceOf(DataIntegrityViolationException.class);
  }

  @Test
  void elPrecioNuloSeAdmiteYElCeroONegativoNo() {
    Integer idSub = idSubcategoria("Construcción y reparaciones", "Fontanería");

    assertThat(
            jdbc.update(
                """
                INSERT INTO servicio_publicado
                    (id_prestador, id_subcategoria_servicio, nombre, descripcion, precio_referencia)
                VALUES (?, ?, 'A convenir', 'Sin precio', NULL)
                """,
                idUsuario,
                idSub))
        .isEqualTo(1);

    assertThatThrownBy(
            () ->
                jdbc.update(
                    """
                    INSERT INTO servicio_publicado
                        (id_prestador, id_subcategoria_servicio, nombre, descripcion,
                         precio_referencia)
                    VALUES (?, ?, 'Gratis', 'Cero', 0)
                    """,
                    idUsuario,
                    idSub))
        .isInstanceOf(DataIntegrityViolationException.class);

    assertThatThrownBy(
            () ->
                jdbc.update(
                    """
                    INSERT INTO servicio_publicado
                        (id_prestador, id_subcategoria_servicio, nombre, descripcion,
                         precio_referencia)
                    VALUES (?, ?, 'Negativo', 'Menos', -10)
                    """,
                    idUsuario,
                    idSub))
        .isInstanceOf(DataIntegrityViolationException.class);
  }

  @Test
  void unPrecioPositivoSeGuardaConDosDecimales() {
    jdbc.update(
        """
        INSERT INTO servicio_publicado
            (id_prestador, id_subcategoria_servicio, nombre, descripcion, precio_referencia)
        VALUES (?, ?, 'Visita', 'Diagnóstico', 350.50)
        """,
        idUsuario,
        idSubcategoria("Construcción y reparaciones", "Fontanería"));

    BigDecimal precio =
        jdbc.queryForObject(
            "SELECT precio_referencia FROM servicio_publicado WHERE nombre = 'Visita'",
            BigDecimal.class);

    assertThat(precio).isEqualByComparingTo("350.50");
  }

  @Test
  void elPrecioIncoherenteLoRechazaLaBase() {
    insertarPrecio("500, 'NIO', 'FIJO', 'TRABAJO', NULL, false");
    insertarPrecio("900, 'NIO', 'DESDE', 'OTRA', 'persona', true");
    insertarPrecio("500, 'NIO', NULL, NULL, NULL, NULL");
    insertarPrecio("NULL, 'NIO', NULL, NULL, NULL, NULL");

    for (String incoherente :
        List.of(
            "500, 'USD', 'FIJO', 'TRABAJO', NULL, false",
            "500, 'NIO', 'A_CONVENIR', 'TRABAJO', NULL, false",
            "500, 'NIO', 'FIJO', 'SEMANA', NULL, false",
            "500, 'NIO', 'FIJO', NULL, NULL, false",
            "500, 'NIO', 'FIJO', 'TRABAJO', NULL, NULL",
            "500, 'NIO', 'FIJO', 'TRABAJO', 'persona', false",
            "500, 'NIO', 'FIJO', 'OTRA', NULL, false",
            "500, 'NIO', 'FIJO', 'OTRA', '', false",
            "500, 'NIO', 'FIJO', 'OTRA', ' ', false",
            "NULL, 'NIO', 'FIJO', 'TRABAJO', NULL, false",
            "NULL, 'NIO', NULL, 'HORA', NULL, NULL",
            "NULL, 'NIO', NULL, NULL, NULL, false")) {
      assertThatThrownBy(() -> insertarPrecio(incoherente))
          .as(incoherente)
          .isInstanceOf(DataIntegrityViolationException.class);
    }
  }

  private void insertarPrecio(String valores) {
    jdbc.update(
        """
        INSERT INTO servicio_publicado
            (id_prestador, id_subcategoria_servicio, nombre, descripcion, precio_referencia,
             moneda, modalidad_precio, unidad_precio, unidad_personalizada, precio_negociable)
        VALUES (?, ?, 'X', 'Y', :precio)
        """
            .replace(":precio", valores),
        idUsuario,
        idSubcategoria("Construcción y reparaciones", "Fontanería"));
  }

  @Test
  void noSePuedeBorrarElPerfilMientrasTengaServicios() {
    insertarServicio("Instalación", "INACTIVO");

    assertThatThrownBy(() -> jdbc.update("DELETE FROM usuario WHERE id_usuario = ?", idUsuario))
        .isInstanceOf(DataIntegrityViolationException.class);
  }

  @Test
  void noSePuedeBorrarUnaSubcategoriaReferenciada() {
    insertarServicio("Instalación", "INACTIVO");

    assertThatThrownBy(
            () ->
                jdbc.update(
                    "DELETE FROM subcategoria_servicio WHERE id_subcategoria_servicio = ?",
                    idSubcategoria("Construcción y reparaciones", "Fontanería")))
        .isInstanceOf(DataIntegrityViolationException.class);
  }

  @Test
  void borrarUnServicioArrastraSusImagenes() {
    Long idServicio = insertarServicio("Con imagen", "INACTIVO");
    jdbc.update(
        "INSERT INTO imagen_servicio_publicado (id_servicio_publicado, url_imagen)"
            + " VALUES (?, 'https://imagenes.moica.test/servicios/x.png')",
        idServicio);

    jdbc.update("DELETE FROM servicio_publicado WHERE id_servicio_publicado = ?", idServicio);

    assertThat(jdbc.queryForObject("SELECT count(*) FROM imagen_servicio_publicado", Integer.class))
        .isZero();
  }

  @Test
  void lasColumnasDeImagenGuardanUnaUrlNuncaUnBinario() {
    String tipo =
        jdbc.queryForObject(
            """
            SELECT data_type FROM information_schema.columns
            WHERE table_name = 'imagen_servicio_publicado' AND column_name = 'url_imagen'
            """,
            String.class);

    assertThat(tipo).isEqualTo("character varying");
  }

  @Test
  void existenLosIndicesJustificados() {
    List<String> indices =
        jdbc.queryForList(
            """
            SELECT indexname FROM pg_indexes
            WHERE tablename IN (
                'servicio_publicado', 'imagen_servicio_publicado', 'subcategoria_servicio')
            ORDER BY indexname
            """,
            String.class);

    assertThat(indices)
        .contains(
            "ix_servicio_publicado_id_prestador",
            "ix_servicio_publicado_id_subcategoria",
            "ix_servicio_publicado_estado",
            "ix_imagen_servicio_publicado_id_servicio",
            "ix_subcategoria_servicio_id_categoria");
  }

  private Long insertarServicio(String nombre, String estado) {
    return jdbc.queryForObject(
        """
        INSERT INTO servicio_publicado
            (id_prestador, id_subcategoria_servicio, nombre, descripcion, estado)
        VALUES (?, ?, ?, 'Descripción', ?)
        RETURNING id_servicio_publicado
        """,
        Long.class,
        idUsuario,
        idSubcategoria("Construcción y reparaciones", "Fontanería"),
        nombre,
        estado);
  }

  private List<String> subcategoriasDe(String categoria) {
    return jdbc.queryForList(
        """
        SELECT s.nombre FROM subcategoria_servicio s
        JOIN categoria_servicio c ON c.id_categoria_servicio = s.id_categoria_servicio
        WHERE c.nombre = ?
        ORDER BY s.nombre
        """,
        String.class,
        categoria);
  }

  private Short idCategoria(String nombre) {
    return jdbc.queryForObject(
        "SELECT id_categoria_servicio FROM categoria_servicio WHERE nombre = ?",
        Short.class,
        nombre);
  }

  private Integer idSubcategoria(String categoria, String nombre) {
    return jdbc.queryForObject(
        """
        SELECT s.id_subcategoria_servicio
        FROM subcategoria_servicio s
        JOIN categoria_servicio c ON c.id_categoria_servicio = s.id_categoria_servicio
        WHERE c.nombre = ? AND s.nombre = ?
        """,
        Integer.class,
        categoria,
        nombre);
  }

  private Integer idMunicipioManagua() {
    return jdbc.queryForObject(
        """
        SELECT m.id_municipio FROM municipio m
        JOIN departamento d ON d.id_departamento = m.id_departamento
        WHERE d.nombre = 'Managua' AND m.nombre = 'Managua'
        """,
        Integer.class);
  }
}
