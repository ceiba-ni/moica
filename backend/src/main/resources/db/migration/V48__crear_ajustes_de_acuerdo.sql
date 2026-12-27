-- Cambios que se proponen despues de contratar (#145).
--
-- Una fila por solicitud, como `oferta_solicitud`: cada revision sustituye a la
-- anterior y los borradores no se archivan. Lo aceptado pasa a ser otro
-- `acuerdo_servicio`; lo rechazado, retirado o descartado solo queda aqui, como
-- la ultima respuesta, hasta la siguiente propuesta.
CREATE TABLE ajuste_acuerdo (
    id_solicitud_servicio BIGINT         NOT NULL,
    revision              INTEGER        NOT NULL,
    -- El acuerdo que cambiaria.
    numero_base           INTEGER        NOT NULL,
    id_autor              BIGINT         NOT NULL,
    estado                VARCHAR(30)    NOT NULL DEFAULT 'VIGENTE',
    motivo                VARCHAR(500)   NOT NULL,
    importe               NUMERIC(12, 2) NOT NULL,
    moneda                VARCHAR(3)     NOT NULL DEFAULT 'NIO',
    unidad_precio         VARCHAR(30)    NOT NULL,
    unidad_personalizada  VARCHAR(30),
    cantidad              NUMERIC(10, 2),
    alcance               TEXT           NOT NULL,
    fecha_servicio        TIMESTAMPTZ    NOT NULL,
    fecha_propuesta       TIMESTAMPTZ    NOT NULL,
    fecha_respuesta       TIMESTAMPTZ,

    CONSTRAINT pk_ajuste_acuerdo PRIMARY KEY (id_solicitud_servicio),
    -- Sin condiciones registradas no hay nada que ajustar.
    CONSTRAINT fk_ajuste_acuerdo_base FOREIGN KEY (id_solicitud_servicio, numero_base)
        REFERENCES acuerdo_servicio (id_solicitud_servicio, numero) ON DELETE RESTRICT,
    CONSTRAINT fk_ajuste_acuerdo_autor FOREIGN KEY (id_autor)
        REFERENCES usuario (id_usuario) ON DELETE RESTRICT,
    CONSTRAINT ck_ajuste_acuerdo_revision CHECK (revision >= 1),
    CONSTRAINT ck_ajuste_acuerdo_estado CHECK (
        estado IN ('VIGENTE', 'ACEPTADO', 'RECHAZADO', 'RETIRADO', 'DESCARTADO')
    ),
    CONSTRAINT ck_ajuste_acuerdo_respuesta CHECK (
        (estado = 'VIGENTE') = (fecha_respuesta IS NULL)
    ),
    CONSTRAINT ck_ajuste_acuerdo_motivo CHECK (btrim(motivo, E' \t\n\r') <> ''),
    CONSTRAINT ck_ajuste_acuerdo_importe CHECK (importe > 0),
    CONSTRAINT ck_ajuste_acuerdo_moneda CHECK (moneda IN ('NIO')),
    CONSTRAINT ck_ajuste_acuerdo_unidad CHECK (
        unidad_precio IN ('TRABAJO', 'HORA', 'DIA', 'UNIDAD', 'METRO_CUADRADO', 'OTRA')
        AND (unidad_precio = 'OTRA') = (unidad_personalizada IS NOT NULL)
    ),
    CONSTRAINT ck_ajuste_acuerdo_cantidad CHECK (
        cantidad IS NULL OR (cantidad > 0 AND unidad_precio <> 'TRABAJO')
    ),
    CONSTRAINT ck_ajuste_acuerdo_alcance CHECK (btrim(alcance, E' \t\n\r') <> '')
);

COMMENT ON TABLE ajuste_acuerdo IS
    'Cambio propuesto sobre el acuerdo vigente. Solo existe la ultima revision.';
