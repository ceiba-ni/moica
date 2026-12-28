package com.moica.servicio;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.Test;

/**
 * La exploración con un catálogo grande y ficticio.
 *
 * <p>Falla si faltan o se repiten servicios, si una búsqueda admitida agota su plazo o si el costo
 * depende de cómo se escribe la misma palabra. Fuera de eso no falla por lenta: cuánto tarda
 * depende del equipo. Escribe los tiempos, medidos por HTTP, para compararlos entre revisiones en
 * el registro del CI.
 */
class VolumenDeBusquedaIT extends EscenarioDeBusqueda {

  private static final int REPETICIONES = 9;

  /** Uno de cada veinte servicios lleva «Toyota» en el nombre. */
  private static final int PROPORCION_TOYOTA = 20;

  private static final List<String> CONSULTAS =
      List.of(
          "?pagina=1",
          "?texto=toyota",
          "?texto=mecanico+toyota+a+domicilio",
          "?texto=mecanico+toyota+a+domicilio&pagina=20",
          // El máximo de conceptos, con varias formas cada uno y casi todos sin aciertos.
          "?texto=mecanicos+toyota+domicilio+pintores+jardinero+cerrajero+tapizados+bordados"
              + "+mosaicos+andamios+calderas+soldados",
          "?texto=mecanico&orden=CALIFICACION",
          "?orden=PRECIO_ASC&precioMaximo=500",
          "?etiqueta=toyota");

  @Test
  void conVeinteMilServiciosCuentaTodoYNoRepiteEntrePaginas() {
    cargar(1, 5_000);
    medir(5_000);
    cargar(5_001, 20_000);
    medir(20_000);

    assertThat(explorar("").get("totalCompletos").asInt()).isEqualTo(20_000);
    int esperados = 20_000 / PROPORCION_TOYOTA;
    Set<Long> vistos = new HashSet<>();
    for (int pagina = 1; pagina <= esperados / 50; pagina++) {
      var resultado = explorar("?texto=repuestos+toyota&tamano=50&pagina=" + pagina);
      assertThat(resultado.get("totalCompletos").asInt()).isEqualTo(esperados);
      resultado
          .get("completos")
          .forEach(tarjeta -> vistos.add(tarjeta.get("idServicioPublicado").asLong()));
    }
    assertThat(vistos).hasSize(esperados);
  }

  /**
   * La primera palabra está en casi todos los títulos y obliga a buscar las otras once en
   * descripciones largas. En un equipo rápido también pasaba antes: lo que cambia es la medición.
   */
  @Test
  void diezBusquedasAmpliasALaVezRespondenTodas() throws Exception {
    cargarConDescripcionesLargas(8_000);
    String consulta =
        "?texto=coral+ventiladores+calentadores+extensiones+jardineros+instalaciones+elevadores"
            + "+restaurantes+contenedores+alfombras+motocicletas+construcciones";
    int aLaVez = 10;
    try (ExecutorService visitantes = Executors.newFixedThreadPool(aLaVez)) {
      long inicio = System.nanoTime();
      var pedidas =
          visitantes.invokeAll(
              Collections.nCopies(aLaVez, () -> explorar(consulta).get("totalParciales").asInt()));
      for (var pedida : pedidas) {
        assertThat(pedida.get()).isEqualTo(6_858);
      }
      System.out.printf(
          Locale.ROOT,
          "MEDICION busqueda servicios=8000 consulta=coral-x10 total=%dms%n",
          (System.nanoTime() - inicio) / 1_000_000);
    }
  }

