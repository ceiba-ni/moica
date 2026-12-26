package com.moica.solicitud.service;

import jakarta.validation.constraints.NotNull;
import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/**
 * Ritmo de la negociación previa a contratar.
 *
 * @param esperaEntreOfertas lo que debe pasar antes de que alguien sustituya su propia oferta sin
 *     que la contraparte haya respondido. No limita el número de rondas ni retrasa una respuesta.
 */
@Validated
@ConfigurationProperties("moica.negociacion")
public record PropiedadesDeNegociacion(@NotNull Duration esperaEntreOfertas) {}
