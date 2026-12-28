package com.moica.servicio.service;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Qué conceptos pide una búsqueda escrita.
 *
 * <p>«mecánico Toyota a domicilio» son tres: mecánico, Toyota y domicilio. Un servicio cumple un
 * concepto si alguno de sus textos lleva una de sus formas como palabra entera, así que «Java» no
 * encuentra «JavaScript».
 *
 * <p>Las formas de una palabra son su singular, su plural y, si es larga, su género («mecánico» y
 * «Mecánica»), más las grafías que Moica reconoce como la misma etiqueta («vw» y «Volkswagen»). No
 * hay otros sinónimos: «plomero» no es «fontanería».
 *
 * <p>Trabaja con lo que devuelve la función {@code palabras_de_busqueda} de {@code V35}, que
 * también normaliza lo guardado: minúsculas, sin tildes y separado por espacios.
 */
final class ConceptosDeBusqueda {

  /** La equivalencia más larga, «muebles a la medida», tiene cuatro palabras. */
  private static final int MAXIMO_DE_PALABRAS_POR_GRUPO = 4;

  /** Unen palabras y no dicen qué se busca. */
  private static final Set<String> CONECTORES =
      Set.of(
          "a", "al", "con", "de", "del", "e", "el", "en", "la", "las", "lo", "los", "mi", "mis",
          "o", "para", "por", "que", "se", "su", "sus", "u", "un", "una", "unas", "unos", "y");

  /** Tampoco distinguen un servicio de otro, salvo que sean lo único escrito. */
  private static final Set<String> GENERICAS =
      Set.of("busco", "necesito", "ocupo", "quiero", "servicio", "servicios");

  /**
   * Terminan como un plural y son otra palabra. Sin tilde, «inglés» parece el plural de «ingle». La
   * base compara sin tildes, así que «ingles» se lee siempre como el idioma.
   */
  private static final Set<String> NO_SON_PLURALES = Set.of("ingles");

  /**
   * Desde esta longitud, dos palabras que solo difieren en la «o» o la «a» final son casi siempre
   * la misma. Más cortas suelen ser otra cosa: «puerto» y «puerta», «modo» y «moda».
   */
  private static final int MINIMO_PARA_CAMBIAR_EL_GENERO = 7;

  private final List<Concepto> conceptos = new ArrayList<>();

  /** Lo escrito sin repetir conceptos. */
  private final List<String> frase = new ArrayList<>();

  /** Los conectores que esperan la palabra siguiente: si repite un concepto, se van con ella. */
  private final List<String> enlaces = new ArrayList<>();

  private ConceptosDeBusqueda() {}

  /** Lo que se escribió y las formas con que un texto lo cumple. */
  private record Concepto(String escrito, Set<String> formas) {}

  /**
   * Lo que pide una búsqueda.
   *
   * @param frase lo escrito sin repeticiones, rodeado de espacios: «frenos y frenos» pide lo mismo
   *     que «frenos» y no puede premiar a un título por repetirlo
   * @param patrones una expresión regular de PostgreSQL por concepto, en el orden escrito. Vacío si
   *     no hay nada que buscar, por ejemplo «para la»
   */
  record Lectura(String frase, List<String> patrones) {}

  /**
   * @param palabras lo escrito, ya normalizado
   * @param equivalencias de cada grafía a la principal de su grupo, normalizadas igual
   */
  static Lectura leer(String palabras, Map<String, String> equivalencias) {
    return new ConceptosDeBusqueda().leerTodo(palabras, equivalencias);
  }

  private Lectura leerTodo(String palabras, Map<String, String> equivalencias) {
    List<String> escritas =
        Arrays.stream(palabras.strip().split(" ")).filter(palabra -> !palabra.isEmpty()).toList();
    for (int i = 0; i < escritas.size(); ) {
      int largo = palabrasDelGrupoEn(escritas, i, equivalencias);
      List<String> tramo = escritas.subList(i, i + Math.max(largo, 1));
      agregar(tramo, largo == 0 ? Set.of() : grupoDe(unir(tramo), equivalencias));
      i += tramo.size();
    }
    if (conceptos.stream().anyMatch(concepto -> !GENERICAS.contains(concepto.escrito()))) {
      conceptos.removeIf(concepto -> GENERICAS.contains(concepto.escrito()));
    }
    frase.addAll(enlaces);
    return new Lectura(
        " " + unir(frase) + " ",
        conceptos.stream().map(concepto -> patron(concepto.formas())).toList());
  }

