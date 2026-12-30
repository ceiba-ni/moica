-- Privacidad de cada comentario y reporte de los que se publican (rango V50-V59).
--
-- Toda calificacion anterior queda PRIVADA: se escribio cuando Moica prometia no
-- publicar comentarios, y solo su autor puede cambiar eso. Ningun texto se toca.
--
-- El valor por omision tambien cubre al codigo anterior, que inserta sin nombrar
-- estas columnas: lo que no declara una eleccion es privado.

ALTER TABLE calificacion_usuario
    ADD COLUMN visibilidad          VARCHAR(30) NOT NULL DEFAULT 'PRIVADO',
    -- Sube con cada cambio. Un «publicar» que llega tarde se reconoce porque trae
    -- una revision vieja, y no deshace un «volver a privado» posterior.
    ADD COLUMN revision_visibilidad INTEGER     NOT NULL DEFAULT 0,
    -- Cuando eligio el autor. Nula si nunca lo hizo.
    ADD COLUMN fecha_visibilidad    TIMESTAMPTZ,
    -- Lo unico que identifica un comentario fuera. Es aleatoria a proposito: el
    -- consecutivo permitiria emparejar un anonimo con otras filas de su solicitud.
    ADD COLUMN referencia_publica   UUID        NOT NULL DEFAULT gen_random_uuid(),
    -- El caso cuya decision retiro el comentario. Nulo mientras no este retirado.
    ADD COLUMN id_caso_retiro       BIGINT,
    ADD CONSTRAINT uq_calificacion_usuario_referencia_publica UNIQUE (referencia_publica),
    ADD CONSTRAINT fk_calificacion_usuario_caso_retiro FOREIGN KEY (id_caso_retiro)
        REFERENCES caso_moderacion (id_caso_moderacion) ON DELETE RESTRICT,
    ADD CONSTRAINT ck_calificacion_usuario_visibilidad CHECK (
        visibilidad IN ('PRIVADO', 'PUBLICO_ANONIMO', 'PUBLICO_CON_NOMBRE')
    ),
    ADD CONSTRAINT ck_calificacion_usuario_revision_visibilidad CHECK (
        revision_visibilidad >= 0
    ),
    -- Publicar exige una eleccion registrada, algo que publicar y que la persona
    -- calificada sea el prestador: la reputacion como cliente no es publica.
    ADD CONSTRAINT ck_calificacion_usuario_publicacion CHECK (
        visibilidad = 'PRIVADO'
        OR (fecha_visibilidad IS NOT NULL
            AND comentario IS NOT NULL
            AND rol_calificado = 'PRESTADOR')
    );

-- Un caso nace de la solicitud o de un comentario publicado. El del comentario
-- conserva la solicitud de origen, que es la que explica la calificacion.
ALTER TABLE caso_moderacion
    ADD COLUMN id_calificacion_usuario BIGINT,
    ADD CONSTRAINT fk_caso_moderacion_calificacion FOREIGN KEY (id_calificacion_usuario)
        REFERENCES calificacion_usuario (id_calificacion_usuario) ON DELETE RESTRICT,
    DROP CONSTRAINT uq_caso_moderacion_solicitud_reportante;

-- La unicidad anterior sigue valiendo para los reportes de solicitud; los de
-- comentario tienen la suya. Asi reportar un comentario no le quita a nadie el
-- reporte de su propia solicitud, ni al reves.
CREATE UNIQUE INDEX uq_caso_moderacion_solicitud_reportante
    ON caso_moderacion (id_solicitud_servicio, id_reportante)
    WHERE id_calificacion_usuario IS NULL;
CREATE UNIQUE INDEX uq_caso_moderacion_calificacion_reportante
    ON caso_moderacion (id_calificacion_usuario, id_reportante)
    WHERE id_calificacion_usuario IS NOT NULL;

ALTER TABLE historial_caso
    DROP CONSTRAINT ck_historial_caso_tipo_evento,
    ADD CONSTRAINT ck_historial_caso_tipo_evento CHECK (
        tipo_evento IN (
            'CASO_ABIERTO', 'RESPONSABLE_ASIGNADO', 'ESTADO_CASO_CAMBIADO',
            'RESOLUCION_REGISTRADA', 'MEDIDA_APLICADA', 'MEDIDA_REVOCADA',
            'MEDIDA_EXPIRADA', 'ESTADO_CUENTA_CAMBIADO', 'APELACION_PRESENTADA',
            'APELACION_ACEPTADA', 'APELACION_RECHAZADA', 'CASO_REABIERTO',
            'COMENTARIO_RETIRADO', 'COMENTARIO_RESTAURADO')
    );
