package com.moica.servicio.entity;

import java.text.Normalizer;
import java.util.ArrayDeque;
import java.util.Arrays;
import java.util.Deque;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Pattern;

/** Por qué se cobra el importe. {@link #OTRA} lleva el nombre que escribe quien publica. */
public enum UnidadPrecio {
  TRABAJO("trabajo", "trabajos"),
  HORA("hora", "horas", "h", "hr", "hrs"),
  DIA("dia", "dias"),
  UNIDAD("unidad", "unidades", "ud", "uds", "und", "unds"),
  METRO_CUADRADO(
      "m2", "mt2", "mts2", "metro2", "metros2", "mcuadrado", "metrocuadrado", "metroscuadrados"),
  OTRA;

  private static final Set<String> ANTES =
      Set.of("por", "cada", "el", "la", "un", "una", "al", "x", "1");
  private static final Set<String> DESPUES =
      Set.of("completo", "completa", "entero", "entera", "total");
  private static final Pattern MARCAS = Pattern.compile("\\p{M}+");
  private static final Pattern SEPARADORES = Pattern.compile("[^\\p{L}\\p{N}]+");

  private final List<String> nombres;

  UnidadPrecio(String... nombres) {
    this.nombres = List.of(nombres);
  }

  /**
   * La unidad de la lista que ya dice ese nombre, sin mirar mayúsculas, tildes, espacios, plural ni
   * artículos. «Por trabajo» escrito a mano se leería igual que {@link #TRABAJO}, que es un total.
   * La web aplica la misma lista en {@code comun/precio.ts}.
   */
  public static Optional<UnidadPrecio> equivalenteA(String nombre) {
    String plano =
        MARCAS.matcher(Normalizer.normalize(nombre, Normalizer.Form.NFKD)).replaceAll("");
    Deque<String> palabras =
        new ArrayDeque<>(
            SEPARADORES
                .splitAsStream(plano.toLowerCase(Locale.ROOT))
                .filter(palabra -> !palabra.isEmpty())
                .toList());
    while (palabras.size() > 1 && ANTES.contains(palabras.getFirst())) {
      palabras.removeFirst();
    }
    while (palabras.size() > 1 && DESPUES.contains(palabras.getLast())) {
      palabras.removeLast();
    }
    String junto = String.join("", palabras);
    return Arrays.stream(values()).filter(unidad -> unidad.nombres.contains(junto)).findFirst();
  }
}
