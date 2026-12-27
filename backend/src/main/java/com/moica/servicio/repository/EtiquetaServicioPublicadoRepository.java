package com.moica.servicio.repository;

import com.moica.servicio.dto.EtiquetaGuardada;
import com.moica.servicio.entity.EtiquetaServicioPublicado;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface EtiquetaServicioPublicadoRepository
    extends JpaRepository<EtiquetaServicioPublicado, Long> {

  /** Las etiquetas de varios servicios con su grupo, en una sola consulta y en su orden. */
  @Query(
      """
      SELECT new com.moica.servicio.dto.EtiquetaGuardada(
        etiqueta.idServicioPublicado, etiqueta.texto, etiqueta.clave,
        COALESCE(equivalencia.claveCanonica, etiqueta.clave))
      FROM EtiquetaServicioPublicado etiqueta
      LEFT JOIN EquivalenciaEtiqueta equivalencia ON equivalencia.clave = etiqueta.clave
      WHERE etiqueta.idServicioPublicado IN :idsServicio
      ORDER BY etiqueta.idServicioPublicado ASC, etiqueta.posicion ASC
      """)
  List<EtiquetaGuardada> leerConGrupo(@Param("idsServicio") Collection<Long> idsServicio);

  /** De esos servicios, solo las etiquetas con alguna de esas claves. */
  List<EtiquetaServicioPublicado> findByIdServicioPublicadoInAndClaveInOrderByPosicionAsc(
      Collection<Long> idsServicio, Collection<String> claves);

  @Modifying(flushAutomatically = true)
  @Query(
      "DELETE FROM EtiquetaServicioPublicado etiqueta"
          + " WHERE etiqueta.idServicioPublicado = :idServicioPublicado")
  void retirarDe(@Param("idServicioPublicado") Long idServicioPublicado);

  /**
   * Nombres para completar lo que alguien escribe.
   *
   * <p>Se sugiere un grupo si es inicial o si hoy lo usan al menos {@code :minimo} prestadores
   * distintos en servicios que el público puede ver, con las mismas condiciones que {@link
   * ServicioPublicadoRepository#buscarPublicos}. El recuento se hace aquí, sobre los datos
   * vigentes: no hay contador que se desactualice al ocultar un servicio, restringir una cuenta o
   * retirar una etiqueta.
   *
   * <p>De un término que Moica no conoce se muestra la grafía de más prestadores visibles, así que
   * nunca sale una escrita solo en un servicio oculto.
   *
   * <p>Orden: igual a lo escrito, empieza así, una de sus palabras empieza así, lo contiene. A
   * igual cercanía, más prestadores primero.
   *
   * <p>Los dos patrones deciden qué coincide y son los que usa el índice de trigramas de {@code
   * V34}. Los términos conocidos son pocas filas y se resuelven aparte, con todas sus grafías; los
   * demás forman cada uno su propio grupo. La grafía visible solo se busca para los elegidos.
   *
   * @param clave lo escrito, normalizado
   * @param inicio patrón {@code LIKE} de lo que empieza así
   * @param dentro patrón {@code LIKE} de lo que lo lleva en otra posición
   */
  @Query(
      nativeQuery = true,
      value =
          """
          WITH visibles AS NOT MATERIALIZED (
            SELECT s.id_servicio_publicado, s.id_prestador
            FROM servicio_publicado s
            JOIN perfil_prestador p ON p.id_prestador = s.id_prestador
            JOIN usuario u ON u.id_usuario = s.id_prestador
            WHERE s.estado = 'ACTIVO'
              AND p.disponibilidad = 'DISPONIBLE'
              AND p.nivel_verificacion <> 'SIN_VERIFICAR'
              AND u.estado_cuenta = 'ACTIVA'
          ), conocidas AS (
            SELECT COALESCE(eq.clave_canonica, v.clave) AS grupo,
                   min(CASE WHEN v.clave = :clave THEN 0
                            WHEN v.clave LIKE :inicio THEN 1
                            WHEN strpos(v.clave, ' ' || :clave) > 0 THEN 2
                            ELSE 3 END) AS cercania
            FROM (
              SELECT clave FROM etiqueta_conocida
              UNION ALL SELECT clave FROM equivalencia_etiqueta
            ) AS v
            LEFT JOIN equivalencia_etiqueta eq ON eq.clave = v.clave
            WHERE v.clave LIKE :inicio OR v.clave LIKE :dentro
            GROUP BY 1
          ), usos AS (
            SELECT c.grupo, c.cercania, e.id_servicio_publicado
            FROM conocidas c
            JOIN etiqueta_servicio_publicado e ON e.clave = c.grupo
            UNION ALL
            SELECT c.grupo, c.cercania, e.id_servicio_publicado
            FROM conocidas c
            JOIN equivalencia_etiqueta eq ON eq.clave_canonica = c.grupo
            JOIN etiqueta_servicio_publicado e ON e.clave = eq.clave
            UNION ALL
            SELECT e.clave,
                   CASE WHEN e.clave = :clave THEN 0
                        WHEN e.clave LIKE :inicio THEN 1
                        WHEN strpos(e.clave, ' ' || :clave) > 0 THEN 2
                        ELSE 3 END,
                   e.id_servicio_publicado
            FROM etiqueta_servicio_publicado e
            WHERE (e.clave LIKE :inicio OR e.clave LIKE :dentro)
              AND NOT EXISTS (SELECT 1 FROM etiqueta_conocida k WHERE k.clave = e.clave)
              AND NOT EXISTS (SELECT 1 FROM equivalencia_etiqueta q WHERE q.clave = e.clave)
          ), por_prestador AS (
            SELECT DISTINCT usos.grupo, usos.cercania, visibles.id_prestador
            FROM usos JOIN visibles USING (id_servicio_publicado)
          ), elegidas AS (
            SELECT grupos.grupo, min(grupos.cercania) AS cercania,
                   count(grupos.id_prestador) AS prestadores
            FROM (
              SELECT grupo, cercania, id_prestador FROM por_prestador
              UNION ALL SELECT grupo, cercania, NULL FROM conocidas
            ) AS grupos
            GROUP BY grupos.grupo
            HAVING count(grupos.id_prestador) >= :minimo
              OR EXISTS (
                SELECT 1 FROM etiqueta_conocida k WHERE k.clave = grupos.grupo AND k.inicial)
            ORDER BY cercania, prestadores DESC, grupos.grupo COLLATE "C"
            LIMIT :maximo
          )
          SELECT COALESCE(
            (SELECT k.nombre FROM etiqueta_conocida k WHERE k.clave = elegidas.grupo),
            (SELECT e.texto
             FROM etiqueta_servicio_publicado e JOIN visibles USING (id_servicio_publicado)
             WHERE e.clave = elegidas.grupo
             GROUP BY e.texto
             ORDER BY count(DISTINCT visibles.id_prestador) DESC, e.texto COLLATE "C"
             LIMIT 1))
          FROM elegidas
          ORDER BY elegidas.cercania, elegidas.prestadores DESC, elegidas.grupo COLLATE "C"
          """)
  List<String> sugerir(
      @Param("clave") String clave,
      @Param("inicio") String inicio,
      @Param("dentro") String dentro,
      @Param("minimo") int minimo,
      @Param("maximo") int maximo);
}
