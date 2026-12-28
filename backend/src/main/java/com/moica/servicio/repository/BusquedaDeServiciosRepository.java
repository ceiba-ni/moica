package com.moica.servicio.repository;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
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
   * <p>Comparar textos es casi todo el costo. Cada concepto es un bit, y lo que cumple un texto, un
   * entero: categorías, especialidades y etiquetas se comparan una vez por texto distinto y no por
   * servicio, y la descripción solo se lee si algún concepto no apareció antes.
   *
   * <p>Los {@code OFFSET 0} no cortan filas: impiden que PostgreSQL integre la subconsulta en la de
   * fuera y repita la comparación por cada columna que la usa, o descomprima la descripción una vez
   * por concepto. La especialidad se busca fila por fila porque, unida con un {@code JOIN},
   * PostgreSQL puede recorrer todos los servicios una vez por especialidad. Por lo mismo las
   * etiquetas van en un mapa por servicio: unidas, podían recorrerse enteras por cada servicio.
   */
  private static final String ENCONTRADOS =
      """
      WITH conceptos AS MATERIALIZED (
        SELECT CAST(split_part(linea, '>', 1) AS INTEGER) AS valor,
               split_part(linea, '>', 2) AS inicio,
               string_to_array(split_part(linea, '>', 3), '|') AS finales
        FROM unnest(string_to_array(:conceptos, chr(10))) AS pedidos(linea)
      ), categorias AS MATERIALIZED (
        SELECT id_categoria_servicio AS id, $conceptosEnPalabras AS cumple
        FROM (SELECT id_categoria_servicio, palabras_de_busqueda(nombre) AS palabras
              FROM categoria_servicio OFFSET 0) AS t
      ), especialidades AS MATERIALIZED (
        SELECT id_subcategoria_servicio AS id, id_categoria_servicio AS id_categoria,
               $conceptosEnPalabras AS cumple,
               (SELECT cumple FROM categorias WHERE id = id_categoria_servicio) AS cumple_categoria
        FROM (SELECT id_subcategoria_servicio, id_categoria_servicio,
                     palabras_de_busqueda(nombre) AS palabras
              FROM subcategoria_servicio OFFSET 0) AS t
      ), textos_de_etiqueta AS MATERIALIZED (
        SELECT palabras, $conceptosEnPalabras AS cumple
        FROM (SELECT DISTINCT palabras FROM etiqueta_servicio_publicado WHERE :conTexto) AS t
      ), etiquetas AS MATERIALIZED (
        SELECT jsonb_object_agg(id, cumple) AS por_servicio
        FROM (SELECT e.id_servicio_publicado AS id, bit_or(t.cumple) AS cumple
              FROM etiqueta_servicio_publicado e
              JOIN textos_de_etiqueta t ON t.palabras = e.palabras
              WHERE t.cumple <> 0
              GROUP BY e.id_servicio_publicado) AS t
      ), candidatos AS (
        SELECT s.id_servicio_publicado AS id, s.id_prestador, s.palabras_nombre,
               s.fecha_publicacion, s.precio_referencia AS importe, s.modalidad_precio AS modalidad,
               s.unidad_precio AS unidad, s.unidad_personalizada,
               CASE WHEN NOT :conTexto THEN 1
                    WHEN strpos(s.palabras_nombre, :frase) > 0 THEN 1
                    WHEN fuera.cumple = fuera.pedidos THEN 2
                    WHEN fuera.cumple | en_descripcion.cumple = fuera.pedidos THEN 3
                    WHEN fuera.cumple > 0 THEN 4 END AS nivel,
               bit_count(CAST(fuera.cumple | en_descripcion.cumple AS BIT(32))) AS cumplidos,
               5 * bit_count(CAST(fuera.titulo AS BIT(32)))
                 + 4 * bit_count(CAST(fuera.especialidad & ~fuera.titulo AS BIT(32)))
                 + 2 * bit_count(CAST(
                     fuera.cumple & ~(fuera.titulo | fuera.especialidad) AS BIT(32)))
                 + bit_count(CAST(en_descripcion.cumple & ~fuera.cumple AS BIT(32))) AS puntos,
               CASE WHEN s.precio_referencia IS NULL THEN 5
                    WHEN s.modalidad_precio IS NULL THEN 4
                    WHEN s.unidad_precio <> 'TRABAJO' THEN 3
                    WHEN s.modalidad_precio = 'DESDE' THEN 2
                    ELSE 1 END AS grupo
        FROM servicio_publicado s
        JOIN perfil_prestador p ON p.id_prestador = s.id_prestador
        JOIN usuario u ON u.id_usuario = s.id_prestador
        CROSS JOIN LATERAL (
          SELECT * FROM especialidades WHERE id = s.id_subcategoria_servicio OFFSET 0
        ) AS clasificacion
        CROSS JOIN LATERAL (
          SELECT titulo, clasificacion.cumple AS especialidad,
                 titulo | clasificacion.cumple | clasificacion.cumple_categoria
                   | coalesce(CAST((SELECT por_servicio FROM etiquetas)
                       ->> CAST(s.id_servicio_publicado AS TEXT) AS INTEGER), 0)
                   | coalesce((SELECT cumple FROM categorias WHERE id = s.id_categoria_secundaria),
                              0) AS cumple,
                 (SELECT coalesce(bit_or(valor), 0) FROM conceptos) AS pedidos
          FROM (SELECT $conceptosEnTitulo AS titulo OFFSET 0) AS nombre
          OFFSET 0
        ) AS fuera
        CROSS JOIN LATERAL (
          SELECT CASE WHEN fuera.cumple = fuera.pedidos THEN 0
                      ELSE (SELECT $conceptosEnDescripcion
                            FROM (SELECT s.palabras_descripcion || '' AS palabras OFFSET 0)
                                   AS descripcion) END AS cumple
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
            OR clasificacion.id_categoria = CAST(:idCategoria AS SMALLINT)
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
      """
          .replace("$conceptosEnPalabras", conceptosEn("palabras"))
          .replace("$conceptosEnTitulo", conceptosEn("s.palabras_nombre"))
          .replace("$conceptosEnDescripcion", conceptosEn("descripcion.palabras"));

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
              WHERE e.id_servicio_publicado = o.id
                AND $conceptosEnEtiqueta & ~($conceptosEnTitulo | $conceptosEnDescripcion) <> 0
              ORDER BY e.posicion LIMIT 1) AS etiqueta
      FROM totales t
      LEFT JOIN ordenados o ON o.posicion > :desde AND o.posicion <= :desde + :tamano
      ORDER BY o.posicion
      """
          .replace("$conceptosEnEtiqueta", conceptosEn("e.palabras"))
          .replace("$conceptosEnTitulo", conceptosEn("s.palabras_nombre"))
          .replace("$conceptosEnDescripcion", conceptosEn("s.palabras_descripcion"));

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

  /**
   * Los conceptos que cumple un texto, un bit por cada uno.
   *
   * <p>Buscar cada forma por separado recorrería una descripción larga una vez por forma, y
   * tardaría más o menos según cuál se escribió. Se busca una vez el comienzo que comparten y se
   * mira cómo sigue. Solo si esa primera palabra es otra —«cocinero» al buscar «cocina»— se miran
   * todas las que empiezan igual.
   *
   * <p>El texto se parte por el comienzo: cada trozo, menos el primero, es lo que le sigue. El
   * espacio que se agrega es el que se llevó el corte siguiente. Son textos literales y no una
   * expresión regular, que cuesta varias veces más.
   */
  private static String conceptosEn(String palabras) {
    return """
        (SELECT coalesce(bit_or(valor), 0) FROM conceptos
         WHERE strpos($texto, inicio) > 0
           AND (split_part($texto, inicio, 2) || ' ' ^@ ANY (finales)
             OR EXISTS (SELECT 1 FROM unnest((string_to_array($texto, inicio))[3:]) AS resto
                        WHERE resto || ' ' ^@ ANY (finales))))"""
        .replace("$texto", palabras);
  }

  /**
   * Los conceptos como los lee la consulta, uno o más renglones por cada uno. «1> mecanic>o |a » es
   * el primer concepto, el comienzo y sus finales. Los espacios exigen la palabra entera, y ninguna
   * palabra de búsqueda lleva los separadores.
   *
   * <p>Van juntas las formas de una palabra que empiezan igual. «vw» y «volkswagen» son el mismo
   * concepto, pero cada una se busca por su comienzo; un nombre de varias palabras, entero.
   */
  private static String enRenglones(List<Set<String>> conceptos) {
    return IntStream.range(0, conceptos.size())
        .boxed()
        .flatMap(
            i ->
                conceptos.get(i).stream()
                    .collect(Collectors.groupingBy(BusquedaDeServiciosRepository::familia))
                    .values()
                    .stream()
                    .map(formas -> (1 << i) + ">" + comienzoYFinales(formas)))
        .collect(Collectors.joining("\n"));
  }

  private static String familia(String forma) {
    return forma.contains(" ") ? forma : forma.substring(0, Math.min(3, forma.length()));
  }

  private static String comienzoYFinales(List<String> formas) {
    String primera = Collections.min(formas);
    String ultima = Collections.max(formas);
    int comunes = 0;
    while (comunes < Math.min(primera.length(), ultima.length())
        && primera.charAt(comunes) == ultima.charAt(comunes)) {
      comunes++;
    }
    int comienzo = comunes;
    return formas.stream()
        .map(forma -> forma.substring(comienzo) + " ")
        .collect(Collectors.joining("|", " " + primera.substring(0, comienzo) + ">", ""));
  }

  private final JdbcClient jdbc;

  public BusquedaDeServiciosRepository(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  /**
   * Qué servicios se buscan.
   *
   * @param frase lo escrito sin repeticiones, en las palabras que da {@link #palabrasDe}
   * @param conceptos las formas de cada concepto. Sin ninguno no se busca por texto
   * @param clavesDeEtiqueta las equivalentes que se aceptan; vacías si no se filtra por etiqueta
   */
  public record Criterios(
      String frase,
      List<Set<String>> conceptos,
      Short idCategoria,
      Integer idSubcategoria,
      Integer idMunicipio,
      Set<String> clavesDeEtiqueta,
      BigDecimal precioMaximo) {

    public Criterios {
      conceptos = List.copyOf(conceptos);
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
        .param("conTexto", !criterios.conceptos().isEmpty())
        .param("conceptos", enRenglones(criterios.conceptos()))
        .param("idCategoria", criterios.idCategoria())
        .param("idSubcategoria", criterios.idSubcategoria())
        .param("idMunicipio", criterios.idMunicipio())
        .param("filtraPorEtiqueta", !clavesDeEtiqueta.isEmpty())
        // Una lista IN necesita algún valor, y ninguna etiqueta tiene la clave vacía.
        .param("clavesDeEtiqueta", clavesDeEtiqueta.isEmpty() ? List.of("") : clavesDeEtiqueta)
        .param("precioMaximo", criterios.precioMaximo());
  }
}
