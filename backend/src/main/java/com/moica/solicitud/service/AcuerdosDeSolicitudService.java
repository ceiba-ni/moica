package com.moica.solicitud.service;

import com.moica.auth.seguridad.UsuarioAutenticado;
import com.moica.comun.error.ErrorDeAplicacion;
import com.moica.solicitud.dto.AcuerdoRegistrado;
import com.moica.solicitud.dto.AcuerdosDeSolicitud;
import com.moica.solicitud.dto.DatosDeAcuerdo;
import com.moica.solicitud.dto.DatosDeCambioEstadoSolicitud;
import com.moica.solicitud.dto.DatosDeSolicitudServicio;
import com.moica.solicitud.repository.AcuerdoServicioRepository;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

/** Lo que la capacidad {@code constancia} necesita saber de los acuerdos de una solicitud. */
@Service
public class AcuerdosDeSolicitudService {

  private final SolicitudServicioService solicitudes;
  private final AcuerdoServicioRepository acuerdos;

  public AcuerdosDeSolicitudService(
      SolicitudServicioService solicitudes, AcuerdoServicioRepository acuerdos) {
    this.solicitudes = solicitudes;
    this.acuerdos = acuerdos;
  }

  /**
   * Todo lo acordado en una solicitud de la que el sujeto participa, esté abierta o cerrada.
   *
   * <p>Lee de una sola foto de la base: si aceptan un ajuste o la cierran mientras tanto, el
   * documento no mezcla el estado de un momento con los acuerdos de otro.
   *
   * @throws ErrorDeAplicacion 404 si no existe o no participa, 409 si no hay acuerdo registrado
   */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public AcuerdosDeSolicitud acordados(UsuarioAutenticado sujeto, Long idSolicitudServicio) {
    DatosDeSolicitudServicio detalle = solicitudes.consultar(sujeto, idSolicitudServicio);
    if (detalle.acuerdo() == null) {
      throw NegociacionDeSolicitudService.conflicto(
          "SIN_ACUERDO_REGISTRADO",
          "Esta solicitud no tiene un acuerdo registrado, así que no hay constancia que emitir.");
    }
    DatosDeCambioEstadoSolicitud ultimoCambio = detalle.historial().getLast();
    List<DatosDeAcuerdo> todos = new ArrayList<>(detalle.acuerdosAnteriores());
    todos.add(detalle.acuerdo());
    return new AcuerdosDeSolicitud(
        idSolicitudServicio,
        detalle.estadoActual(),
        ultimoCambio.fechaCambio(),
        ultimoCambio.idActor(),
        detalle.nombreMunicipio(),
        detalle.nombreDepartamento(),
        todos);
  }

  /** El acuerdo de ese número interno. Quien lo pide decide qué puede decir de él y a quién. */
  @Transactional(readOnly = true)
  public Optional<AcuerdoRegistrado> registrado(Long idAcuerdoServicio) {
    return acuerdos
        .findById(idAcuerdoServicio)
        .map(
            acuerdo ->
                new AcuerdoRegistrado(
                    acuerdo.getIdSolicitudServicio(),
                    DatosDeAcuerdo.de(acuerdo),
                    acuerdos.existsByIdSolicitudServicioAndNumeroGreaterThan(
                        acuerdo.getIdSolicitudServicio(), acuerdo.getNumero())));
  }
}
