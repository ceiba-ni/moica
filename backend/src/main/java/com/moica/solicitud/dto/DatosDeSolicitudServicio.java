package com.moica.solicitud.dto;

import com.moica.servicio.dto.DatosDePrecio;
import com.moica.solicitud.entity.EstadoSolicitud;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;

/**
 * Detalle de una solicitud para sus dos participantes.
 *
 * <p>Incluye la ubicación escrita, el historial y lo que hay en juego: precio visto, precio
 * publicado hoy, oferta, petición de contacto, acuerdos y cambio propuesto. No lleva correos,
 * contactos externos, documentos ni secretos: los contactos viajan por su propia superficie
 * autorizada, {@code GET /api/solicitudes/{id}/contactos}.
 *
 * @param precioVisto el precio al enviar; nulo si no se registró (anteriores a {@code V44})
 * @param precioVigente el precio publicado ahora
 * @param precioCambio si ambos se conocen y difieren
 * @param oferta la última revisión, o nulo si nadie ofertó
 * @param acuerdo el que rige; nulo sin contratar y en las contratadas antes de {@code V45}
 * @param acuerdosAnteriores los que rigieron antes, del primero al último
 * @param ajuste el último cambio propuesto después de contratar, o nulo si no hubo ninguno
 * @param peticionContacto la última petición de conversar antes de contratar, o nulo
 * @param puedePedirContacto si quien consulta puede pedirla ahora
 */
public record DatosDeSolicitudServicio(
    Long idSolicitudServicio,
    Long idServicioPublicado,
    String nombreServicio,
    Long idCliente,
    String nombreCliente,
    Long idPrestador,
    String nombrePublicoPrestador,
    Integer idMunicipio,
    String nombreMunicipio,
    String nombreDepartamento,
    String descripcionNecesidad,
    String indicacionUbicacion,
    LocalDate fechaPreferida,
    EstadoSolicitud estadoActual,
    OffsetDateTime fechaCreacion,
    OffsetDateTime fechaActualizacion,
    DatosDePrecio precioVisto,
    DatosDePrecio precioVigente,
    boolean precioCambio,
    DatosDeOferta oferta,
    DatosDeAcuerdo acuerdo,
    List<DatosDeAcuerdo> acuerdosAnteriores,
    DatosDeAjuste ajuste,
    DatosDePeticionContacto peticionContacto,
    boolean puedePedirContacto,
    boolean tieneChat,
    boolean admiteMensajes,
    List<DatosDeCambioEstadoSolicitud> historial) {

  public DatosDeSolicitudServicio {
    acuerdosAnteriores = List.copyOf(acuerdosAnteriores);
    historial = List.copyOf(historial);
  }
}