  /**
   * Las descripciones dicen las palabras en plural. Escribirlas en singular recorría cada una hasta
   * tres veces y tardaba más de vez y media. Se comparan dos búsquedas del mismo equipo,
   * alternadas, por su mejor tiempo: así no depende de lo rápido que sea ni de una pausa.
   */
  @Test
  void escribirEnSingularOEnPluralCuestaLoMismo() {
    cargarConDescripcionesLargas(4_000);
    jdbc.execute("ANALYZE");
    String singular =
        "?texto=vivienda+cliente+material+parque+trabajo+oficina+edificio+cocina+taller";
    String plural =
        "?texto=viviendas+clientes+materiales+parques+trabajos+oficinas+edificios+cocinas+talleres";
    assertThat(explorar(singular)).isEqualTo(explorar(plural));

    long mejorSingular = Long.MAX_VALUE;
    long mejorPlural = Long.MAX_VALUE;
    for (int i = 0; i < REPETICIONES; i++) {
      mejorSingular = Math.min(mejorSingular, tardanza(singular));
      mejorPlural = Math.min(mejorPlural, tardanza(plural));
    }

    System.out.printf(
        Locale.ROOT,
        "MEDICION busqueda servicios=4000 singular=%dms plural=%dms%n",
        mejorSingular / 1_000_000,
        mejorPlural / 1_000_000);
    assertThat((double) mejorSingular / mejorPlural).isLessThan(1.3);
  }

  private long tardanza(String consulta) {
    long inicio = System.nanoTime();
    explorar(consulta);
    return System.nanoTime() - inicio;
  }

  /** Cinco prestadores y descripciones de 2 900 caracteres; uno de cada siete no es «coral». */
  private void cargarConDescripcionesLargas(int servicios) {
    Long[] prestadores = new Long[5];
    Arrays.setAll(prestadores, i -> prestador("Taller " + i));
    jdbc.queryForObject("SELECT setseed(0.317)::text", String.class);
    jdbc.update(
        """
        INSERT INTO servicio_publicado
            (id_prestador, id_subcategoria_servicio, nombre, descripcion, estado)
        SELECT (?::bigint[])[1 + n % 5],
            (SELECT min(id_subcategoria_servicio) FROM subcategoria_servicio
             WHERE nombre = 'Idiomas'),
            CASE WHEN n % 7 = 0 THEN 'Revisión cuarzo ' ELSE 'Servicio coral ' END || n,
            left(d.texto, 2900), 'ACTIVO'
        FROM generate_series(1, ?) AS n
        CROSS JOIN LATERAL (
          SELECT string_agg(v.palabras[1 + floor(random() * 20)::int + 0 * n], ' ') AS texto
          FROM generate_series(1, 460) AS g
          CROSS JOIN (SELECT ARRAY['aluminio', 'atención', 'pintura', 'viviendas', 'clientes',
            'servicios', 'consulta', 'comedor', 'exterior', 'materiales', 'parques', 'trabajos',
            'oficinas', 'edificios', 'cocinas', 'residencia', 'domicilio', 'talleres', 'garantía',
            'instalación']) AS v(palabras)
        ) AS d
        """,
        prestadores, servicios);
  }

  private void medir(int servicios) {
    jdbc.execute("ANALYZE");
    for (String consulta : CONSULTAS) {
      explorar(consulta);
      explorar(consulta);
      long[] milisegundos = new long[REPETICIONES];
      for (int i = 0; i < REPETICIONES; i++) {
        long inicio = System.nanoTime();
        explorar(consulta);
        milisegundos[i] = (System.nanoTime() - inicio) / 1_000_000;
      }
      Arrays.sort(milisegundos);
      System.out.printf(
          Locale.ROOT,
          "MEDICION busqueda servicios=%d consulta=%s mediana=%dms maximo=%dms%n",
          servicios,
          consulta,
          milisegundos[REPETICIONES / 2],
          milisegundos[REPETICIONES - 1]);
    }
  }

