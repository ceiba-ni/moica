# Moica — Definición base del producto

> Documento de incorporación y referencia funcional para Ceiba. Describe el producto integrado; las decisiones aprobadas después, aún sin implementar, viven en [`post-mvp.md`](post-mvp.md). Establece el problema que resuelve Moica, su propuesta de valor, el alcance del MVP y las reglas que orientarán la arquitectura, los diagramas y el modelo de datos.

| Dato | Definición |
|---|---|
| Estado | Definición funcional consolidada |
| Equipo | Ceiba |
| Última actualización | 19 de diciembre de 2026 |

---

## 1. Contexto del problema

Moica parte de la desconexión entre quienes ofrecen servicios y las personas o empresas que los necesitan. En el contexto local, gran parte de esta oferta se promociona mediante redes sociales, recomendaciones personales y contactos informales. La información se encuentra dispersa y no siempre ofrece mecanismos suficientes para conocer la experiencia, disponibilidad o reputación de un prestador.

El problema también abarca la conexión con proveedores de insumos, materia prima y equipos productivos. Sin embargo, Moica concentrará su MVP en la contratación de servicios. Esta delimitación permite atender una parte clara y relevante del problema mediante un ciclo funcional completo y viable para el tiempo y los recursos disponibles. La incorporación de proveedores e insumos podrá evaluarse como una expansión futura.

## 2. Definición del producto

Moica es una aplicación web progresiva (PWA) mobile-first que conecta clientes con trabajadores independientes, emprendimientos y pequeñas empresas que ofrecen servicios. Permitirá descubrir servicios publicados y, desde cada uno, el perfil del prestador, que integra presentación profesional, servicios publicados, trabajos de portafolio, disponibilidad, cobertura, nivel de verificación y reputación.

El acceso será inmediato y la validación posterior: cualquier cuenta podrá crear y preparar su perfil de prestador desde el primer momento, pero para aparecer públicamente deberá superar una verificación documental revisada por una persona administradora.

A diferencia de un directorio convencional, Moica permitirá gestionar el inicio y el seguimiento básico de la relación mediante solicitudes de servicio. El prestador responde con una oferta y el servicio se contrata cuando una parte acepta la última oferta de la otra; ahí se registra el acuerdo, queda abierto el chat y el cliente ve los medios de contacto externos. Después de realizar el trabajo, el prestador marcará la solicitud como completada y ambas partes podrán calificarse de manera opcional.

La PWA será instalable y se diseñará primero para teléfonos, con adaptación responsiva a tabletas y computadoras. Una aplicación móvil nativa queda fuera del MVP.

## 3. Propuesta de valor

Moica busca que encontrar y contactar a un prestador local resulte más organizado y confiable que hacerlo únicamente mediante publicaciones dispersas o recomendaciones informales.

La plataforma aportará valor mediante:

- Un espacio centralizado para descubrir prestadores y servicios.
- Verificación documental en dos etapas, revisada por una persona, que respalda la identidad y la trayectoria declarada de quien ofrece un servicio.
- Perfiles que reúnan la presentación profesional, los servicios y el portafolio del prestador.
- Información sobre disponibilidad, municipio y cobertura aproximada.
- Solicitudes que dejen registro del inicio y evolución de cada contratación.
- Comunicación básica dentro de la plataforma y revelación controlada de contactos externos.
- Reputación basada en interacciones realmente registradas.
- Herramientas de reporte y moderación ante problemas entre participantes.

## 4. Usuarios y formas de acceso

### 4.1 Visitante

La exploración de perfiles y servicios será pública. Un visitante podrá buscar y consultar información pública, pero deberá registrarse o iniciar sesión para enviar una solicitud o realizar cualquier acción vinculada con una contratación.

### 4.2 Cuenta de usuario y vista de cliente

Toda cuenta ordinaria comenzará con la capacidad de actuar como cliente. No será necesario elegir permanentemente entre cliente y prestador durante el registro.

Como cliente, una cuenta podrá:

- Explorar servicios y consultar el perfil público de cada prestador.
- Consultar el portafolio, la cobertura, la disponibilidad y la reputación de un prestador.
- Enviar solicitudes de servicio.
- Cancelar una solicitud pendiente o aceptada según las reglas establecidas.
- Comparar las ofertas de varios prestadores, aceptarlas, rechazarlas o contraofertar.
- Conversar con un prestador al contratar o antes, si ambos lo consienten.
- Acceder a los medios de contacto externos habilitados.
- Calificar al prestador cuando la solicitud sea completada.
- Reportar a la contraparte desde que exista la solicitud.

### 4.3 Perfil y vista de prestador

Una cuenta podrá crear un perfil de prestador para comenzar a ofrecer servicios. Al hacerlo, conservará también su capacidad de contratar a otros prestadores y podrá alternar entre las vistas de cliente y prestador.

Como prestador, una cuenta podrá:

- Crear y actualizar su perfil profesional.
- Presentar su expediente documental para obtener la verificación básica y, después, la verificación profesional opcional.
- Consultar el estado y la observación de sus propias solicitudes de verificación.
- Publicar y administrar varios servicios.
- Gestionar los trabajos mostrados en su portafolio.
- Indicar si se encuentra disponible o no disponible.
- Definir su municipio principal y describir de forma libre su cobertura.
- Configurar varias entradas libres de contacto externo y elegir quién las ve.
- Recibir solicitudes, responderlas con una oferta o rechazarlas.
- Consultar la reputación como cliente de quien le envía una solicitud.
- Conversar con sus clientes al contratar o antes, si ambos lo consienten.
- Cancelar una solicitud aceptada cuando no pueda continuar, indicando el motivo.
- Marcar una solicitud aceptada como completada.
- Calificar al cliente cuando la solicitud sea completada.
- Reportar a la contraparte desde que exista la solicitud.

Un prestador podrá contratar a otro, incluso si ambos ofrecen servicios similares. Lo único prohibido será solicitar un servicio publicado por su propia cuenta.

### 4.4 Administrador

El administrador será una cuenta del mismo sistema de identidad con un rol administrativo. Esto permitirá registrar qué administrador revisó y resolvió cada caso de moderación.

Las funciones administrativas se ubicarán en el área `/admin` del mismo frontend React de Moica. El acceso a esa área exigirá dos condiciones simultáneas: que la cuenta posea el rol administrativo y que su sesión haya verificado el segundo factor.

El administrador podrá:

- Consultar las solicitudes de verificación de prestadores y tomarlas para su revisión.
- Abrir los documentos del expediente, aprobar o rechazar la solicitud y revocar una verificación ya concedida.
- Consultar los casos de moderación recibidos.
- Revisar la solicitud, los participantes, el historial de estados y los mensajes relacionados.
- Asignarse un caso o reasignarlo a otro administrador mientras no esté cerrado.
- Como responsable asignado, iniciar la revisión de un caso `ABIERTO` o `REABIERTO`, que pasa a `EN_REVISION`, y cerrarlo, que pasa a `CERRADO`.
- Registrar la resolución indicando si el caso resultó `PROCEDENTE` o `DESESTIMADO`.
- Gestionar el catálogo de medidas administrativas: crearlas, editarlas y deshabilitarlas o volver a habilitarlas.
- Como responsable asignado, aplicar manualmente una medida administrativa del catálogo, sustituirla o revocarla cuando corresponda.
- Como responsable asignado, registrar las apelaciones recibidas por el canal externo, resolverlas y reabrir un caso cerrado cuya apelación haya aceptado.

### 4.5 Autenticación, sesiones y segundo factor

El inicio de sesión se realizará con correo y contraseña. La contraseña se guardará únicamente como hash.

Cada inicio de sesión creará una sesión registrada por Moica. El token entregado al navegador llevará el identificador de esa sesión, de modo que la plataforma pueda comprobar en cada petición si sigue siendo válida. Esto permite dos cosas que un token autónomo no permitiría:

- **Expiración.** Toda sesión nace con una fecha de expiración; al alcanzarla deja de ser válida aunque el token no haya cambiado.
- **Revocación.** Una sesión puede invalidarse antes de expirar cuando la persona cierra sesión, cuando cambia sus credenciales o cuando una medida administrativa suspende la cuenta, de forma temporal o permanente. Una advertencia o una restricción temporal de funciones no revocan las sesiones. La sesión conservará el instante y el motivo de la revocación.

El segundo factor será de tipo TOTP: la persona registrará un secreto en una aplicación autenticadora que genera códigos temporales.

- Será obligatorio para toda cuenta con rol administrativo.
- Será opcional para el resto de las cuentas, que podrán activarlo o desactivarlo cuando lo deseen.
- Cada cuenta podrá registrar como máximo un segundo factor, que pasará por los estados `PENDIENTE_ACTIVACION`, `ACTIVO` y `DESACTIVADO`.
- Cada sesión registrará si superó la verificación del segundo factor; el área `/admin` solo aceptará sesiones que la hayan superado.

El segundo factor y la verificación documental del prestador son mecanismos distintos y no se sustituyen entre sí. El TOTP protege el inicio de sesión de una cuenta; la verificación documental descrita en la sección 5.6 respalda la identidad y la trayectoria de un perfil de prestador ante el resto de la comunidad. Una cuenta puede tener TOTP activo y un perfil sin verificar, o un perfil verificado y ningún segundo factor.

