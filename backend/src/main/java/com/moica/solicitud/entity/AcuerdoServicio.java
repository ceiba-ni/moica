package com.moica.solicitud.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;
import org.hibernate.annotations.Immutable;

/**
 * Condiciones que las dos partes aceptaron.
 *
 * <p>Corresponde con {@code acuerdo_servicio} ({@code V45} y {@code V47}). El número 1 nace en la
 * misma transacción que contrata. Es una copia completa: ni editar el anuncio ni reemplazar la
 * oferta ni cambiar de nombre lo alteran. PostgreSQL rechaza modificarlo o borrarlo; un cambio
 * posterior es otro número.
 */
@Entity
@Immutable
@Table(name = "acuerdo_servicio")
public class AcuerdoServicio {

  /** El acuerdo con el que se contrata. */
  public static final int PRIMERO = 1;

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  @Column(name = "id_acuerdo_servicio")
  private Long idAcuerdoServicio;

  @Column(name = "id_solicitud_servicio", nullable = false)
  private Long idSolicitudServicio;

  @Column(name = "numero", nullable = false)
  private int numero;

  @Embedded private PartesDelAcuerdo partes;

  @Column(name = "id_autor", nullable = false)
  private Long idAutor;

  @Column(name = "id_aceptante", nullable = false)
  private Long idAceptante;

  @Column(name = "revision_aceptada", nullable = false)
  private int revisionAceptada;

  @Column(name = "nombre_servicio", nullable = false, length = 150)
  private String nombreServicio;

  @Embedded private CondicionesDeServicio condiciones;

  /** Por qué cambió el acuerdo anterior. Nulo solo en el primero. */
  @Column(name = "motivo", length = 500)
  private String motivo;

  @Column(name = "codigo", nullable = false, length = 18)
  private String codigo;

  @Column(name = "fecha_propuesta", nullable = false)
  private OffsetDateTime fechaPropuesta;

  @Column(name = "fecha_aceptacion", nullable = false)
  private OffsetDateTime fechaAceptacion;

  /** Constructor que exige JPA. No debe usarse desde el código de la aplicación. */
  protected AcuerdoServicio() {}

  /** El primer acuerdo, copiado de la revisión que acepta la contraparte de su autor. */
  public static AcuerdoServicio primero(
      OfertaSolicitud oferta,
      PartesDelAcuerdo partes,
      Long idAceptante,
      String nombreServicio,
      OffsetDateTime instante) {
    AcuerdoServicio acuerdo = new AcuerdoServicio();
    acuerdo.idSolicitudServicio = oferta.getIdSolicitudServicio();
    acuerdo.numero = PRIMERO;
    acuerdo.partes = partes;
    acuerdo.idAutor = oferta.getIdAutor();
    acuerdo.idAceptante = idAceptante;
    acuerdo.revisionAceptada = oferta.getRevision();
    acuerdo.nombreServicio = nombreServicio;
    acuerdo.condiciones = oferta.getCondiciones();
    acuerdo.codigo = CodigoDeConstancia.nuevo();
    acuerdo.fechaPropuesta = oferta.getFechaPropuesta();
    acuerdo.fechaAceptacion = instante;
    return acuerdo;
  }

  /**
   * El acuerdo que sigue a este cuando la contraparte acepta un cambio.
   *
   * <p>El servicio es el que se contrató, aunque el anuncio haya cambiado de nombre.
   */
  public AcuerdoServicio siguiente(
      AjusteDeAcuerdo ajuste, PartesDelAcuerdo partes, Long idAceptante, OffsetDateTime instante) {
    AcuerdoServicio acuerdo = new AcuerdoServicio();
    acuerdo.idSolicitudServicio = idSolicitudServicio;
    acuerdo.numero = numero + 1;
    acuerdo.partes = partes;
    acuerdo.idAutor = ajuste.getIdAutor();
    acuerdo.idAceptante = idAceptante;
    acuerdo.revisionAceptada = ajuste.getRevision();
    acuerdo.nombreServicio = nombreServicio;
    acuerdo.condiciones = ajuste.getCondiciones();
    acuerdo.motivo = ajuste.getMotivo();
    acuerdo.codigo = CodigoDeConstancia.nuevo();
    acuerdo.fechaPropuesta = ajuste.getFechaPropuesta();
    acuerdo.fechaAceptacion = instante;
    return acuerdo;
  }

  public Long getIdAcuerdoServicio() {
    return idAcuerdoServicio;
  }

  public Long getIdSolicitudServicio() {
    return idSolicitudServicio;
  }

  public int getNumero() {
    return numero;
  }

  public PartesDelAcuerdo getPartes() {
    return partes;
  }

  public Long getIdAutor() {
    return idAutor;
  }

  public Long getIdAceptante() {
    return idAceptante;
  }

  public int getRevisionAceptada() {
    return revisionAceptada;
  }

  public String getNombreServicio() {
    return nombreServicio;
  }

  public CondicionesDeServicio getCondiciones() {
    return condiciones;
  }

  public String getMotivo() {
    return motivo;
  }

  public String getCodigo() {
    return codigo;
  }

  public OffsetDateTime getFechaPropuesta() {
    return fechaPropuesta;
  }

  public OffsetDateTime getFechaAceptacion() {
    return fechaAceptacion;
  }
}
