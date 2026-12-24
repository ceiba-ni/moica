package com.moica.solicitud.dto;

import com.moica.solicitud.entity.EstadoPeticionContacto;
import com.moica.solicitud.entity.PeticionContacto;
import java.time.OffsetDateTime;

/** La última petición de conversar antes de contratar, quién la hizo y qué se respondió. */
public record DatosDePeticionContacto(
    Long idPeticionContacto,
    Long idSolicitante,
    EstadoPeticionContacto estado,
    OffsetDateTime fechaPeticion,
    OffsetDateTime fechaRespuesta) {

  public static DatosDePeticionContacto de(PeticionContacto peticion) {
    return new DatosDePeticionContacto(
        peticion.getIdPeticionContacto(),
        peticion.getIdSolicitante(),
        peticion.getEstado(),
        peticion.getFechaPeticion(),
        peticion.getFechaRespuesta());
  }
}