## 5. Perfil del prestador

Cada cuenta podrá poseer como máximo un perfil de prestador. Este será una extensión de la cuenta y no una cuenta independiente.

El perfil incluirá, como mínimo:

- Nombre personal, comercial o profesional.
- Fotografía o imagen de perfil.
- Descripción o presentación.
- Tipo de prestador.
- Municipio principal.
- Descripción libre de cobertura.
- Disponibilidad.
- Nivel de verificación vigente.
- Medios de contacto externos.
- Trabajos de portafolio.
- Reputación como prestador.

### 5.1 Tipo de prestador

El tipo de prestador tendrá inicialmente tres opciones:

- Independiente.
- Emprendimiento.
- PYME.

Profesionales y freelancers se incluirán dentro de la categoría independiente. Este dato será descriptivo y se mostrará en el perfil; no cambiará permisos ni funciones en el MVP. Se conserva para facilitar posibles usos futuros, como personalizar recomendaciones.

El tipo de prestador no debe confundirse con la categoría de sus servicios. Por ejemplo, una PYME y un trabajador independiente pueden ofrecer servicios pertenecientes a la misma categoría.

### 5.2 Ubicación y cobertura

El MVP operará únicamente en el departamento de Managua. Aun así, el modelo conservará una estructura escalable de `Departamento → Municipio` para permitir la incorporación de otros departamentos posteriormente.

Cada perfil seleccionará un municipio principal y contará con un texto libre para precisar barrios, sectores, comarcas, puntos de referencia o límites de atención. No se almacenarán nombres históricos de lugares durante el MVP.

No se incluirán mapas, coordenadas ni geolocalización automática.

### 5.3 Disponibilidad

La disponibilidad tendrá únicamente dos estados:

- `DISPONIBLE`.
- `NO_DISPONIBLE`.

Cuando un prestador esté no disponible, sus servicios dejarán de presentarse como opciones habilitadas para contratación y el sistema bloqueará el envío de nuevas solicitudes dirigidas a ellos. Las nuevas solicitudes no quedarán en espera.

| Estado actual | Acción del prestador | Estado resultante | Efecto |
|---|---|---|---|
| `DISPONIBLE` | Dejar de recibir solicitudes | `NO_DISPONIBLE` | Oculta sus servicios de las opciones habilitadas y bloquea nuevas solicitudes. |
| `NO_DISPONIBLE` | Volver a atender | `DISPONIBLE` | Sus servicios activos vuelven a admitir solicitudes. |

### 5.4 Medios de contacto

El prestador podrá guardar varias entradas de contacto en formato libre. Cada entrada podrá contener, por ejemplo, un número telefónico, un correo, un nombre de usuario, un enlace o cualquier otro texto útil.

Moica no clasificará estos registros como WhatsApp, Facebook, Instagram u otra plataforma. El prestador elige una sola preferencia para todos sus medios:

- **Solo tras contratar** (por defecto): los ve el cliente cuando se contrata.
- **Siempre**: los ve además cualquiera que pueda ver su perfil público, también sin cuenta.

Publicarlos no los agrega a la búsqueda, al detalle de un servicio ni a Guardados. Si el perfil deja de ser público, dejan de verse ahí. Volver a la opción privada los retira del perfil, pero quien ya contrató los sigue viendo. Los perfiles anteriores a esta preferencia conservan la opción privada.

### 5.5 Portafolio

El portafolio será una sección del perfil, no un módulo ni un perfil independiente. Estará compuesto por varios trabajos o proyectos anteriores. Cada trabajo podrá incluir:

- Título.
- Descripción.
- Fecha de realización, si se desea mostrar.
- Varias imágenes opcionales.
- Orden de visualización.

En el modelo de datos, cada trabajo se relacionará directamente con el perfil del prestador. No se requiere una entidad contenedora `Portafolio` mientras este no posea atributos propios.

### 5.6 Verificación del prestador

La verificación es el mecanismo con el que Moica respalda que detrás de un perfil existe una persona real y, opcionalmente, una trayectoria comprobable. Se aplica al perfil de prestador y no a las cuentas que solo actúan como clientes.

El principio operativo es **acceso inmediato y validación posterior**: una cuenta puede registrarse, crear su perfil, escribir su presentación, cargar su portafolio y preparar sus servicios desde el primer momento. Lo que depende de la verificación es la salida al público, no la preparación.

#### Niveles de verificación

| Nivel | Significado | Efecto |
|---|---|---|
| `SIN_VERIFICAR` | Estado inicial de todo perfil recién creado. | El perfil es privado: no aparece en el descubrimiento público, no puede activar servicios y no recibe solicitudes nuevas. Si llega a este nivel por una revocación, los servicios que ya estuvieran activos conservan el estado `ACTIVO`, pero dejan de mostrarse y de admitir solicitudes hasta recuperar la verificación básica. |
| `VERIFICADO_BASICO` | Una persona administradora revisó y aprobó la documentación oficial de identidad de la persona responsable del perfil. | El perfil puede hacerse público, activar servicios y recibir solicitudes. Muestra la insignia **Verificado Básico**. |
| `PROFESIONAL_VERIFICADO` | Después de la verificación básica, una persona administradora revisó y aprobó documentación profesional, técnica o comercial que respalda la actividad declarada. | Conserva todo lo anterior y muestra la insignia superior **Profesional Verificado**. |

La verificación profesional es opcional y progresiva: exige una verificación básica vigente y no sustituye ninguno de sus efectos. La básica basta para operar; la profesional distingue.

#### Solicitudes de verificación

Cada intento de obtener un nivel se registra como una solicitud de verificación con su propio expediente documental. Una solicitud recorre estos estados:

```mermaid
stateDiagram-v2
    [*] --> Pendiente: Prestador envía expediente
    Pendiente --> En_revision: Administrador toma la solicitud
    En_revision --> Aprobada: Documentación suficiente
    En_revision --> Rechazada: Documentación insuficiente
    Aprobada --> Revocada: Administrador revoca la verificación
    Rechazada --> [*]
    Revocada --> [*]
```

| Estado | Significado |
|---|---|
| `PENDIENTE` | El prestador envió su expediente y espera revisión. |
| `EN_REVISION` | Una persona administradora tomó la solicitud y analiza los documentos. |
| `APROBADA` | La documentación fue aceptada y el perfil alcanzó el nivel solicitado. |
| `RECHAZADA` | La documentación no fue aceptada. Exige una observación que explique el motivo. |
| `REVOCADA` | Una verificación previamente aprobada quedó sin efecto. Exige una observación que explique el motivo. |

Reglas del flujo:

- Solo puede existir una solicitud abierta —`PENDIENTE` o `EN_REVISION`— del mismo nivel por perfil.
- Cada nivel se solicita cuando corresponde: la básica cuando el perfil está `SIN_VERIFICAR`, y la profesional cuando tiene la básica vigente y todavía no la profesional. Pedir un nivel que ya está vigente no es una renovación silenciosa sino un conflicto, y así se responde.
- La solicitud y su expediente nacen juntos: no existe un estado `BORRADOR` ni un momento en el que exista una solicitud sin documentos. Los documentos no se editan ni se sustituyen después de enviarlos; corregir algo significa presentar una solicitud nueva.
- Solo la persona administradora que tomó una revisión puede aprobarla o rechazarla. Revocar, en cambio, no exige haberla tomado: la aprobó otra persona en otro momento y esa revisión ya está cerrada.
- Una solicitud rechazada puede volver a presentarse con documentos corregidos; se registra como una solicitud nueva y la anterior se conserva.
- Si se rechaza una solicitud profesional, el perfil conserva su nivel básico.
- La revisión es siempre manual: la ejecuta una cuenta con rol administrativo cuya sesión haya verificado el segundo factor. Moica no aprueba, rechaza ni revoca verificaciones de forma automática.
- Toda decisión negativa —rechazo o revocación— exige registrar una observación o motivo.

#### Efectos de una revocación

Si se revoca la verificación básica, el perfil vuelve a `SIN_VERIFICAR`: deja de aparecer públicamente, sus servicios dejan de mostrarse y de admitir nuevas solicitudes y cualquier nivel profesional deja de surtir efecto. La revocación no cambia el estado de los servicios: los que estaban `ACTIVO` lo conservan, ocultos, hasta que el perfil recupere la verificación básica. Las solicitudes ya contratadas conservan su flujo normal —chat, cancelación, finalización y calificación— para no dejar compromisos abiertos sin cierre. En la misma transacción, Moica cancela todas las solicitudes de servicio que el prestador recibió y aún están en `PENDIENTE`, tengan o no una oferta; si había una conversación autorizada, queda en solo lectura. Las que envió como cliente y las dirigidas a otros prestadores no cambian. Recuperar la básica no reabre las canceladas.

Cada cancelación queda vinculada internamente a la persona administradora que revocó la básica, con el instante de la revocación y un motivo específico. En el historial de servicio ambas partes ven «Solicitud cancelada por Moica» y «El prestador dejó de tener la verificación básica». La observación y la identidad administrativa se reservan al expediente de verificación y a la auditoría interna.

