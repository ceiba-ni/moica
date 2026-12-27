package com.moica.servicio.dto;

import com.moica.servicio.entity.ModalidadPrecio;
import com.moica.servicio.entity.Moneda;
import com.moica.servicio.entity.UnidadPrecio;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.regex.Pattern;
import tools.jackson.databind.annotation.JsonDeserialize;

/**
 * Datos con los que se crea o se actualiza un servicio propio.
 *
 * <p>El máximo del nombre es el del diccionario (150 caracteres). La descripción es {@code TEXT}
 * sin tope en el modelo; el máximo de 3000 caracteres es un límite de la aplicación documentado en
 * el contrato. Aquí se valida cada dato del precio por separado; la coherencia entre ellos la
 * decide {@code ReglasDePrecio}, que al editar necesita el precio guardado.
 *
 * <p>{@code etiquetas} nula significa «no las toques»: un cliente que no conoce el campo no las
 * borra al editar. Una lista vacía sí las retira. Las valida {@code ReglasDeEtiquetas}.
 */
public record SolicitudDeServicio(
    @NotBlank @Size(max = 150) String nombre,
    @NotBlank @Size(max = 3000) String descripcion,
    @NotNull @Positive Integer idSubcategoriaServicio,
    @Positive Short idCategoriaSecundaria,
    @DecimalMin(value = "0.01", message = "El importe debe ser mayor que cero.") @Digits(
            integer = 10,
            fraction = 2,
            message = "El importe admite hasta 9999999999.99, con dos decimales como máximo.")
        BigDecimal precioReferencia,
    @JsonDeserialize(using = DatoEstricto.class) Moneda moneda,
    @JsonDeserialize(using = DatoEstricto.class) ModalidadPrecio modalidadPrecio,
    @JsonDeserialize(using = DatoEstricto.class) UnidadPrecio unidadPrecio,
    @JsonDeserialize(using = DatoEstricto.class) @Size(max = MAXIMO_DE_UNIDAD) String unidadPersonalizada,
    @JsonDeserialize(using = DatoEstricto.class) Boolean precioNegociable,
    @JsonDeserialize(contentUsing = DatoEstricto.class) List<String> etiquetas) {

  /** Alcanza para «sesión de noventa minutos» y cabe en una tarjeta de teléfono. */
  public static final int MAXIMO_DE_UNIDAD = 30;

  // Espacios, separadores Unicode y caracteres invisibles: un nombre hecho solo de ellos está
  // vacío.
  private static final Pattern INVISIBLES = Pattern.compile("[\\s\\p{Z}\\p{C}]+");

  public SolicitudDeServicio {
    nombre = strip(nombre);
    descripcion = strip(descripcion);
    unidadPersonalizada = unaLinea(unidadPersonalizada);
    // No es List.copyOf: un elemento nulo lo explica ReglasDeEtiquetas en su campo.
    etiquetas =
        (etiquetas == null) ? null : Collections.unmodifiableList(new ArrayList<>(etiquetas));
  }

  private static String strip(String valor) {
    return (valor == null) ? null : valor.strip();
  }

  /** Un nombre de unidad en una sola línea, o nulo si no dice nada. */
  public static String unaLinea(String valor) {
    String limpio = (valor == null) ? "" : INVISIBLES.matcher(valor).replaceAll(" ").strip();
    return limpio.isEmpty() ? null : limpio;
  }
}
