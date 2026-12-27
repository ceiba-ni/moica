package com.moica.constancia.pdf;

import org.springframework.stereotype.Component;

/** Dibuja la constancia de un acuerdo en PDF, dentro del propio proceso. */
@Component
public class GeneradorDeConstancia {

  /** Se lee una vez: son 800 KB y el documento solo incrusta los caracteres que usa. */
  private final Letra letra = new Letra();

  public byte[] generar(ConstanciaAEmitir constancia) {
    return new DocumentoDeConstancia(letra, constancia).escribir();
  }
}
