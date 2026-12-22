-- Un administrador también puede participar como cliente. El actor no distingue el origen.
ALTER TABLE cambio_estado_solicitud
    ADD COLUMN por_revocacion_basica BOOLEAN NOT NULL DEFAULT FALSE,
    ADD CONSTRAINT ck_cambio_por_revocacion_basica CHECK (
        NOT por_revocacion_basica OR (
            estado_anterior IS NOT DISTINCT FROM 'PENDIENTE'
            AND estado_nuevo = 'CANCELADA'
            AND motivo IS NOT NULL AND btrim(motivo) <> ''
        )
    );
