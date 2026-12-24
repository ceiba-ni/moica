-- Precio que el cliente tenia a la vista al enviar su caso (#144, rango V40-V49).
--
-- Usa la misma representacion que `servicio_publicado` desde V32: sin modalidad
-- es A convenir si no hay importe y una referencia anterior a V32 si lo hay.
--
-- `moneda_vista` nula significa que nadie registro el precio: es el caso de
-- toda solicitud anterior a esta migracion. No se deduce del anuncio actual,
-- que pudo cambiar desde entonces.

ALTER TABLE solicitud_servicio
    ADD COLUMN precio_visto               NUMERIC(12, 2),
    ADD COLUMN moneda_vista               VARCHAR(3),
    ADD COLUMN modalidad_vista            VARCHAR(30),
    ADD COLUMN unidad_vista               VARCHAR(30),
    ADD COLUMN unidad_personalizada_vista VARCHAR(30),
    ADD COLUMN negociable_visto           BOOLEAN;

ALTER TABLE solicitud_servicio
    ADD CONSTRAINT ck_solicitud_servicio_moneda_vista CHECK (moneda_vista IN ('NIO')),
    ADD CONSTRAINT ck_solicitud_servicio_modalidad_vista CHECK (
        modalidad_vista IN ('FIJO', 'DESDE')
    ),
    ADD CONSTRAINT ck_solicitud_servicio_unidad_vista CHECK (
        unidad_vista IN ('TRABAJO', 'HORA', 'DIA', 'UNIDAD', 'METRO_CUADRADO', 'OTRA')
    ),
    ADD CONSTRAINT ck_solicitud_servicio_precio_visto_coherente CHECK (
        (moneda_vista IS NOT NULL OR (precio_visto IS NULL AND modalidad_vista IS NULL))
        AND (
            (
                modalidad_vista IS NULL
                AND unidad_vista IS NULL
                AND unidad_personalizada_vista IS NULL
                AND negociable_visto IS NULL
            )
            OR (
                modalidad_vista IS NOT NULL
                AND precio_visto IS NOT NULL
                AND unidad_vista IS NOT NULL
                AND negociable_visto IS NOT NULL
                AND (unidad_vista = 'OTRA') = (unidad_personalizada_vista IS NOT NULL)
            )
        )
    );

COMMENT ON COLUMN solicitud_servicio.moneda_vista IS
    'Nula si el precio visto no se registro (solicitudes anteriores a V44).';
