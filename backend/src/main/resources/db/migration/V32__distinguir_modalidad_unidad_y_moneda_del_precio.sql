-- Modalidad, unidad, moneda y negociacion del precio publicado (#116, rango V30-V39).
--
-- Solo agrega columnas: ninguna fila existente se reescribe. Lo que habia
-- conserva su significado y se reconoce por `modalidad_precio IS NULL`:
--
--   * sin importe: "A convenir", igual que antes;
--   * con importe: precio de referencia publicado antes de esta migracion.
--     Nadie declaro si era un total, un minimo o una tarifa, asi que no se
--     deduce. Pasa a FIJO o DESDE cuando quien publica lo elige.
--
-- `precio_referencia` conserva su nombre, su tipo y sus valores.

ALTER TABLE servicio_publicado
    -- Todo importe existente esta en cordobas. Admitir otra moneda sera ampliar
    -- el dominio en otra migracion, no reinterpretar filas.
    ADD COLUMN moneda               VARCHAR(3)  NOT NULL DEFAULT 'NIO',
    ADD COLUMN modalidad_precio     VARCHAR(30),
    ADD COLUMN unidad_precio        VARCHAR(30),
    ADD COLUMN unidad_personalizada VARCHAR(30),
    ADD COLUMN precio_negociable    BOOLEAN;

ALTER TABLE servicio_publicado
    ADD CONSTRAINT ck_servicio_publicado_moneda CHECK (moneda IN ('NIO')),
    ADD CONSTRAINT ck_servicio_publicado_modalidad_precio CHECK (
        modalidad_precio IN ('FIJO', 'DESDE')
    ),
    ADD CONSTRAINT ck_servicio_publicado_unidad_precio CHECK (
        unidad_precio IN ('TRABAJO', 'HORA', 'DIA', 'UNIDAD', 'METRO_CUADRADO', 'OTRA')
    ),
    ADD CONSTRAINT ck_servicio_publicado_unidad_personalizada CHECK (
        unidad_personalizada <> '' AND unidad_personalizada = btrim(unidad_personalizada)
    ),
    -- Con modalidad van importe, unidad y preferencia; sin ella, ninguno de los
    -- datos nuevos. El nombre propio acompana a OTRA y solo a OTRA.
    ADD CONSTRAINT ck_servicio_publicado_precio_coherente CHECK (
        (
            modalidad_precio IS NULL
            AND unidad_precio IS NULL
            AND unidad_personalizada IS NULL
            AND precio_negociable IS NULL
        )
        OR (
            modalidad_precio IS NOT NULL
            AND precio_referencia IS NOT NULL
            AND unidad_precio IS NOT NULL
            AND precio_negociable IS NOT NULL
            AND (unidad_precio = 'OTRA') = (unidad_personalizada IS NOT NULL)
        )
    );

COMMENT ON COLUMN servicio_publicado.modalidad_precio IS
    'FIJO o DESDE. Nulo sin importe es A convenir; nulo con importe es una referencia anterior a V32.';
