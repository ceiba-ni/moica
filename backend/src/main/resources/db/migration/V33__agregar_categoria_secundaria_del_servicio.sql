-- Categoria secundaria opcional de un servicio publicado (#114, rango V30-V39).
--
-- La principal no se guarda aparte: es la categoria de la subcategoria elegida.
-- La secundaria no lleva subcategoria. Que sea distinta de la principal lo valida
-- la aplicacion, porque un CHECK no puede consultar otra tabla.
--
-- Solo agrega la columna: ninguna fila existente se reescribe y ninguna recibe
-- una secundaria inferida.

ALTER TABLE servicio_publicado
    ADD COLUMN id_categoria_secundaria SMALLINT,
    ADD CONSTRAINT fk_servicio_publicado_categoria_secundaria
        FOREIGN KEY (id_categoria_secundaria)
        REFERENCES categoria_servicio (id_categoria_servicio) ON DELETE RESTRICT;

CREATE INDEX ix_servicio_publicado_id_categoria_secundaria
    ON servicio_publicado (id_categoria_secundaria);

COMMENT ON COLUMN servicio_publicado.id_categoria_secundaria IS
    'Segunda categoria opcional, distinta de la principal y sin subcategoria.';
