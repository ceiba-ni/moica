package com.moica.constancia.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.catchThrowableOfType;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.moica.auth.seguridad.UsuarioAutenticado;
import com.moica.comun.error.ErrorDeAplicacion;
import com.moica.constancia.entity.ConstanciaEmitida;
import com.moica.constancia.pdf.ConstanciaAEmitir;
import com.moica.constancia.pdf.GeneradorDeConstancia;
import com.moica.constancia.repository.ConstanciaEmitidaRepository;
import com.moica.solicitud.dto.AcuerdosDeSolicitud;
import com.moica.solicitud.dto.DatosDeAcuerdo;
import com.moica.solicitud.entity.EstadoSolicitud;
import com.moica.solicitud.service.AcuerdosDeSolicitudService;
import java.time.OffsetDateTime;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.InOrder;
import org.springframework.http.HttpStatus;

class ConstanciaServiceTest {

  private final AcuerdosDeSolicitudService acuerdos = mock(AcuerdosDeSolicitudService.class);
  private final UsuarioAutenticado sujeto = mock(UsuarioAutenticado.class);
  private final GeneradorDeConstancia generador = mock(GeneradorDeConstancia.class);
  private final ConstanciaEmitidaRepository emitidas = mock(ConstanciaEmitidaRepository.class);
  private final ConstanciaService sinDireccion = conDireccion("");

  @Test
  void sinLaDireccionPublicaNoEmiteUnaConstanciaQueNadiePodriaComprobar() {
    when(acuerdos.acordados(any(), anyLong())).thenReturn(mock(AcuerdosDeSolicitud.class));

    ErrorDeAplicacion error =
        catchThrowableOfType(ErrorDeAplicacion.class, () -> sinDireccion.emitir(sujeto, 1L));

    assertThat(error.getEstado()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
    assertThat(error.getCodigo()).isEqualTo("CONSTANCIA_NO_DISPONIBLE");
    verify(generador, never()).generar(any());
    verifyNoInteractions(emitidas);
  }

  /** Antes el código existía desde el acuerdo: se reconocía una constancia que nadie recibió. */
  @Test
  void siElDocumentoNoSePudoDibujarSuCodigoNoQuedaRegistrado() {
    AcuerdosDeSolicitud datos = unAcuerdo();
    when(acuerdos.acordados(any(), anyLong())).thenReturn(datos);
    RuntimeException fallo = new IllegalStateException("No se pudo dibujar");
    when(generador.generar(any())).thenThrow(fallo);

    assertThatThrownBy(() -> conDireccion("https://moica.example").emitir(sujeto, 1L))
        .isSameAs(fallo);

    verifyNoInteractions(emitidas);
  }

  @Test
  void siNoSePudoRegistrarNoSeEntrega() {
    AcuerdosDeSolicitud datos = unAcuerdo();
    when(acuerdos.acordados(any(), anyLong())).thenReturn(datos);
    when(generador.generar(any())).thenReturn(new byte[] {1});
    RuntimeException fallo = new IllegalStateException("Sin base de datos");
    when(emitidas.save(any())).thenThrow(fallo);

    assertThatThrownBy(() -> conDireccion("https://moica.example").emitir(sujeto, 1L))
        .isSameAs(fallo);
  }

  @Test
  void registraElMismoCodigoFechaYEstadoQueImprime() {
    AcuerdosDeSolicitud datos = unAcuerdo();
    when(acuerdos.acordados(any(), anyLong())).thenReturn(datos);
    when(generador.generar(any())).thenReturn(new byte[] {1});

    conDireccion("https://moica.example").emitir(sujeto, 1L);

    var impresa = ArgumentCaptor.forClass(ConstanciaAEmitir.class);
    var registrada = ArgumentCaptor.forClass(ConstanciaEmitida.class);
    InOrder orden = inOrder(generador, emitidas);
    orden.verify(generador).generar(impresa.capture());
    orden.verify(emitidas).save(registrada.capture());
    assertThat(registrada.getValue().getCodigo()).isEqualTo(impresa.getValue().codigo());
    assertThat(registrada.getValue().getFechaEmision()).isEqualTo(impresa.getValue().emitida());
    assertThat(registrada.getValue().getEstadoAlEmitir()).isEqualTo(EstadoSolicitud.COMPLETADA);
    assertThat(registrada.getValue().getIdAcuerdoServicio()).isEqualTo(5L);
  }

  @Test
  void aQuienNoParticipaLeRespondeIgualConOSinDireccion() {
    ErrorDeAplicacion inexistente =
        new ErrorDeAplicacion(HttpStatus.NOT_FOUND, "RECURSO_NO_ENCONTRADO", "No existe.");
    when(acuerdos.acordados(any(), anyLong())).thenThrow(inexistente);

    assertThat(catchThrowableOfType(ErrorDeAplicacion.class, () -> sinDireccion.emitir(sujeto, 1L)))
        .isSameAs(inexistente);
  }

  private ConstanciaService conDireccion(String urlPublica) {
    return new ConstanciaService(
        acuerdos, emitidas, generador, new PropiedadesDeConstancia(urlPublica));
  }

  private static AcuerdosDeSolicitud unAcuerdo() {
    DatosDeAcuerdo vigente = mock(DatosDeAcuerdo.class);
    when(vigente.idAcuerdoServicio()).thenReturn(5L);
    return new AcuerdosDeSolicitud(
        1L,
        EstadoSolicitud.COMPLETADA,
        OffsetDateTime.now(),
        9L,
        "Masaya",
        "Masaya",
        List.of(vigente));
  }
}
