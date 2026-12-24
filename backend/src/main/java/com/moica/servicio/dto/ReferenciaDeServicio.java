package com.moica.servicio.dto;

import com.moica.servicio.entity.EstadoServicio;
import com.moica.servicio.entity.PrecioDeServicio;
import com.moica.servicio.entity.ServicioPublicado;

/**
 * Lo mínimo que otra capacidad necesita de un servicio publicado.
 *
 * <p>Existe para que {@code solicitud} pueda validar elegibilidad, mostrar el nombre y conservar el
 * precio publicado sin tocar el repositorio ni la entidad de {@code servicio}.
 *
 * @param precio el precio vigente; nunca nulo, «A convenir» es un precio sin importe
 */
public record ReferenciaDeServicio(
    Long idServicioPublicado,
    Long idPrestador,
    String nombre,
    EstadoServicio estado,
    PrecioDeServicio precio) {

  public static ReferenciaDeServicio de(ServicioPublicado servicio) {
    return new ReferenciaDeServicio(
        servicio.getIdServicioPublicado(),
        servicio.getIdPrestador(),
        servicio.getNombre(),
        servicio.getEstado(),
        servicio.getPrecio());
  }
}
