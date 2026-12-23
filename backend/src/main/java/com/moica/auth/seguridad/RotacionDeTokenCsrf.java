package com.moica.auth.seguridad;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.web.csrf.CsrfTokenRepository;
import org.springframework.stereotype.Component;

/**
 * Sustituye el token CSRF cuando cambia la autenticación, y solo entonces.
 *
 * <p>Lo llama cada operación que abre, eleva o cierra una sesión, después de que haya salido bien:
 * un intento fallido no cambia nada. La cadena de seguridad no puede hacerlo por su cuenta, porque
 * {@link FiltroDeSesion} reconstruye la identidad en cada petición y a ella le parecería un inicio
 * de sesión cada vez.
 *
 * <p>Escribe el token nuevo de una sola vez, sin borrar antes el anterior: así nunca hay un
 * instante sin cookie en el que una petición simultánea emitiera un tercero.
 */
@Component
public class RotacionDeTokenCsrf {

  private final CsrfTokenRepository repositorio;

  public RotacionDeTokenCsrf(CsrfTokenRepository repositorio) {
    this.repositorio = repositorio;
  }

  public void rotar(HttpServletRequest peticion, HttpServletResponse respuesta) {
    repositorio.saveToken(repositorio.generateToken(peticion), peticion, respuesta);
  }
}
