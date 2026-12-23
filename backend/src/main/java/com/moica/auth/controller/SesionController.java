package com.moica.auth.controller;

import com.moica.auth.dto.RespuestaDeSesion;
import com.moica.auth.dto.SolicitudDeCodigoTotp;
import com.moica.auth.dto.SolicitudDeInicioSesion;
import com.moica.auth.seguridad.CookieDeSesion;
import com.moica.auth.seguridad.RotacionDeTokenCsrf;
import com.moica.auth.seguridad.UsuarioAutenticado;
import com.moica.auth.service.AutenticacionService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * La sesión de quien usa Moica, como un único recurso.
 *
 * <p>Crearla es iniciar sesión, consultarla es saber si sigue activa y borrarla es cerrarla. Cuando
 * la cuenta usa segundo factor, la sesión nace incompleta y se termina de abrir presentando el
 * código en {@code /api/auth/sesion/segundo-factor}.
 */
@RestController
@RequestMapping("/api/auth/sesion")
public class SesionController {

  private final AutenticacionService servicio;
  private final CookieDeSesion cookie;
  private final RotacionDeTokenCsrf csrf;

  public SesionController(
      AutenticacionService servicio, CookieDeSesion cookie, RotacionDeTokenCsrf csrf) {
    this.servicio = servicio;
    this.cookie = cookie;
    this.csrf = csrf;
  }

  /** Inicia sesión: crea la fila {@code sesion} y entrega su JWT en la cookie. */
  @PostMapping
  public ResponseEntity<RespuestaDeSesion> iniciar(
      @Valid @RequestBody SolicitudDeInicioSesion solicitud,
      HttpServletRequest peticion,
      HttpServletResponse respuesta) {

    AutenticacionService.SesionIniciada iniciada = servicio.iniciarSesion(solicitud);
    csrf.rotar(peticion, respuesta);
    respuesta.addHeader(
        HttpHeaders.SET_COOKIE,
        cookie.conToken(iniciada.token(), solicitud.recordarme()).toString());

    return ResponseEntity.status(HttpStatus.CREATED).body(iniciada.respuesta());
  }

  /**
   * Devuelve la sesión en curso.
   *
   * <p>Es lo que consulta la interfaz para saber si hay que pedir credenciales: sin sesión vigente
   * la respuesta es 401, no un cuerpo vacío. Una sesión provisional sí obtiene respuesta: necesita
   * saber que le falta el segundo factor.
   */
  @GetMapping
  public RespuestaDeSesion consultar(@AuthenticationPrincipal UsuarioAutenticado sujeto) {
    return servicio.consultar(sujeto);
  }

  /**
   * Completa la sesión en curso con el código del segundo factor.
   *
   * <p>Es una de las tres únicas operaciones que admite una sesión provisional, junto con
   * consultarla y cerrarla.
   */
  @PostMapping("/segundo-factor")
  public RespuestaDeSesion verificarSegundoFactor(
      @AuthenticationPrincipal UsuarioAutenticado sujeto,
      @Valid @RequestBody SolicitudDeCodigoTotp solicitud,
      HttpServletRequest peticion,
      HttpServletResponse respuesta) {

    RespuestaDeSesion completada = servicio.verificarSegundoFactor(sujeto, solicitud.codigo());
    csrf.rotar(peticion, respuesta);
    return completada;
  }

  /** Cierra la sesión: la revoca en la base de datos y borra la cookie del navegador. */
  @DeleteMapping
  public ResponseEntity<Void> cerrar(
      @AuthenticationPrincipal UsuarioAutenticado sujeto,
      HttpServletRequest peticion,
      HttpServletResponse respuesta) {
    servicio.cerrarSesion(sujeto);
    csrf.rotar(peticion, respuesta);
    respuesta.addHeader(HttpHeaders.SET_COOKIE, cookie.caducada().toString());

    return ResponseEntity.noContent().build();
  }
}
