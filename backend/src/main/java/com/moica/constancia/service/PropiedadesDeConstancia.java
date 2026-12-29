package com.moica.constancia.service;

import java.net.URI;
import java.net.URISyntaxException;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Dónde se comprueba el código de una constancia, por entorno.
 *
 * <p>La dirección queda impresa: una constancia ya emitida no se puede corregir. Por eso no hay un
 * valor por omisión. Sin ella Moica arranca igual, pero no emite constancias.
 *
 * @param urlPublica el origen desde el que se abre Moica, como {@code https://ejemplo.com}
 */
@ConfigurationProperties("moica.constancia")
public record PropiedadesDeConstancia(String urlPublica) {

  private static final String PAGINA = "/verificar";
  private static final int ULTIMO_PUERTO = 65_535;

  public PropiedadesDeConstancia {
    urlPublica = (urlPublica == null) ? "" : urlPublica.strip().replaceFirst("/+$", "");
    if (!urlPublica.isEmpty() && !esUnOrigen(urlPublica)) {
      throw new IllegalStateException(
          "MOICA_URL_PUBLICA debe ser el origen desde el que se abre Moica, con http:// o https://"
              + " y sin ruta. Se imprime en cada constancia.");
    }
  }

  public boolean estaConfigurada() {
    return !urlPublica.isEmpty();
  }

  public boolean usaHttps() {
    return urlPublica.regionMatches(true, 0, "https://", 0, 8);
  }

  /** La página pública donde se comprueba un código. */
  URI comprobacion() {
    return URI.create(urlPublica + PAGINA);
  }

  private static boolean esUnOrigen(String url) {
    try {
      URI origen = new URI(url);
      return origen.getHost() != null
          && (origen.getPort() == -1 ? !url.endsWith(":") : esUnPuerto(origen.getPort()))
          && ("https".equalsIgnoreCase(origen.getScheme())
              || "http".equalsIgnoreCase(origen.getScheme()))
          && origen.getUserInfo() == null
          && origen.getPath().isEmpty()
          && origen.getQuery() == null
          && origen.getFragment() == null;
    } catch (URISyntaxException invalida) {
      return false;
    }
  }

  private static boolean esUnPuerto(int puerto) {
    return puerto > 0 && puerto <= ULTIMO_PUERTO;
  }
}
