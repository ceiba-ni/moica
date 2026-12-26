package com.moica.servicio.dto;

import tools.jackson.core.JsonParser;
import tools.jackson.core.JsonToken;
import tools.jackson.databind.BeanProperty;
import tools.jackson.databind.DeserializationContext;
import tools.jackson.databind.JavaType;
import tools.jackson.databind.ValueDeserializer;

/**
 * Lee un dato del precio, o cada etiqueta, solo si el JSON trae su tipo exacto.
 *
 * <p>Jackson convierte por su cuenta {@code 0} en el primer valor de un enum y {@code 2} en
 * verdadero: un cuerpo mal armado publicaría un precio que nadie escribió. Se aplica campo por
 * campo porque la configuración global alcanzaría a los demás contratos. Un dato ausente o nulo
 * sigue siendo nulo.
 */
final class DatoEstricto extends ValueDeserializer<Object> {

  private final Class<?> tipo;

  DatoEstricto() {
    this(Object.class);
  }

  private DatoEstricto(Class<?> tipo) {
    this.tipo = tipo;
  }

  @Override
  public ValueDeserializer<?> createContextual(
      DeserializationContext contexto, BeanProperty propiedad) {
    JavaType declarado = propiedad.getType();
    // En una lista se comprueba cada elemento, no la lista.
    return new DatoEstricto(
        (declarado.isContainerType() ? declarado.getContentType() : declarado).getRawClass());
  }

  @Override
  public Object deserialize(JsonParser json, DeserializationContext contexto) {
    JsonToken token = json.currentToken();
    if (tipo == Boolean.class && token.isBoolean()) {
      return json.getBooleanValue();
    }
    if (tipo == String.class && token == JsonToken.VALUE_STRING) {
      return json.getString();
    }
    if (tipo.isEnum() && token == JsonToken.VALUE_STRING) {
      return valorDelEnum(json.getString(), contexto);
    }
    return contexto.handleUnexpectedToken(tipo, json);
  }

  private Object valorDelEnum(String nombre, DeserializationContext contexto) {
    for (Object valor : tipo.getEnumConstants()) {
      if (((Enum<?>) valor).name().equals(nombre)) {
        return valor;
      }
    }
    return contexto.handleWeirdStringValue(tipo, nombre, "valor desconocido");
  }
}
