package com.moica.comun.error;

import org.springframework.http.HttpStatus;

/**
 * Error esperable de negocio: un conflicto, un permiso denegado, un estado inválido o un recurso
 * que no existe.
 *
 * <p>Cada capacidad la lanza indicando el estado HTTP, un código estable y el mensaje que verá la
 * persona. {@link ManejadorGlobalDeErrores} la traduce a la respuesta uniforme, de modo que ninguna
 * capacidad tenga que conocer el formato del cuerpo.
 *
 * <p>El mensaje se muestra tal cual: no debe contener detalle interno.
 */
public class ErrorDeAplicacion extends RuntimeException {

  private static final long serialVersionUID = 1L;

  private final HttpStatus estado;
  private final String codigo;
  private final String campo;

  public ErrorDeAplicacion(HttpStatus estado, String codigo, String mensaje) {
    this(estado, codigo, mensaje, null);
  }

  private ErrorDeAplicacion(HttpStatus estado, String codigo, String mensaje, String campo) {
    super(mensaje);
    this.estado = estado;
    this.codigo = codigo;
    this.campo = campo;
  }

  /**
   * Regla que las anotaciones del DTO no expresan. Se responde igual que un fallo de Bean
   * Validation, con el mensaje junto a su campo.
   */
  public static ErrorDeAplicacion deCampo(String campo, String mensaje) {
    return new ErrorDeAplicacion(HttpStatus.BAD_REQUEST, "VALIDACION", mensaje, campo);
  }

  public HttpStatus getEstado() {
    return estado;
  }

  public String getCodigo() {
    return codigo;
  }

  /** Campo de la petición que incumple la regla, o nulo si el error no es de un campo. */
  public String getCampo() {
    return campo;
  }
}
