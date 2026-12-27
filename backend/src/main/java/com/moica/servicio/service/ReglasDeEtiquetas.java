package com.moica.servicio.service;

import com.moica.catalogo.service.ClaveDeEtiqueta;
import com.moica.comun.error.ErrorDeAplicacion;
import com.moica.servicio.dto.EtiquetaGuardada;
import com.moica.servicio.dto.EtiquetaPropia;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Qué admite una etiqueta y cómo se agrupan las equivalentes.
 *
 * <p>Los controles son técnicos: longitud, caracteres, enlaces y teléfonos. No hay lista de
 * palabras prohibidas; lo que Moica no admite como actividad se revisa según el contexto.
 *
 * <p>Los errores van al campo {@code etiquetas}, sin índice, y nombran el término: es lo que el
 * formulario puede mostrar.
 */
final class ReglasDeEtiquetas {

  static final int MAXIMO_POR_SERVICIO = 5;
  static final int MAXIMO_DE_CARACTERES = 40;

  /** El ancho de la columna. Se mide después de normalizar, que puede alargar el texto. */
  private static final int MAXIMO_DE_CLAVE = 120;

  /** Topes de entrada: más que esto no es una lista de etiquetas y no se procesa. */
  private static final int MAXIMO_DE_ELEMENTOS = 20;

  private static final int MAXIMO_SIN_LIMPIAR = 200;

  /**
   * Las letras con que se escribe, no todas las del alfabeto latino: las versalitas, las encerradas
   * en un círculo o las de ancho completo imitan a otras.
   */
  private static final Pattern CARACTERES_ADMITIDOS =
      Pattern.compile(
          "[A-Za-z\\x{AA}\\x{BA}\\x{C0}-\\x{D6}\\x{D8}-\\x{F6}\\x{F8}-\\x{24F}\\x{1E00}-\\x{1EFF}"
              + "0-9 +#.&/'\\x{2019}-]+");

  private static final Pattern LETRA = Pattern.compile("\\p{L}");
  private static final Pattern MARCAS = Pattern.compile("\\p{M}+");

  /** Una letra o un número de cualquier alfabeto pegado a lo buscado lo convierte en otra cosa. */
  private static final String NO_SIGUE_PALABRA = "(?![\\p{L}\\p{N}])";

  private static final String NO_ANTECEDE_PALABRA = "(?<![\\p{L}\\p{N}])";
  private static final String SIGNOS = "[^\\p{L}\\p{N}]";

  /**
   * Ocho dígitos seguidos o separados por signos, o con hasta dos caracteres cualesquiera entre
   * ellos para que «8a8a8a8a8» no pase.
   */
  private static final Pattern TELEFONO =
      Pattern.compile("[0-9](?:(?:" + SIGNOS + "*|[^0-9]{1,2})[0-9]){7}");

  /**
   * Un teléfono de Nicaragua con las palabras con que se suele partir: «8888 y 7777», «8888 cel
   * 7777». Dos años («2010 al 2020») no lo son.
   */
  private static final Pattern TELEFONO_CON_PALABRAS =
      Pattern.compile(
          NO_ANTECEDE_PALABRA
              + "(?!(?:19|20)[0-9]{2}[^0-9]+(?:19|20)[0-9]{2}(?![0-9]))"
              + "[2578](?:"
              + SIGNOS
              + "*(?:(?:y|e|o|u|a|al|mas|luego|guion|punto|espacio|ext|extension|tel|telefono|cel"
              + "|celular|movil|wa|whatsapp)"
              + SIGNOS
              + "*){0,2}[0-9]){7}(?![0-9])");

  /** Tecnologías que se escriben como una dirección. La excepción es para el nombre exacto. */
  private static final Pattern TECNOLOGIAS =
      Pattern.compile(
          "(?<![\\p{L}\\p{N}.-])(?:(?:asp|vb|ado|ml) ?\\. ?net|(?:socket|draw)\\.io)"
              + NO_SIGUE_PALABRA);

  /**
   * Direcciones escritas de la forma habitual, separadas o deletreadas.
   *
   * <p>No abarca todos los dominios: algunas terminaciones son también palabras. Las que solo se
   * reconocen sin espacios evitan rechazar una frase normal.
   */
  private static final Pattern ENLACE =
      Pattern.compile(
          NO_ANTECEDE_PALABRA
              + "(?:www|arroba)"
              + NO_SIGUE_PALABRA
              + "|(?<=[\\p{L}\\p{N}])(?:(?:[ .&/'\\x{2019}-]*\\.[ .&/'\\x{2019}-]*|"
              + SIGNOS
              + "+(?:punto|dot)"
              + SIGNOS
              + "+)(?:com|net|org|info|biz|ni|me|ly|gl|co|shop|store|online|site|link|xyz)"
              + "|\\.(?:es|io|app|dev|mx|cr|hn|gt|sv|pa|cc|pro|tech|blog|club|website|page))"
              + NO_SIGUE_PALABRA);

  private ReglasDeEtiquetas() {}

