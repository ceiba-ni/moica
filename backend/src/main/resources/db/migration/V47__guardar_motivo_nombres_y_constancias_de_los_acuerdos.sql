-- Lo que falta para reconstruir un acuerdo sin mirar nada mas (#145): por que
-- cambio y como se llamaban las partes al aceptarlo.
ALTER TABLE acuerdo_servicio
    ADD COLUMN motivo           VARCHAR(500),
    ADD COLUMN nombre_cliente   VARCHAR(120),
    ADD COLUMN nombre_prestador VARCHAR(120);

ALTER TABLE acuerdo_servicio
    -- El primer acuerdo contrata; los siguientes explican por que cambia.
    ADD CONSTRAINT ck_acuerdo_servicio_motivo CHECK (
        (numero = 1) = (motivo IS NULL)
        AND (motivo IS NULL OR btrim(motivo, E' \t\n\r') <> '')
    ),
    -- NOT VALID: obliga a los nuevos y deja sin nombres a los anteriores. No se
    -- sabe como se llamaban al aceptar y no se inventa.
    ADD CONSTRAINT ck_acuerdo_servicio_nombres CHECK (
        nombre_cliente IS NOT NULL AND nombre_prestador IS NOT NULL
    ) NOT VALID;

COMMENT ON COLUMN acuerdo_servicio.motivo IS
    'Por que se cambio el acuerdo anterior. Nulo solo en el numero 1.';
COMMENT ON COLUMN acuerdo_servicio.nombre_cliente IS
    'Nombre de la cuenta al aceptar. Nulo en los acuerdos anteriores a V47.';
COMMENT ON COLUMN acuerdo_servicio.nombre_prestador IS
    'Nombre publico del perfil al aceptar. Nulo en los acuerdos anteriores a V47.';

-- Cada constancia que Moica entrego, con el codigo que lleva impreso (#164).
-- Se escribe con el documento ya hecho: un codigo que no esta aqui nunca salio
-- de Moica. No guarda quien la pidio ni el archivo.
--
-- El codigo es opaco a proposito: con un numero consecutivo, quien tenga una
-- constancia podria probar las de al lado.
CREATE TABLE constancia_emitida (
    id_constancia_emitida BIGINT      GENERATED ALWAYS AS IDENTITY,
    id_acuerdo_servicio   BIGINT      NOT NULL,
    codigo                VARCHAR(18) NOT NULL,
    estado_al_emitir      VARCHAR(20) NOT NULL,
    fecha_emision         TIMESTAMPTZ NOT NULL,

    CONSTRAINT pk_constancia_emitida PRIMARY KEY (id_constancia_emitida),
    CONSTRAINT uq_constancia_emitida_codigo UNIQUE (codigo),
    CONSTRAINT fk_constancia_emitida_acuerdo FOREIGN KEY (id_acuerdo_servicio)
        REFERENCES acuerdo_servicio (id_acuerdo_servicio) ON DELETE RESTRICT,
    -- Sin 0, 1, I, L, O ni U: se copia a mano sin confundir caracteres.
    CONSTRAINT ck_constancia_emitida_codigo CHECK (
        codigo ~ '^MOI(-[2-9A-HJKMNP-TV-Z]{4}){3}$'
    ),
    -- Antes de contratar no hay nada que hacer constar.
    CONSTRAINT ck_constancia_emitida_estado CHECK (
        estado_al_emitir IN ('ACEPTADA', 'COMPLETADA', 'CANCELADA')
    )
);

COMMENT ON TABLE constancia_emitida IS
    'Constancias entregadas. Inmutable: el papel ya no se puede corregir.';
COMMENT ON COLUMN constancia_emitida.codigo IS
    'Identifica una emision, no un acuerdo: dos descargas llevan dos codigos.';
COMMENT ON COLUMN constancia_emitida.estado_al_emitir IS
    'El estado de la solicitud que quedo impreso. El actual puede ser otro.';

CREATE FUNCTION impedir_cambios_en_constancia_emitida() RETURNS trigger
    LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'Una constancia emitida no se modifica ni se borra';
END;
$$;

CREATE TRIGGER tr_constancia_emitida_inmutable
    BEFORE UPDATE OR DELETE ON constancia_emitida
    FOR EACH ROW EXECUTE FUNCTION impedir_cambios_en_constancia_emitida();
