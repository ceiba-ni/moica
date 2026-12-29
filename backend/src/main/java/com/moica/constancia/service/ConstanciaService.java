package com.moica.constancia.service;

import com.moica.auth.seguridad.UsuarioAutenticado;
import com.moica.comun.error.ErrorDeAplicacion;
import com.moica.constancia.dto.AcuerdoDeUnCodigo;
import com.moica.constancia.dto.ArchivoDeConstancia;
import com.moica.constancia.dto.CodigoReconocido;
import com.moica.constancia.entity.CodigoDeConstancia;
import com.moica.constancia.entity.ConstanciaEmitida;
import com.moica.constancia.pdf.ConstanciaAEmitir;
import com.moica.constancia.pdf.GeneradorDeConstancia;
import com.moica.constancia.repository.ConstanciaEmitidaRepository;
import com.moica.solicitud.dto.AcuerdoRegistrado;
import com.moica.solicitud.dto.AcuerdosDeSolicitud;
import com.moica.solicitud.service.AcuerdosDeSolicitudService;
import java.time.OffsetDateTime;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/**
 * Emite la constancia de lo que dos personas acordaron.
 *
 * <p>El archivo se dibuja en el momento y no se guarda. Lo que se guarda es que se emitió: cada
 * descarga es otra constancia, con su código, su fecha y el estado de ese momento.
 */
@Service
public class ConstanciaService {

  private final AcuerdosDeSolicitudService acuerdos;
  private final ConstanciaEmitidaRepository emitidas;
  private final GeneradorDeConstancia generador;
  private final PropiedadesDeConstancia propiedades;

  public ConstanciaService(
      AcuerdosDeSolicitudService acuerdos,
      ConstanciaEmitidaRepository emitidas,
      GeneradorDeConstancia generador,
      PropiedadesDeConstancia propiedades) {
    this.acuerdos = acuerdos;
    this.emitidas = emitidas;
    this.generador = generador;
    this.propiedades = propiedades;
  }

  /**
   * La constancia del acuerdo vigente, con todo lo que se acordó antes.
   *
   * <p>No abre transacción: leer y registrar tienen la suya, y dibujar queda en medio sin retener
   * una conexión. Se registra con el documento ya hecho: si dibujarlo falla, su código no existe
   * para nadie; si falla registrarlo, no se entrega.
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
    ConstanciaEmitida emision = ConstanciaEmitida.de(datos, OffsetDateTime.now());
    byte[] pdf =
        generador.generar(
            new ConstanciaAEmitir(
                datos, emision.getCodigo(), emision.getFechaEmision(), propiedades.comprobacion()));
    emitidas.save(emision);
    String nombre =
        "constancia-moica-solicitud-%d-acuerdo-%d.pdf"
            .formatted(idSolicitudServicio, datos.vigente().numero());
    return new ArchivoDeConstancia(nombre, new ByteArrayResource(pdf));
  }

  /**
   * Si Moica emitió una constancia con ese código. No prueba que la copia que lo lleva esté
   * intacta: alguien pudo cambiar un número y dejar el mismo código.
   *
   * @throws ErrorDeAplicacion 404 si ninguna constancia emitida lo lleva
   */
  public CodigoReconocido comprobar(String codigo) {
    ConstanciaEmitida emitida = buscar(codigo);
    AcuerdoRegistrado registrado = acuerdoDe(emitida);
    return new CodigoReconocido(
        emitida.getCodigo(),
        emitida.getFechaEmision(),
        registrado.acuerdo().fechaAceptacion(),
        registrado.hayUnoPosterior());
  }

  /**
   * Lo que dice la constancia de ese código, para comparar la copia renglón por renglón.
   *
   * @throws ErrorDeAplicacion 404 si nadie lo lleva o si el sujeto no es una de las dos partes
   */
  public AcuerdoDeUnCodigo comparar(UsuarioAutenticado sujeto, String codigo) {
    ConstanciaEmitida emitida = buscar(codigo);
    AcuerdoRegistrado registrado = acuerdoDe(emitida);
    if (!registrado.incluyeA(sujeto.idUsuario())) {
      throw codigoDesconocido();
    }
    return new AcuerdoDeUnCodigo(
        registrado.idSolicitudServicio(), emitida.getEstadoAlEmitir(), registrado.acuerdo());
  }

  /** Escrito como venga: quien lo copió del papel pudo omitir los guiones. */
  private ConstanciaEmitida buscar(String codigo) {
    return CodigoDeConstancia.leer(codigo)
        .flatMap(emitidas::findByCodigo)
        .orElseThrow(ConstanciaService::codigoDesconocido);
  }

  private AcuerdoRegistrado acuerdoDe(ConstanciaEmitida emitida) {
    return acuerdos.registrado(emitida.getIdAcuerdoServicio()).orElseThrow();
  }

  private static ErrorDeAplicacion codigoDesconocido() {
    return new ErrorDeAplicacion(
        HttpStatus.NOT_FOUND, "CODIGO_DESCONOCIDO", "No encontramos ese código.");
  }
}
