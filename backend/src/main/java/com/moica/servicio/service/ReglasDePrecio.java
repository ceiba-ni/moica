package com.moica.servicio.service;

import com.moica.comun.error.ErrorDeAplicacion;
import com.moica.servicio.dto.SolicitudDeServicio;
import com.moica.servicio.entity.ModalidadPrecio;
import com.moica.servicio.entity.Moneda;
import com.moica.servicio.entity.PrecioDeServicio;
import com.moica.servicio.entity.UnidadPrecio;

/**
 * Coherencia entre modalidad, importe, unidad y negociación de un precio.
 *
 * <p>Un dato que falta y no cambia nada se acepta; uno que contradice a otro se rechaza en su campo
 * en vez de descartarse en silencio.
 */
public final class ReglasDePrecio {

  private ReglasDePrecio() {}

  /**
   * @param vigente precio guardado al editar, o nulo al crear
   */
  static PrecioDeServicio resolver(SolicitudDeServicio solicitud, PrecioDeServicio vigente) {
    if (solicitud.modalidadPrecio() == null) {
      return sinModalidad(solicitud, vigente);
    }
    return switch (solicitud.modalidadPrecio()) {
      case FIJO, DESDE -> conImporte(solicitud);
      case A_CONVENIR -> aConvenir(solicitud);
      case REFERENCIA -> referencia(solicitud, vigente);
    };
  }

  /**
   * Un cliente anterior a la modalidad envía solo el importe. Sin importe sigue siendo A convenir y
   * el mismo importe conserva lo guardado; uno nuevo exige decir qué significa.
   */
  private static PrecioDeServicio sinModalidad(
      SolicitudDeServicio solicitud, PrecioDeServicio vigente) {
    if (llevaDatosDeModalidad(solicitud)) {
      throw error("modalidadPrecio", "Elegí cómo cobrás este servicio.");
    }
    if (solicitud.precioReferencia() == null) {
      return PrecioDeServicio.aConvenir();
    }
    if (vigente != null && vigente.tieneImporte(solicitud.precioReferencia())) {
      return vigente;
    }
    throw faltaDecirQueSignifica();
  }

  private static PrecioDeServicio conImporte(SolicitudDeServicio solicitud) {
    if (solicitud.precioReferencia() == null) {
      throw error("precioReferencia", "Escribí el importe en córdobas.");
    }
    exigirUnidad(solicitud.unidadPrecio(), solicitud.unidadPersonalizada());
    return new PrecioDeServicio(
        solicitud.precioReferencia(),
        Moneda.NIO,
        solicitud.modalidadPrecio(),
        solicitud.unidadPrecio(),
        solicitud.unidadPersonalizada(),
        Boolean.TRUE.equals(solicitud.precioNegociable()));
  }

  /** La unidad con la que se cobra un importe, publicado u ofertado. */
  public static void exigirUnidad(UnidadPrecio unidad, String personalizada) {
    if (unidad == null) {
      throw error("unidadPrecio", "Elegí por qué unidad cobrás.");
    }
    boolean esOtra = unidad == UnidadPrecio.OTRA;
    if (esOtra && personalizada == null) {
      throw error("unidadPersonalizada", "Escribí el nombre de la unidad.");
    }
    if (esOtra && UnidadPrecio.equivalenteA(personalizada).isPresent()) {
      throw error("unidadPersonalizada", "Esa unidad ya está en la lista: elegila ahí.");
    }
    if (!esOtra && personalizada != null) {
      throw error("unidadPersonalizada", "Solo se escribe un nombre si la unidad es «Otra».");
    }
  }

  private static PrecioDeServicio aConvenir(SolicitudDeServicio solicitud) {
    if (solicitud.precioReferencia() != null) {
      throw error("precioReferencia", "Un precio a convenir no lleva importe.");
    }
    if (solicitud.unidadPrecio() != null) {
      throw error("unidadPrecio", "Un precio a convenir no lleva unidad.");
    }
    if (solicitud.unidadPersonalizada() != null) {
      throw error("unidadPersonalizada", "Un precio a convenir no lleva unidad.");
    }
    if (Boolean.FALSE.equals(solicitud.precioNegociable())) {
      throw error("precioNegociable", "Un precio a convenir siempre es negociable.");
    }
    return PrecioDeServicio.aConvenir();
  }

  /** Solo conserva una referencia que ya existía: nadie puede publicar una nueva. */
  private static PrecioDeServicio referencia(
      SolicitudDeServicio solicitud, PrecioDeServicio vigente) {
    boolean esLaMisma =
        vigente != null
            && vigente.modalidad() == ModalidadPrecio.REFERENCIA
            && vigente.tieneImporte(solicitud.precioReferencia())
            && !llevaDatosDeModalidad(solicitud);
    if (!esLaMisma) {
      throw faltaDecirQueSignifica();
    }
    return vigente;
  }

  private static boolean llevaDatosDeModalidad(SolicitudDeServicio solicitud) {
    return solicitud.unidadPrecio() != null
        || solicitud.unidadPersonalizada() != null
        || solicitud.precioNegociable() != null;
  }

  private static ErrorDeAplicacion faltaDecirQueSignifica() {
    return error("modalidadPrecio", "Indicá si el importe es un precio fijo o un «desde».");
  }

  private static ErrorDeAplicacion error(String campo, String mensaje) {
    return ErrorDeAplicacion.deCampo(campo, mensaje);
  }
}
