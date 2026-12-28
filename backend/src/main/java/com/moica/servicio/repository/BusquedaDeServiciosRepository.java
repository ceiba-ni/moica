package com.moica.servicio.repository;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/**
 * La exploración pública: filtra el catálogo completo, lo ordena y solo entonces lo pagina.
 *
 * <p>Usa SQL porque filtrar, puntuar, contar y cortar la página tienen que ocurrir juntos en la
 * base. Devuelve identificadores; el contenido de las tarjetas lo arma el servicio dentro de la
 * misma transacción, que es la que garantiza que todo sale del mismo momento.
 *
 * <p>Las condiciones de visibilidad son las de {@link ServicioPublicadoRepository#buscarPublicos}.
 * Si cambian unas, cambian las otras.
 */
@Repository
public class BusquedaDeServiciosRepository {

  /**
   * De los servicios visibles que cumplen los filtros a {@code encontrados}, con todo lo que hace
   * falta para ordenarlos.
   *
   * <p>Cada concepto suma una vez, por el mejor lugar donde aparece: título 5, especialidad
   * (subcategoría) 4, etiqueta o categoría 2 y descripción 1. Repetirlo o tener más etiquetas no
   * suma, y no tenerlas no resta.
   *
   * <p>Niveles: 1, lo escrito aparece tal cual en el título; 2, todos los conceptos sin contar la
   * descripción; 3, todos contándola; 4, solo una parte, con al menos un concepto fuera de la
   * descripción. Lo demás no es un resultado. Los tres primeros son coincidencias completas.
   *
   * <p>Grupos de precio: 1, total fijo por trabajo; 2, mínimo por trabajo; 3, otras unidades; 4,
   * referencia anterior a {@code V32}, que no dice qué significa; 5, a convenir. {@code dentro} es
   * si cumple el tope, que solo se compara con el grupo 1.
   *
   * <p>Recorrer descripciones es casi todo el costo. Solo se busca en ellas lo que no apareció
   * antes y, si no apareció nada, se abandona en el primer concepto que falte: esa descripción ya
   * no puede dar un resultado. Los {@code OFFSET 0} no cortan filas: impiden que PostgreSQL integre
   * la subconsulta en la de fuera y repita cada comparación por cada total que la usa, o
   * descomprima la descripción una vez por concepto.
   */
  private static final String ENCONTRADOS =
      """
      WITH subcategorias AS MATERIALIZED (
        SELECT id_subcategoria_servicio AS id, id_categoria_servicio AS id_categoria,
               palabras_de_busqueda(nombre) AS palabras
        FROM subcategoria_servicio
      ), categorias AS MATERIALIZED (
        SELECT id_categoria_servicio AS id, palabras_de_busqueda(nombre) AS palabras
        FROM categoria_servicio
      ), etiquetas AS (
        SELECT id_servicio_publicado AS id, string_agg(palabras, '|') AS palabras
        FROM etiqueta_servicio_publicado
        WHERE :conTexto
        GROUP BY id_servicio_publicado
      ), candidatos AS (
        SELECT s.id_servicio_publicado AS id, s.id_prestador, s.palabras_nombre,
               s.fecha_publicacion, s.precio_referencia AS importe, s.modalidad_precio AS modalidad,
               s.unidad_precio AS unidad, s.unidad_personalizada,
               CASE WHEN NOT :conTexto THEN 1
                    WHEN strpos(s.palabras_nombre, :frase) > 0 THEN 1
                    WHEN fuera.sin_descripcion = fuera.pedidos THEN 2
                    WHEN fuera.sin_descripcion + en_descripcion.cumplidos = fuera.pedidos THEN 3
                    WHEN fuera.sin_descripcion > 0 THEN 4 END AS nivel,
               fuera.sin_descripcion + en_descripcion.cumplidos AS cumplidos,
               fuera.puntos + en_descripcion.cumplidos AS puntos,
               CASE WHEN s.precio_referencia IS NULL THEN 5
                    WHEN s.modalidad_precio IS NULL THEN 4
                    WHEN s.unidad_precio <> 'TRABAJO' THEN 3
                    WHEN s.modalidad_precio = 'DESDE' THEN 2
                    ELSE 1 END AS grupo
        FROM servicio_publicado s
        JOIN perfil_prestador p ON p.id_prestador = s.id_prestador
        JOIN usuario u ON u.id_usuario = s.id_prestador
        JOIN subcategorias ON subcategorias.id = s.id_subcategoria_servicio
        JOIN categorias principal ON principal.id = subcategorias.id_categoria
        LEFT JOIN categorias secundaria ON secundaria.id = s.id_categoria_secundaria
        LEFT JOIN etiquetas ON etiquetas.id = s.id_servicio_publicado
        CROSS JOIN LATERAL (
          SELECT count(*) AS pedidos,
                 count(*) FILTER (WHERE puntos > 0) AS sin_descripcion,
                 coalesce(sum(puntos), 0) AS puntos,
                 array_agg(patron) FILTER (WHERE puntos = 0) AS faltan
          FROM (
            SELECT patron,
                   CASE WHEN s.palabras_nombre ~ patron THEN 5
                        WHEN subcategorias.palabras ~ patron THEN 4
                        WHEN etiquetas.palabras ~ patron OR principal.palabras ~ patron
                          OR secundaria.palabras ~ patron THEN 2
                        ELSE 0 END AS puntos
            FROM unnest(string_to_array(:patrones, chr(10))) AS conceptos(patron)
            OFFSET 0
          ) AS por_concepto
        ) AS fuera
        CROSS JOIN LATERAL (
          SELECT CASE WHEN fuera.faltan IS NULL THEN 0
                      WHEN fuera.sin_descripcion = 0 THEN
                        CASE WHEN s.palabras_descripcion ~ ALL (fuera.faltan)
                          THEN fuera.pedidos ELSE 0 END
                      ELSE (
                        SELECT count(*) FILTER (WHERE descripcion.palabras ~ patron)
                        FROM (SELECT s.palabras_descripcion || '' AS palabras OFFSET 0)
                               AS descripcion
                        CROSS JOIN unnest(fuera.faltan) AS conceptos(patron)
                      ) END AS cumplidos
          OFFSET 0
        ) AS en_descripcion
        WHERE s.estado = 'ACTIVO'
          AND p.disponibilidad = 'DISPONIBLE'
          AND p.nivel_verificacion <> 'SIN_VERIFICAR'
          AND u.estado_cuenta = 'ACTIVA'
          AND (CAST(:idMunicipio AS INTEGER) IS NULL
            OR p.id_municipio_principal = CAST(:idMunicipio AS INTEGER))
          AND (CAST(:idSubcategoria AS INTEGER) IS NULL
            OR s.id_subcategoria_servicio = CAST(:idSubcategoria AS INTEGER))
          AND (CAST(:idCategoria AS SMALLINT) IS NULL
            OR subcategorias.id_categoria = CAST(:idCategoria AS SMALLINT)
            OR s.id_categoria_secundaria = CAST(:idCategoria AS SMALLINT))
          AND (NOT :filtraPorEtiqueta OR EXISTS (
            SELECT 1 FROM etiqueta_servicio_publicado e
            WHERE e.id_servicio_publicado = s.id_servicio_publicado
              AND e.clave IN (:clavesDeEtiqueta)))
      ), encontrados AS (
        SELECT candidatos.*,
               CAST(:precioMaximo AS NUMERIC) IS NULL
                 OR (grupo = 1 AND importe <= CAST(:precioMaximo AS NUMERIC)) AS dentro
        FROM candidatos
        WHERE nivel IS NOT NULL
      )
      """;

