-- Negociacion previa a contratar y primer acuerdo (#144, rango V40-V49).
--
-- `estado_actual` no cambia de dominio: PENDIENTE es una solicitud sin contratar
-- y ACEPTADA una contratada. Las solicitudes anteriores no reciben ofertas,
-- autorizaciones ni acuerdos: no existieron y no se inventan.

-- Una sola propuesta por solicitud. Cada revision sustituye a la anterior: los
-- borradores no se archivan.
CREATE TABLE oferta_solicitud (
    id_solicitud_servicio BIGINT         NOT NULL,
    revision              INTEGER        NOT NULL,
    id_autor              BIGINT         NOT NULL,
    estado                VARCHAR(30)    NOT NULL DEFAULT 'VIGENTE',
    importe               NUMERIC(12, 2) NOT NULL,
    moneda                VARCHAR(3)     NOT NULL DEFAULT 'NIO',
    unidad_precio         VARCHAR(30)    NOT NULL,
    unidad_personalizada  VARCHAR(30),
    cantidad              NUMERIC(10, 2),
    alcance               TEXT           NOT NULL,
    fecha_servicio        TIMESTAMPTZ    NOT NULL,
    fecha_propuesta       TIMESTAMPTZ    NOT NULL,
    fecha_respuesta       TIMESTAMPTZ,

    CONSTRAINT pk_oferta_solicitud PRIMARY KEY (id_solicitud_servicio),
    CONSTRAINT fk_oferta_solicitud_solicitud FOREIGN KEY (id_solicitud_servicio)
        REFERENCES solicitud_servicio (id_solicitud_servicio) ON DELETE RESTRICT,
    CONSTRAINT fk_oferta_solicitud_autor FOREIGN KEY (id_autor)
        REFERENCES usuario (id_usuario) ON DELETE RESTRICT,
    CONSTRAINT ck_oferta_solicitud_revision CHECK (revision >= 1),
    CONSTRAINT ck_oferta_solicitud_estado CHECK (
        estado IN ('VIGENTE', 'RECHAZADA', 'ACEPTADA')
    ),
    CONSTRAINT ck_oferta_solicitud_respuesta CHECK (
        (estado = 'VIGENTE') = (fecha_respuesta IS NULL)
    ),
    CONSTRAINT ck_oferta_solicitud_importe CHECK (importe > 0),
    CONSTRAINT ck_oferta_solicitud_moneda CHECK (moneda IN ('NIO')),
    CONSTRAINT ck_oferta_solicitud_unidad CHECK (
        unidad_precio IN ('TRABAJO', 'HORA', 'DIA', 'UNIDAD', 'METRO_CUADRADO', 'OTRA')
        AND (unidad_precio = 'OTRA') = (unidad_personalizada IS NOT NULL)
    ),
    -- Un importe por trabajo ya es el total: no lleva cantidad.
    CONSTRAINT ck_oferta_solicitud_cantidad CHECK (
        cantidad IS NULL OR (cantidad > 0 AND unidad_precio <> 'TRABAJO')
    ),
    CONSTRAINT ck_oferta_solicitud_alcance CHECK (btrim(alcance, E' \t\n\r') <> '')
);

COMMENT ON TABLE oferta_solicitud IS
    'Propuesta editable de una solicitud sin contratar. Solo existe la ultima revision.';

-- Cada peticion y su respuesta se conservan: son la prueba de quien consintio
-- conversar antes de contratar.
CREATE TABLE peticion_contacto (
    id_peticion_contacto  BIGINT      GENERATED ALWAYS AS IDENTITY,
    id_solicitud_servicio BIGINT      NOT NULL,
    id_solicitante        BIGINT      NOT NULL,
    estado                VARCHAR(30) NOT NULL DEFAULT 'PENDIENTE',
    fecha_peticion        TIMESTAMPTZ NOT NULL,
    fecha_respuesta       TIMESTAMPTZ,
    -- Revision de la oferta al responder, 0 si no habia. Tras un rechazo, solo
    -- una revision posterior permite volver a pedirlo.
    revision_al_responder INTEGER,

    CONSTRAINT pk_peticion_contacto PRIMARY KEY (id_peticion_contacto),
    CONSTRAINT fk_peticion_contacto_solicitud FOREIGN KEY (id_solicitud_servicio)
        REFERENCES solicitud_servicio (id_solicitud_servicio) ON DELETE RESTRICT,
    CONSTRAINT fk_peticion_contacto_solicitante FOREIGN KEY (id_solicitante)
        REFERENCES usuario (id_usuario) ON DELETE RESTRICT,
    CONSTRAINT ck_peticion_contacto_estado CHECK (
        estado IN ('PENDIENTE', 'AUTORIZADA', 'RECHAZADA')
    ),
    CONSTRAINT ck_peticion_contacto_respuesta CHECK (
        (estado = 'PENDIENTE') = (fecha_respuesta IS NULL)
        AND (estado = 'PENDIENTE') = (revision_al_responder IS NULL)
    )
);

COMMENT ON TABLE peticion_contacto IS
    'Peticion de un participante para conversar antes de contratar y la respuesta de la contraparte.';

CREATE INDEX ix_peticion_contacto_id_solicitud
    ON peticion_contacto (id_solicitud_servicio, id_peticion_contacto);

-- Una sola peticion sin responder o autorizada por solicitud.
CREATE UNIQUE INDEX uq_peticion_contacto_abierta
    ON peticion_contacto (id_solicitud_servicio)
    WHERE estado IN ('PENDIENTE', 'AUTORIZADA');

-- Solo condiciones aceptadas. K2 escribe el numero 1; los ajustes posteriores
-- agregaran numeros nuevos sin tocar los anteriores.
CREATE TABLE acuerdo_servicio (
    id_acuerdo_servicio   BIGINT         GENERATED ALWAYS AS IDENTITY,
    id_solicitud_servicio BIGINT         NOT NULL,
    numero                INTEGER        NOT NULL,
    id_cliente            BIGINT         NOT NULL,
    id_prestador          BIGINT         NOT NULL,
    id_autor              BIGINT         NOT NULL,
    id_aceptante          BIGINT         NOT NULL,
    revision_aceptada     INTEGER        NOT NULL,
    nombre_servicio       VARCHAR(150)   NOT NULL,
    importe               NUMERIC(12, 2) NOT NULL,
    moneda                VARCHAR(3)     NOT NULL,
    unidad_precio         VARCHAR(30)    NOT NULL,
    unidad_personalizada  VARCHAR(30),
    cantidad              NUMERIC(10, 2),
    alcance               TEXT           NOT NULL,
    fecha_servicio        TIMESTAMPTZ    NOT NULL,
    fecha_propuesta       TIMESTAMPTZ    NOT NULL,
    fecha_aceptacion      TIMESTAMPTZ    NOT NULL,

    CONSTRAINT pk_acuerdo_servicio PRIMARY KEY (id_acuerdo_servicio),
    CONSTRAINT uq_acuerdo_servicio_numero UNIQUE (id_solicitud_servicio, numero),
    CONSTRAINT fk_acuerdo_servicio_solicitud FOREIGN KEY (id_solicitud_servicio)
        REFERENCES solicitud_servicio (id_solicitud_servicio) ON DELETE RESTRICT,
    CONSTRAINT fk_acuerdo_servicio_cliente FOREIGN KEY (id_cliente)
        REFERENCES usuario (id_usuario) ON DELETE RESTRICT,
    CONSTRAINT fk_acuerdo_servicio_prestador FOREIGN KEY (id_prestador)
        REFERENCES usuario (id_usuario) ON DELETE RESTRICT,
    CONSTRAINT ck_acuerdo_servicio_numero CHECK (numero >= 1 AND revision_aceptada >= 1),
    -- Autor y aceptante son las dos partes: nadie acepta lo que propuso.
    CONSTRAINT ck_acuerdo_servicio_partes CHECK (
        id_cliente <> id_prestador
        AND (
            (id_autor = id_cliente AND id_aceptante = id_prestador)
            OR (id_autor = id_prestador AND id_aceptante = id_cliente)
        )
    ),
    CONSTRAINT ck_acuerdo_servicio_importe CHECK (importe > 0),
    CONSTRAINT ck_acuerdo_servicio_moneda CHECK (moneda IN ('NIO')),
    CONSTRAINT ck_acuerdo_servicio_unidad CHECK (
        unidad_precio IN ('TRABAJO', 'HORA', 'DIA', 'UNIDAD', 'METRO_CUADRADO', 'OTRA')
        AND (unidad_precio = 'OTRA') = (unidad_personalizada IS NOT NULL)
    ),
    CONSTRAINT ck_acuerdo_servicio_cantidad CHECK (
        cantidad IS NULL OR (cantidad > 0 AND unidad_precio <> 'TRABAJO')
    ),
    CONSTRAINT ck_acuerdo_servicio_alcance CHECK (btrim(alcance, E' \t\n\r') <> ''),
    CONSTRAINT ck_acuerdo_servicio_instantes CHECK (fecha_aceptacion >= fecha_propuesta)
);

COMMENT ON TABLE acuerdo_servicio IS
    'Condiciones aceptadas por ambas partes. Inmutable: un cambio posterior es otro numero.';

CREATE FUNCTION impedir_cambios_en_acuerdo_servicio() RETURNS trigger
    LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'Un acuerdo aceptado no se modifica ni se borra';
END;
$$;

CREATE TRIGGER tr_acuerdo_servicio_inmutable
    BEFORE UPDATE OR DELETE ON acuerdo_servicio
    FOR EACH ROW EXECUTE FUNCTION impedir_cambios_en_acuerdo_servicio();

COMMENT ON TABLE mensaje_solicitud IS
    'Mensaje de texto de un participante, desde que se autoriza el contacto o se contrata.';
