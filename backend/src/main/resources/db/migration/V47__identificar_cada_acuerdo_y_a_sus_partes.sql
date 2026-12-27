-- Lo que falta para reconstruir un acuerdo sin mirar nada mas (#145): por que
-- cambio, como se llamaban las partes al aceptarlo y con que codigo se
-- identifica su constancia.
--
-- `codigo` es opaco a proposito: con un numero consecutivo, quien tenga una
-- constancia podria probar las de al lado. PostgreSQL evalua el valor por
-- omision una vez por fila, asi que los acuerdos que ya existan reciben el suyo
-- sin pasar por UPDATE, que el disparador de V45 rechaza. Los nuevos lo traen
-- de la aplicacion: por eso el valor por omision se retira.
ALTER TABLE acuerdo_servicio
    ADD COLUMN motivo           VARCHAR(500),
    ADD COLUMN nombre_cliente   VARCHAR(120),
    ADD COLUMN nombre_prestador VARCHAR(120),
    ADD COLUMN codigo           VARCHAR(18) NOT NULL DEFAULT
        'MOI-' || regexp_replace(
            upper(translate(right(gen_random_uuid()::text, 12), '01', 'gh')),
            '(.{4})(.{4})(.{4})', '\1-\2-\3'
        );

ALTER TABLE acuerdo_servicio
    ALTER COLUMN codigo DROP DEFAULT,
    ADD CONSTRAINT uq_acuerdo_servicio_codigo UNIQUE (codigo),
    -- Sin 0, 1, I, L, O ni U: se copia a mano sin confundir caracteres.
    ADD CONSTRAINT ck_acuerdo_servicio_codigo CHECK (
        codigo ~ '^MOI(-[2-9A-HJKMNP-TV-Z]{4}){3}$'
    ),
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
COMMENT ON COLUMN acuerdo_servicio.codigo IS
    'Identifica la constancia de este acuerdo. Aleatorio: no se deduce de otro.';
