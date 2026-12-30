# Migraciones de Flyway

Este directorio contiene las migraciones versionadas del esquema de PostgreSQL.
Las tablas del diccionario de datos llegan con el incremento que las necesita;
P2 abre el rango de identidad con `V10__crear_usuario_y_sesion.sql`, P3 lo
completa con `V11__crear_administrador_y_segundo_factor.sql`, P4 abre el rango
de territorio, perfiles y portafolio con `V20`–`V23` y P4V abre el de
verificación documental con `V30`. P5 abre servicios y catálogos de oficio con
`V31`, que `V32` amplía con la modalidad del precio, y carga la taxonomía de demostración con `V90`. P6 abre el ciclo de
solicitudes con `V40`, P7 suma sus mensajes con `V41` y P8 añade las calificaciones
en `V42`. La cancelación por revocación básica se identifica desde `V43`. La
negociación llega con `V24`, `V44`, `V45` y `V46`, y los cambios posteriores a contratar
con `V47` y `V48`. P9 abre el de moderación con
`V50` y `V51`, P10B añade `V52` y la privacidad de los comentarios llega con `V53` (#120). Los guardados por cuenta abren su rango con
`V60`. El catálogo aprobado y la categoría secundaria llegan con `V33` y `V91` (#114), y las etiquetas con `V34` y `V92` (#115). La búsqueda por relevancia usa `V35` y `V93` (#118).

## Reglas

- Un archivo por migración, con el nombre `V<numero>__<descripcion>.sql`
  (dos guiones bajos), en minúsculas y con palabras separadas por guion bajo.
  Ejemplo: `V10__crear_usuario_y_sesion.sql`.
- Flyway aplica migraciones fuera de orden (`spring.flyway.out-of-order=true`)
  porque los rangos reservados pueden insertar una versión intermedia —como
  `V40`— después de que `V90` ya esté aplicada en un entorno existente.
- Una migración aplicada **nunca se edita**. Si algo debe cambiar, se agrega una
  migración nueva. Flyway guarda el checksum de cada archivo aplicado y falla si
  detecta que uno cambió.
- La migración viaja en el **mismo Pull Request** que el código que depende de
  ella.
- Los dominios controlados se modelan como `VARCHAR` con restricción `CHECK`.
  Prohibido crear tipos enum nativos de PostgreSQL.
- Identificadores en `BIGINT` para las entidades transaccionales y fechas en
  `TIMESTAMPTZ`, según `Docs/Core/prompt.md`, salvo las fechas de calendario sin
  hora, que van en `DATE`: `trabajo_portafolio.fecha_realizacion` y
  `solicitud_servicio.fecha_preferida`. Los catálogos usan el tipo que fija
  el diccionario de datos, que tiene mayor precedencia: `SMALLINT` en
  `departamento`, `categoria_servicio` y `medida_administrativa`, e `INTEGER` en
  `municipio` y `subcategoria_servicio`.
- La estructura debe corresponder con `Docs/Dev/Moica - Diccionario de Datos.xlsx`
  y `Docs/Dev/DiagramaLogico.mmd`, que son las fuentes de verdad del modelo.

## Rangos reservados

Los rangos evitan que dos ramas elijan el mismo número de versión.

| Rango | Contenido |
|---|---|
| `V1`–`V9` | Extensiones, dominios y base común (sin uso: cada extensión la crea la migración que la necesita, `btree_gist` en `V51` y `pg_trgm` en `V34`) |
| `V10`–`V19` | Identidad, autenticación y sesiones |
| `V20`–`V29` | Territorio, perfiles y portafolio |
| `V30`–`V39` | Verificación de prestadores, archivos privados, servicios y catálogos |
| `V40`–`V49` | Solicitudes, mensajes y calificaciones |
| `V50`–`V59` | Moderación, medidas e historial SCD2 |
| `V60`–`V69` | Guardados y preferencias de la cuenta |
| `V90`–`V99` | Catálogos y datos de demostración aprobados |

No se crea una migración vacía para ocupar un número, ni se ocupa por
adelantado un rango que todavía no hace falta.

## Migraciones aplicadas

| Migración | Incremento | Contenido |
|---|---|---|
| `V10__crear_usuario_y_sesion.sql` | P2 | Tablas `usuario` y `sesion` con sus claves, dominios y restricciones |
| `V11__crear_administrador_y_segundo_factor.sql` | P3 | Tablas `administrador` y `segundo_factor_usuario`, especializaciones 0..1 de `usuario`, y el índice `ix_sesion_id_usuario` |
| `V20__crear_departamento_y_municipio.sql` | P4 | Catálogos `departamento` y `municipio` con su unicidad por departamento |
| `V21__crear_perfil_prestador_y_contactos.sql` | P4 | Tablas `perfil_prestador` (especialización 0..1 de `usuario`) y `medio_contacto_prestador`, con sus dominios e índice por prestador |
| `V22__crear_trabajos_de_portafolio.sql` | P4 | Tablas `trabajo_portafolio` e `imagen_trabajo_portafolio` con sus índices por prestador y por trabajo |
| `V23__cargar_managua_y_sus_municipios.sql` | P4 | Departamento de Managua habilitado y sus nueve municipios |
| `V24__agregar_visibilidad_de_contactos_del_prestador.sql` | #144 | `perfil_prestador.visibilidad_contactos`, dominio `TRAS_CONTRATAR`/`SIEMPRE`. Todos los perfiles existentes quedan en `TRAS_CONTRATAR` |
| `V30__crear_solicitudes_y_documentos_de_verificacion.sql` | P4V | Tablas `solicitud_verificacion_prestador` y `documento_verificacion_prestador`, el índice parcial `uq_solicitud_verificacion_abierta` y los índices por prestador, por estado y por solicitud |
| `V31__crear_categorias_y_servicios_publicados.sql` | P5 | Tablas `categoria_servicio`, `subcategoria_servicio`, `servicio_publicado` e `imagen_servicio_publicado`, con dominio `ACTIVO`/`INACTIVO`, precio opcional `numeric(12,2)` y los índices de propiedad, listado y filtros públicos |
| `V32__distinguir_modalidad_unidad_y_moneda_del_precio.sql` | #116 | Agrega a `servicio_publicado` `moneda` (`NIO`), `modalidad_precio` (`FIJO`/`DESDE`), `unidad_precio`, `unidad_personalizada` y `precio_negociable`, con sus `CHECK` y la coherencia entre ellos. No reescribe filas: sin modalidad, un importe nulo sigue siendo «A convenir» y uno presente sigue siendo una referencia. Ver «Volver atrás de `V32`» |
| `V33__agregar_categoria_secundaria_del_servicio.sql` | #114 | `servicio_publicado.id_categoria_secundaria` opcional, con FK `RESTRICT` e índice. No reescribe filas |
| `V34__crear_etiquetas_de_servicio.sql` | #115 | Tablas `etiqueta_servicio_publicado` —hasta cinco por servicio, con posición y clave únicas y FK `CASCADE`—, `etiqueta_conocida` y `equivalencia_etiqueta`, con sus índices de búsqueda, y la extensión `pg_trgm` para el de trigramas, que es opcional. Ver «Índice de trigramas de `V34`». No toca ninguna fila existente |
| `V35__preparar_la_busqueda_por_relevancia.sql` | #118 | `servicio_publicado.fecha_publicacion`, que `tr_servicio_publicado_fecha_de_publicacion` fija la primera vez que queda `ACTIVO`; las filas anteriores toman `fecha_creacion`, porque no se registró cuándo se publicaron. Función `palabras_de_busqueda` y las columnas calculadas que la usan: `palabras_nombre`, `palabras_descripcion` y `etiqueta_servicio_publicado.palabras`. Tabla `relacion_etiqueta`. Agregar las columnas calculadas reescribe las dos tablas y las bloquea mientras dura |
| `V40__crear_solicitudes_e_historial_de_estados.sql` | P6 | Tablas `solicitud_servicio` y `cambio_estado_solicitud`, dominio `PENDIENTE`/`ACEPTADA`/`RECHAZADA`/`CANCELADA`/`COMPLETADA`, transición inicial con `estado_anterior` nulo e índices de bandeja, propiedad, estado e historial |
| `V41__crear_mensajes_de_solicitud.sql` | P7 | Tabla `mensaje_solicitud`, con FK `RESTRICT` hacia `solicitud_servicio` y `usuario`, la restricción `ck_mensaje_solicitud_contenido` que rechaza un mensaje en blanco y el índice `ix_mensaje_solicitud_id_solicitud` para leer el hilo en orden estable. Sin tabla `conversacion` |
| `V42__crear_calificaciones_de_usuario.sql` | P8 | Tabla `calificacion_usuario`, con FK `RESTRICT` hacia `solicitud_servicio` y dos veces hacia `usuario`, las restricciones `uq_calificacion_usuario_solicitud_calificador` y `uq_calificacion_usuario_solicitud_calificado` —una calificación emitida y una recibida por participante y solicitud—, `ck_calificacion_usuario_participantes`, `ck_calificacion_usuario_puntuacion` (1 a 5), el dominio `CLIENTE`/`PRESTADOR` y el índice `ix_calificacion_usuario_calificado_rol` que resuelve la reputación por persona y rol. Sin tabla `reputacion` |
| `V43__identificar_cancelaciones_por_revocacion_basica.sql` | #81 | `cambio_estado_solicitud.por_revocacion_basica` distingue las cancelaciones automáticas. Por defecto es falso para preservar el historial. Si es verdadero, exige el paso de pendiente a cancelada con motivo. |
| `V44__conservar_el_precio_visto_en_cada_solicitud.sql` | #144 | Agrega a `solicitud_servicio` el precio que vio el cliente (`precio_visto`, `moneda_vista`, `modalidad_vista`, `unidad_vista`, `unidad_personalizada_vista`, `negociable_visto`), con la misma coherencia que `V32`. Las solicitudes anteriores quedan con `moneda_vista` nula: precio no registrado |
| `V45__crear_ofertas_peticiones_de_contacto_y_acuerdos.sql` | #144 | Tablas `oferta_solicitud` (una por solicitud, con revisión), `peticion_contacto` (índice único parcial `uq_peticion_contacto_abierta`) y `acuerdo_servicio` (único por solicitud y número, autor y aceptante distintos, inmutable por `tr_acuerdo_servicio_inmutable`). No crea filas para solicitudes anteriores |
| `V46__recordar_la_ultima_oferta_de_cada_parte.sql` | #144 | Agrega a `oferta_solicitud` `revision_de_la_otra_parte`: la última revisión de quien no es el autor vigente. Tras rechazar una conversación, solo una oferta posterior de quien rechazó permite volver a pedirla, y un cambio propio no debe taparla. Las ofertas que ya existan quedan en 0, sin inventar permisos |
| `V47__guardar_motivo_nombres_y_constancias_de_los_acuerdos.sql` | #145, #164 | Agrega a `acuerdo_servicio` `motivo`, `nombre_cliente` y `nombre_prestador`. Los acuerdos que ya existan quedan sin nombres: no se sabe cómo se llamaban al aceptar. Crea `constancia_emitida`, inmutable, con el código único y aleatorio de cada constancia entregada, su fecha y el estado impreso. No crea filas |
| `V48__crear_ajustes_de_acuerdo.sql` | #145 | Tabla `ajuste_acuerdo`, una fila por solicitud con la última propuesta de cambio, su motivo y las condiciones completas que quedarían. Referencia al acuerdo que cambiaría. No crea filas |
| `V50__crear_casos_medidas_e_historial_scd2.sql` | P9 | Tablas `medida_administrativa`, `caso_moderacion` e `historial_caso`, todas con FK `RESTRICT`. El catálogo de medidas se crea vacío porque las otras dos lo referencian; gestionarlo y aplicarlo es P10B. Incluye `uq_caso_moderacion_solicitud_reportante` —un caso por participante y solicitud, y la que arbitra dos reportes simultáneos—, `ck_caso_moderacion_participantes`, `ck_caso_moderacion_cierre` —resultado, resolución y fecha van juntos—, `ck_caso_moderacion_fecha_fin_medida`, los dominios `EstadoCasoModeracion`, `ResultadoCasoModeracion`, `TipoActorHistorial`, `TipoEventoHistorial` y `EstadoCuenta` como `CHECK`, `uq_historial_caso_version`, `ck_historial_caso_numero_version`, `ck_historial_caso_vigencia`, `ck_historial_caso_actor`, `ck_historial_caso_detalle_cambio` y el índice único parcial `uq_historial_caso_version_actual` |
| `V51__proteger_vigencias_scd2_con_exclusion_temporal.sql` | P9 | Extensión `btree_gist` idempotente y la restricción `ex_historial_caso_vigencia`, un `EXCLUDE USING GIST` sobre `id_caso_moderacion` y el intervalo semiabierto `[fecha_inicio_vigencia, fecha_fin_vigencia)`: dos versiones del mismo caso no pueden superponerse, y dos consecutivas sí pueden compartir el instante de transición |
| `V52__exigir_una_sola_medida_vigente_por_cuenta.sql` | P10B | Índice único parcial `uq_caso_moderacion_medida_vigente_por_cuenta` sobre `caso_moderacion (id_reportado)` donde `id_medida_administrativa_actual` no es nulo: una sola medida vigente por cuenta (D-MOD-03). Sin tablas ni columnas nuevas |
| `V53__privacidad_y_reporte_de_comentarios.sql` | #120 | En `calificacion_usuario`: `visibilidad` —`PRIVADO` por omisión, también para todo lo anterior—, `revision_visibilidad`, `fecha_visibilidad`, `referencia_publica` aleatoria e `id_caso_retiro`; `ck_calificacion_usuario_publicacion` impide publicar sin elección registrada, sin texto o cuando la persona calificada es el cliente. En `caso_moderacion`: `id_calificacion_usuario`, y la unicidad por reportante pasa a dos índices parciales, uno por solicitud y otro por comentario. En `historial_caso`: los eventos `COMENTARIO_RETIRADO` y `COMENTARIO_RESTAURADO`. No toca ninguna puntuación ni comentario |
| `V60__crear_guardados_por_cuenta.sql` | #119 | Tablas `servicio_guardado` y `prestador_guardado`, con clave primaria compuesta por cuenta y elemento —sin duplicados— y FK `CASCADE`: son preferencias sin valor de evidencia |
| `V90__cargar_taxonomia_de_demostracion.sql` | P5 | Tres categorías de demostración —hogar, belleza y tecnología— con tres subcategorías cada una. No es una taxonomía exhaustiva |
| `V91__ampliar_catalogo_de_servicios.sql` | #114 | Renombra y mueve lo que cargó `V90`, identificado por categoría original y nombre, sin cambiar identificadores; si el destino está ocupado, deja la fila como estaba. Completa 11 categorías con 61 subcategorías |
| `V92__cargar_etiquetas_conocidas.sql` | #115 | 72 etiquetas iniciales, seis nombres conocidos que solo se sugieren por uso y sus equivalencias. No etiqueta ningún servicio |
| `V93__cargar_relaciones_de_etiquetas.sql` | #118 | 48 relaciones en un solo sentido entre etiquetas de `V92`, elegidas a mano. No cambia ningún servicio |

## Índice de trigramas de `V34`

`pg_trgm` viene con PostgreSQL y es una extensión de confianza desde la versión 13: la
instala un superusuario o cualquier rol con `CREATE` sobre la base, sin más privilegios. Es
lo mismo que ya exige `btree_gist` en `V51`.

El índice solo acelera las sugerencias. Si no se puede crear, `V34` deja las tablas
completas y escribe en el registro «Sugerencias de etiquetas sin indice de trigramas» con
la causa; la consulta responde lo mismo leyendo la tabla entera. `V51` sí se detiene,
porque su restricción es obligatoria. Para agregarlo después, cuando la extensión esté
disponible:

```sql
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX IF NOT EXISTS ix_etiqueta_servicio_publicado_clave_trgm
    ON etiqueta_servicio_publicado USING GIN (clave gin_trgm_ops);
```

## Volver atrás de `V53`

<a id="vuelta-atras-v53"></a>

Como con `V32`, el código anterior no arranca mientras figure en el historial. Retirarla
**borra lo que cada autor eligió y los casos nacidos de un comentario**, que solo se
recuperan del respaldo; las calificaciones quedan iguales y todo vuelve a ser privado. Los
casos se retiran porque el código anterior los mostraría como reportes de la solicitud, y
con eso le diría a quien reportó un anónimo quién lo escribió.

Si uno de esos casos sostenía una **medida vigente**, se va con él y la cuenta vuelve a
`ACTIVA`: sin expediente nadie podría levantarla y el barrido que las vence tampoco la
encontraría. Las medidas de otros casos no se tocan. Antes de ejecutarlo hay que apuntar
esas cuentas y decidir a mano si se las vuelve a sancionar. Aplicar `V53` otra vez deja
todo privado, sin recuperar elecciones ni casos.

En producción no se ejecuta: se corrige con una migración nueva. Si lo urgente es dejar de
mostrar comentarios, basta con que todos vuelvan a privado, sin tocar el esquema. En un
entorno de prueba, con los mismos pasos previos que `V32`:

```sql
BEGIN;
UPDATE usuario SET estado_cuenta = 'ACTIVA', fecha_fin_estado_cuenta = NULL
WHERE id_usuario IN (
    SELECT id_reportado FROM caso_moderacion
    WHERE id_calificacion_usuario IS NOT NULL
      AND id_medida_administrativa_actual IS NOT NULL);
ALTER TABLE calificacion_usuario
    DROP COLUMN visibilidad,
    DROP COLUMN revision_visibilidad,
    DROP COLUMN fecha_visibilidad,
    DROP COLUMN referencia_publica,
    DROP COLUMN id_caso_retiro;
DELETE FROM historial_caso WHERE id_caso_moderacion IN (
    SELECT id_caso_moderacion FROM caso_moderacion WHERE id_calificacion_usuario IS NOT NULL);
DELETE FROM caso_moderacion WHERE id_calificacion_usuario IS NOT NULL;
ALTER TABLE caso_moderacion
    DROP COLUMN id_calificacion_usuario,
    ADD CONSTRAINT uq_caso_moderacion_solicitud_reportante
        UNIQUE (id_solicitud_servicio, id_reportante);
ALTER TABLE historial_caso
    DROP CONSTRAINT ck_historial_caso_tipo_evento,
    ADD CONSTRAINT ck_historial_caso_tipo_evento CHECK (
        tipo_evento IN (
            'CASO_ABIERTO', 'RESPONSABLE_ASIGNADO', 'ESTADO_CASO_CAMBIADO',
            'RESOLUCION_REGISTRADA', 'MEDIDA_APLICADA', 'MEDIDA_REVOCADA',
            'MEDIDA_EXPIRADA', 'ESTADO_CUENTA_CAMBIADO', 'APELACION_PRESENTADA',
            'APELACION_ACEPTADA', 'APELACION_RECHAZADA', 'CASO_REABIERTO')
    );
DELETE FROM flyway_schema_history WHERE version = '53';
COMMIT;
```

## Cambiar las relaciones entre etiquetas

`V93` es la lista completa y se lee como una tabla: «clave» es la etiqueta que se busca y
«clave_relacionada», la que se ofrece después. Para que valga en los dos sentidos hacen falta
dos filas. Una pareja entra si quien contrata lo primero suele necesitar lo segundo para la
misma ocasión, equipo, vehículo, materia o mascota. Los cambios van en una migración nueva,
revisada como cualquier otra. Una etiqueta que no esté en `etiqueta_conocida` se rechaza.

## Volver atrás de `V35` y `V93`

No cambian lo que escribió nadie, pero el código anterior no arranca mientras figuren en el
historial. Retirarlas pierde la fecha de la primera publicación de lo publicado desde entonces;
las palabras se vuelven a calcular. En producción se corrige con una migración nueva. En un
entorno de prueba, con los mismos pasos previos que `V32` y **antes** de retirar `V34`:

```sql
BEGIN;
DROP TABLE relacion_etiqueta;
DROP TRIGGER tr_servicio_publicado_fecha_de_publicacion ON servicio_publicado;
DROP FUNCTION fijar_fecha_de_publicacion();
ALTER TABLE servicio_publicado
    DROP COLUMN fecha_publicacion,
    DROP COLUMN palabras_nombre,
    DROP COLUMN palabras_descripcion;
ALTER TABLE etiqueta_servicio_publicado DROP COLUMN palabras;
DROP FUNCTION palabras_de_busqueda(TEXT);
DELETE FROM flyway_schema_history WHERE version IN ('35', '93');
COMMIT;
```

## Volver atrás de `V34` y `V92`

Solo agregan tablas y su contenido. Como con `V32`, el código anterior no arranca mientras
figuren en el historial, y retirarlas borra las etiquetas escritas por los prestadores, que
solo se recuperan del respaldo; los servicios quedan iguales. En producción se corrige con
una migración nueva. En un entorno de prueba, con los mismos pasos previos que `V32`:

```sql
BEGIN;
DROP TABLE etiqueta_servicio_publicado, equivalencia_etiqueta, etiqueta_conocida;
DELETE FROM flyway_schema_history WHERE version IN ('34', '92');
COMMIT;
```

La extensión `pg_trgm` se queda: no guarda datos y podría haber estado antes o usarla otro
objeto.

## Volver atrás de `V33` y `V91`

Como con `V32`, el código anterior no arranca sobre una base que ya las aplicó. En un
entorno de prueba se restaura el respaldo previo; en producción se corrige con una
migración nueva. `V91` no modifica `servicio_publicado`.

## Volver atrás de `V32`

`V32` solo agrega columnas: ninguna fila se reescribe. Aun así, una versión anterior de
la aplicación **no arranca** sobre una base que ya la aplicó. Flyway encuentra una
versión que ese código no conoce, y como `V90` es mayor no la trata como futura:
`Detected applied migration not resolved locally: 32`. Volver al código previo exige
retirar antes `V32`.

Retirar el esquema no es recuperar los datos. Son dos pasos distintos:

- **Retirar `V32`** quita cinco columnas y su fila del historial. Se pierden modalidad,
  unidad y preferencia; importes, textos, identificadores, estados, fechas y relaciones
  quedan iguales, guardados de `V60` incluidos. `V60` no se toca: el código anterior la
  conoce.
- **Recuperar** lo que se escribió con `V32` solo es posible desde el respaldo, y con
  esta versión del código.

En un **entorno de prueba**, en este orden:

1. Detener el backend y comprobar que `MOICA_SEED_DEMO_ENABLED=false`.
2. Respaldar con `pg_dump -Fc` y no seguir si falla.
3. Ejecutar el SQL de abajo.
4. Arrancar el código anterior **con la demo desactivada** y comparar los datos.

La demo tiene que seguir desactivada porque el cargador anterior sí sincroniza el precio:
al ejecutarse devuelve a su importe de semilla uno editado y reescribe los campos que
enumera [Datos de demostración](../../../../../../Docs/Dev/DatosDemostracion.md). Eso no
lo causa el retiro de `V32`, pero se confunde con una pérdida.

```sql
BEGIN;
ALTER TABLE servicio_publicado
    DROP COLUMN moneda,
    DROP COLUMN modalidad_precio,
    DROP COLUMN unidad_precio,
    DROP COLUMN unidad_personalizada,
    DROP COLUMN precio_negociable;
DELETE FROM flyway_schema_history WHERE version = '32';
COMMIT;
```

PostgreSQL retira las restricciones junto con las columnas. Para volver a esta versión
con todo, se restaura el respaldo en una base nueva con `pg_restore`; arrancar sin
restaurar aplica `V32` de nuevo y deja los importes como referencia. En producción no se
ejecuta: se corrige con una migración nueva.

## Volver atrás de `V47` y `V48`

Solo agregan. Como con `V32`, el código previo no arranca mientras figuren en el historial.

Retirarlas borra los cambios sin responder, los motivos, los nombres guardados y el registro
de emisiones: **las constancias ya entregadas dejarían de reconocerse**. Además, los acuerdos 2
en adelante quedarían en la tabla, pero el código previo solo lee el 1 y mostraría un
importe que ya no rige. En producción se corrige con una migración nueva. En un entorno de
prueba sin ajustes aceptados, con los mismos pasos previos que `V32` y antes de retirar `V45`:

```sql
BEGIN;
DROP TABLE ajuste_acuerdo, constancia_emitida;
DROP FUNCTION impedir_cambios_en_constancia_emitida();
ALTER TABLE acuerdo_servicio
    DROP COLUMN motivo,
    DROP COLUMN nombre_cliente,
    DROP COLUMN nombre_prestador;
DELETE FROM flyway_schema_history WHERE version IN ('47', '48');
COMMIT;
```

## Volver atrás de `V24`, `V44`, `V45` y `V46`

Las cuatro solo agregan: no reescriben ninguna fila anterior. Pasa lo mismo que con `V32`:
el código previo no arranca mientras figuren en el historial, porque `V90` es mayor.

Retirarlas **borra las ofertas, las autorizaciones y los acuerdos** escritos desde
entonces, que solo se recuperan del respaldo. Las solicitudes contratadas en ese tiempo
seguirían en `ACEPTADA`, sin sus condiciones, y los chats autorizados antes de contratar
quedarían inaccesibles. Por eso, con acuerdos reales, lo correcto es corregir hacia
adelante. En un entorno de prueba, con los mismos pasos previos que `V32`:

```sql
BEGIN;
DROP TABLE acuerdo_servicio, peticion_contacto, oferta_solicitud;
DROP FUNCTION impedir_cambios_en_acuerdo_servicio();
ALTER TABLE solicitud_servicio
    DROP COLUMN precio_visto,
    DROP COLUMN moneda_vista,
    DROP COLUMN modalidad_vista,
    DROP COLUMN unidad_vista,
    DROP COLUMN unidad_personalizada_vista,
    DROP COLUMN negociable_visto;
ALTER TABLE perfil_prestador DROP COLUMN visibilidad_contactos;
DELETE FROM flyway_schema_history WHERE version IN ('24', '44', '45', '46');
COMMIT;
```
