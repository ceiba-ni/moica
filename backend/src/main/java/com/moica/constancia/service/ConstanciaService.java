package com.moica.constancia.service;

import com.moica.auth.seguridad.UsuarioAutenticado;
import com.moica.comun.error.ErrorDeAplicacion;
import com.moica.constancia.dto.ArchivoDeConstancia;
import com.moica.constancia.pdf.ConstanciaAEmitir;
import com.moica.constancia.pdf.GeneradorDeConstancia;
import com.moica.solicitud.dto.AcuerdoDeUnCodigo;
import com.moica.solicitud.dto.AcuerdosDeSolicitud;
import com.moica.solicitud.dto.CodigoReconocido;
import com.moica.solicitud.service.AcuerdosDeSolicitudService;
import java.time.OffsetDateTime;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/**
 * Emite la constancia de lo que dos personas acordaron.
 *
 * <p>Se dibuja en el momento y no se guarda: los acuerdos no cambian, así que descargarla otra vez
 * dice lo mismo, con el mismo código y otra fecha de emisión.
 */
@Service
public class ConstanciaService {

  private final AcuerdosDeSolicitudService acuerdos;
  private final GeneradorDeConstancia generador;
  private final PropiedadesDeConstancia propiedades;

  public ConstanciaService(
      AcuerdosDeSolicitudService acuerdos,
      GeneradorDeConstancia generador,
      PropiedadesDeConstancia propiedades) {
    this.acuerdos = acuerdos;
    this.generador = generador;
    this.propiedades = propiedades;
  }

  /**
   * La constancia del acuerdo vigente, con todo lo que se acordó antes.
   *
   * <p>No abre transacción: la lectura tiene la suya y termina antes de dibujar, para no retener
   * una conexión mientras tanto.
   *
   * @throws ErrorDeAplicacion 404 si no participa, 409 si no hay acuerdo registrado y 503 si falta
   *     la dirección donde se comprueba el código
   */
  public ArchivoDeConstancia emitir(UsuarioAutenticado sujeto, Long idSolicitudServicio) {
    AcuerdosDeSolicitud datos = acuerdos.acordados(sujeto, idSolicitudServicio);
    if (!propiedades.estaConfigurada()) {
      throw new ErrorDeAplicacion(
          HttpStatus.SERVICE_UNAVAILABLE,
          "CONSTANCIA_NO_DISPONIBLE",
          "Ahora no se pueden emitir constancias. Tu acuerdo sigue guardado: probá más tarde.");
    }
    byte[] pdf =
        generador.generar(
            new ConstanciaAEmitir(datos, OffsetDateTime.now(), propiedades.comprobacion()));
    String nombre =
        "constancia-moica-solicitud-%d-acuerdo-%d.pdf"
            .formatted(idSolicitudServicio, datos.vigente().numero());
    return new ArchivoDeConstancia(nombre, new ByteArrayResource(pdf));
  }

  /**
   * Si Moica reconoce ese código. No prueba que la copia que lo lleva esté intacta: alguien pudo
   * cambiar un número y dejar el mismo código.
   *
   * @throws ErrorDeAplicacion 404 si ninguna constancia lo lleva
   */
  public CodigoReconocido comprobar(String codigo) {
    return acuerdos.reconocer(codigo).orElseThrow(ConstanciaService::codigoDesconocido);
  }

  /**
   * Lo que dice el acuerdo de ese código, para comparar la copia renglón por renglón.
   *
   * @throws ErrorDeAplicacion 404 si nadie lo lleva o si el sujeto no es una de las dos partes
   */
  public AcuerdoDeUnCodigo comparar(UsuarioAutenticado sujeto, String codigo) {
    return acuerdos.deUnCodigo(sujeto, codigo).orElseThrow(ConstanciaService::codigoDesconocido);
  }

  private static ErrorDeAplicacion codigoDesconocido() {
    return new ErrorDeAplicacion(
        HttpStatus.NOT_FOUND, "CODIGO_DESCONOCIDO", "No encontramos ese código.");
  }
}
