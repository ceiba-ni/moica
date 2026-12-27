package com.moica.servicio.dto;

import java.math.BigDecimal;

/**
 * Lo que pide quien explora. Un filtro nulo o en blanco no se aplica.
 *
 * @param orden nulo para el habitual: relevancia si hay texto y más recientes si no
 * @param pagina la primera es la 1
 */
public record FiltrosDeBusqueda(
    String texto,
    Short idCategoria,
    Integer idSubcategoria,
    Integer idMunicipio,
    String etiqueta,
    BigDecimal precioMaximo,
    OrdenDeBusqueda orden,
    int pagina,
    int tamano) {}
