package com.moica.servicio.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * Una etiqueta tal como la escribió el prestador en su servicio.
 *
 * <p>Corresponde con la tabla {@code etiqueta_servicio_publicado} que crea la migración {@code
 * V34}. No se modifica: cambiar las etiquetas de un servicio sustituye sus filas.
 */
@Entity
@Table(name = "etiqueta_servicio_publicado")
public class EtiquetaServicioPublicado {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  @Column(name = "id_etiqueta_servicio_publicado")
  private Long idEtiquetaServicioPublicado;

  @Column(name = "id_servicio_publicado", nullable = false)
  private Long idServicioPublicado;

  @Column(name = "posicion", nullable = false)
  private short posicion;

  @Column(name = "texto", nullable = false, length = 40)
  private String texto;

  @Column(name = "clave", nullable = false, length = 120)
  private String clave;

  /** Constructor que exige JPA. No debe usarse desde el código de la aplicación. */
  protected EtiquetaServicioPublicado() {}

  public EtiquetaServicioPublicado(
      Long idServicioPublicado, short posicion, String texto, String clave) {
    this.idServicioPublicado = idServicioPublicado;
    this.posicion = posicion;
    this.texto = texto;
    this.clave = clave;
  }

  public Long getIdEtiquetaServicioPublicado() {
    return idEtiquetaServicioPublicado;
  }

  public Long getIdServicioPublicado() {
    return idServicioPublicado;
  }

  public short getPosicion() {
    return posicion;
  }

  public String getTexto() {
    return texto;
  }

  public String getClave() {
    return clave;
  }
}
