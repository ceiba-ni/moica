-- Catalogo aprobado de 11 categorias y 61 opciones (#114, rango V90-V99).
--
-- Actualiza en el sitio lo que cargo V90: renombrar y mover conserva cada
-- identificador, asi que servicios, guardados y solicitudes siguen apuntando a la
-- misma fila. No toca servicio_publicado ni infiere categorias secundarias.
-- Cualquier fila ajena a V90 se conserva tal como esta.

-- Nombres de V90 que cambian.
UPDATE categoria_servicio SET nombre = 'Construcción y reparaciones' WHERE nombre = 'Hogar y mantenimiento';
UPDATE categoria_servicio SET nombre = 'Tecnología' WHERE nombre = 'Tecnología y servicios digitales';

UPDATE subcategoria_servicio SET nombre = 'Fontanería' WHERE nombre = 'Plomería';
UPDATE subcategoria_servicio SET nombre = 'Maquillaje y estética' WHERE nombre = 'Maquillaje';
UPDATE subcategoria_servicio SET nombre = 'Peluquería y barbería' WHERE nombre = 'Barbería/peluquería';
UPDATE subcategoria_servicio SET nombre = 'Manicura y pedicura' WHERE nombre = 'Uñas';
UPDATE subcategoria_servicio SET nombre = 'Reparación de equipos' WHERE nombre = 'Reparación de computadoras';
UPDATE subcategoria_servicio SET nombre = 'Redes y soporte técnico' WHERE nombre = 'Soporte técnico';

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
ON CONFLICT (nombre) DO UPDATE SET descripcion = EXCLUDED.descripcion;

-- Diseno grafico cambia de categoria sin cambiar de identificador.
UPDATE subcategoria_servicio
SET id_categoria_servicio = (
    SELECT id_categoria_servicio FROM categoria_servicio WHERE nombre = 'Diseño y audiovisual'
)
WHERE nombre = 'Diseño gráfico';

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
