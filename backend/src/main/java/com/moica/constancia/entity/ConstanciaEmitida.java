package com.moica.constancia.entity;

import com.moica.solicitud.dto.AcuerdosDeSolicitud;
import com.moica.solicitud.entity.EstadoSolicitud;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;
import org.hibernate.annotations.Immutable;

/**
 * Una constancia que Moica entregó.
 *
 * <p>El código es de la emisión y no del acuerdo: descargarla antes y después de que el servicio se
 * complete da dos documentos distintos, y cada uno se comprueba por separado.
 */
@Entity
@Immutable
@Table(name = "constancia_emitida")
public class ConstanciaEmitida {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  @Column(name = "id_constancia_emitida")
  private Long idConstanciaEmitida;

  @Column(name = "id_acuerdo_servicio", nullable = false)
  private Long idAcuerdoServicio;

  @Column(name = "codigo", nullable = false, length = 18)
  private String codigo;

  @Enumerated(EnumType.STRING)
  @Column(name = "estado_al_emitir", nullable = false, length = 20)
  private EstadoSolicitud estadoAlEmitir;

  @Column(name = "fecha_emision", nullable = false)
  private OffsetDateTime fechaEmision;

  /** Constructor que exige JPA. No debe usarse desde el código de la aplicación. */
  protected ConstanciaEmitida() {}

  /** La que da por vigente el último acuerdo de una solicitud, con un código que nadie tiene. */
  public static ConstanciaEmitida de(AcuerdosDeSolicitud datos, OffsetDateTime instante) {
    ConstanciaEmitida constancia = new ConstanciaEmitida();
    constancia.idAcuerdoServicio = datos.vigente().idAcuerdoServicio();
    constancia.codigo = CodigoDeConstancia.nuevo();
    constancia.estadoAlEmitir = datos.estadoActual();
    constancia.fechaEmision = instante;
    return constancia;
  }

  public Long getIdConstanciaEmitida() {
    return idConstanciaEmitida;
  }

  public Long getIdAcuerdoServicio() {
    return idAcuerdoServicio;
  }

  public String getCodigo() {
    return codigo;
  }

  public EstadoSolicitud getEstadoAlEmitir() {
    return estadoAlEmitir;
  }

  public OffsetDateTime getFechaEmision() {
    return fechaEmision;
  }
}
