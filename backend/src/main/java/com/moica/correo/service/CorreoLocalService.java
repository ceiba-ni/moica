package com.moica.correo.service;

import jakarta.mail.Message;
import jakarta.mail.MessagingException;
import jakarta.mail.Session;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import java.util.Properties;

// Solo se instancia desde la prueba local. No se registra en el contexto de Spring.
final class CorreoLocalService {
  void enviar(int puerto, String asunto, String cuerpo) throws MessagingException {
    if (puerto < 1 || puerto > 65535) {
      throw new IllegalArgumentException("Puerto SMTP local fuera de rango");
    }
    var propiedades = new Properties();
    propiedades.setProperty("mail.smtp.connectiontimeout", "3000");
    propiedades.setProperty("mail.smtp.timeout", "3000");
    propiedades.setProperty("mail.smtp.writetimeout", "3000");
    propiedades.setProperty("mail.smtp.localhost", "localhost");
    propiedades.setProperty("mail.host", "localhost");
    propiedades.setProperty("mail.user", "moica");
    var sesion = Session.getInstance(propiedades);
    var mensaje = new MimeMessage(sesion);
    mensaje.setFrom(new InternetAddress("moica@ejemplo.invalid"));
    mensaje.setRecipient(Message.RecipientType.TO, new InternetAddress("equipo@ejemplo.invalid"));
    mensaje.setSubject(asunto, "UTF-8");
    mensaje.setText(cuerpo, "UTF-8");
    mensaje.saveChanges();

    try (var transporte = sesion.getTransport("smtp")) {
      transporte.connect("127.0.0.1", puerto, null, null);
      transporte.sendMessage(mensaje, mensaje.getAllRecipients());
    }
  }
}
