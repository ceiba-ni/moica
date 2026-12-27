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
 * El cambio que una de las partes propone sobre el acuerdo vigente.
 *
 * <p>Corresponde con {@code ajuste_acuerdo} ({@code V48}). Hay una fila por solicitud y cada
 * revisión sustituye a la anterior: solo lo aceptado se conserva, como otro acuerdo. Guarda las
 * condiciones completas que quedarían, no solo la diferencia. Toda escritura ocurre con la
 * solicitud bloqueada.
 */
@Entity
@Table(name = "ajuste_acuerdo")
public class AjusteDeAcuerdo {

  @Id
  @Column(name = "id_solicitud_servicio")
  private Long idSolicitudServicio;

  @Column(name = "revision", nullable = false)
  private int revision;

  /** El número del acuerdo que cambiaría. */
  @Column(name = "numero_base", nullable = false)
  private int numeroBase;

  @Column(name = "id_autor", nullable = false)
  private Long idAutor;

  @Enumerated(EnumType.STRING)
  @Column(name = "estado", nullable = false, length = 30)
  private EstadoAjuste estado;

  @Column(name = "motivo", nullable = false, length = 500)
  private String motivo;

  @Embedded private CondicionesDeServicio condiciones;

  @Column(name = "fecha_propuesta", nullable = false)
  private OffsetDateTime fechaPropuesta;

  @Column(name = "fecha_respuesta")
  private OffsetDateTime fechaRespuesta;

  /** Constructor que exige JPA. No debe usarse desde el código de la aplicación. */
  protected AjusteDeAcuerdo() {}

  public AjusteDeAcuerdo(Long idSolicitudServicio) {
    this.idSolicitudServicio = idSolicitudServicio;
  }

  /** Sustituye la propuesta por una revisión nueva, que vuelve a esperar respuesta. */
  public void proponer(
      AcuerdoServicio base,
      Long idAutor,
      CondicionesDeServicio condiciones,
      String motivo,
      OffsetDateTime instante) {
    this.revision++;
    this.numeroBase = base.getNumero();
    this.idAutor = idAutor;
    this.condiciones = condiciones;
    this.motivo = motivo;
    this.estado = EstadoAjuste.VIGENTE;
    this.fechaPropuesta = instante;
    this.fechaRespuesta = null;
  }

  public void responder(EstadoAjuste respuesta, OffsetDateTime instante) {
    this.estado = respuesta;
    this.fechaRespuesta = instante;
  }

  public boolean esperaRespuesta() {
    return estado == EstadoAjuste.VIGENTE;
  }

  /** Si esa persona propuso lo mismo y por lo mismo. */
  public boolean repite(Long idUsuario, CondicionesDeServicio otras, String otroMotivo) {
    return idAutor.equals(idUsuario)
        && condiciones.dicenLoMismoQue(otras)
        && motivo.equals(otroMotivo);
  }

  public Long getIdSolicitudServicio() {
    return idSolicitudServicio;
  }

  public int getRevision() {
    return revision;
  }

  public int getNumeroBase() {
    return numeroBase;
  }

  public Long getIdAutor() {
    return idAutor;
  }

  public EstadoAjuste getEstado() {
    return estado;
  }

  public String getMotivo() {
    return motivo;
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
