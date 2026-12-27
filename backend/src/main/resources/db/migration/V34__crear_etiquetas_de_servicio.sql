-- Etiquetas libres y opcionales de un servicio publicado (#115, rango V30-V39).
--
-- Separa lo que cada prestador escribe de lo que Moica conoce:
--   * etiqueta_servicio_publicado: hasta cinco por servicio, con su escritura visible.
--   * etiqueta_conocida y equivalencia_etiqueta: vocabulario revisado, que da las
--     sugerencias iniciales y dice que grafias son la misma.
-- No hay clave foranea entre ambos a proposito: un termino nuevo no necesita existir en
-- ninguna lista. Los equivalentes se agrupan al leer, sin reescribir lo guardado.
--
-- Que una etiqueta la usen cinco prestadores visibles y por eso se sugiera se calcula en
-- cada consulta. No se guarda: un contador se desactualizaria al ocultar un servicio.
--
-- Solo crea tablas: ningun servicio existente cambia ni recibe etiquetas inferidas.

CREATE TABLE etiqueta_servicio_publicado (
    id_etiqueta_servicio_publicado BIGINT GENERATED ALWAYS AS IDENTITY,
    id_servicio_publicado BIGINT NOT NULL,
    posicion SMALLINT NOT NULL,
    texto VARCHAR(40) NOT NULL,
    clave VARCHAR(120) NOT NULL,

    CONSTRAINT pk_etiqueta_servicio_publicado
        PRIMARY KEY (id_etiqueta_servicio_publicado),
    CONSTRAINT fk_etiqueta_servicio_publicado_servicio
        FOREIGN KEY (id_servicio_publicado)
        REFERENCES servicio_publicado (id_servicio_publicado) ON DELETE CASCADE,
    -- Junto con la unicidad por servicio, impide una sexta fila aunque dos escrituras
    -- compitan.
    CONSTRAINT ck_etiqueta_servicio_publicado_posicion CHECK (posicion BETWEEN 1 AND 5),
    CONSTRAINT ck_etiqueta_servicio_publicado_texto CHECK (btrim(texto) <> ''),
    CONSTRAINT ck_etiqueta_servicio_publicado_clave CHECK (btrim(clave) <> ''),
    CONSTRAINT uq_etiqueta_servicio_publicado_posicion
        UNIQUE (id_servicio_publicado, posicion),
    CONSTRAINT uq_etiqueta_servicio_publicado_clave
        UNIQUE (id_servicio_publicado, clave)
);

-- La busqueda publica entra por la clave y sale con el servicio.
CREATE INDEX ix_etiqueta_servicio_publicado_clave
    ON etiqueta_servicio_publicado (clave, id_servicio_publicado);

-- Las sugerencias tambien buscan dentro del termino, y un indice normal solo sirve para el
-- comienzo. Con trigramas se leen las coincidencias y no la tabla entera.
--
-- El indice solo acelera: la consulta usa LIKE y responde lo mismo sin el. Por eso, si el rol
-- no puede instalar la extension, el servidor no la trae o esta en un esquema que no se
-- busca, se avisa en el registro y la migracion sigue. Cualquier otro error la detiene.
DO $$
BEGIN
    CREATE EXTENSION IF NOT EXISTS pg_trgm;
    CREATE INDEX ix_etiqueta_servicio_publicado_clave_trgm
        ON etiqueta_servicio_publicado USING GIN (clave gin_trgm_ops);
EXCEPTION
    WHEN insufficient_privilege OR feature_not_supported OR undefined_file
        OR undefined_object THEN
        RAISE WARNING 'Sugerencias de etiquetas sin indice de trigramas: %', SQLERRM;
END
$$;

CREATE TABLE etiqueta_conocida (
    clave VARCHAR(120) NOT NULL,
    nombre VARCHAR(40) NOT NULL,
    inicial BOOLEAN NOT NULL,

    CONSTRAINT pk_etiqueta_conocida PRIMARY KEY (clave),
    CONSTRAINT ck_etiqueta_conocida_nombre CHECK (btrim(nombre) <> '')
);

CREATE TABLE equivalencia_etiqueta (
    clave VARCHAR(120) NOT NULL,
    clave_canonica VARCHAR(120) NOT NULL,

    CONSTRAINT pk_equivalencia_etiqueta PRIMARY KEY (clave),
    CONSTRAINT fk_equivalencia_etiqueta_canonica
        FOREIGN KEY (clave_canonica)
        REFERENCES etiqueta_conocida (clave) ON DELETE RESTRICT,
    CONSTRAINT ck_equivalencia_etiqueta_distinta CHECK (clave <> clave_canonica)
);

CREATE INDEX ix_equivalencia_etiqueta_clave_canonica
    ON equivalencia_etiqueta (clave_canonica);

COMMENT ON COLUMN etiqueta_servicio_publicado.clave IS
    'Texto normalizado por la aplicacion: sin mayusculas ni tildes, con enie, espacios y signos.';
COMMENT ON COLUMN etiqueta_conocida.inicial IS
    'Verdadero si se sugiere desde el lanzamiento, aunque nadie la use.';
COMMENT ON TABLE equivalencia_etiqueta IS
    'Grafias que cuentan como una sola etiqueta. Solo terminos intercambiables en todas las categorias.';
