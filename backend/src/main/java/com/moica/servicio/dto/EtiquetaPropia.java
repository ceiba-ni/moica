package com.moica.servicio.dto;

import java.util.List;

/**
 * Una etiqueta como la ve su propietario: un objeto por grupo de equivalencia.
 *
 * @param texto la primera grafía que eligió, que es la que se muestra en público
 * @param tambienEscritas otras grafías guardadas que hoy cuentan como la misma; suele estar vacía
 */
public record EtiquetaPropia(String texto, List<String> tambienEscritas) {

  public EtiquetaPropia {
    tambienEscritas = List.copyOf(tambienEscritas);
  }
}
