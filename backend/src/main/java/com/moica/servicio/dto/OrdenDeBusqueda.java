package com.moica.servicio.dto;

/** Cómo se ordenan los resultados dentro de cada bloque. Nunca mezcla completos y parciales. */
public enum OrdenDeBusqueda {
  RELEVANCIA,
  CALIFICACION,
  PRECIO_ASC,
  PRECIO_DESC,
  RECIENTES
}
