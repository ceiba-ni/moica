-- Guardados privados de cada cuenta (#119). Dos listas independientes; la clave compuesta impide
-- duplicados. Son preferencias sin valor de evidencia: desaparecen con la cuenta o lo guardado.
CREATE TABLE servicio_guardado (
    id_usuario            BIGINT      NOT NULL,
    id_servicio_publicado BIGINT      NOT NULL,
    fecha_creacion        TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_servicio_guardado PRIMARY KEY (id_usuario, id_servicio_publicado),
    CONSTRAINT fk_servicio_guardado_usuario FOREIGN KEY (id_usuario)
        REFERENCES usuario (id_usuario) ON DELETE CASCADE,
    CONSTRAINT fk_servicio_guardado_servicio FOREIGN KEY (id_servicio_publicado)
        REFERENCES servicio_publicado (id_servicio_publicado) ON DELETE CASCADE
);

CREATE TABLE prestador_guardado (
    id_usuario     BIGINT      NOT NULL,
    id_prestador   BIGINT      NOT NULL,
    fecha_creacion TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_prestador_guardado PRIMARY KEY (id_usuario, id_prestador),
    CONSTRAINT fk_prestador_guardado_usuario FOREIGN KEY (id_usuario)
        REFERENCES usuario (id_usuario) ON DELETE CASCADE,
    CONSTRAINT fk_prestador_guardado_prestador FOREIGN KEY (id_prestador)
        REFERENCES perfil_prestador (id_prestador) ON DELETE CASCADE
);
