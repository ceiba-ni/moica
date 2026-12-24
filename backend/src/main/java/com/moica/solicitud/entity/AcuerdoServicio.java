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
 * <p>Corresponde con {@code acuerdo_servicio} ({@code V45}). El número 1 nace en la misma
 * transacción que contrata. Es una copia completa: ni editar el anuncio ni reemplazar la oferta lo
 * alteran. PostgreSQL rechaza modificarlo o borrarlo; un cambio posterior será otro número (#145).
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

  @Column(name = "id_cliente", nullable = false)
  private Long idCliente;

  @Column(name = "id_prestador", nullable = false)
  private Long idPrestador;

  @Column(name = "id_autor", nullable = false)
  private Long idAutor;

  @Column(name = "id_aceptante", nullable = false)
  private Long idAceptante;

  @Column(name = "revision_aceptada", nullable = false)
  private int revisionAceptada;

  @Column(name = "nombre_servicio", nullable = false, length = 150)
  private String nombreServicio;

  @Embedded private CondicionesDeServicio condiciones;

  @Column(name = "fecha_propuesta", nullable = false)
  private OffsetDateTime fechaPropuesta;

  @Column(name = "fecha_aceptacion", nullable = false)
  private OffsetDateTime fechaAceptacion;

  /** Constructor que exige JPA. No debe usarse desde el código de la aplicación. */
  protected AcuerdoServicio() {}

  /** El primer acuerdo, copiado de la revisión que acepta la contraparte de su autor. */
  public static AcuerdoServicio primero(
      OfertaSolicitud oferta,
      Long idCliente,
      Long idPrestador,
      Long idAceptante,
      String nombreServicio,
      OffsetDateTime instante) {
    AcuerdoServicio acuerdo = new AcuerdoServicio();
    acuerdo.idSolicitudServicio = oferta.getIdSolicitudServicio();
    acuerdo.numero = PRIMERO;
    acuerdo.idCliente = idCliente;
    acuerdo.idPrestador = idPrestador;
    acuerdo.idAutor = oferta.getIdAutor();
    acuerdo.idAceptante = idAceptante;
    acuerdo.revisionAceptada = oferta.getRevision();
    acuerdo.nombreServicio = nombreServicio;
    acuerdo.condiciones = oferta.getCondiciones();
    acuerdo.fechaPropuesta = oferta.getFechaPropuesta();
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

  public Long getIdCliente() {
    return idCliente;
  }

  public Long getIdPrestador() {
    return idPrestador;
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

  public OffsetDateTime getFechaPropuesta() {
    return fechaPropuesta;
  }

  public OffsetDateTime getFechaAceptacion() {
    return fechaAceptacion;
  }
}