  /** Una etiqueta recibida: lo que se verá y con qué clave se compara. */
  record Escrita(String texto, String clave) {}

  /** Limpia lo recibido y comprueba lo necesario para poder procesarlo. */
  static List<Escrita> leer(List<String> recibidas) {
    if (recibidas.size() > MAXIMO_DE_ELEMENTOS) {
      throw demasiadas();
    }
    return recibidas.stream().map(ReglasDeEtiquetas::leer).toList();
  }

  private static Escrita leer(String recibida) {
    if (recibida != null && recibida.length() > MAXIMO_SIN_LIMPIAR) {
      throw error("Una etiqueta es muy larga: usá hasta 40 caracteres.");
    }
    String texto = (recibida == null) ? "" : ClaveDeEtiqueta.limpiar(recibida);
    String clave = ClaveDeEtiqueta.de(texto);
    if (clave.isEmpty()) {
      throw error("Escribí la etiqueta o quitala.");
    }
    if (texto.codePointCount(0, texto.length()) > MAXIMO_DE_CARACTERES
        || clave.codePointCount(0, clave.length()) > MAXIMO_DE_CLAVE) {
      throw error("«" + texto + "» es muy larga: usá hasta 40 caracteres.");
    }
    return new Escrita(texto, clave);
  }

  /** Deja la primera grafía de cada grupo, en el orden recibido. */
  static List<Escrita> unaPorGrupo(List<Escrita> escritas, Map<String, String> equivalencias) {
    Map<String, Escrita> porGrupo = new LinkedHashMap<>();
    for (Escrita escrita : escritas) {
      porGrupo.putIfAbsent(equivalencias.getOrDefault(escrita.clave(), escrita.clave()), escrita);
    }
    return List.copyOf(porGrupo.values());
  }

  /**
   * Exige que la lista ya reducida se pueda guardar.
   *
   * @param yaGuardadas textos que el servicio ya tenía: no se les vuelve a exigir el contenido, así
   *     un control más estricto no impide corregir otra etiqueta. Se compara el texto y no la
   *     clave: otra forma de escribir la misma etiqueta es contenido nuevo
   */
  static void exigirAdmisibles(List<Escrita> etiquetas, Set<String> yaGuardadas) {
    if (etiquetas.size() > MAXIMO_POR_SERVICIO) {
      throw demasiadas();
    }
    etiquetas.stream()
        .filter(etiqueta -> !yaGuardadas.contains(etiqueta.texto()))
        .forEach(ReglasDeEtiquetas::exigirContenidoAdmisible);
  }

  private static void exigirContenidoAdmisible(Escrita etiqueta) {
    String llano = llano(etiqueta.texto());
    if (TELEFONO.matcher(llano).find()
        || TELEFONO_CON_PALABRAS.matcher(llano).find()
        || ENLACE.matcher(TECNOLOGIAS.matcher(llano).replaceAll("x")).find()) {
      throw error("Las etiquetas no admiten enlaces, correos ni teléfonos.");
    }
    // También en su forma compatible: una variante ancha o ligada no elude el control.
    String compatible = Normalizer.normalize(etiqueta.texto(), Normalizer.Form.NFKC);
    if (!CARACTERES_ADMITIDOS.matcher(etiqueta.texto()).matches()
        || !CARACTERES_ADMITIDOS.matcher(compatible).matches()) {
      throw error("«" + etiqueta.texto() + "» solo puede llevar letras, números y + # . & / ' -");
    }
    if (!LETRA.matcher(compatible).find()) {
      throw error("«" + etiqueta.texto() + "» necesita al menos una letra.");
    }
  }

  /**
   * El texto para buscar un contacto: minúsculas y formas compatibles, sin tildes ni la virgulilla
   * de la ñ. A diferencia de la clave conserva los guiones, que en una dirección significan algo.
   */
  private static String llano(String texto) {
    String compatible = Normalizer.normalize(texto, Normalizer.Form.NFKC).toLowerCase(Locale.ROOT);
    return MARCAS
        .matcher(Normalizer.normalize(compatible, Normalizer.Form.NFD))
        .replaceAll("")
        .replace('\u0131', 'i');
  }

  /** Un objeto por grupo, representado por la grafía de menor posición. */
  static List<EtiquetaPropia> agrupar(Collection<EtiquetaGuardada> enSuOrden) {
    Map<String, List<String>> porGrupo = new LinkedHashMap<>();
    for (EtiquetaGuardada fila : enSuOrden) {
      porGrupo.computeIfAbsent(fila.grupo(), grupo -> new ArrayList<>()).add(fila.texto());
    }
    return porGrupo.values().stream()
        .map(grafias -> new EtiquetaPropia(grafias.get(0), grafias.subList(1, grafias.size())))
        .toList();
  }

  private static ErrorDeAplicacion demasiadas() {
    return error("Podés agregar hasta cinco etiquetas.");
  }

  private static ErrorDeAplicacion error(String mensaje) {
    return ErrorDeAplicacion.deCampo("etiquetas", mensaje);
  }
}