  /**
   * El orden es total: termina siempre en el identificador, que no se repite. Las columnas de los
   * órdenes no pedidos son nulas y no desempatan.
   *
   * <p>Relevancia empata por nombre y no por fecha: la antigüedad no cuenta en ella. Los demás
   * empatan por publicación más reciente.
   *
   * <p>Entre otras unidades solo se comparan importes de la misma unidad y modalidad. Una unidad
   * propia es la misma si solo cambian mayúsculas, tildes o espacios; los signos cuentan, porque
   * «1/2 kg» no es «1-2 kg». La web separa los grupos con la misma regla, en {@code grupoDePrecio}.
   * Una referencia no se compara con nada.
   */
  private static final String PAGINA =
      """
      , calificaciones AS (
        SELECT id_calificado AS id_prestador,
               (sum(puntuacion) + CAST(:pesoDeLaMedia AS NUMERIC) * (
                 SELECT avg(puntuacion) FROM calificacion_usuario
                 WHERE rol_calificado = 'PRESTADOR'
               )) / (count(*) + CAST(:pesoDeLaMedia AS NUMERIC)) AS ponderada
        FROM calificacion_usuario
        WHERE rol_calificado = 'PRESTADOR' AND :orden = 'CALIFICACION'
        GROUP BY id_calificado
      ), ordenados AS (
        SELECT e.id, e.nivel = 4 AS parcial, row_number() OVER (ORDER BY
          CASE WHEN e.nivel = 4 THEN 1 ELSE 0 END,
          CASE WHEN :orden = 'RELEVANCIA' THEN e.nivel END,
          CASE WHEN :orden = 'RELEVANCIA' THEN e.cumplidos END DESC,
          CASE WHEN :orden = 'RELEVANCIA' THEN e.puntos END DESC,
          CASE WHEN :orden = 'RELEVANCIA' THEN e.palabras_nombre END COLLATE "C",
          c.ponderada DESC NULLS LAST,
          CASE WHEN :porPrecio THEN e.grupo END,
          CASE WHEN :porPrecio AND e.grupo = 3 THEN CASE e.unidad
            WHEN 'HORA' THEN 1 WHEN 'DIA' THEN 2 WHEN 'UNIDAD' THEN 3
            WHEN 'METRO_CUADRADO' THEN 4 ELSE 5 END END,
          CASE WHEN :porPrecio AND e.grupo = 3
            THEN btrim(regexp_replace(regexp_replace(
              replace(lower(normalize(e.unidad_personalizada, NFKD)), 'n' || chr(771), 'ñ'),
              '[\\u0300-\\u036f]', '', 'g'), '\\s+', ' ', 'g')) END COLLATE "C",
          CASE WHEN :porPrecio AND e.grupo = 3 AND e.modalidad = 'DESDE' THEN 1 ELSE 0 END,
          CASE WHEN :orden = 'PRECIO_ASC' AND e.grupo < 4 THEN e.importe END,
          CASE WHEN :orden = 'PRECIO_DESC' AND e.grupo < 4 THEN e.importe END DESC NULLS LAST,
          CASE WHEN :orden <> 'RELEVANCIA' THEN e.fecha_publicacion END DESC NULLS LAST,
          e.id DESC
        ) AS posicion
        FROM encontrados e
        LEFT JOIN calificaciones c ON c.id_prestador = e.id_prestador
        WHERE e.dentro
      ), totales AS (
        SELECT count(*) FILTER (WHERE dentro AND nivel < 4) AS completos,
               count(*) FILTER (WHERE dentro AND nivel = 4) AS parciales,
               count(*) FILTER (WHERE NOT dentro AND grupo <> 1) AS sin_total_comparable
        FROM encontrados
      )
      SELECT t.completos, t.parciales, t.sin_total_comparable, o.id, o.parcial,
             (SELECT e.texto
              FROM etiqueta_servicio_publicado e
              JOIN servicio_publicado s ON s.id_servicio_publicado = e.id_servicio_publicado
              WHERE e.id_servicio_publicado = o.id AND EXISTS (
                SELECT 1 FROM unnest(string_to_array(:patrones, chr(10))) AS conceptos(patron)
                WHERE e.palabras ~ patron
                  AND s.palabras_nombre !~ patron AND s.palabras_descripcion !~ patron)
              ORDER BY e.posicion LIMIT 1) AS etiqueta
      FROM totales t
      LEFT JOIN ordenados o ON o.posicion > :desde AND o.posicion <= :desde + :tamano
      ORDER BY o.posicion
      """;

