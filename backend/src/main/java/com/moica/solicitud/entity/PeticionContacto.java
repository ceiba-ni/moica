package com.moica.solicitud.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;

/**
 * Petición de un participante para conversar antes de contratar.
 *
 * <p>Corresponde con {@code peticion_contacto} ({@code V45}). Autorizarla abre el chat y nada más:
 * no contrata ni revela los medios externos. Se conserva respondida, como prueba de quién
 * consintió.
 */
@Entity
@Table(name = "peticion_contacto")
public class PeticionContacto {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  @Column(name = "id_peticion_contacto")
  private Long idPeticionContacto;

  @Column(name = "id_solicitud_servicio", nullable = false, updatable = false)
  private Long idSolicitudServicio;

  @Column(name = "id_solicitante", nullable = false, updatable = false)
  private Long idSolicitante;

  @Enumerated(EnumType.STRING)
  @Column(name = "estado", nullable = false, length = 30)
  private EstadoPeticionContacto estado;

  @Column(name = "fecha_peticion", nullable = false, updatable = false)
  private OffsetDateTime fechaPeticion;

  @Column(name = "fecha_respuesta")
  private OffsetDateTime fechaRespuesta;

  @Column(name = "revision_al_responder")
  private Integer revisionAlResponder;

  /** Constructor que exige JPA. No debe usarse desde el código de la aplicación. */
  protected PeticionContacto() {}

  public PeticionContacto(Long idSolicitudServicio, Long idSolicitante, OffsetDateTime instante) {
    this.idSolicitudServicio = idSolicitudServicio;
    this.idSolicitante = idSolicitante;
    this.estado = EstadoPeticionContacto.PENDIENTE;
    this.fechaPeticion = instante;
  }

  /**
   * @param revisionDeOferta revisión vigente al responder, 0 si no hay oferta
   */
  public void responder(
      EstadoPeticionContacto respuesta, int revisionDeOferta, OffsetDateTime instante) {
    this.estado = respuesta;
    this.revisionAlResponder = revisionDeOferta;
    this.fechaRespuesta = instante;
  }

  public Long getIdPeticionContacto() {
    return idPeticionContacto;
  }

  public Long getIdSolicitudServicio() {
    return idSolicitudServicio;
  }

  public Long getIdSolicitante() {
    return idSolicitante;
  }

  public EstadoPeticionContacto getEstado() {
    return estado;
  }

  public OffsetDateTime getFechaPeticion() {
    return fechaPeticion;
  }

  public OffsetDateTime getFechaRespuesta() {
    return fechaRespuesta;
  }

  public Integer getRevisionAlResponder() {
    return revisionAlResponder;
  }
}
