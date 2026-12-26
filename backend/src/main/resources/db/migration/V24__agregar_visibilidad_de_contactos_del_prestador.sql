-- Preferencia unica del perfil para sus medios externos (#144, rango V20-V29).
--
-- Los perfiles existentes conservan la privacidad que tenian: nadie eligio
-- publicar sus contactos, asi que todos quedan en TRAS_CONTRATAR.

ALTER TABLE perfil_prestador
    ADD COLUMN visibilidad_contactos VARCHAR(30) NOT NULL DEFAULT 'TRAS_CONTRATAR',
    ADD CONSTRAINT ck_perfil_prestador_visibilidad_contactos CHECK (
        visibilidad_contactos IN ('TRAS_CONTRATAR', 'SIEMPRE')
    );

COMMENT ON COLUMN perfil_prestador.visibilidad_contactos IS
    'SIEMPRE publica los medios externos mientras el perfil sea visible; TRAS_CONTRATAR los reserva al cliente que contrato.';

COMMENT ON TABLE medio_contacto_prestador IS
    'Dato de contacto externo del prestador; lo ve el cliente que contrato y, si el perfil lo elige, cualquiera que vea el perfil publico.';