  private static final String RELACIONADAS =
      """
      SELECT conocida.nombre
      FROM relacion_etiqueta r
      JOIN etiqueta_conocida conocida ON conocida.clave = r.clave_relacionada
      WHERE r.clave IN (:clavesActivas)
        AND r.clave_relacionada NOT IN (:clavesActivas)
        AND EXISTS (
          SELECT 1
          FROM encontrados e
          JOIN etiqueta_servicio_publicado propia ON propia.id_servicio_publicado = e.id
          LEFT JOIN equivalencia_etiqueta q ON q.clave = propia.clave
          WHERE e.dentro
            AND coalesce(q.clave_canonica, propia.clave) = r.clave_relacionada)
      ORDER BY r.posicion
      """;

  private final JdbcClient jdbc;

  public BusquedaDeServiciosRepository(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  /**
   * Qué servicios se buscan.
   *
   * @param frase lo escrito sin repeticiones, en las palabras que da {@link #palabrasDe}
   * @param patrones una expresión por concepto. Sin ninguno no se busca por texto
   * @param clavesDeEtiqueta las equivalentes que se aceptan; vacías si no se filtra por etiqueta
   */
  public record Criterios(
      String frase,
      List<String> patrones,
      Short idCategoria,
      Integer idSubcategoria,
      Integer idMunicipio,
      Set<String> clavesDeEtiqueta,
      BigDecimal precioMaximo) {

    public Criterios {
      patrones = List.copyOf(patrones);
      clavesDeEtiqueta = Set.copyOf(clavesDeEtiqueta);
    }
  }

  /**
   * Una fila de la página, con los totales repetidos.
   *
   * @param id nulo si la página no tiene servicios: entonces es la única fila y trae los totales
   * @param etiqueta la que explica un concepto que ni el nombre ni la descripción muestran
   */
  public record Fila(
      long completos,
      long parciales,
      long sinTotalComparable,
      Long id,
      Boolean parcial,
      String etiqueta) {}

  /** Las palabras de lo escrito, comparables con las guardadas. */
  public String palabrasDe(String escrito) {
    return jdbc.sql("SELECT palabras_de_busqueda(:escrito)")
        .param("escrito", escrito)
        .query(String.class)
        .single();
  }

  /** De cada grafía a la principal de su grupo, en palabras de búsqueda. */
  public Map<String, String> equivalencias() {
    return jdbc
        .sql(
            """
            SELECT btrim(palabras_de_busqueda(clave)) AS clave,
                   btrim(palabras_de_busqueda(clave_canonica)) AS canonica
            FROM equivalencia_etiqueta
            """)
        .query((fila, numero) -> Map.entry(fila.getString("clave"), fila.getString("canonica")))
        .list()
        .stream()
        .filter(equivalencia -> !equivalencia.getKey().equals(equivalencia.getValue()))
        .collect(
            Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue, (primera, otra) -> primera));
  }

