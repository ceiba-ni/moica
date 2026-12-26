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

  private static final Pattern CARACTERES_ADMITIDOS =
      Pattern.compile("[\\p{IsLatin}0-9 +#.&/'\\x{2019}-]+");
  private static final Pattern LETRA = Pattern.compile("\\p{L}");

  /**
   * Ocho dígitos seguidos o separados por signos, o con hasta dos caracteres cualesquiera entre
   * ellos para que «8a8a8a8a8» no pase.
   */
  private static final Pattern TELEFONO =
      Pattern.compile("[0-9](?:(?:[^\\p{L}0-9]*|[^0-9]{1,2})[0-9]){7}");

  /**
   * Direcciones escritas de la forma habitual, separadas o deletreadas. No abarca todos los
   * dominios: «Node.js» y «Socket.io» son nombres de tecnologías.
   */
  private static final Pattern ENLACE =
      Pattern.compile(
          "\\bwww\\b|\\barroba\\b"
              + "|(?<!\\basp|\\bvb|\\bado)(?<=[a-z0-9])"
              + "(?: ?\\. ?| punto | dot )"
              + "(?:com|net|org|info|biz|ni|me|ly|gl|co|shop|store|online|site|link|xyz)\\b");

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
   * @param yaGuardadas claves que el servicio ya tenía: no se les vuelve a exigir el contenido, así
   *     un control más estricto no impide corregir otra etiqueta
   */
  static void exigirAdmisibles(List<Escrita> etiquetas, Set<String> yaGuardadas) {
    if (etiquetas.size() > MAXIMO_POR_SERVICIO) {
      throw demasiadas();
    }
    etiquetas.stream()
        .filter(etiqueta -> !yaGuardadas.contains(etiqueta.clave()))
        .forEach(ReglasDeEtiquetas::exigirContenidoAdmisible);
  }

  private static void exigirContenidoAdmisible(Escrita etiqueta) {
    // Sobre la clave: unifica tildes, mayúsculas y formas anchas antes de buscar un contacto.
    if (TELEFONO.matcher(etiqueta.clave()).find() || ENLACE.matcher(etiqueta.clave()).find()) {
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