«Dejar de surtir efecto» significa exactamente esto: la solicitud profesional aprobada queda también `REVOCADA`, **en la misma operación** y con el mismo motivo, la misma persona administradora y el mismo instante que la básica. No es una consecuencia diferida ni un estado intermedio: una profesional que sobreviviera diría que Moica respalda la trayectoria de alguien cuya identidad ya no respalda.

Esa revocación **no se deshace sola**. Si el perfil vuelve a obtener la verificación básica, recupera `VERIFICADO_BASICO` y nada más: la insignia profesional exige una solicitud nueva, con su propio expediente y su propia revisión.

Revocar la verificación profesional, en cambio, solo la afecta a ella: el perfil queda en `VERIFICADO_BASICO` y conserva todo lo que ese nivel permite.

Una revocación no borra nada. La solicitud revocada y sus documentos se conservan como evidencia de qué se revisó, quién lo decidió y por qué.

#### Expediente documental y privacidad

El expediente se compone de los archivos que el prestador adjunta a su solicitud. Los documentos admitidos serán JPEG, PNG o PDF, con un tamaño máximo inicial configurable de 5 MB por archivo.

- Los archivos se almacenan como recursos privados. Moica guarda una clave opaca de almacenamiento y los metadatos del documento, nunca el archivo binario ni una dirección pública permanente.
- Solo la persona propietaria del perfil puede enviar documentos y consultar los metadatos de su propio expediente.
- Solo un administrador con segundo factor verificado puede abrir los archivos y resolver la solicitud.
- Ningún documento, número de identificación, clave de almacenamiento ni observación administrativa es público.
- Un visitante solo ve la insignia o el nivel vigente y una explicación breve de lo que significa.

#### Qué significa y qué no significa una insignia

Las insignias indican que Moica revisó la documentación presentada en un momento determinado. No garantizan la calidad futura del trabajo ni sustituyen el criterio del cliente. La calidad y la reputación se siguen respaldando mediante el portafolio y las calificaciones vinculadas a solicitudes completadas.

## 6. Servicios, categorías y descubrimiento

Cada publicación representará un servicio concreto ofrecido por un prestador. Incluirá, como mínimo:

- Nombre del servicio.
- Descripción.
- Subcategoría principal y, si aplica, una categoría secundaria.
- Precio: fijo, desde un mínimo o a convenir.
- Hasta cinco etiquetas opcionales.
- Varias imágenes opcionales.
- Estado de publicación.

El precio se publica en córdobas (NIO, C$), la única moneda, y dice qué significa el importe antes de solicitar:

- **Fijo**: se cobra exactamente ese importe por la unidad indicada.
- **Desde**: es un mínimo; el total puede ser mayor.
- **A convenir**: no hay importe ni unidad, y se negocia por definición.

La modalidad y la unidad son independientes. Fijo y Desde exigen un importe y una unidad: por trabajo, hora, día, unidad, metro cuadrado (m²) u otra que el prestador nombra en hasta 30 caracteres, siempre que no repita una de las anteriores. También indican si el precio es negociable; es un aviso y no limita ninguna acción. Por ejemplo: «C$250 por trabajo», «C$150 por hora», «Desde C$900 por persona». Los materiales y el transporte se aclaran en la descripción.

Un importe publicado antes de que existieran las modalidades se muestra como «C$500 de referencia» hasta que el prestador diga qué significa. Moica no lo deduce. Ningún precio es una cotización final ni un pago dentro de Moica.

En la búsqueda, el tope de precio compara solo totales: precios fijos por trabajo. Los mínimos, las tarifas por otra unidad, las referencias y los servicios a convenir quedan fuera de esa comparación, y la página lo avisa. Al ordenar por precio tampoco se mezclan: primero los totales fijos por trabajo, después los mínimos por trabajo, luego las demás unidades —cada una aparte— y las referencias, y al final los servicios a convenir.

