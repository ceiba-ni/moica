package com.moica.constancia.dto;

import org.springframework.core.io.Resource;

/** El PDF listo para descargar, con el nombre que lo distingue de otros en una carpeta. */
public record ArchivoDeConstancia(String nombre, Resource contenido) {}
