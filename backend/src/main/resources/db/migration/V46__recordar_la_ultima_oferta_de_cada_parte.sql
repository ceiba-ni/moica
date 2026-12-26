-- Tras rechazar una conversacion, solo una oferta de quien rechazo devuelve el
-- permiso de pedirla (#144). La oferta guarda una sola revision y un solo autor:
-- sin esto, un cambio propio posterior taparia la contraoferta que lo devolvio.
--
-- La ultima revision de una parte es `revision` si es la autora; si no, esta.
-- En las ofertas que ya existan queda en 0: no se sabe quien escribio las
-- anteriores y no se inventa un permiso.
ALTER TABLE oferta_solicitud
    ADD COLUMN revision_de_la_otra_parte INTEGER NOT NULL DEFAULT 0,
    ADD CONSTRAINT ck_oferta_solicitud_revision_de_la_otra_parte CHECK (
        revision_de_la_otra_parte >= 0 AND revision_de_la_otra_parte < revision
    );

COMMENT ON COLUMN oferta_solicitud.revision_de_la_otra_parte IS
    'Ultima revision que propuso quien no es id_autor; 0 si no propuso ninguna.';
COMMENT ON COLUMN peticion_contacto.revision_al_responder IS
    'Revision de la oferta al responder, 0 si no habia. Tras un rechazo, solo una revision posterior de quien rechazo permite volver a pedirlo.';
