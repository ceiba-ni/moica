package com.moica.servicio.entity;

/**
 * Qué significa el importe publicado.
 *
 * <p>La base guarda solo {@link #FIJO} y {@link #DESDE}. Las otras dos se deducen de su ausencia:
 * sin importe es {@link #A_CONVENIR} y con importe es {@link #REFERENCIA}.
 */
public enum ModalidadPrecio {
  /** El importe es exacto por cada unidad. */
  FIJO,
  /** El importe es un mínimo por cada unidad. */
  DESDE,
  /** No hay importe: se conversa. */
  A_CONVENIR,
  /** Importe publicado antes de {@code V32}, sin que nadie declarara qué significa. */
  REFERENCIA
}
