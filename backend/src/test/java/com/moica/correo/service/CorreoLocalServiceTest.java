package com.moica.correo.service;

import static org.junit.jupiter.api.Assertions.assertThrows;

import jakarta.mail.MessagingException;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;

class CorreoLocalServiceTest {
  private final CorreoLocalService correo = new CorreoLocalService();

  @Test
  void rechazaPuertosInvalidosSinUsarElPredeterminado() {
    for (int puerto : new int[] {-1, 0, 65536}) {
      assertThrows(IllegalArgumentException.class, () -> correo.enviar(puerto, "Prueba", "Texto"));
    }
  }

  @Test
  @EnabledIfSystemProperty(named = "moica.prueba.smtp", matches = ".+")
  void enviaAMailpit() throws MessagingException {
    String asunto = "Moica · envío local " + UUID.randomUUID();
    correo.enviar(
        Integer.parseInt(System.getProperty("moica.prueba.smtp")),
        asunto,
        "¡Hola, equipo! Prueba de conexión en español.\nhttp://localhost:8080/#prueba");
    System.out.println(asunto);
  }
}
