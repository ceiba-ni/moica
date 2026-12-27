package com.moica.constancia.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.moica.auth.seguridad.UsuarioAutenticado;
import com.moica.comun.error.ErrorDeAplicacion;
import com.moica.constancia.pdf.GeneradorDeConstancia;
import com.moica.solicitud.dto.AcuerdosDeSolicitud;
import com.moica.solicitud.service.AcuerdosDeSolicitudService;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

class ConstanciaServiceTest {

  private final AcuerdosDeSolicitudService acuerdos = mock(AcuerdosDeSolicitudService.class);
  private final UsuarioAutenticado sujeto = mock(UsuarioAutenticado.class);
  private final GeneradorDeConstancia generador = mock(GeneradorDeConstancia.class);
  private final ConstanciaService sinDireccion =
      new ConstanciaService(acuerdos, generador, new PropiedadesDeConstancia(""));

  @Test
  void sinLaDireccionPublicaNoEmiteUnaConstanciaQueNadiePodriaComprobar() {
    when(acuerdos.acordados(any(), anyLong())).thenReturn(mock(AcuerdosDeSolicitud.class));

    ErrorDeAplicacion error =
        catchThrowableOfType(ErrorDeAplicacion.class, () -> sinDireccion.emitir(sujeto, 1L));

    assertThat(error.getEstado()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
    assertThat(error.getCodigo()).isEqualTo("CONSTANCIA_NO_DISPONIBLE");
    verify(generador, never()).generar(any());
  }

  @Test
  void aQuienNoParticipaLeRespondeIgualConOSinDireccion() {
    ErrorDeAplicacion inexistente =
        new ErrorDeAplicacion(HttpStatus.NOT_FOUND, "RECURSO_NO_ENCONTRADO", "No existe.");
    when(acuerdos.acordados(any(), anyLong())).thenThrow(inexistente);

    assertThat(catchThrowableOfType(ErrorDeAplicacion.class, () -> sinDireccion.emitir(sujeto, 1L)))
        .isSameAs(inexistente);
  }
}
