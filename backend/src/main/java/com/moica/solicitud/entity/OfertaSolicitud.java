package com.moica.solicitud.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;

/**
 * La propuesta editable de una solicitud sin contratar.
 *
 * <p>Corresponde con {@code oferta_solicitud} ({@code V45}). Hay una fila por solicitud y cada
 * revisión sustituye a la anterior: los borradores no se archivan. Toda escritura ocurre con la
 * solicitud bloqueada, así que la revisión no puede avanzar dos veces a la vez.
 */
@Entity
@Table(name = "oferta_solicitud")
public class OfertaSolicitud {

  @Id
  @Column(name = "id_solicitud_servicio")
  private Long idSolicitudServicio;

  @Column(name = "revision", nullable = false)
  private int revision;

  /** La última revisión de quien no es el autor vigente, 0 si no propuso ninguna ({@code V46}). */
  @Column(name = "revision_de_la_otra_parte", nullable = false)
  private int revisionDeLaOtraParte;

  @Column(name = "id_autor", nullable = false)
  private Long idAutor;

  @Enumerated(EnumType.STRING)
  @Column(name = "estado", nullable = false, length = 30)
  private EstadoOferta estado;

  @Embedded private CondicionesDeServicio condiciones;

  @Column(name = "fecha_propuesta", nullable = false)
  private OffsetDateTime fechaPropuesta;

  @Column(name = "fecha_respuesta")
  private OffsetDateTime fechaRespuesta;

  /** Constructor que exige JPA. No debe usarse desde el código de la aplicación. */
  protected OfertaSolicitud() {}

  public OfertaSolicitud(Long idSolicitudServicio) {
    this.idSolicitudServicio = idSolicitudServicio;
  }

  /** Sustituye la propuesta por una revisión nueva, que vuelve a esperar respuesta. */
  public void proponer(Long idAutor, CondicionesDeServicio condiciones, OffsetDateTime instante) {
    if (this.idAutor != null && !this.idAutor.equals(idAutor)) {
      this.revisionDeLaOtraParte = this.revision;
    }
    this.revision++;
    this.idAutor = idAutor;
    this.condiciones = condiciones;
    this.estado = EstadoOferta.VIGENTE;
    this.fechaPropuesta = instante;
    this.fechaRespuesta = null;
  }

  public void responder(EstadoOferta respuesta, OffsetDateTime instante) {
    this.estado = respuesta;
    this.fechaRespuesta = instante;
  }

  public Long getIdSolicitudServicio() {
    return idSolicitudServicio;
  }

  public int getRevision() {
    return revision;
  }

  /** La última revisión que propuso la contraparte de esa persona, 0 si no propuso ninguna. */
  public int ultimaRevisionDeLaContraparteDe(Long idUsuario) {
    return idAutor.equals(idUsuario) ? revisionDeLaOtraParte : revision;
  }

  public Long getIdAutor() {
    return idAutor;
  }

  public EstadoOferta getEstado() {
    return estado;
  }

  public CondicionesDeServicio getCondiciones() {
    return condiciones;
  }

  public OffsetDateTime getFechaPropuesta() {
    return fechaPropuesta;
  }

  public OffsetDateTime getFechaRespuesta() {
    return fechaRespuesta;
  }
}
