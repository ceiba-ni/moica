package com.moica.calificacion.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;
import java.util.UUID;

/**
 * Valoración que un participante emite sobre el otro tras completar una solicitud.
 *
 * <p>Corresponde con la tabla {@code calificacion_usuario} de {@code V42} y {@code V53}. No existe
 * una entidad {@code Reputacion}: la definición 10 establece que el promedio y la cantidad se
 * calculan a partir de estas filas, separados por rol.
 *
 * <p>La solicitud y las dos personas se referencian por identificador, igual que en el resto del
 * proyecto: quien necesite sus nombres se los pide a la capacidad que los tiene.
 *
 * <p>Lo que se calificó no se edita ni se borra: esos campos son {@code updatable = false} a
 * propósito, porque una calificación es evidencia de una relación que ocurrió y corregirla a
 * posteriori cambiaría una reputación ya publicada. Lo único que se mueve es quién puede leer el
 * comentario: lo decide su autor con {@link #elegirVisibilidad} y la moderación con {@link
 * #retirar} y {@link #restaurar}. Son independientes: republicar no deshace un retiro.
 */
@Entity
@Table(name = "calificacion_usuario")
public class CalificacionUsuario {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  @Column(name = "id_calificacion_usuario")
  private Long idCalificacionUsuario;

  @Column(name = "id_solicitud_servicio", nullable = false, updatable = false)
  private Long idSolicitudServicio;

  @Column(name = "id_calificador", nullable = false, updatable = false)
  private Long idCalificador;

  @Column(name = "id_calificado", nullable = false, updatable = false)
  private Long idCalificado;

  @Enumerated(EnumType.STRING)
  @Column(name = "rol_calificado", nullable = false, updatable = false, length = 30)
  private RolCalificado rolCalificado;

  @Column(name = "puntuacion", nullable = false, updatable = false)
  private short puntuacion;

  @Column(name = "comentario", updatable = false)
  private String comentario;

  @Column(name = "fecha_creacion", nullable = false, updatable = false)
  private OffsetDateTime fechaCreacion;

  @Enumerated(EnumType.STRING)
  @Column(name = "visibilidad", nullable = false, length = 30)
  private VisibilidadComentario visibilidad = VisibilidadComentario.PRIVADO;

  @Column(name = "revision_visibilidad", nullable = false)
  private int revisionVisibilidad;

  @Column(name = "fecha_visibilidad")
  private OffsetDateTime fechaVisibilidad;

  @Column(name = "referencia_publica", nullable = false)
  private UUID referenciaPublica = UUID.randomUUID();

  @Column(name = "id_caso_retiro")
  private Long idCasoRetiro;

  /** Constructor que exige JPA. No debe usarse desde el código de la aplicación. */
  protected CalificacionUsuario() {}

  /**
   * Registra una calificación ya autorizada.
   *
   * <p>Ni el calificado ni el rol llegan desde el navegador: el servicio los deriva de la solicitud
   * antes de construir esta entidad. El comentario llega ya normalizado, {@code null} cuando venía
   * vacío o solo con espacios.
   */
  public CalificacionUsuario(
      Long idSolicitudServicio,
      Long idCalificador,
      Long idCalificado,
      RolCalificado rolCalificado,
      short puntuacion,
      String comentario,
      OffsetDateTime instante) {
    this.idSolicitudServicio = idSolicitudServicio;
    this.idCalificador = idCalificador;
    this.idCalificado = idCalificado;
    this.rolCalificado = rolCalificado;
    this.puntuacion = puntuacion;
    this.comentario = comentario;
    this.fechaCreacion = instante;
  }

  public Long getIdCalificacionUsuario() {
    return idCalificacionUsuario;
  }

  public Long getIdSolicitudServicio() {
    return idSolicitudServicio;
  }

  public Long getIdCalificador() {
    return idCalificador;
  }

  public Long getIdCalificado() {
    return idCalificado;
  }

  public RolCalificado getRolCalificado() {
    return rolCalificado;
  }

  public short getPuntuacion() {
    return puntuacion;
  }

  public String getComentario() {
    return comentario;
  }

  public OffsetDateTime getFechaCreacion() {
    return fechaCreacion;
  }

  public VisibilidadComentario getVisibilidad() {
    return visibilidad;
  }

  public int getRevisionVisibilidad() {
    return revisionVisibilidad;
  }

  public UUID getReferenciaPublica() {
    return referenciaPublica;
  }

  public Long getIdCasoRetiro() {
    return idCasoRetiro;
  }

  /** Si hoy lo puede leer cualquiera, sin contar con que el perfil del prestador sea visible. */
  public boolean estaPublicado() {
    return visibilidad != VisibilidadComentario.PRIVADO && idCasoRetiro == null;
  }

  /** Si su autor podría publicarlo: tiene texto y habla de un prestador. */
  public boolean esPublicable() {
    return comentario != null && rolCalificado == RolCalificado.PRESTADOR;
  }

  /**
   * Registra la elección expresa del autor. Las estrellas y el texto no cambian.
   *
   * <p>Cada publicación estrena referencia. Con la misma, quien guardó la del comentario firmado
   * reconocería la versión anónima y sabría quién la escribió. Los casos y la unicidad del reporte
   * usan el identificador interno, así que no la necesitan.
   */
  public void elegirVisibilidad(VisibilidadComentario elegida, OffsetDateTime instante) {
    this.visibilidad = elegida;
    this.fechaVisibilidad = instante;
    this.revisionVisibilidad++;
    this.referenciaPublica = UUID.randomUUID();
  }

  /** Deja de mostrarlo por la decisión de un caso. La elección del autor se conserva. */
  public void retirar(Long idCasoModeracion) {
    this.idCasoRetiro = idCasoModeracion;
  }

  /**
   * Levanta el retiro: vuelve a regir la elección del autor, sea la que sea ahora, con referencia
   * nueva.
   */
  public void restaurar() {
    this.idCasoRetiro = null;
    this.referenciaPublica = UUID.randomUUID();
  }
}
