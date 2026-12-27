package com.moica.servicio.dto;

/**
 * Una fila de etiqueta con el grupo de equivalencia que le corresponde hoy.
 *
 * @param grupo la clave canónica si Moica declaró una equivalencia; si no, la propia clave
 */
public record EtiquetaGuardada(
    Long idServicioPublicado, String texto, String clave, String grupo) {}
