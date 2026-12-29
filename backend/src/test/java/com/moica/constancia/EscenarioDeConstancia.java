package com.moica.constancia;

import static org.assertj.core.api.Assertions.assertThat;

import com.moica.NavegadorDePrueba;
import com.moica.chat.EscenarioDeChat;
import java.net.http.HttpResponse;
import java.util.regex.Pattern;

/** Emitir una constancia como lo hace la web, y leer el código que quedó impreso. */
abstract class EscenarioDeConstancia extends EscenarioDeChat {

  private static final Pattern CODIGO = Pattern.compile("MOI(-[2-9A-HJKMNP-TV-Z]{4}){3}");

  static String rutaDeConstancias(long idSolicitud) {
    return RUTA_SOLICITUDES + "/" + idSolicitud + "/constancias";
  }

  static byte[] emitir(NavegadorDePrueba parte, long idSolicitud) {
    HttpResponse<byte[]> descarga = parte.postYDescargar(rutaDeConstancias(idSolicitud));
    assertThat(descarga.statusCode()).isEqualTo(201);
    return descarga.body();
  }

  /** El código de una constancia recién emitida, leído del propio PDF. */
  static String codigoEmitido(NavegadorDePrueba parte, long idSolicitud) {
    return codigoImpreso(LectorDePdf.texto(emitir(parte, idSolicitud)));
  }

  static String codigoImpreso(String texto) {
    var encontrado = CODIGO.matcher(texto);
    assertThat(encontrado.find()).as("la constancia lleva su código").isTrue();
    return encontrado.group();
  }
}
