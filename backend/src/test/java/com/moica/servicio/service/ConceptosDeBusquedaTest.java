package com.moica.servicio.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/**
 * Qué conceptos salen de lo escrito. La entrada ya viene normalizada por la base, que se prueba en
 * {@code BusquedaPorRelevanciaIT}.
 */
class ConceptosDeBusquedaTest {

  private static final Map<String, String> EQUIVALENCIAS =
      Map.of(
          "boda", "bodas",
          "vw", "volkswagen",
          "js", "javascript",
          "java script", "javascript",
          "c #", "c#",
          "c sharp", "c#",
          "quince años", "quinceaños",
          "aires acondicionados", "aire acondicionado",
          "limpieza postobra", "limpieza post obra");

  @Test
  void separaConceptosEIgnoraConectoresYPalabrasGenericas() {
    assertThat(cumplidos("mecanico toyota a domicilio", "mecanico")).containsExactly(0);
    assertThat(conceptos("mecanico toyota a domicilio")).hasSize(3);
    assertThat(conceptos("maquillaje para bodas")).hasSize(2);
    assertThat(conceptos("necesito un servicio de plomeria")).hasSize(1);
  }

  @ParameterizedTest
  @ValueSource(strings = {"", " ", "a", "para la", "de el con", "#", "+ #"})
  void sinNadaConcretoNoHayConceptos(String palabras) {
    assertThat(conceptos(palabras)).isEmpty();
  }

  @Test
  void unaPalabraGenericaCuentaSiEsLoUnicoEscrito() {
    assertThat(conceptos("servicios")).hasSize(1);
  }

  @ParameterizedTest
  @ValueSource(strings = {"bodas bodas", "boda bodas", "vw volkswagen", "javascript js"})
  void repetirUnConceptoNoLoExigeDosVeces(String palabras) {
    assertThat(conceptos(palabras)).hasSize(1);
  }

  @ParameterizedTest
  @CsvSource({
    "mecanico toyota a domicilio,mecanico toyota a domicilio",
    "frenos frenos frenos,frenos",
    "freno frenos,freno",
    "vw volkswagen,vw",
    "frenos y de frenos toyota,frenos toyota",
    "mecanico de frenos y mecanico,mecanico de frenos",
    "reparacion de de frenos,reparacion de frenos",
    "quince años en quinceaños,quince años",
    "servicio servicios de frenos,servicio de frenos",
    "frenos para,frenos para",
  })
  void laFraseNoRepiteConceptosNiDejaSusConectores(String palabras, String frase) {
    assertThat(ConceptosDeBusqueda.leer(palabras, EQUIVALENCIAS).frase())
        .isEqualTo(" " + frase + " ");
  }

  @ParameterizedTest
  @CsvSource({
    "mecanico,mecanica",
    "mecanica,mecanicos",
    "plomero,plomeras",
    "boda,bodas",
    "trajes,traje",
    "pared,paredes",
    "paredes,pared",
    "luces,luz",
    "luz,luces",
    "uña,uñas",
    "vw,volkswagen",
    "javascript,java script",
    "java script,js",
    "c sharp,c#",
    "c #,c#",
    "quince años,quinceaños",
    "limpieza post obra,limpieza postobra",
    "ingles,clases de ingles",
    "ingles,ingleses",
    "ingleses,ingles",
    "ingle,ingle",
  })
  void cumplenLasFormasDeLaMismaPalabraYSusEquivalentes(String escrito, String texto) {
    assertThat(cumplidos(escrito, texto)).hasSameSizeAs(conceptos(escrito));
  }

  @ParameterizedTest
  @CsvSource({
    "java,javascript",
    "javascript,java",
    "java script,java",
    "c,c#",
    "c,c++",
    "c#,c",
    "c++,c",
    "c sharp,c",
    "js,node.js",
    "node.js,nodexjs",
    "c++,ccc",
    "puerto,puerta",
    "modo,moda",
    "ana,anaquel",
    "plomero,fontaneria",
    "ingles,depilacion de ingle",
    "ingle,clases de ingles",
  })
  void noCumplenPalabrasDistintasAunqueSeParezcan(String escrito, String texto) {
    assertThat(cumplidos(escrito, texto)).isEmpty();
  }

  @Test
  void unaEquivalenciaDeVariasPalabrasAdmiteCumplirSoloUna() {
    assertThat(conceptos("aire acondicionado")).hasSize(2);
    assertThat(cumplidos("aire acondicionado", "bomba de aire")).containsExactly(0);
  }

  private static List<Set<String>> conceptos(String palabras) {
    return ConceptosDeBusqueda.leer(palabras, EQUIVALENCIAS).conceptos();
  }

  /** Las posiciones de los conceptos que cumple un texto, con la palabra entera. */
  private static List<Integer> cumplidos(String escrito, String texto) {
    List<Set<String>> conceptos = conceptos(escrito);
    return IntStream.range(0, conceptos.size())
        .filter(
            i ->
                conceptos.get(i).stream()
                    .anyMatch(forma -> (" " + texto + " ").contains(" " + forma + " ")))
        .boxed()
        .toList();
  }
}
