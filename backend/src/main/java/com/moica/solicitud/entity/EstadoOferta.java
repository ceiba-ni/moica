package com.moica.solicitud.entity;

/** En qué quedó la última revisión de una oferta. */
public enum EstadoOferta {
  /** Espera a la contraparte de su autor. */
  VIGENTE,
  /** La contraparte la rechazó. La solicitud sigue abierta y admite otra revisión. */
  RECHAZADA,
  /** Se contrató con ella. Lo acordado vive en {@link AcuerdoServicio}. */
  ACEPTADA
}
