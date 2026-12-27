package com.moica.servicio.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.moica.comun.error.ErrorDeAplicacion;
import com.moica.servicio.dto.EtiquetaGuardada;
import com.moica.servicio.dto.EtiquetaPropia;
import com.moica.servicio.service.ReglasDeEtiquetas.Escrita;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

class ReglasDeEtiquetasTest {

  @ParameterizedTest
  @ValueSource(
      strings = {
        "C",
        "C++",
        "C#",
        ".NET",
        "ASP.NET",
        "VB.NET",
        "Node.js",
        "Socket.io",
        "Draw.io",
        "1º y 2º grado",
        "ADO.NET",
        "ML.NET",
        "ASP .NET",
        "C# .NET",
        "ASP.NET/C#",
        "Vue.js",
        "C++/CLI",
        "S.A.",
        "EE.UU.",
        "Punto red",
        "Niños y adultos",
        "Impresoras HP 1102 y 1020",
        "Toyota 1990 y 2000",
        "Hyundai 2010 al 2020",
        "L’Oréal",
        "Diseño/Impresión",
        "R&B",
        "Uñas acrílicas",
        "iPhone 15",
        "ISO 9001",
        "ISO 9001 y 14001",
        "Windows 10 y 11",
        "Atención 24/7",
        "Vitamina B-12",
        "Comunicación",
        "Punto de cruz",
        "Mudanzas",
        "Cuarenta letras exactas para una etiquet"
      })
  void admiteNombresTecnicosMarcasYCualquierActividad(String etiqueta) {
    assertThatCode(() -> exigir(etiqueta)).doesNotThrowAnyException();
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "88887777",
        "Tel 8888-7777",
        "Llamá al 8888 7777",
        "Tel +505 8888 7777",
        "Tel 8.8.8.8.7.7.7.7",
        "Tel 8a8a8a8a7a7a7a7",
        "Tel ８８８８７７７７",
        "misitio.com",
        "www.misitio",
        "www misitio",
        "misitio . com",
        "misitio punto com",
        "mi-sitio.com.ni",
        "wa.me/juan",
        "bit.ly/oferta",
        "ｍｉｓｉｔｉｏ．ｃｏｍ",
        "juan arroba correo punto com",
        "aspnet.com",
        // La excepción de una tecnología es para su nombre exacto.
        "asp.com",
        "demo.asp.com",
        "asp punto com",
        "asp punto net",
        "vb.org",
        "ado.ni",
        "demo.asp.net",
        "mi-asp.net",
        "asp.net.com",
        "taller.socket.io",
        // Cualquier letra latina puede terminar el nombre.
        "tallerñ.com",
        "tallerß.com",
        "cañón.org",
        "taller.nı",
        "taller..com",
        "taller-punto-com",
        "taller.es",
        "miweb.io",
        "Tel 8888 y 7777",
        "Tel 8888 ext 7777",
        "Tel 8888 cel 7777",
        "88 y 88 y 77 y 77",
        "Tel 8888 o 7777",
        "Cel 8888 guion 7777",
        "Tel 505 2222 y 3333"
      })
  void rechazaTelefonosEnlacesYSusVariantes(String etiqueta) {
    assertThatThrownBy(() -> exigir(etiqueta))
        .isInstanceOf(ErrorDeAplicacion.class)
        .hasMessage("Las etiquetas no admiten enlaces, correos ni teléfonos.")
        .extracting(error -> ((ErrorDeAplicacion) error).getCampo())
        .isEqualTo("etiquetas");
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "@usuario",
        "https://x",
        "Fiesta 🎉",
        "J\u0430va",
        "uno,dos",
        "<b>",
        "a_b",
        "ﷺ",
        "Ⓛenovo",
        "Lenovo\u0336",
        "C＋＋",
        "Ｌｅｎｏｖｏ",
        "taller.ᴄᴏᴍ",
        "taller。com"
      })
  void rechazaCaracteresAjenosALaEscrituraLatina(String etiqueta) {
    assertThatThrownBy(() -> exigir(etiqueta)).hasMessageContaining("solo puede llevar letras");
  }

  @ParameterizedTest
  @ValueSource(strings = {"24/7", "2026", "++", "&"})
  void exigeAlMenosUnaLetra(String etiqueta) {
    assertThatThrownBy(() -> exigir(etiqueta)).hasMessageContaining("necesita al menos una letra");
  }

  @ParameterizedTest
  @NullSource
  @ValueSource(strings = {"", "  ", "#", "# #", "\u200b", "\u00a0"})
  void rechazaUnaEtiquetaSinContenidoVisible(String etiqueta) {
    assertThatThrownBy(() -> ReglasDeEtiquetas.leer(Collections.singletonList(etiqueta)))
        .hasMessage("Escribí la etiqueta o quitala.");
  }

  @Test
  void mideCuarentaCaracteresDespuesDeUnirLasTildes() {
    // Cada letra llega como dos caracteres; ya unidas son 40.
    assertThat(leer("e\u0301".repeat(40)).texto()).hasSize(40);
    assertThatThrownBy(() -> leer("e\u0301".repeat(41))).hasMessageContaining("es muy larga");
    assertThatThrownBy(() -> leer("a".repeat(41))).hasMessageContaining("es muy larga");
    assertThatThrownBy(() -> leer("a".repeat(201))).hasMessageContaining("es muy larga");
  }

  /** Un carácter puede convertirse en dieciocho: la clave no debe desbordar su columna. */
  @Test
  void rechazaUnaClaveQueCreceMasQueSuColumna() {
    assertThatThrownBy(() -> leer("ﷺ".repeat(40))).hasMessageContaining("es muy larga");
    assertThat(leer("Ⅷ").clave()).isEqualTo("viii");
  }

  @Test
  void cuentaGruposYConservaLaPrimeraGrafia() {
    List<Escrita> escritas =
        ReglasDeEtiquetas.leer(
            List.of("Boda", "matematicas", "BODAS", "#Matemáticas", "Java", "JavaScript"));

    assertThat(ReglasDeEtiquetas.unaPorGrupo(escritas, Map.of("boda", "bodas")))
        .extracting(Escrita::texto)
        .containsExactly("Boda", "matematicas", "Java", "JavaScript");
  }

  @Test
  void admiteCincoYRechazaSeis() {
    List<Escrita> cinco = ReglasDeEtiquetas.leer(List.of("a1", "a2", "a3", "a4", "a5"));
    assertThatCode(() -> ReglasDeEtiquetas.exigirAdmisibles(cinco, Set.of()))
        .doesNotThrowAnyException();

    List<Escrita> seis = ReglasDeEtiquetas.leer(List.of("a1", "a2", "a3", "a4", "a5", "a6"));
    assertThatThrownBy(() -> ReglasDeEtiquetas.exigirAdmisibles(seis, Set.of()))
        .hasMessage("Podés agregar hasta cinco etiquetas.");
    assertThatThrownBy(() -> ReglasDeEtiquetas.leer(Collections.nCopies(21, "a")))
        .hasMessage("Podés agregar hasta cinco etiquetas.");
  }

  @Test
  void noVuelveAExigirElContenidoDeLoYaGuardado() {
    assertThatCode(
            () ->
                ReglasDeEtiquetas.exigirAdmisibles(
                    ReglasDeEtiquetas.leer(List.of("24/7", "Bodas")), Set.of("24/7")))
        .doesNotThrowAnyException();
  }

  /** Compartir clave con una guardada no autoriza una escritura que nunca se revisó. */
  @ParameterizedTest
  @CsvSource({"Lenovo, Ⓛenovo", "Lenovo, Lenovo\u0336", "C++, C＋＋", "Lenovo, Ｌｅｎｏｖｏ"})
  void unaEscrituraNuevaDeLaMismaEtiquetaTambienSeRevisa(String guardada, String nueva) {
    assertThat(leer(nueva).clave()).isEqualTo(leer(guardada).clave());
    assertThatThrownBy(
            () ->
                ReglasDeEtiquetas.exigirAdmisibles(
                    ReglasDeEtiquetas.leer(List.of(nueva)), Set.of(guardada)))
        .hasMessageContaining("solo puede llevar letras");
    // La que ya estaba se conserva tal cual, aunque hoy no se admitiera.
    assertThatCode(
            () ->
                ReglasDeEtiquetas.exigirAdmisibles(
                    ReglasDeEtiquetas.leer(List.of(nueva, "Bodas")), Set.of(nueva)))
        .doesNotThrowAnyException();
  }

  @Test
  void representaCadaGrupoConLaGrafiaDeMenorPosicion() {
    assertThat(
            ReglasDeEtiquetas.agrupar(
                List.of(
                    new EtiquetaGuardada(1L, "Boda", "boda", "bodas"),
                    new EtiquetaGuardada(1L, "Peinado", "peinado", "peinado"),
                    new EtiquetaGuardada(1L, "Bodas", "bodas", "bodas"))))
        .containsExactly(
            new EtiquetaPropia("Boda", List.of("Bodas")), new EtiquetaPropia("Peinado", List.of()));
  }

  private static Escrita leer(String etiqueta) {
    return ReglasDeEtiquetas.leer(Arrays.asList(etiqueta)).get(0);
  }

  private static void exigir(String etiqueta) {
    ReglasDeEtiquetas.exigirAdmisibles(ReglasDeEtiquetas.leer(List.of(etiqueta)), Set.of());
  }
}
