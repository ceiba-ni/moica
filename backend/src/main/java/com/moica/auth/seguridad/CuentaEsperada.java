package com.moica.auth.seguridad;

import com.moica.comun.error.ErrorDeAplicacion;
import org.springframework.http.HttpStatus;

/**
 * Para qué cuenta cree actuar quien envía una petición.
 *
 * <p>La cookie es de todo el navegador: en otra pestaña pudo entrar otra cuenta. La petición lo
 * declara en {@link #CABECERA} y, si no es la de la sesión, se rechaza sin leer ni cambiar nada. La
 * cabecera nunca elige la cuenta: solo puede impedir.
 */
public final class CuentaEsperada {

  public static final String CABECERA = "X-Moica-Cuenta";

  private CuentaEsperada() {}

  /** La cuenta de la sesión, si es la que se esperaba; si no, 409 {@code CUENTA_CAMBIADA}. */
  public static Long exigir(UsuarioAutenticado sujeto, Long esperada) {
    if (!sujeto.idUsuario().equals(esperada)) {
      throw new ErrorDeAplicacion(
          HttpStatus.CONFLICT,
          "CUENTA_CAMBIADA",
          "La cuenta abierta en este navegador cambió. Revisá tu sesión e intentá otra vez.");
    }
    return sujeto.idUsuario();
  }
}