  private void agregar(List<String> tramo, Set<String> grupo) {
    // «java script» y «quince años» también se escriben en una palabra: son un solo concepto.
    // «aire acondicionado» no, y quien solo cumpla «aire» sigue siendo una coincidencia parcial.
    if (tramo.size() > 1 && grupo.stream().anyMatch(grafia -> !grafia.contains(" "))) {
      agregar(new Concepto(unir(tramo), grupo));
      return;
    }
    for (String palabra : tramo) {
      if (diceAlgo(palabra)) {
        Set<String> formas = new LinkedHashSet<>(formasDe(palabra));
        formas.addAll(grupo);
        agregar(new Concepto(palabra, formas));
      } else if (enlaces.isEmpty() || !enlaces.getLast().equals(palabra)) {
        enlaces.add(palabra);
      }
    }
  }

  /** Repetir una palabra, o escribirla de dos formas, no exige cumplirla dos veces. */
  private void agregar(Concepto nuevo) {
    boolean repetido =
        conceptos.stream()
            .anyMatch(
                anterior ->
                    anterior.formas().contains(nuevo.escrito())
                        || nuevo.formas().contains(anterior.escrito()));
    if (!repetido) {
      conceptos.add(nuevo);
      frase.addAll(enlaces);
      frase.add(nuevo.escrito());
    }
    enlaces.clear();
  }

  private static boolean diceAlgo(String palabra) {
    return !CONECTORES.contains(palabra) && palabra.chars().anyMatch(Character::isLetterOrDigit);
  }

  private static int palabrasDelGrupoEn(
      List<String> escritas, int desde, Map<String, String> equivalencias) {
    int largo = Math.min(MAXIMO_DE_PALABRAS_POR_GRUPO, escritas.size() - desde);
    while (largo > 0) {
      String tramo = unir(escritas.subList(desde, desde + largo));
      if (equivalencias.containsKey(tramo) || equivalencias.containsValue(tramo)) {
        break;
      }
      largo--;
    }
    return largo;
  }

  private static Set<String> grupoDe(String grafia, Map<String, String> equivalencias) {
    String principal = equivalencias.getOrDefault(grafia, grafia);
    Set<String> grupo =
        equivalencias.entrySet().stream()
            .filter(equivalencia -> equivalencia.getValue().equals(principal))
            .map(Map.Entry::getKey)
            .collect(Collectors.toCollection(LinkedHashSet::new));
    grupo.add(principal);
    return grupo;
  }

  /**
   * Singular, plural y género por la terminación, sin diccionario. Puede formar palabras que no
   * existen («bodases»): no encuentran nada. Los nombres con signos o cifras no se tocan.
   */
  private static Set<String> formasDe(String palabra) {
    if (palabra.length() < 3 || !palabra.chars().allMatch(Character::isLetter)) {
      return Set.of(palabra);
    }
    Set<String> raices = new LinkedHashSet<>(List.of(palabra));
    boolean puedeSerPlural = !NO_SON_PLURALES.contains(palabra);
    if (puedeSerPlural && palabra.length() > 3 && palabra.endsWith("s")) {
      raices.add(sinFinal(palabra, 1));
    }
    if (puedeSerPlural && palabra.length() > 4 && palabra.endsWith("es")) {
      raices.add(sinFinal(palabra, 2));
    }
    if (palabra.length() > 4 && palabra.endsWith("ces")) {
      raices.add(sinFinal(palabra, 3) + "z");
    }
    for (String raiz : List.copyOf(raices)) {
      if (raiz.length() >= MINIMO_PARA_CAMBIAR_EL_GENERO) {
        if (raiz.endsWith("o")) {
          raices.add(sinFinal(raiz, 1) + "a");
        } else if (raiz.endsWith("a")) {
          raices.add(sinFinal(raiz, 1) + "o");
        }
      }
    }
    Set<String> formas = new LinkedHashSet<>(raices);
    for (String raiz : raices) {
      formas.add(raiz.endsWith("z") ? sinFinal(raiz, 1) + "ces" : raiz + "s");
      formas.add(raiz + "es");
    }
    formas.removeIf(forma -> NO_SON_PLURALES.contains(forma) && !raices.contains(forma));
    return formas;
  }

  private static String sinFinal(String palabra, int letras) {
    return palabra.substring(0, palabra.length() - letras);
  }

  /** Los espacios de los extremos exigen la palabra entera. */
  private static String patron(Collection<String> formas) {
    return formas.stream()
        .map(forma -> forma.replace(".", "\\.").replace("+", "\\+"))
        .collect(Collectors.joining("|", " (?:", ") "));
  }

  private static String unir(List<String> palabras) {
    return String.join(" ", palabras);
  }
}
