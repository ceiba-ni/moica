package com.moica.guardado.controller;

import com.moica.auth.seguridad.UsuarioAutenticado;
import com.moica.comun.error.ErrorDeAplicacion;
import com.moica.guardado.dto.ListaDeGuardados;
import com.moica.guardado.service.GuardadoService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Guardados de la cuenta de la sesión. Exigen sesión plena por omisión de la cadena de seguridad.
 *
 * <p>Ninguna ruta lleva identificador de cuenta: leer o cambiar la lista de otra persona no es una
 * petición que se pueda formular. Repetir un {@code PUT} o un {@code DELETE} no cambia nada.
 *
 * <p>La cookie es de todo el navegador: en otra pestaña pudo entrar otra cuenta. Por eso cada
 * petición declara en {@code X-Moica-Cuenta} para quién cree actuar y, si no es la de la sesión, se
 * rechaza sin leer ni cambiar nada. La cabecera nunca elige la cuenta: solo puede impedir.
 */
@RestController
@RequestMapping("/api/guardados")
public class GuardadoController {

  private static final String CABECERA_CUENTA = "X-Moica-Cuenta";

  private final GuardadoService guardados;

  public GuardadoController(GuardadoService guardados) {
    this.guardados = guardados;
  }

  @GetMapping
  public ListaDeGuardados listar(
      @AuthenticationPrincipal UsuarioAutenticado sujeto,
      @RequestHeader(CABECERA_CUENTA) Long esperada) {
    return guardados.listar(cuenta(sujeto, esperada));
  }

  @PutMapping("/servicios/{idServicio}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void guardarServicio(
      @AuthenticationPrincipal UsuarioAutenticado sujeto,
      @RequestHeader(CABECERA_CUENTA) Long esperada,
      @PathVariable Long idServicio) {
    guardados.guardarServicio(cuenta(sujeto, esperada), idServicio);
  }

  @DeleteMapping("/servicios/{idServicio}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void quitarServicio(
      @AuthenticationPrincipal UsuarioAutenticado sujeto,
      @RequestHeader(CABECERA_CUENTA) Long esperada,
      @PathVariable Long idServicio) {
    guardados.quitarServicio(cuenta(sujeto, esperada), idServicio);
  }

  @PutMapping("/prestadores/{idPrestador}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void guardarPrestador(
      @AuthenticationPrincipal UsuarioAutenticado sujeto,
      @RequestHeader(CABECERA_CUENTA) Long esperada,
      @PathVariable Long idPrestador) {
    guardados.guardarPrestador(cuenta(sujeto, esperada), idPrestador);
  }

  @DeleteMapping("/prestadores/{idPrestador}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void quitarPrestador(
      @AuthenticationPrincipal UsuarioAutenticado sujeto,
      @RequestHeader(CABECERA_CUENTA) Long esperada,
      @PathVariable Long idPrestador) {
    guardados.quitarPrestador(cuenta(sujeto, esperada), idPrestador);
  }

  private static Long cuenta(UsuarioAutenticado sujeto, Long esperada) {
    if (!sujeto.idUsuario().equals(esperada)) {
      throw new ErrorDeAplicacion(
          HttpStatus.CONFLICT,
          "CUENTA_CAMBIADA",
          "La cuenta abierta en este navegador cambió. Revisá tu sesión e intentá otra vez.");
    }
    return sujeto.idUsuario();
  }
}
