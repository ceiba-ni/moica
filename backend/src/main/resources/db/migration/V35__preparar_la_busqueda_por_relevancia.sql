-- Fecha de publicacion, palabras de busqueda y etiquetas relacionadas (#118, rango V30-V39).
--
-- 1. Fecha original de publicacion. `fecha_creacion` es la del borrador: un servicio nace
--    inactivo y puede publicarse semanas despues. La nueva fecha se fija la primera vez que
--    queda ACTIVO; editarlo, desactivarlo o reactivarlo no la cambia.
--    De los servicios anteriores no se registro cuando se publicaron ni si llegaron a
--    publicarse. Todos toman `fecha_creacion`: asi reactivar uno viejo no lo hace pasar por
--    nuevo.
-- 2. Palabras de busqueda. Una sola funcion decide como se comparan los textos, tanto los
--    guardados como lo que escribe quien busca. Se guardan ya calculadas para no normalizar
--    cada descripcion en cada consulta; PostgreSQL las mantiene al dia.
-- 3. Relaciones entre etiquetas conocidas, elegidas a mano. Las filas llegan con V93.

ALTER TABLE servicio_publicado ADD COLUMN fecha_publicacion TIMESTAMPTZ;

UPDATE servicio_publicado SET fecha_publicacion = fecha_creacion;

-- En la base y no en la aplicacion: asi vale para cualquiera que active un servicio.
CREATE FUNCTION fijar_fecha_de_publicacion() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    NEW.fecha_publicacion := CURRENT_TIMESTAMP;
    RETURN NEW;
END
$$;

CREATE TRIGGER tr_servicio_publicado_fecha_de_publicacion
    BEFORE INSERT OR UPDATE ON servicio_publicado
    FOR EACH ROW
    WHEN (NEW.estado = 'ACTIVO' AND NEW.fecha_publicacion IS NULL)
    EXECUTE FUNCTION fijar_fecha_de_publicacion();

-- Las palabras de un texto, en su orden, separadas y rodeadas por un espacio:
-- «Mecánico (Toyota) a domicilio.» queda « mecanico toyota a domicilio ».
--
-- Ignora mayusculas y tildes y conserva la enie, como la clave de una etiqueta. Los signos que
-- distinguen un nombre tecnico siguen siendo parte de la palabra: «c#», «c++» y «node.js» son
-- una palabra cada una, distinta de «c» y de «js».
--
-- Un nombre tecnico escrito en dos partes queda como V92 dice que es: «Java Script» es
-- «javascript». Suelto en «java» y «script», buscar Java lo encontraria. Solo se unen partes
-- separadas por espacios o guiones: «Java, script» son dos cosas. Una grafia tecnica nueva de
-- varias palabras en equivalencia_etiqueta exige agregarla tambien aqui.
--
-- Cambiarla exige una migracion que recalcule las columnas que la usan.
CREATE FUNCTION palabras_de_busqueda(texto TEXT) RETURNS TEXT
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE AS $$
    SELECT ' ' || btrim(
        regexp_replace(
        -- «+» entre dos palabras las separa: «ingles+frances».
        regexp_replace(
        -- «#» y «+» al empezar no son del nombre: «#bodas».
        regexp_replace(
        -- El punto solo cuenta dentro de una palabra: «node.js», no el final de una frase.
        regexp_replace(
        regexp_replace(
        -- «Java Script», «Word Press», «Photo Shop», «Auto CAD» y «Wi-Fi».
        regexp_replace(
        -- «Node JS» y «NodeJS»; «ASP .NET» y «AspNet».
        regexp_replace(
        regexp_replace(
        -- «C ++», y «C++17» separa la version. «C #» y «C Sharp», pero no «vitamina C #salud».
        regexp_replace(
        regexp_replace(
        regexp_replace(
            -- La enie es otra letra: se aparta antes de quitar las marcas.
            replace(translate(lower(normalize(texto, NFKD)), '♯', '#'), 'n' || chr(771), 'ñ'),
            '[\u0300-\u036f]', '', 'g'),
            '(?<![a-z0-9\u00df-\u024f])c\s*\+\+(?![+#])', 'c++ ', 'g'),
            '(?<![a-z0-9\u00df-\u024f])c(#|\s+#(?![a-z0-9\u00df-\u024f])'
                || '|[\s_-]+sharp(?![a-z0-9\u00df-\u024f]))(?![+#])', 'c# ', 'g'),
            '(?<![a-z0-9\u00df-\u024f])node[\s_.-]*js(?![a-z0-9\u00df-\u024f])', 'node.js', 'g'),
            '(?<![a-z0-9\u00df-\u024f])asp[\s_.-]*net(?![a-z0-9\u00df-\u024f])', 'asp.net', 'g'),
            '(?<![a-z0-9\u00df-\u024f])(java(?=[\s_-]+script)|word(?=[\s_-]+press)'
                || '|photo(?=[\s_-]+shop)|auto(?=[\s_-]+cad)|wi(?=[\s_-]+fi))'
                || '[\s_-]+(script|press|shop|cad|fi)(?![a-z0-9\u00df-\u024f])', '\1\2', 'g'),
            '[^a-z0-9\u00df-\u024f+#.]+', ' ', 'g'),
            '(?<![a-z0-9\u00df-\u024f])\.|\.(?![a-z0-9\u00df-\u024f])', ' ', 'g'),
            '(?<![a-z0-9\u00df-\u024f+#])[+#]+(?=[a-z0-9\u00df-\u024f])', '', 'g'),
            '(?<=[a-z0-9\u00df-\u024f])\+(?=[a-z0-9\u00df-\u024f])', ' ', 'g'),
            ' +', ' ', 'g')
    ) || ' '
$$;

ALTER TABLE servicio_publicado
    ADD COLUMN palabras_nombre TEXT
        GENERATED ALWAYS AS (palabras_de_busqueda(nombre)) STORED,
    ADD COLUMN palabras_descripcion TEXT
        GENERATED ALWAYS AS (palabras_de_busqueda(descripcion)) STORED;

ALTER TABLE etiqueta_servicio_publicado
    ADD COLUMN palabras TEXT GENERATED ALWAYS AS (palabras_de_busqueda(texto)) STORED;

-- Lo que se ofrece explorar despues de una etiqueta. Es una sugerencia, no una equivalencia:
-- no agrega servicios a la busqueda. Va en un solo sentido; si vale en los dos, son dos filas.
-- Solo relaciona etiquetas conocidas, asi que nunca nombra lo que escribio un prestador.
CREATE TABLE relacion_etiqueta (
    clave             VARCHAR(120) NOT NULL,
    posicion          SMALLINT     NOT NULL,
    clave_relacionada VARCHAR(120) NOT NULL,

    CONSTRAINT pk_relacion_etiqueta PRIMARY KEY (clave, posicion),
    CONSTRAINT uq_relacion_etiqueta_relacionada UNIQUE (clave, clave_relacionada),
    CONSTRAINT fk_relacion_etiqueta_clave FOREIGN KEY (clave)
        REFERENCES etiqueta_conocida (clave) ON DELETE CASCADE,
    CONSTRAINT fk_relacion_etiqueta_relacionada FOREIGN KEY (clave_relacionada)
        REFERENCES etiqueta_conocida (clave) ON DELETE CASCADE,
    CONSTRAINT ck_relacion_etiqueta_posicion CHECK (posicion BETWEEN 1 AND 5),
    CONSTRAINT ck_relacion_etiqueta_distinta CHECK (clave <> clave_relacionada)
);

COMMENT ON COLUMN servicio_publicado.fecha_publicacion IS
    'Primera vez que quedo ACTIVO. Nula si nunca se publico. No cambia al editar ni reactivar.';
COMMENT ON COLUMN servicio_publicado.palabras_nombre IS
    'Calculada: el nombre como lo compara la busqueda.';
COMMENT ON COLUMN servicio_publicado.palabras_descripcion IS
    'Calculada: la descripcion como la compara la busqueda.';
COMMENT ON COLUMN etiqueta_servicio_publicado.palabras IS
    'Calculada: el texto como lo compara la busqueda.';
COMMENT ON TABLE relacion_etiqueta IS
    'Etiquetas que se sugieren al buscar por otra, elegidas a mano y en un solo sentido.';
