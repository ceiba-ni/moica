package com.moica.solicitud.entity;

/** En qué quedó la última propuesta de cambio de un acuerdo. */
public enum EstadoAjuste {
  /** Espera a la contraparte de su autor. Mientras tanto rige el acuerdo anterior. */
  VIGENTE,
  /** La contraparte lo aceptó. Lo acordado vive en otro {@link AcuerdoServicio}. */
  ACEPTADO,
  /** La contraparte lo rechazó. */
  RECHAZADO,
  /** Su autor lo retiró antes de que respondieran. */
  RETIRADO,
  /** La solicitud se cerró sin que lo respondieran. */
  DESCARTADO
}
