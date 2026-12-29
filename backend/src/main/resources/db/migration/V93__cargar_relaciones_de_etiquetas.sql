-- Etiquetas relacionadas elegidas a mano (#118, decisiones 100 D y 100.1 A, rango V90-V99).
--
-- «clave» es la etiqueta que se busca y «clave_relacionada» la que se ofrece despues, en ese
-- orden. Una fila entra si quien contrata lo primero suele necesitar lo segundo para la misma
-- ocasion, equipo, vehiculo, materia o mascota. No se completan cupos: la mayoria de las
-- etiquetas no tiene ninguna. No sale de estadisticas (eso es #169).

INSERT INTO relacion_etiqueta (clave, posicion, clave_relacionada)
VALUES
    -- La misma celebracion. «Vestidos de novia» lleva a «Bodas»; un quinceaños no.
    ('bodas', 1, 'vestidos de novia'),
    ('bodas', 2, 'maquillaje social'),
    ('vestidos de novia', 1, 'bodas'),
    ('vestidos de novia', 2, 'maquillaje social'),
    ('quinceaños', 1, 'maquillaje social'),
    ('graduaciones', 1, 'maquillaje social'),
    ('maquillaje social', 1, 'bodas'),
    ('maquillaje social', 2, 'quinceaños'),
    ('maquillaje social', 3, 'graduaciones'),
    ('baby shower', 1, 'bautizos'),
    ('bautizos', 1, 'baby shower'),
    -- Marcas alternativas del mismo tipo de equipo o vehiculo.
    ('lenovo', 1, 'hp'),
    ('hp', 1, 'lenovo'),
    ('hp', 2, 'impresoras'),
    ('impresoras', 1, 'hp'),
    ('samsung', 1, 'iphone'),
    ('iphone', 1, 'samsung'),
    ('toyota', 1, 'hyundai'),
    ('toyota', 2, 'frenos'),
    ('toyota', 3, 'cambio de aceite'),
    ('hyundai', 1, 'toyota'),
    ('hyundai', 2, 'frenos'),
    ('hyundai', 3, 'cambio de aceite'),
    -- Mantenimiento que se hace en la misma visita al taller.
    ('frenos', 1, 'cambio de aceite'),
    ('cambio de aceite', 1, 'frenos'),
    -- El mismo tipo de limpieza.
    ('limpieza profunda', 1, 'alfombras'),
    ('limpieza profunda', 2, 'colchones'),
    ('alfombras', 1, 'colchones'),
    ('colchones', 1, 'alfombras'),
    -- Sitios web.
    ('wordpress', 1, 'javascript'),
    ('javascript', 1, 'node.js'),
    ('node.js', 1, 'javascript'),
    -- Las materias que se preparan juntas.
    ('matematicas', 1, 'fisica'),
    ('matematicas', 2, 'examen de admision'),
    ('fisica', 1, 'matematicas'),
    ('examen de admision', 1, 'matematicas'),
    -- Identidad de un negocio.
    ('logotipos', 1, 'rotulos'),
    ('logotipos', 2, 'redes sociales'),
    ('rotulos', 1, 'logotipos'),
    ('uniformes', 1, 'bordado'),
    ('bordado', 1, 'uniformes'),
    -- Cuidado de la misma mascota.
    ('perros', 1, 'baño y corte'),
    ('perros', 2, 'paseos'),
    ('perros', 3, 'obediencia'),
    ('gatos', 1, 'baño y corte'),
    ('cachorros', 1, 'obediencia'),
    ('cachorros', 2, 'perros'),
    ('obediencia', 1, 'cachorros');
