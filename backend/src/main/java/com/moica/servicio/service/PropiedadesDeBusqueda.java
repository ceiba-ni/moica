package com.moica.servicio.service;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/**
 * Ajustes internos de la exploración pública.
 *
 * @param pesoDeLaMedia cuántas calificaciones «promedio» se suman a las de cada prestador al
 *     ordenar por mejor calificados. Con más peso, una nota perfecta con pocas reseñas sube menos.
 *     No cambia el promedio que se muestra.
 */
@Validated
@ConfigurationProperties("moica.busqueda")
public record PropiedadesDeBusqueda(
    @NotNull @DecimalMin(value = "0", inclusive = false) BigDecimal pesoDeLaMedia) {}
