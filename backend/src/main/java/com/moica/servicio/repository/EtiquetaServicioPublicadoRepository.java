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
   */
  // ponytail: recorre las claves guardadas porque busca también dentro del término. Si la medición
  // deja de ser aceptable, el paso siguiente es un índice de trigramas (pg_trgm) sobre `clave`.
  @Query(
      nativeQuery = true,
      value =
          """
          WITH vistas AS (
            SELECT clave FROM etiqueta_conocida
            UNION SELECT clave FROM equivalencia_etiqueta
            UNION SELECT clave FROM etiqueta_servicio_publicado
          ), coincidencias AS (
            SELECT COALESCE(eq.clave_canonica, cercanas.clave) AS grupo,
                   min(cercanas.cercania) AS cercania
            FROM (
              SELECT clave,
                     CASE
                       WHEN clave = :clave THEN 0
                       WHEN starts_with(clave, :clave) THEN 1
                       WHEN strpos(clave, ' ' || :clave) > 0 THEN 2
                       WHEN length(:clave) >= 3 AND strpos(clave, :clave) > 0 THEN 3
                     END AS cercania
              FROM vistas
            ) AS cercanas
            LEFT JOIN equivalencia_etiqueta eq ON eq.clave = cercanas.clave
            WHERE cercanas.cercania IS NOT NULL
            GROUP BY 1
          ), claves AS (
            SELECT grupo, grupo AS clave FROM coincidencias
            UNION ALL
            SELECT c.grupo, eq.clave
            FROM coincidencias c
            JOIN equivalencia_etiqueta eq ON eq.clave_canonica = c.grupo
          ), usos AS (
            SELECT claves.grupo, e.texto, s.id_prestador
            FROM claves
            JOIN etiqueta_servicio_publicado e ON e.clave = claves.clave
            JOIN servicio_publicado s
              ON s.id_servicio_publicado = e.id_servicio_publicado AND s.estado = 'ACTIVO'
            JOIN perfil_prestador p
              ON p.id_prestador = s.id_prestador
              AND p.disponibilidad = 'DISPONIBLE'
              AND p.nivel_verificacion <> 'SIN_VERIFICAR'
            JOIN usuario u ON u.id_usuario = p.id_prestador AND u.estado_cuenta = 'ACTIVA'
          ), popularidad AS (
            SELECT grupo, count(DISTINCT id_prestador) AS prestadores FROM usos GROUP BY grupo
          ), grafias AS (
            SELECT DISTINCT ON (grupo) grupo, texto
            FROM usos
            GROUP BY grupo, texto
            ORDER BY grupo, count(DISTINCT id_prestador) DESC, texto COLLATE "C"
          )
          SELECT COALESCE(conocida.nombre, grafias.texto)
          FROM coincidencias c
          LEFT JOIN etiqueta_conocida conocida ON conocida.clave = c.grupo
          LEFT JOIN popularidad ON popularidad.grupo = c.grupo
          LEFT JOIN grafias ON grafias.grupo = c.grupo
          WHERE conocida.inicial OR popularidad.prestadores >= :minimo
          ORDER BY c.cercania, COALESCE(popularidad.prestadores, 0) DESC, c.grupo COLLATE "C"
          LIMIT :maximo
          """)
  List<String> sugerir(
      @Param("clave") String clave, @Param("minimo") int minimo, @Param("maximo") int maximo);
}