  /** Diez servicios por prestador, con tres etiquetas, precio y una calificación cada uno. */
  private void cargar(int desde, int hasta) {
    long calificador = prestador("Quien califica");
    jdbc.update(
        """
        INSERT INTO usuario (nombre_completo, correo_electronico, clave_hash)
        SELECT 'Prestador ' || n, 'volumen' || n || '@moica.test', 'x'
        FROM generate_series((? - 1) / 10, (? - 1) / 10) AS n
        """,
        desde,
        hasta);
    jdbc.update(
        """
        INSERT INTO perfil_prestador (id_prestador, nombre_publico, descripcion, tipo_prestador,
            id_municipio_principal, descripcion_cobertura, nivel_verificacion)
        SELECT id_usuario, nombre_completo, 'Descripción', 'INDEPENDIENTE', ?, 'Cobertura',
            'VERIFICADO_BASICO'
        FROM usuario
        WHERE correo_electronico LIKE 'volumen%'
        ON CONFLICT DO NOTHING
        """,
        idMunicipioManagua());
    jdbc.update(
        """
        INSERT INTO servicio_publicado (id_prestador, id_subcategoria_servicio, nombre, descripcion,
            estado, precio_referencia, modalidad_precio, unidad_precio, precio_negociable)
        SELECT u.id_usuario, s.ids[1 + n % cardinality(s.ids)],
            CASE WHEN n % ? = 0 THEN 'Repuestos Toyota' ELSE 'Atención general' END || ' ' || n,
            repeat('Trabajo de prueba con materiales y visita previa. ', 6)
                || CASE WHEN n % 3 = 0 THEN 'Voy a domicilio.' ELSE 'En el taller.' END,
            'ACTIVO', 100 + n % 900, CASE WHEN n % 4 = 0 THEN 'DESDE' ELSE 'FIJO' END,
            CASE WHEN n % 5 = 0 THEN 'HORA' ELSE 'TRABAJO' END, FALSE
        FROM generate_series(?, ?) AS n
        JOIN usuario u ON u.correo_electronico = 'volumen' || (n - 1) / 10 || '@moica.test'
        CROSS JOIN (SELECT array_agg(id_subcategoria_servicio ORDER BY id_subcategoria_servicio)
                    AS ids FROM subcategoria_servicio) AS s
        """,
        PROPORCION_TOYOTA, desde, hasta);
    jdbc.update(
        """
        INSERT INTO etiqueta_servicio_publicado (id_servicio_publicado, posicion, texto, clave)
        SELECT s.id_servicio_publicado, p, e.nombres[i], e.claves[i]
        FROM servicio_publicado s
        CROSS JOIN generate_series(1, 3) AS p
        CROSS JOIN (SELECT array_agg(nombre ORDER BY clave) AS nombres,
                        array_agg(clave ORDER BY clave) AS claves FROM etiqueta_conocida) AS e
        CROSS JOIN LATERAL (
          SELECT 1 + CAST((s.id_servicio_publicado + p * 7) % cardinality(e.claves) AS INTEGER) AS i
        ) AS elegida
        ON CONFLICT DO NOTHING
        """);
    jdbc.update(
        """
        WITH pedidas AS (
          INSERT INTO solicitud_servicio (id_cliente, id_servicio_publicado, id_municipio,
              descripcion_necesidad, indicacion_ubicacion, estado_actual)
          SELECT ?, s.id_servicio_publicado, ?, 'Necesidad', 'Ubicación', 'COMPLETADA'
          FROM servicio_publicado s
          WHERE NOT EXISTS (SELECT 1 FROM solicitud_servicio previa
                            WHERE previa.id_servicio_publicado = s.id_servicio_publicado)
          RETURNING id_solicitud_servicio AS id, id_servicio_publicado
        )
        INSERT INTO calificacion_usuario
            (id_solicitud_servicio, id_calificador, id_calificado, rol_calificado, puntuacion)
        SELECT pedidas.id, ?, s.id_prestador, 'PRESTADOR', 1 + pedidas.id % 5
        FROM pedidas JOIN servicio_publicado s USING (id_servicio_publicado)
        """,
        calificador, idMunicipioManagua(), calificador);
  }
}