La clasificación utiliza categorías generales y subcategorías (#114). Cada servicio tiene una categoría principal con una subcategoría obligatoria de esa categoría, y puede sumar una categoría secundaria, distinta de la principal y sin subcategoría: como máximo dos categorías por publicación. No hay límite de servicios ni de categorías por prestador para trabajos distintos. El servicio aparece al explorar cualquiera de sus dos categorías, una sola vez por resultado; al filtrar por subcategoría solo cuenta la principal.

El catálogo tiene 11 categorías, 50 subcategorías específicas y «Otros» dentro de cada categoría (61 opciones):

| Categoría | Subcategorías específicas |
|---|---|
| Hogar y cuidados | Asistencia doméstica · Lavado y planchado · Cuido de niños · Cuido de adultos mayores · Organización del hogar · Asistencia personal |
| Construcción y reparaciones | Construcción y remodelación · Albañilería · Electricidad · Fontanería · Carpintería · Herrería y soldadura · Pintura y acabados · Instalación de equipos |
| Limpieza y mantenimiento | Limpieza residencial · Limpieza comercial e industrial · Limpieza de muebles y tapicería · Jardinería · Control de plagas · Mantenimiento de piscinas |
| Tecnología | Reparación de equipos · Desarrollo de software · Redes y soporte técnico · Servicios digitales |
| Belleza y cuidado personal | Peluquería y barbería · Maquillaje y estética · Manicura y pedicura |
| Moda y confección | Confección de prendas · Arreglos de ropa · Calzado y accesorios |
| Automotriz | Mecánica · Electricidad automotriz · Carrocería y pintura · Lavado y estética vehicular |
| Educación | Tutorías académicas · Idiomas · Formación técnica y profesional · Arte, música y deportes |
| Diseño y audiovisual | Diseño gráfico · Fotografía · Producción audiovisual · Diseño de espacios |
| Eventos | Organización y decoración · Catering · Música y entretenimiento · Alquiler y montaje de equipos · Personal para eventos |
| Mascotas | Cuido y paseos · Higiene y estética · Adiestramiento |

Se admiten trabajos personalizados, incluidas artesanías por encargo según el oficio, cocina en el hogar y catering; entregar el mueble fabricado o incluir un pastel dentro del catering es parte del encargo. Quedan fuera la venta de inventario, los pedidos individuales de comida o pasteles, y el transporte, las mudanzas, la mensajería y el reparto como servicio independiente, así como los trabajos que exijan un título o certificación obligatoria. «Otros» no permite eludir estas exclusiones. Moica no verifica acreditaciones.

Cada servicio admite hasta cinco **etiquetas** opcionales de hasta 40 caracteres (#115): una marca, herramienta, ocasión o especialidad, como «Lenovo» o «Bodas». Precisan la oferta y no sustituyen la clasificación ni certifican nada. El prestador las escribe libremente, las cambia o las retira cuando quiera, y ningún servicio las recibe de forma automática.

- Se muestran con la escritura del prestador. Mayúsculas, tildes y espacios no crean etiquetas distintas, y una lista de equivalencias aprobada une términos intercambiables. La ñ y los signos sí distinguen: «C++» no es «C#».
- Toda etiqueta válida se puede buscar desde su primer uso, al pulsarla en el detalle —sin perder los filtros con que se llegó— o al escribirla en el buscador general, sola o junto a otras palabras. Pulsarla filtra por esa etiqueta exacta; tener más etiquetas no mejora la posición de un servicio.
- Al explorar una etiqueta, Moica puede ofrecer hasta cinco **relacionadas**, como «Maquillaje social» después de «Bodas» (#118). Son pocas y elegidas a mano entre las conocidas, en un solo sentido; no son equivalencias ni salen de estadísticas. Solo aparecen las que hoy darían algún resultado con los demás filtros, y pulsar una reemplaza la etiqueta sin quitarlos.
- Al escribir se sugieren 72 términos iniciales, repartidos entre las once categorías, y los que usen al menos cinco prestadores distintos en servicios visibles. Un término que baja de cinco deja de sugerirse, salvo que sea inicial. No aparecer en las sugerencias no impide usarlo.
- No admiten enlaces, correos ni teléfonos, ni letras decorativas que los disimulen; los nombres de tecnologías como «ASP.NET» o «Node.js» sí. No hay una lista de palabras prohibidas: las exclusiones de actividades de esta sección se revisan según el contexto, con los reportes y las medidas existentes.
- Las corrige y las retira su propietario. La administración ve las vigentes en el expediente de un caso y no las edita. Un caso nace de una solicitud: por ahora no se puede reportar una publicación sin haberla solicitado (#163) ni desactivar solo ese servicio (#162). Volver a agregar una etiqueta retirada no tiene bloqueo ni aviso especial.

El estado de un servicio tendrá únicamente dos valores:

- `ACTIVO`.
- `INACTIVO`.

Todo servicio nacerá `INACTIVO`, aunque el perfil ya esté verificado: activarlo será una decisión posterior del prestador. Solo un servicio activo perteneciente a un prestador disponible, con cuenta activa y con verificación básica vigente podrá mostrarse públicamente y recibir nuevas solicitudes. Los servicios no se eliminarán físicamente: solo se desactivarán, lo que preserva el historial.

| Estado actual | Acción del prestador | Estado resultante | Efecto |
|---|---|---|---|
| `ACTIVO` | Desactivar publicación | `INACTIVO` | Deja de aparecer como opción habilitada y no admite nuevas solicitudes. Desactivar no exige verificación ni disponibilidad. |
| `INACTIVO` | Activar publicación | `ACTIVO` | Solo se permite con cuenta activa, prestador disponible y verificación básica vigente; en otro caso, la activación se rechaza. Una vez activo, puede mostrarse y recibir solicitudes. |

La exploración se hará por servicios y podrá combinar texto, categoría o subcategoría y municipio. El texto se separa en conceptos —«mecánico Toyota a domicilio» son tres— que se buscan en el nombre, la subcategoría, las categorías, las etiquetas y la descripción; también se puede filtrar por una etiqueta. El municipio se comparará con el municipio principal del prestador. El perfil público de un prestador se abrirá desde cada servicio; un prestador sin servicios visibles no aparecerá en los resultados de búsqueda. El texto libre de cobertura se mostrará junto al perfil para complementar el filtro territorial cuando un prestador no atienda todo el municipio, pero no interviene en la búsqueda. El descubrimiento público solo incluirá perfiles con verificación básica vigente y cuenta activa, y cada resultado mostrará la insignia correspondiente al nivel del prestador. El perfil de un prestador verificado que esté no disponible seguirá visible con su portafolio, pero sin servicios listados ni opción de contratación. El perfil público muestra además cuántos trabajos completó esa persona como prestador, tengan o no calificación; es una cifra aparte de las calificaciones y del portafolio, y no incluye lo que contrató como cliente.

Los resultados se ordenan sobre todo el catálogo visible que cumple los filtros, y después se muestran por páginas (#118):

- Primero van los servicios que cumplen **todo** lo escrito. Los que cumplen solo una parte quedan aparte, en «Otros resultados relacionados»; si nadie cumple todo, la página lo dice.
- Con texto, el orden inicial es **Relevancia**: antes quien lleva lo escrito tal cual en el nombre, después quien lo cumple con su nombre, clasificación o etiquetas, y al final quien necesita la descripción. No cuentan la antigüedad, los trabajos completados, las calificaciones, repetir palabras ni tener más etiquetas.
- Sin texto, el orden inicial es **Más recientes**, por la fecha en que el servicio se publicó por primera vez. Editarlo, desactivarlo o reactivarlo no lo hace pasar por nuevo.
- **Mejor calificación** tiene en cuenta cuántas calificaciones respaldan el promedio: con pocas, la posición se acerca a la media general de Moica, y con muchas, a la nota propia. La tarjeta muestra siempre el promedio y la cantidad reales, y quien no tiene calificaciones va al final solo en este orden.
- **Menor precio** y **Mayor precio** respetan los grupos descritos arriba.

Elegir otro orden no mezcla los completos con los parciales. La dirección conserva la búsqueda, los filtros, el orden y la página.

Una persona con sesión podrá guardar servicios y prestadores, en dos listas independientes y privadas que se consultan en «Guardados». Guardar un servicio no guarda a quien lo ofrece, ni al revés; no implica seguir, recibir avisos ni crear colecciones. Lo guardado que deje de ser visible se indica como no disponible, sin mostrar sus datos, y se puede quitar.

## 7. Solicitud de servicio

La solicitud registrará el interés de un cliente en un servicio publicado. Contendrá:

- Servicio solicitado.
- Cliente solicitante.
- Descripción de la necesidad.
- Municipio donde se requiere el servicio.
- Dirección, sector o referencia escrita libremente.
- Fecha preferida opcional.
- Precio publicado que el cliente tenía delante al enviarla.
- Estado actual.
- Fecha de creación y última actualización.

Para crearla, el usuario deberá estar autenticado y con la cuenta en estado `ACTIVA`, el servicio deberá estar activo, el prestador deberá estar disponible, con verificación básica vigente y con la cuenta en estado `ACTIVA`, el municipio deberá pertenecer a un departamento habilitado y la cuenta solicitante no podrá ser la propietaria del servicio.

Enviarla no contrata nada. Un cliente puede enviar el mismo caso a varios prestadores para comparar sus ofertas.

### 7.1 Precio visto

Si el precio publicado cambia antes de enviar la solicitud, Moica no la crea: muestra el precio nuevo y pide revisarlo, sin perder lo escrito. Cuenta como cambio cualquier diferencia de importe —centavos incluidos—, moneda, modalidad, unidad o preferencia de negociación. Por ejemplo, pasar de C$800 en total a C$800 por hora. Reclasificar el servicio no lo es.

Si cambia después, la solicitud conserva el precio visto y muestra también el actual. Las solicitudes anteriores a esta regla indican que ese precio no quedó registrado; Moica no lo deduce.

### 7.2 Ofertas

La primera oferta la envía el prestador. Desde ahí, cualquiera de los dos puede contraofertar, sin máximo de rondas. Cada oferta lleva importe en córdobas y unidad, cantidad opcional cuando no es por trabajo, qué incluye y la fecha y hora del servicio, en hora de Nicaragua.

- Solo existe la última oferta: cada revisión sustituye a la anterior y no se guardan borradores.
- Un importe por trabajo ya es el total. Con otra unidad, el total sale de la cantidad; sin ella, es una tarifa y se dice que no hay total.
- La otra parte puede aceptar o rechazar la última revisión. Nadie acepta su propia oferta ni una revisión anterior.
- Rechazar una oferta no cierra la solicitud: se puede proponer otra.
- Quien cambia su propia oferta sin haber recibido respuesta espera unos segundos entre un envío y otro. Responder a la otra parte no exige espera.
- La preferencia de negociación del anuncio es informativa: no impide contraofertar.

### 7.3 Contratación y primer acuerdo

Se contrata cuando la contraparte acepta la última oferta vigente. En ese mismo momento la solicitud pasa a `ACEPTADA` y se registra el acuerdo 1, con ambas partes, quién propuso y quién aceptó, las condiciones y los instantes. O se registran los dos o ninguno.

Contratar exige que las dos cuentas estén en estado `ACTIVA`, que el prestador tenga la verificación básica vigente y que el horario ofrecido no haya pasado. Un acuerdo no se modifica ni se borra; cambiar el anuncio no lo afecta. Las contrataciones anteriores a los acuerdos se muestran sin condiciones registradas: Moica no las inventa.

Moica no cobra ni procesa el pago de lo acordado.

### 7.4 Cambios sobre un acuerdo

Mientras el servicio sigue contratado, cualquiera de los dos puede proponer un cambio de precio, de horario o de lo que incluye, con un motivo obligatorio. Lo que no se cambia queda igual. Por ejemplo, de C$750 a C$900 porque hubo que cambiar un cable.

- Rige siempre el último acuerdo aceptado. Una propuesta no cambia nada hasta que la otra persona la acepta.
- Solo hay una propuesta pendiente a la vez. La otra persona la acepta, la rechaza o responde con otra; quien la hizo puede corregirla o retirarla. Los borradores no se conservan.
- Aceptarla agrega el acuerdo siguiente y conserva los anteriores tal como se aceptaron.
- Un horario nuevo tiene que ser futuro. Si el horario no cambia, el resto se puede ajustar aunque ya haya pasado.
- Aceptar exige las dos cuentas en estado `ACTIVA`. No exige verificación básica: perderla no afecta lo ya contratado.
- Completar con una propuesta sin responder pide confirmación, con el importe que se descarta y el que sigue vigente. Cancelar también lo avisa.
- Cada acuerdo guarda cómo se llamaban el cliente y el prestador al aceptarlo. Editar el perfil después no lo cambia.
- Las contrataciones anteriores a los acuerdos no tienen condiciones que cambiar.

El detalle muestra el acuerdo vigente, la propuesta pendiente y el historial de lo aceptado. Mis solicitudes marca los cambios por responder, y el panel del prestador los suma a sus tareas.

### 7.5 Constancia de acuerdo de servicio

Las dos personas pueden descargar un PDF con lo acordado: total vigente, horario, qué incluye, nombres, municipio, estado del servicio y cada acuerdo aceptado con su motivo. No incluye la dirección, los contactos, el motivo de una cancelación ni las propuestas que nadie aceptó.

No es factura, recibo ni comprobante de pago, y Moica no verifica el pago ni que el servicio se haya hecho.

La primera página lleva el resumen y la tabla de cambios. Si lo que incluye es largo, remite al detalle del acuerdo, donde está completo. Con más acuerdos de los que caben, la tabla empieza en la primera página y sigue en la otra.

Cada descarga es una emisión distinta, con su propio código impreso y en un QR. Así, una descargada antes de completar el servicio y otra descargada después no se confunden, y las dos se siguen reconociendo. Moica registra el código, la fecha y el estado impreso de cada una; no guarda el archivo ni quién lo pidió. Un código que nunca se entregó no se reconoce, y ninguno se deduce de otro. Quien la recibe puede comprobarlo sin cuenta:

| Quién comprueba el código | Qué ve |
|---|---|
| Cualquier persona, con cuenta o sin ella | Si Moica emitió una constancia con ese código, cuándo la emitió, cuándo se registró el acuerdo y si después se aceptó otro |
| El cliente o el prestador del acuerdo, con su sesión | Además, lo acordado y el estado que quedó impreso, para compararlos con la copia |

Reconocer un código no prueba que la copia esté intacta: alguien pudo cambiar un número y dejar el mismo código. La página lo advierte. Tampoco dice si el servicio se hizo o se pagó.

## 8. Estados e historial de una solicitud

```mermaid
stateDiagram-v2
    [*] --> Pendiente: Cliente envía solicitud
    Pendiente --> Aceptada: La contraparte acepta la última oferta
    Pendiente --> Rechazada: Prestador rechaza
    Pendiente --> Cancelada: Cliente cancela o Moica cancela al revocar la básica
    Aceptada --> Completada: Prestador completa
    Aceptada --> Cancelada: Una de las partes cancela
    Rechazada --> [*]
    Cancelada --> [*]
    Completada --> [*]
```

### 8.1 Significado de los estados

| Estado | Significado |
|---|---|
| `PENDIENTE` | La solicitud está abierta y sin contratar: se puede ofertar, contraofertar o cerrar. |
| `ACEPTADA` | Servicio contratado. Rige el último acuerdo aceptado; quedan abiertos el chat y los contactos. |
| `RECHAZADA` | El prestador cerró el caso completo. Es distinto de rechazar una oferta. |
| `CANCELADA` | Una de las partes terminó el proceso antes de completarlo. |
| `COMPLETADA` | El prestador indicó que el servicio fue realizado; se habilitan las calificaciones. |

### 8.2 Matriz de transiciones

| Estado actual | Acción | Actor autorizado | Estado resultante | Regla o efecto |
|---|---|---|---|---|
| Sin solicitud | Enviar solicitud | Cliente | `PENDIENTE` | Requiere cuenta activa de ambas partes, servicio activo, prestador disponible y verificado, municipio habilitado y servicio ajeno. |
| `PENDIENTE` | Aceptar la última oferta | La parte que no la propuso | `ACEPTADA` | Requiere ambas cuentas activas y verificación básica vigente. Registra el acuerdo 1, habilita el envío de mensajes y revela los contactos externos al cliente. |
| `PENDIENTE` | Rechazar la solicitud | Prestador destinatario | `RECHAZADA` | No exige motivo. Es un estado definitivo. |
| `PENDIENTE` | Cancelar | Cliente solicitante | `CANCELADA` | No exige motivo. Es un estado definitivo. |
| `PENDIENTE` | Revocar la básica del destinatario | Moica, por revocación administrativa | `CANCELADA` | Automática, con motivo y sin reapertura. |
| `ACEPTADA` | Cancelar | Cliente o prestador participante | `CANCELADA` | Exige motivo, descarta el cambio pendiente si lo hay y deja el chat en modo de solo lectura. |
| `ACEPTADA` | Marcar como completada | Prestador participante | `COMPLETADA` | Exige confirmar si hay un cambio pendiente, que se descarta. Habilita las calificaciones y deja el chat en modo de solo lectura. |

`RECHAZADA`, `CANCELADA` y `COMPLETADA` serán estados definitivos. Si las partes desean iniciar otro intento de contratación, deberán crear una nueva solicitud.

Enviar, ofertar, responder una oferta, proponer o responder un cambio, pedir o autorizar contacto, rechazar y completar exigirán que la cuenta de quien actúa esté en estado `ACTIVA`. Cancelar seguirá permitido a una cuenta con restricción temporal, para que pueda cerrar los compromisos existentes.

Ofertar, rechazar una oferta, pedir contacto, conversar, cambiar un acuerdo, descargar la constancia o reportar no cambian el estado de la solicitud.

Las pendientes no caducan por el paso del tiempo.

Cada transición se registrará en un historial con la solicitud, el estado alcanzado, el actor responsable, la fecha y el motivo cuando corresponda. El historial permitirá reconstruir la evolución del caso sin sustituir el estado actual almacenado en la solicitud.

## 9. Chat y contactos habilitados

El chat integrado permitirá coordinar el trabajo sin obligar a las partes a abandonar inmediatamente Moica.

Antes de contratar, cualquiera de los dos puede pedir conversar y el chat se abre solo si la otra persona lo autoriza. Ese permiso es independiente de la oferta y de los contactos externos:

- No hace falta para ofertar ni para contratar, y autorizarlo no contrata nada ni revela teléfonos o correos.
- Rechazarlo no afecta la oferta. Quien recibió el rechazo solo puede volver a pedirlo cuando la otra persona presente una oferta o contraoferta posterior al rechazo; sus propios cambios nunca se lo devuelven, por grandes que sean. Quien rechazó puede pedirlo cuando quiera.
- Solo puede haber una petición sin responder o autorizada por solicitud, y cada petición con su respuesta se conserva.

Al contratar se usa el mismo hilo: lo conversado antes sigue ahí.

El alcance del chat para el MVP será:

- Solo mensajes de texto.
- Participación exclusiva del cliente y el prestador de la solicitud.
- Historial persistente almacenado por Moica.
- Sin cifrado de extremo a extremo.
- Sin imágenes, audios, documentos, llamadas, grupos, reacciones ni edición de mensajes.

El comportamiento dependerá del estado de la solicitud y de si se autorizó el contacto. La columna de contactos no incluye los que el prestador eligió publicar en su perfil:

| Estado de la solicitud | Lectura del historial | Envío de mensajes | Contactos externos |
|---|---:|---:|---:|
| `PENDIENTE` sin autorización | No aplica | No | Ocultos |
| `PENDIENTE` con contacto autorizado | Sí | Sí | Ocultos |
| `ACEPTADA` | Sí | Sí | Visibles para el cliente |
| `RECHAZADA` | Sí, si se autorizó el contacto | No | Ocultos |
| `CANCELADA` | Sí, si se contrató o se autorizó el contacto | No | Siguen visibles para el cliente si se contrató; ocultos si se canceló desde `PENDIENTE` |
| `COMPLETADA` | Sí | No | Siguen visibles para el cliente |

La solicitud revelará los contactos únicamente al cliente y siempre en su versión vigente: si el prestador los edita después, el cliente verá la versión editada. El prestador no accederá a contactos externos del cliente.

Los mensajes se asociarán directamente con la solicitud. Como el MVP admite un único hilo entre sus dos participantes y el estado del chat se deriva de la solicitud, no es obligatorio crear una entidad contenedora `Conversacion` en el modelo de datos.

## 10. Calificaciones y reputación

Cuando el prestador marque una solicitud como completada, el cliente y el prestador podrán calificarse mutuamente.

Cada calificación tendrá:

- Una puntuación de una a cinco estrellas.
- Un comentario opcional.
- La solicitud completada que la origina.
- El usuario que califica.
- El usuario calificado.
- El rol en el que fue evaluado el usuario.
- Fecha de creación.

Reglas principales:

- Calificar será opcional para ambas partes.
- La omisión de una calificación no producirá penalizaciones.
- Solo se podrá calificar después de completar la solicitud.
- Cada parte podrá emitir una sola calificación por solicitud.
- Una persona no podrá calificarse a sí misma.
- El cliente calificará al otro participante como prestador y el prestador calificará al otro participante como cliente.
- La reputación como cliente se calculará por separado de la reputación como prestador.
- Calificar exigirá que la cuenta de quien califica esté en estado `ACTIVA`.
- La reputación pública como prestador mostrará el promedio, la cantidad y el desglose por estrellas, y los comentarios que sus autores hayan decidido publicar (apartado 10.1).
- La reputación como cliente no será pública: solo la consultará el prestador destinatario de una solicitud, en cualquier estado de esta, para decidir si le ofrece el servicio.

### 10.1 Quién puede leer un comentario

Quien escribe un comentario sobre un prestador elegirá de forma expresa quién puede leerlo. Moica no marcará ninguna opción por esa persona y explicará, junto a cada una, qué dato se verá:

| Opción | Quién lee el comentario | Qué se ve de su autor |
|---|---|---|
| Público con mi nombre | Cualquiera, en el perfil del prestador | El nombre completo de su cuenta |
| Público y anónimo | Cualquiera, en el perfil del prestador | Nada: «Cliente anónimo», sin nombre, foto, enlaces ni identificadores |
| Privado | Su autor. Si lo reportaron cuando era público, también quien revisa ese caso | No se publica |

- **Las estrellas cuentan igual con las tres opciones.** La privacidad decide quién lee el texto, no el aporte al promedio.
- Junto a un comentario publicado se verán sus estrellas y el mes en que se calificó, sin el día ni la solicitud.
- Al elegir la opción anónima, Moica advertirá que lo escrito puede revelar quién es su autor: el prestador sabe a quién atendió.
- Los comentarios anteriores a esta regla son privados. Solo su autor podrá publicarlos; Moica no los publicará ni pedirá al prestador que lo autorice.
- El autor podrá cambiar su elección después. Volver a privado será siempre posible, también con la cuenta restringida; publicar exigirá una cuenta `ACTIVA`. El texto y las estrellas seguirán sin poder editarse.
- Suspender la cuenta de quien escribió, de forma temporal o permanente, no cambia sus comentarios publicados: siguen con el nombre o el anonimato que eligió, y sus estrellas siguen contando. Solo dejan de verse, o cambian, por una elección de su autor o por un retiro de moderación. Como con la cuenta suspendida no puede entrar, podrá volver a cambiarlos cuando la recupere.
- Volverlo privado no lo saca de un caso ya abierto: moderación conserva lo que se reportó para poder resolverlo. Un comentario que nadie reportó mientras era público no llega a moderación.
- El cambio vale desde ese momento. Moica dejará de mostrar la versión anterior y no la enlazará con la nueva, pero no puede borrar lo que alguien ya leyó o copió: el texto, las estrellas y el mes pueden permitir reconocerlo. Se advertirá antes de cambiarla.
- Una calificación sin comentario no tiene nada que publicar. Lo que un prestador escribe sobre un cliente siempre es privado, porque la reputación como cliente no es pública.
- Moica conservará siempre la autoría. De un comentario anónimo solo la verá la persona administradora que revise un reporte sobre él, y no podrá comunicarla a nadie.
- Los avisos de calificaciones ([#122](https://github.com/ceiba-ni/moica/issues/122)) no deberán llevar el texto de un comentario privado, la opción elegida ni el nombre de un autor anónimo.

No se requiere una entidad `Reputacion`: los promedios y cantidades podrán calcularse a partir de las calificaciones correspondientes a cada rol.

## 11. Reportes y moderación

El cliente y el prestador podrán reportar a la contraparte desde que exista la solicitud y en cualquier estado posterior, sin necesidad de haber conversado, ofertado ni contratado. No se podrá reportar a alguien con quien no exista una solicitud, salvo por un comentario publicado (apartado 11.6).

Cada reporte abrirá un caso de moderación, que funcionará como el expediente de la investigación. Cada participante podrá abrir como máximo un caso sobre su contraparte por solicitud. Cada caso incluirá:

- Solicitud relacionada.
- Usuario que reporta.
- Usuario reportado.
- Motivo.
- Descripción.
- Administrador responsable, cuando esté asignado.
- Estado actual.
- Resultado y resolución vigentes, cuando el caso esté cerrado.
- Medida administrativa vigente y su fecha de finalización, cuando corresponda.
- Fecha de apertura, fecha del cierre vigente y fecha de última actualización.

### 11.1 Estados del caso de moderación

```mermaid
stateDiagram-v2
    [*] --> Abierto: Participante reporta
    Abierto --> En_revision: Responsable asignado inicia la revisión
    En_revision --> Cerrado: Registra resultado y resolución
    Cerrado --> Reabierto: Responsable reabre (requiere apelación aceptada)
    Reabierto --> En_revision: Responsable asignado retoma la revisión
    Cerrado --> [*]
```

| Estado actual | Acción administrativa | Estado resultante | Significado |
|---|---|---|---|
| `ABIERTO`, `EN_REVISION` o `REABIERTO` | Asignar o reasignar responsable | Sin cambio | Indica qué administrador responde por el caso. No se admite sobre un caso `CERRADO`. |
| `ABIERTO` | Iniciar la revisión (solo el responsable asignado) | `EN_REVISION` | Un administrador analiza los hechos y antecedentes del caso. |
| `EN_REVISION` | Registrar el resultado y la resolución (solo el responsable asignado) | `CERRADO` | El caso posee un resultado, una resolución y una fecha de cierre vigentes. |
| `CERRADO` | Reabrir el caso, tras aceptar una apelación (solo el responsable asignado) | `REABIERTO` | La decisión previa deja de ser definitiva. |
| `REABIERTO` | Retomar la revisión (solo el responsable asignado) | `EN_REVISION` | El caso vuelve al análisis dentro del mismo expediente. |

Aceptar o rechazar una apelación no cambiará el estado del caso ni levantará la medida vigente: reabrir y revocar serán decisiones posteriores y separadas.

### 11.2 Resultado de la investigación

El estado expresa la etapa del proceso y el resultado expresa la decisión. Al cerrar un caso, el administrador registrará uno de estos dos resultados:

| Resultado | Significado |
|---|---|
| `PROCEDENTE` | La investigación confirmó que el caso amerita una decisión administrativa. |
| `DESESTIMADO` | La investigación concluyó que el caso no amerita una medida administrativa. |

### 11.3 Medidas administrativas

Las medidas formarán un catálogo con código estable, nivel de severidad, estado de cuenta resultante y la indicación de si exigen fecha de finalización. Las medidas consideradas incluyen:

- Advertencia.
- Restricción temporal de funciones.
- Suspensión temporal de la cuenta.
- Suspensión permanente ante conductas graves.

El catálogo nacerá vacío en una instalación nueva: ninguna migración ni carga de demostración crea medidas, de modo que una persona administradora deberá crearlas antes de poder aplicar la primera.

El caso conservará la medida vigente y la fecha en que termina, cuando sea temporal. Una revisión o una apelación podrá revocarla o sustituirla.

**Cuándo se aplica y cuándo se revoca.** Una medida solo podrá aplicarse desde un caso `CERRADO` con resultado `PROCEDENTE`. Revocarla, en cambio, no exigirá ningún estado del caso. Ambas acciones las ejecuta el administrador responsable del caso. Una medida temporal exige una fecha de finalización futura y una medida sin fin no admite fecha.

**Efecto sobre la cuenta.** Una medida sin estado de cuenta resultante, como una advertencia, deja la cuenta `ACTIVA`. Las suspensiones (`SUSPENDIDA_TEMPORAL` y `SUSPENDIDA_PERMANENTE`) bloquean el acceso, impiden iniciar sesión y revocan todas las sesiones abiertas. Una cuenta `RESTRINGIDA_TEMPORAL` conserva sus sesiones, pero:

- No podrá enviar, aceptar, rechazar ni completar solicitudes.
- No podrá enviar mensajes, calificar ni publicar un comentario que tenía privado.
- No podrá crear ni editar su perfil de prestador, sus servicios, su portafolio ni sus contactos, ni presentar solicitudes de verificación.
- Su perfil público y sus servicios dejarán de aparecer en el descubrimiento y no recibirá solicitudes nuevas.
- Conservará la consulta de su historial, la cancelación de solicitudes existentes y la posibilidad de reportar a una contraparte o un comentario publicado y de volver privados los suyos.

**Decisión manual.** En el MVP, una persona administradora revisa cada caso y decide manualmente si aplica, sustituye o revoca una medida. Moica no recomendará ni elegirá sanciones a partir de la reincidencia, del nivel de severidad ni de la cantidad de casos acumulados. El nivel de severidad del catálogo es un dato descriptivo que orienta a quien decide; no activa ninguna regla automática.

**Una sola medida vigente por cuenta.** Cada cuenta podrá tener como máximo una medida vigente. Si otro caso origina una nueva medida, el sistema advertirá cuál está vigente y exigirá una confirmación explícita para sustituirla; la revocación de la anterior y la aplicación de la nueva ocurrirán dentro de la misma operación. Al expirar o revocarse la única medida vigente, la cuenta volverá al estado `ACTIVA`.

**Expiración de medidas temporales.** El sistema sí podrá finalizar automáticamente una medida temporal que una persona ya eligió, cuando se alcance su fecha de finalización. Esto no equivale a seleccionar automáticamente una sanción: únicamente ejecuta el plazo de una decisión humana previa.

**Gestión del catálogo.** Las medidas podrán crearse, editarse, deshabilitarse y volver a habilitarse desde el área administrativa. Ninguna medida se eliminará físicamente: se deshabilitará para que deje de ofrecerse sin perder la trazabilidad de las decisiones anteriores.

### 11.4 Historial del caso

Cada caso conservará un historial de versiones. Cada evento administrativo cerrará la versión anterior y creará una nueva con la fotografía completa del caso y del estado de la cuenta afectada, de modo que las decisiones anteriores no se pierdan.

Los eventos registrados serán `CASO_ABIERTO`, `RESPONSABLE_ASIGNADO`, `ESTADO_CASO_CAMBIADO`, `RESOLUCION_REGISTRADA`, `MEDIDA_APLICADA`, `MEDIDA_REVOCADA`, `MEDIDA_EXPIRADA`, `APELACION_PRESENTADA`, `APELACION_ACEPTADA`, `APELACION_RECHAZADA` y `CASO_REABIERTO`.

El dominio conserva además el valor `ESTADO_CUENTA_CAMBIADO`, pero queda reservado y ninguna operación lo registra: el estado de la cuenta afectada viaja en todas las versiones del historial, de modo que las versiones `MEDIDA_APLICADA`, `MEDIDA_REVOCADA` y `MEDIDA_EXPIRADA` ya reflejan en qué estado quedó la cuenta.

Cada versión indicará si el evento lo originó un usuario, un administrador o el sistema.

La existencia de un caso no cambiará el estado de la solicitud. Tampoco ocasionará una sanción automática.

### 11.5 Apelaciones

Las apelaciones se presentarán mediante un canal externo indicado dentro de la aplicación, por ejemplo un correo de soporte mostrado junto al aviso de la medida. El MVP no incluirá un formulario de apelación para el usuario.

El administrador responsable registrará en el caso la apelación recibida por ese canal, solo sobre un caso `CERRADO` y sin otra apelación pendiente; la aceptará o la rechazará y, cuando proceda, reabrirá el mismo expediente, lo que exige que la apelación haya sido aceptada. Los eventos `APELACION_PRESENTADA`, `APELACION_ACEPTADA`, `APELACION_RECHAZADA` y `CASO_REABIERTO` quedarán registrados en el historial del caso aunque la comunicación con la persona haya ocurrido fuera de Moica.

### 11.6 Comentarios publicados

Cualquier persona con sesión iniciada podrá reportar un comentario publicado, haya participado o no en la solicitud, una vez por comentario y nunca el propio. Quien visita sin sesión podrá leerlo, pero no reportarlo. Un comentario privado o retirado no se podrá reportar.

El reporte abrirá un caso con el mismo ciclo que los demás, en el que la persona reportada es quien escribió el comentario. El expediente mostrará el comentario, su autor y el prestador, pero no la solicitud ni los mensajes privados. No lo llevará ni lo verá una persona administradora que lo haya escrito, recibido o reportado, aunque el caso lo haya abierto otra persona. Si lo reporta cuando ya lo llevaba, dejará de verlo, también en las pestañas que tuviera abiertas, y otra persona administradora deberá continuarlo, incluso si ya estaba cerrado.

- Reportar no retira el comentario ni sanciona a nadie.
- Desde un caso `CERRADO` como `PROCEDENTE`, el administrador responsable podrá retirar el comentario del perfil público indicando el motivo, y más tarde volver a mostrarlo.
- El retiro prevalece sobre la elección del autor: publicarlo de nuevo no lo deshace. El autor verá que se retiró y el canal para reclamar.
- Las estrellas de un comentario retirado siguen contando en el promedio.
- Retirar el comentario y aplicar una medida a la cuenta son decisiones separadas: suspender a su autor no lo retira ni le quita la firma, y levantar la suspensión no lo vuelve a mostrar si estaba retirado.

## 12. Estructura funcional del dominio

El siguiente inventario resume, por área funcional, las entidades del modelo lógico normalizado:

| Área | Elementos principales | Decisión |
|---|---|---|
| Identidad | `Usuario`, `Administrador`, `PerfilPrestador` | Toda cuenta actúa como cliente; el perfil añade la capacidad de ofrecer servicios y el rol administrativo habilita `/admin`. |
| Acceso | `Sesion`, `SegundoFactorUsuario` | Las sesiones expiran y pueden revocarse; el segundo factor es obligatorio para el rol administrativo. |
| Territorio | `Departamento`, `Municipio` | El MVP filtra Managua, pero conserva una estructura ampliable. |
| Perfil | `MedioContactoPrestador`, `TrabajoPortafolio`, `ImagenTrabajoPortafolio` | Contactos libres y trabajos vinculados directamente al perfil. |
| Verificación | `SolicitudVerificacionPrestador`, `DocumentoVerificacionPrestador` | Cada intento de verificación conserva su expediente documental privado; el nivel vigente se proyecta en `PerfilPrestador`. |
| Clasificación | `CategoriaServicio`, `SubcategoriaServicio` | Un servicio elige una subcategoría principal y, opcionalmente, una categoría secundaria. |
| Etiquetas | `EtiquetaServicioPublicado`, `EtiquetaConocida`, `EquivalenciaEtiqueta`, `RelacionEtiqueta` | Hasta cinco textos libres por servicio; el vocabulario conocido solo sugiere, agrupa y relaciona. |
| Oferta | `ServicioPublicado`, `ImagenServicioPublicado` | Imágenes opcionales y múltiples; publicación activa o inactiva. |
| Contratación | `SolicitudServicio`, `CambioEstadoSolicitud` | Se conserva el estado actual y cada transición. |
| Negociación | `OfertaSolicitud`, `PeticionContacto`, `AcuerdoServicio`, `AjusteAcuerdo`, `ConstanciaEmitida` | Solo existen la última oferta y el último cambio propuesto; cada petición de contacto se conserva, y un acuerdo o una constancia emitida no se modifican. |
| Comunicación | `MensajeSolicitud` | Cada mensaje pertenece directamente a una solicitud contratada o con contacto autorizado. |
| Reputación | `CalificacionUsuario` | Las reputaciones se calculan por rol; no se almacenan como entidad separada. La privacidad del comentario vive en la calificación. |
| Moderación | `CasoModeracion`, `MedidaAdministrativa`, `HistorialCaso` | El caso concentra lo vigente, las medidas forman un catálogo y el historial conserva cada versión. |

No se crearán tablas independientes `Cliente`, `Portafolio`, `Conversacion` ni `Reputacion` mientras no posean información o multiplicidad propias que lo justifiquen.

## 13. Módulos funcionales del MVP

| Módulo | Responsabilidad principal |
|---|---|
| Autenticación y usuarios | Registro, inicio de sesión, segundo factor, sesiones, identidad, autorización y estado de cuenta. |
| Perfiles de prestadores | Información profesional, tipo, municipio, cobertura, disponibilidad y contactos. |
| Portafolio | Gestión de trabajos e imágenes como sección del perfil. |
| Verificación de prestadores | Solicitudes por nivel, expediente documental privado, revisión manual y nivel vigente del perfil. |
| Servicios y categorías | Publicación, edición, consulta y clasificación jerárquica. |
| Descubrimiento | Exploración pública por texto, categoría, municipio, etiqueta y precio, con orden y páginas. |
| Solicitudes | Envío, ofertas, contratación con su acuerdo, cambios posteriores, rechazo, cancelación, finalización e historial. |
| Constancia | PDF de lo acordado para sus dos participantes y comprobación pública de su código. |
| Chat | Mensajes de texto persistentes, al contratar o antes con autorización de la contraparte. |
| Calificaciones | Evaluación bilateral y opcional después de completar el servicio. |
| Moderación | Apertura de casos, seguimiento de estados, resoluciones y medidas. |
| Área administrativa `/admin` | Revisión y resolución de casos e historial, dentro del mismo frontend. |

## 14. Recorrido demostrable del MVP

El MVP deberá permitir demostrar el siguiente ciclo:

1. Una persona crea una cuenta, que inicia con vista de cliente.
2. La cuenta crea un perfil de prestador, prepara su portafolio y sus servicios, y envía su expediente de verificación básica.
3. Un administrador con segundo factor verificado revisa el expediente y aprueba la verificación básica; el perfil se vuelve público con la insignia correspondiente y el prestador puede activar sus servicios, que entonces se vuelven públicos.
4. Opcionalmente, el prestador presenta documentación profesional y obtiene la insignia superior.
5. Otro usuario descubre un servicio mediante la navegación pública.
6. Después de iniciar sesión, envía una solicitud.
7. El prestador responde con una oferta y las partes contraofertan o piden conversar si lo necesitan.
8. Al aceptar la última oferta se contrata, se registra el acuerdo y se habilitan el chat y los contactos externos.
9. Las partes coordinan el trabajo, cambian el acuerdo si hace falta, descargan su constancia y el prestador lo marca como completado.
10. Ambas partes pueden calificarse de forma opcional.
11. En cualquier momento desde que existe la solicitud, cualquiera de los participantes puede abrir un caso de moderación.
12. Un administrador revisa el caso, registra su resultado y su resolución y, si corresponde, aplica una medida administrativa.

## 15. Fuera del alcance del MVP

Las siguientes funciones no se consideran necesarias para la primera versión:

- Proveedores de insumos, materia prima o equipos.
- Alquiler de equipos como oferta independiente.
- Publicaciones abiertas de necesidades y cotizaciones competitivas.
- Pagos o transacciones financieras dentro de Moica. Moica no cobra comisión:
  0 % al cliente y 0 % al prestador. Las decisiones posteriores, incluida la
  promoción de visibilidad (distinta del pago del servicio), están en
  [`post-mvp.md` §4](post-mvp.md#4-v12--pagos-en-modo-de-pruebas).
- Planes premium o límites diferenciados por suscripción.
- Mapas, GPS o geolocalización automática.
- Nombres históricos de departamentos o municipios.
- Calendarios y gestión avanzada de horarios.
- Expiración automática de solicitudes pendientes.
- Imágenes, audios, documentos o llamadas dentro del chat.
- Cifrado de extremo a extremo.
- Notificaciones avanzadas basadas en ubicación.
- OCR o extracción automática de datos de los documentos del expediente.
- Reconocimiento facial, prueba de vida o comparación biométrica.
- Consulta automática a bases de datos gubernamentales o de terceros para validar documentos.
- Proveedores externos de verificación de identidad.
- Verificación documental de las cuentas que solo actúan como clientes.
- Sanciones completamente automatizadas.
- Reglas de reincidencia, umbrales de severidad y recomendación o escalamiento automático de medidas.
- Formulario de apelación dentro de la aplicación.
- Aplicación móvil nativa.

Estas funciones podrán evaluarse para versiones futuras sin comprometer el alcance principal del MVP.

## 16. Reglas de negocio consolidadas

1. Toda cuenta ordinaria comienza con capacidad de actuar como cliente.
2. Una cuenta adquiere la capacidad de ofrecer servicios al crear un único perfil de prestador.
3. Una cuenta con perfil de prestador puede alternar vistas y también contratar a otros prestadores.
4. Ninguna cuenta puede solicitar un servicio publicado por sí misma.
5. El tipo de prestador es descriptivo y no modifica los permisos del MVP.
6. El MVP opera en el departamento de Managua; cada prestador y cada solicitud se relacionan con un municipio.
7. Un perfil de prestador tiene un municipio principal y una descripción libre de cobertura.
8. Un prestador no disponible no recibe nuevas solicitudes y sus servicios no aparecen habilitados para contratación.
9. Los medios de contacto son entradas libres, sin clasificación por plataforma. Se revelan al cliente que contrata y, si el prestador lo elige, a cualquiera que vea su perfil público.
10. El portafolio forma parte del perfil y contiene múltiples trabajos; cada trabajo puede tener varias imágenes.
11. La verificación se aplica al perfil de prestador; las cuentas que solo actúan como clientes no presentan documentación.
12. Todo perfil nace `SIN_VERIFICAR` y puede completarse y prepararse sin restricción, pero no aparece públicamente, no puede activar servicios ni recibe solicitudes hasta obtener la verificación básica. Todo servicio nace `INACTIVO`.
13. La verificación básica la concede una persona administradora tras revisar la documentación oficial de identidad de la persona responsable del perfil.
14. La verificación profesional es opcional, exige una verificación básica vigente y solo añade una insignia superior.
15. Solo puede existir una solicitud de verificación abierta del mismo nivel por perfil; una solicitud rechazada puede volver a presentarse con documentos corregidos y el perfil conserva el nivel que ya tenía.
16. Toda resolución de verificación es manual y exige rol administrativo con segundo factor verificado; un rechazo o una revocación exige registrar una observación.
17. Al revocarse la verificación básica, el perfil deja de ser público, sus servicios dejan de mostrarse y de admitir nuevas solicitudes aunque conserven el estado `ACTIVO`, y el nivel profesional deja de surtir efecto; las solicitudes ya contratadas conservan su flujo normal y las recibidas pendientes se cancelan, con o sin oferta, en la misma transacción. Revocar solo la profesional no cancela solicitudes.
18. Los documentos del expediente son privados: solo su propietario consulta los metadatos y solo un administrador con segundo factor verificado abre los archivos; la insignia es lo único público.
19. Un prestador puede publicar múltiples servicios.
20. Cada servicio pertenece a una subcategoría principal, admite una categoría secundaria, hasta cinco etiquetas opcionales y puede incluir varias imágenes.
21. Un servicio se publica con precio fijo, desde un mínimo o a convenir. Los dos primeros exigen importe en córdobas y unidad; el tercero no lleva ninguno de los dos.
22. Un servicio solo puede estar activo o inactivo, y nunca se elimina físicamente.
23. Solo un servicio activo de un prestador disponible, con cuenta activa y con verificación básica vigente puede mostrarse públicamente y recibir nuevas solicitudes; activarlo exige esas mismas condiciones.
24. La primera oferta la envía el prestador destinatario; una solicitud pendiente se contrata solo cuando la contraparte acepta la última oferta vigente, y ahí se registra el acuerdo 1. Solo el prestador puede rechazar la solicitud completa.
25. El cliente puede cancelar una solicitud pendiente sin indicar motivo.
26. Cualquiera de los participantes puede cancelar una solicitud contratada, pero debe indicar el motivo.
27. Solo el prestador puede marcar una solicitud aceptada como completada.
28. Las solicitudes rechazadas, canceladas y completadas no se reabren.
29. Las solicitudes pendientes no expiran automáticamente en el MVP.
30. Cada cambio de estado de la solicitud queda registrado en su historial.
31. El chat se habilita al contratar o antes, si una parte lo pide y la otra lo autoriza. Autorizarlo no contrata ni revela los contactos externos, que la solicitud muestra solo al cliente y solo tras contratar.
32. Al cerrarse una solicitud, el historial del chat que tuviera queda visible pero no admite mensajes nuevos; si se había contratado, los contactos siguen visibles para el cliente.
33. Cada parte puede emitir como máximo una calificación por solicitud completada.
34. Las calificaciones son opcionales y la reputación se calcula por separado como cliente y como prestador; la reputación como cliente solo la consulta el prestador destinatario de una solicitud.
35. Se puede reportar a la contraparte desde que existe la solicitud, en cualquier estado.
36. Cada participante puede abrir como máximo un caso de moderación sobre su contraparte por solicitud, y cada cuenta, uno por comentario publicado.
37. Los casos de moderación no generan sanciones automáticas ni alteran el estado de la solicitud.
38. El caso conserva su resultado, su resolución y su medida vigentes, y cada cambio queda registrado como una nueva versión de su historial.
39. Toda medida administrativa la elige manualmente una persona administradora; Moica no recomienda, selecciona ni escala sanciones por reincidencia, severidad o cantidad de casos.
40. Cada cuenta puede tener como máximo una medida vigente; aplicar otra exige advertir cuál está vigente y confirmar explícitamente su sustitución. Una medida solo se aplica desde un caso `CERRADO` como `PROCEDENTE`, y su revocación no depende del estado del caso.
41. Al expirar o revocarse la única medida vigente, la cuenta vuelve al estado `ACTIVA`.
42. El sistema puede finalizar automáticamente una medida temporal ya elegida por una persona, pero nunca decide una medida nueva.
43. El catálogo de medidas se gestiona desde el área administrativa; ninguna medida se elimina, solo se deshabilita.
44. Las apelaciones se presentan por un canal externo indicado en la aplicación; el administrador responsable registra lo recibido, lo resuelve y, si la aceptó, puede reabrir el caso. Aceptar una apelación no reabre el caso ni levanta la medida por sí solo.
45. Cada inicio de sesión crea una sesión registrada, con fecha de expiración propia.
46. Una sesión puede revocarse antes de expirar al cerrar sesión, al cambiar las credenciales o al aplicarse a la cuenta una medida de suspensión temporal o permanente.
47. El segundo factor TOTP es obligatorio para las cuentas con rol administrativo y opcional para el resto; `/admin` solo admite sesiones que lo hayan verificado.
48. La solicitud conserva el precio publicado que vio el cliente. Si cambia antes de enviarla, hay que revisar el nuevo; si cambia después, se muestran ambos.
49. Después de contratar rige el último acuerdo aceptado. Cualquiera de los dos participantes puede proponer un cambio con su motivo y solo la otra persona lo acepta; aceptarlo agrega un acuerdo y no modifica los anteriores.
50. Un servicio con un cambio sin responder solo se completa si el prestador confirma que se descarta y que rige el acuerdo vigente.
51. Solo los dos participantes descargan la constancia. Cualquier persona puede comprobar su código, sin ver nombres, montos ni condiciones.
52. Quien comenta sobre un prestador elige si el comentario es público con su nombre, público y anónimo o privado; sin elección expresa es privado. Las estrellas cuentan igual en los tres casos y los comentarios anteriores a esta regla siguen privados.
53. Retirar un comentario publicado exige un caso cerrado como procedente, no cambia el promedio y no se deshace publicándolo otra vez.

## 17. Dirección técnica preliminar

| Componente | Tecnología definida o considerada |
|---|---|
| Cliente PWA | React con TypeScript |
| Backend y API REST | Spring Boot con Java |
| Persistencia | PostgreSQL |
| Contenedores | Docker |
| Área administrativa | Ruta `/admin` dentro del mismo frontend React |

El MVP se desarrollará como un backend modular con una sola base de datos. Por el tamaño del equipo y el plazo del MVP, no se recomienda dividirlo en microservicios.

El chat almacenará los mensajes en PostgreSQL y protegerá su tránsito mediante HTTPS/TLS y controles de autorización. El administrador accederá únicamente mediante el área `/admin`, protegida por el rol administrativo y por el segundo factor.

## 18. Próximos pasos de análisis y diseño

1. Validar esta definición consolidada con el equipo.
2. Elaborar el DFD de nivel 0 a partir de los módulos y flujos definidos.
3. Descomponer la gestión de solicitudes en un DFD de nivel 1.
4. Construir el modelo entidad-relación conceptual.
5. Transformar el modelo al esquema lógico normalizado en tercera forma normal.
6. Documentar claves, restricciones y dependencias funcionales.
7. Generar el modelo físico y el DDL para PostgreSQL.
8. Elaborar los UML obligatorios: casos de uso, actividades y clases.
9. Definir los endpoints principales y las reglas de autorización.
10. Actualizar el README técnico con la arquitectura, instalación y variables reales.

## 19. Criterio de éxito del MVP

Moica tendrá un MVP demostrable cuando una cuenta pueda crear su perfil de prestador, obtener la verificación básica mediante la revisión de un administrador y publicar un servicio, y otra pueda descubrirlo, solicitarlo, acordar condiciones, comunicarse y completar el ciclo con una calificación opcional. Además, deberá existir un mecanismo funcional para abrir casos de moderación y permitir que un administrador los revise y los resuelva desde el área `/admin`.

---

Este documento representa la definición funcional acordada. Los diagramas, el modelo de datos y la API deberán derivarse de estas reglas y mantenerse alineados cuando el equipo apruebe cambios de alcance.
