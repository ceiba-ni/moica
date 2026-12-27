package com.moica.servicio.dto;

import java.util.List;

/**
 * Una página de la exploración pública.
 *
 * <p>Los dos bloques forman una sola secuencia: primero todos los completos y después todos los
 * parciales. Una página puede traer el final de uno y el comienzo del otro.
 *
 * @param completos los que cumplen todo lo escrito, o todos si no se escribió nada
 * @param parciales los que cumplen solo una parte
 * @param totalCompletos cuántos hay en total, no en esta página
 * @param sinTotalComparable con un tope de precio, cuántos quedaron fuera por no tener un total
 *     fijo por trabajo; cero sin tope
 * @param orden el que se aplicó, aunque no se haya pedido
 * @param etiquetasRelacionadas para seguir explorando; solo las que hoy darían algún resultado
 */
public record PaginaDeBusqueda(
    List<ResumenPublicoDeServicio> completos,
    List<ResumenPublicoDeServicio> parciales,
    long totalCompletos,
    long totalParciales,
    long sinTotalComparable,
    OrdenDeBusqueda orden,
    int pagina,
    int tamano,
    List<String> etiquetasRelacionadas) {

  public PaginaDeBusqueda {
    completos = List.copyOf(completos);
    parciales = List.copyOf(parciales);
    etiquetasRelacionadas = List.copyOf(etiquetasRelacionadas);
  }
}
