package com.moica.servicio.controller;

import com.moica.catalogo.service.EquivalenciasDeEtiquetasService;
import com.moica.servicio.service.EtiquetasDeServicioService;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Ayudas para escribir etiquetas. Exigen sesión: solo las usa quien publica.
 *
 * <p>Publicar no depende de ellas. Si fallan, la etiqueta se escribe igual.
 */
@RestController
@RequestMapping("/api/catalogos/etiquetas")
public class EtiquetaController {

  private final EtiquetasDeServicioService etiquetas;
  private final EquivalenciasDeEtiquetasService equivalencias;

  public EtiquetaController(
      EtiquetasDeServicioService etiquetas, EquivalenciasDeEtiquetasService equivalencias) {
    this.etiquetas = etiquetas;
    this.equivalencias = equivalencias;
  }

  /** Hasta ocho nombres para completar lo escrito. */
  @GetMapping
  public List<String> sugerir(@RequestParam(name = "texto", required = false) String texto) {
    return etiquetas.sugerir(texto);
  }

  /** De la clave de cada grafía a la de la etiqueta con la que se une. */
  @GetMapping("/equivalencias")
  public Map<String, String> equivalencias() {
    return equivalencias.todas();
  }
}