  /** Las filas de una página, en orden. Siempre hay al menos una. */
  public List<Fila> pagina(
      Criterios criterios, String orden, BigDecimal pesoDeLaMedia, long desde, int tamano) {
    return con(criterios, criterios.clavesDeEtiqueta(), PAGINA)
        .param("orden", orden)
        .param("porPrecio", orden.startsWith("PRECIO"))
        .param("pesoDeLaMedia", pesoDeLaMedia)
        .param("desde", desde)
        .param("tamano", tamano)
        .query(Fila.class)
        .list();
  }

  /**
   * Las etiquetas relacionadas con la activa que hoy darían algún resultado, parcial o completo, al
   * ponerlas en su lugar sin tocar los demás filtros.
   *
   * <p>Solo nombra etiquetas del vocabulario de Moica: que una exista no revela lo que escribió un
   * prestador en un servicio oculto.
   */
  public List<String> relacionadas(Criterios criterios) {
    return con(criterios, List.of(), RELACIONADAS)
        .param("clavesActivas", criterios.clavesDeEtiqueta())
        .query(String.class)
        .list();
  }

  private JdbcClient.StatementSpec con(
      Criterios criterios, Collection<String> clavesDeEtiqueta, String consulta) {
    return jdbc.sql(ENCONTRADOS + consulta)
        .param("frase", criterios.frase())
        .param("conTexto", !criterios.patrones().isEmpty())
        .param("patrones", String.join("\n", criterios.patrones()))
        .param("idCategoria", criterios.idCategoria())
        .param("idSubcategoria", criterios.idSubcategoria())
        .param("idMunicipio", criterios.idMunicipio())
        .param("filtraPorEtiqueta", !clavesDeEtiqueta.isEmpty())
        // Una lista IN necesita algún valor, y ninguna etiqueta tiene la clave vacía.
        .param("clavesDeEtiqueta", clavesDeEtiqueta.isEmpty() ? List.of("") : clavesDeEtiqueta)
        .param("precioMaximo", criterios.precioMaximo());
  }
}
