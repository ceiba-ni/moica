package com.moica.guardado.controller;

import com.moica.auth.seguridad.CuentaEsperada;
import com.moica.auth.seguridad.UsuarioAutenticado;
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
 * <p>Cada petición declara para qué cuenta cree actuar: ver {@link CuentaEsperada}.
 */
@RestController
@RequestMapping("/api/guardados")
public class GuardadoController {

  private final GuardadoService guardados;

  public GuardadoController(GuardadoService guardados) {
    this.guardados = guardados;
  }

  @GetMapping
  public ListaDeGuardados listar(
      @AuthenticationPrincipal UsuarioAutenticado sujeto,
      @RequestHeader(CuentaEsperada.CABECERA) Long esperada) {
    return guardados.listar(CuentaEsperada.exigir(sujeto, esperada));
  }

  @PutMapping("/servicios/{idServicio}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void guardarServicio(
      @AuthenticationPrincipal UsuarioAutenticado sujeto,
      @RequestHeader(CuentaEsperada.CABECERA) Long esperada,
      @PathVariable Long idServicio) {
    guardados.guardarServicio(CuentaEsperada.exigir(sujeto, esperada), idServicio);
  }

  @DeleteMapping("/servicios/{idServicio}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void quitarServicio(
      @AuthenticationPrincipal UsuarioAutenticado sujeto,
      @RequestHeader(CuentaEsperada.CABECERA) Long esperada,
      @PathVariable Long idServicio) {
    guardados.quitarServicio(CuentaEsperada.exigir(sujeto, esperada), idServicio);
  }

  @PutMapping("/prestadores/{idPrestador}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void guardarPrestador(
      @AuthenticationPrincipal UsuarioAutenticado sujeto,
      @RequestHeader(CuentaEsperada.CABECERA) Long esperada,
      @PathVariable Long idPrestador) {
    guardados.guardarPrestador(CuentaEsperada.exigir(sujeto, esperada), idPrestador);
  }

  @DeleteMapping("/prestadores/{idPrestador}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void quitarPrestador(
      @AuthenticationPrincipal UsuarioAutenticado sujeto,
      @RequestHeader(CuentaEsperada.CABECERA) Long esperada,
      @PathVariable Long idPrestador) {
    guardados.quitarPrestador(CuentaEsperada.exigir(sujeto, esperada), idPrestador);
  }
}
