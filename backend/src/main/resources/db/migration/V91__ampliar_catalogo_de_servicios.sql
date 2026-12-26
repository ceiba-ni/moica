-- Catalogo aprobado de 11 categorias y 61 opciones (#114, rango V90-V99).
--
-- Actualiza en el sitio lo que cargo V90: renombrar y mover conserva cada
-- identificador, asi que servicios, guardados y solicitudes siguen apuntando a la
-- misma fila. No toca servicio_publicado ni infiere categorias secundarias.
--
-- Una fila es de V90 solo si coinciden su categoria original y su nombre: V31
-- permite la misma subcategoria en otra categoria y esas no se tocan.
-- Si el destino de un renombre o de un traslado ya esta ocupado, la fila se queda
-- como estaba: no se fusiona, ni se borra, ni se reasigna nada. Quedan las dos
-- opciones visibles hasta que alguien decida con los datos delante.

-- Los pasos sobre subcategorias van antes de renombrar categorias.
UPDATE subcategoria_servicio s
SET nombre = r.nuevo
FROM categoria_servicio c,
    (
        VALUES
            ('Hogar y mantenimiento', 'Plomería', 'Fontanería'),
            ('Belleza y cuidado personal', 'Maquillaje', 'Maquillaje y estética'),
            ('Belleza y cuidado personal', 'Barbería/peluquería', 'Peluquería y barbería'),
            ('Belleza y cuidado personal', 'Uñas', 'Manicura y pedicura'),
            ('Tecnología y servicios digitales', 'Reparación de computadoras', 'Reparación de equipos'),
            ('Tecnología y servicios digitales', 'Soporte técnico', 'Redes y soporte técnico')
    ) AS r(categoria, anterior, nuevo)
WHERE s.id_categoria_servicio = c.id_categoria_servicio
    AND c.nombre = r.categoria
    AND s.nombre = r.anterior
    AND NOT EXISTS (
        SELECT 1 FROM subcategoria_servicio o
        WHERE o.id_categoria_servicio = s.id_categoria_servicio AND o.nombre = r.nuevo
    );

-- Diseno grafico cambia de categoria sin cambiar de identificador.
INSERT INTO categoria_servicio (nombre, descripcion)
VALUES ('Diseño y audiovisual', 'Diseño, fotografía y producción audiovisual.')
ON CONFLICT (nombre) DO NOTHING;

UPDATE subcategoria_servicio s
SET id_categoria_servicio = destino.id_categoria_servicio
FROM categoria_servicio origen, categoria_servicio destino
WHERE s.id_categoria_servicio = origen.id_categoria_servicio
    AND origen.nombre = 'Tecnología y servicios digitales'
    AND s.nombre = 'Diseño gráfico'
    AND destino.nombre = 'Diseño y audiovisual'
    AND NOT EXISTS (
        SELECT 1 FROM subcategoria_servicio o
        WHERE o.id_categoria_servicio = destino.id_categoria_servicio AND o.nombre = s.nombre
    );

UPDATE categoria_servicio c
SET nombre = r.nuevo, descripcion = r.descripcion
FROM (
    VALUES
        ('Hogar y mantenimiento', 'Construcción y reparaciones', 'Obras, oficios e instalaciones.'),
        ('Tecnología y servicios digitales', 'Tecnología', 'Equipos, software, redes y servicios digitales.')
) AS r(anterior, nuevo, descripcion)
WHERE c.nombre = r.anterior
    AND NOT EXISTS (SELECT 1 FROM categoria_servicio o WHERE o.nombre = r.nuevo);

-- Solo se sustituye el texto de demostracion de V90, no uno escrito despues.
UPDATE categoria_servicio
SET descripcion = 'Servicios de belleza y cuidado personal.'
WHERE nombre = 'Belleza y cuidado personal'
    AND descripcion = 'Servicios de belleza y cuidado personal. Taxonomía de demostración, no exhaustiva.';

INSERT INTO categoria_servicio (nombre, descripcion)
VALUES
    ('Hogar y cuidados', 'Asistencia en casa y cuidado de personas.'),
    ('Construcción y reparaciones', 'Obras, oficios e instalaciones.'),
    ('Limpieza y mantenimiento', 'Limpieza, jardines y mantenimiento de espacios.'),
    ('Tecnología', 'Equipos, software, redes y servicios digitales.'),
    ('Belleza y cuidado personal', 'Servicios de belleza y cuidado personal.'),
    ('Moda y confección', 'Confección y arreglo de prendas y accesorios.'),
    ('Automotriz', 'Mantenimiento y reparación de vehículos.'),
    ('Educación', 'Clases, tutorías y formación.'),
    ('Diseño y audiovisual', 'Diseño, fotografía y producción audiovisual.'),
    ('Eventos', 'Organización y servicios para eventos.'),
    ('Mascotas', 'Cuidado, higiene y adiestramiento de mascotas.')
ON CONFLICT (nombre) DO NOTHING;

INSERT INTO subcategoria_servicio (id_categoria_servicio, nombre)
SELECT c.id_categoria_servicio, s.nombre
FROM categoria_servicio c
JOIN (
    VALUES
        ('Hogar y cuidados', 'Asistencia doméstica'),
        ('Hogar y cuidados', 'Lavado y planchado'),
        ('Hogar y cuidados', 'Cuido de niños'),
        ('Hogar y cuidados', 'Cuido de adultos mayores'),
        ('Hogar y cuidados', 'Organización del hogar'),
        ('Hogar y cuidados', 'Asistencia personal'),
        ('Hogar y cuidados', 'Otros'),
        ('Construcción y reparaciones', 'Construcción y remodelación'),
        ('Construcción y reparaciones', 'Albañilería'),
        ('Construcción y reparaciones', 'Electricidad'),
        ('Construcción y reparaciones', 'Fontanería'),
        ('Construcción y reparaciones', 'Carpintería'),
        ('Construcción y reparaciones', 'Herrería y soldadura'),
        ('Construcción y reparaciones', 'Pintura y acabados'),
        ('Construcción y reparaciones', 'Instalación de equipos'),
        ('Construcción y reparaciones', 'Otros'),
        ('Limpieza y mantenimiento', 'Limpieza residencial'),
        ('Limpieza y mantenimiento', 'Limpieza comercial e industrial'),
        ('Limpieza y mantenimiento', 'Limpieza de muebles y tapicería'),
        ('Limpieza y mantenimiento', 'Jardinería'),
        ('Limpieza y mantenimiento', 'Control de plagas'),
        ('Limpieza y mantenimiento', 'Mantenimiento de piscinas'),
        ('Limpieza y mantenimiento', 'Otros'),
        ('Tecnología', 'Reparación de equipos'),
        ('Tecnología', 'Desarrollo de software'),
        ('Tecnología', 'Redes y soporte técnico'),
        ('Tecnología', 'Servicios digitales'),
        ('Tecnología', 'Otros'),
        ('Belleza y cuidado personal', 'Peluquería y barbería'),
        ('Belleza y cuidado personal', 'Maquillaje y estética'),
        ('Belleza y cuidado personal', 'Manicura y pedicura'),
        ('Belleza y cuidado personal', 'Otros'),
        ('Moda y confección', 'Confección de prendas'),
        ('Moda y confección', 'Arreglos de ropa'),
        ('Moda y confección', 'Calzado y accesorios'),
        ('Moda y confección', 'Otros'),
        ('Automotriz', 'Mecánica'),
        ('Automotriz', 'Electricidad automotriz'),
        ('Automotriz', 'Carrocería y pintura'),
        ('Automotriz', 'Lavado y estética vehicular'),
        ('Automotriz', 'Otros'),
        ('Educación', 'Tutorías académicas'),
        ('Educación', 'Idiomas'),
        ('Educación', 'Formación técnica y profesional'),
        ('Educación', 'Arte, música y deportes'),
        ('Educación', 'Otros'),
        ('Diseño y audiovisual', 'Diseño gráfico'),
        ('Diseño y audiovisual', 'Fotografía'),
        ('Diseño y audiovisual', 'Producción audiovisual'),
        ('Diseño y audiovisual', 'Diseño de espacios'),
        ('Diseño y audiovisual', 'Otros'),
        ('Eventos', 'Organización y decoración'),
        ('Eventos', 'Catering'),
        ('Eventos', 'Música y entretenimiento'),
        ('Eventos', 'Alquiler y montaje de equipos'),
        ('Eventos', 'Personal para eventos'),
        ('Eventos', 'Otros'),
        ('Mascotas', 'Cuido y paseos'),
        ('Mascotas', 'Higiene y estética'),
        ('Mascotas', 'Adiestramiento'),
        ('Mascotas', 'Otros')
) AS s(nombre_categoria, nombre)
    ON c.nombre = s.nombre_categoria
ON CONFLICT (id_categoria_servicio, nombre) DO NOTHING;
