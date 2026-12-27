package com.moica.catalogo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * Una grafía que cuenta como otra etiqueta: «boda» como «Bodas».
 *
 * <p>Corresponde con la tabla {@code equivalencia_etiqueta} que crea la migración {@code V34}. Es
 * de solo lectura: sus filas llegan por migraciones versionadas.
 */
@Entity
@Table(name = "equivalencia_etiqueta")
public class EquivalenciaEtiqueta {

  @Id
  @Column(name = "clave", length = 120)
  private String clave;

  @Column(name = "clave_canonica", nullable = false, length = 120)
  private String claveCanonica;

  /** Constructor que exige JPA. No debe usarse desde el código de la aplicación. */
  protected EquivalenciaEtiqueta() {}

  public String getClave() {
    return clave;
  }

  public String getClaveCanonica() {
    return claveCanonica;
  }
}
