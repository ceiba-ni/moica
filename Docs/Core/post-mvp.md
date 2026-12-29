# Hoja de ruta posterior al MVP de Moica

Este documento fija **qué entra en cada versión, qué se decidió y por qué**.
El trabajo concreto se sigue en los issues de GitHub y en el tablero
[Hoja de ruta de Moica](https://github.com/orgs/ceiba-ni/projects/1). Para no
duplicar tareas, aquí solo se enlazan.

Foco del producto: **prestadores de servicios y personas que buscan quién les
haga un trabajo**. La conexión con proveedores de materia prima o equipos queda
descartada por ahora (sección 5).

Cuando el plan cambie, este documento se actualiza en el mismo PR que la
decisión. Si una fecha compromete la calidad, gana la calidad.

Última revisión: 26 de diciembre de 2026.

## 1. Plan hasta febrero de 2027

| Versión | Fecha objetivo | Milestone |
|---|---|---|
| v1.0 — Versión consolidada | 31 de enero, en producción | [v1.0](https://github.com/ceiba-ni/moica/milestone/1) |
| v1.1 — Mapa de cobertura | 26 de febrero | [v1.1](https://github.com/ceiba-ni/moica/milestone/2) |
| v1.2 — Pagos en modo de pruebas | 26 de febrero, flexible | [v1.2](https://github.com/ceiba-ni/moica/milestone/3) |

Las tres entregas son escalonadas: si algo de febrero se atrasa, la versión
consolidada ya está publicada y no queda bloqueada.

**Reparto habitual:** Erving Miranda lleva el backend y Roberto Tercero el
frontend. Roberto lleva además el tema de pagos (proveedor y flujo); el
backend de pagos lo hace Erving.

**Calendario:**

| Período | Trabajo |
|---|---|
| 9–15 de diciembre | Revisar la app contra marketing y diseño, lo que congela el alcance de la v1.0. Investigar proveedores de pago y de correo |
| 16 de diciembre – 10 de enero | Tareas chicas e independientes. Pruebas técnicas de PostGIS y de la biblioteca de mapas. Cuenta de pruebas del proveedor de pagos |
| 11–24 de enero | El grueso de la v1.0 |
| 25–31 de enero | Solo pruebas, correcciones y publicación de la v1.0 |
| 1–19 de febrero | Mapa y pagos en paralelo |
| 20–26 de febrero | Pruebas finales y publicación de las versiones 1.1 y 1.2 |

## 2. v1.0 — Versión consolidada

Cumplir todo lo que la app ya promete, sin agregar funciones nuevas. La
revisión de marketing y diseño
([#64](https://github.com/ceiba-ni/moica/issues/64)) congela el alcance: lo que
aparezca después pasa a la versión siguiente.

- **Páginas del encabezado y del pie**
  ([#66](https://github.com/ceiba-ni/moica/issues/66)). Se construyen las once:
  «Cómo funciona», «Para empresas», «Trabaja con nosotros», «Blog», «Centro de
  ayuda», «Seguridad», «Términos y condiciones», «Privacidad», «Conviértete en
  proveedor», «Recomendaciones» y «Eventos». Blog, Eventos y Recomendaciones
  toman su contenido de archivos de texto dentro del repositorio, sin sistema de
  gestión de contenidos. Falta definir quién escribe las primeras entradas.
- **Textos legales** ([#65](https://github.com/ceiba-ni/moica/issues/65)).
  Borrador propio de Términos y Privacidad, revisado por alguien con
  conocimiento legal. Es prioritario aunque no se maneje dinero real: desde la
  v1.0 Moica trata documentos de identidad y otros datos personales. En
  Nicaragua aplica la Ley 787 de protección de datos personales.
- **Recuperación de contraseña y verificación del correo**
  ([#74](https://github.com/ceiba-ni/moica/issues/74)). Ambas comparten el
  envío de correos. El buzón local solo sirve para pruebas. Siguen pendientes
  en #75 la comparación de proveedores a cargo de Arven (Resend es candidato),
  remitente, dominio, SPF/DKIM y prueba externa.
  Para #77 se acordó la siguiente política futura, aún sin implementar.
  - **33B.** Sin confirmar el correo se podrá explorar, iniciar sesión, completar
    el perfil y guardar favoritos donde existan. Solicitar o publicar servicios
    e iniciar la verificación del prestador requerirán correo confirmado
    además de las condiciones vigentes.
  - **34A.** Las cuentas preexistentes, incluidas las ficticias, se considerarán
    confirmadas. Las nuevas ordinarias requerirán confirmación. Las futuras
    cargas de demo fijarán el estado explícitamente, sin excepciones por dominio.
- **«Recordarme»** ([#80](https://github.com/ceiba-ni/moica/issues/80)).
  - Marcado: la sesión dura siete días, como hoy.
  - Sin marcar: la cookie se borra al cerrar el navegador y el servidor vence
    la sesión a las 12 horas.
- **Cancelar las solicitudes pendientes al revocar la verificación básica**
  ([#81](https://github.com/ceiba-ni/moica/issues/81)). Decidido: pasan a
  `CANCELADA` en la misma operación que la revocación, con un motivo en el
  historial. Las solicitudes ya aceptadas no cambian.
- **Responsividad y consistencia** de todas las pantallas
  ([#82](https://github.com/ceiba-ni/moica/issues/82)).
- **PWA instalada** en Android y Linux, no solo usada en el navegador
  ([#83](https://github.com/ceiba-ni/moica/issues/83)).
- **Alojamiento y producción**
  ([#84](https://github.com/ceiba-ni/moica/issues/84)). La primera opción es
  seguir en Railway, si sus costos y su soporte de PostGIS convienen.
  Producción se reactiva con un espacio de trabajo compartido, dominio propio y
  un correo de soporte de Ceiba.
- **Comando para cargar los datos de demostración en local**
  ([#85](https://github.com/ceiba-ni/moica/issues/85)).
- **Protección de ramas** ([#86](https://github.com/ceiba-ni/moica/issues/86)):
  `develop` protegida también contra *force-push*, y borrado automático de las
  ramas al mergear.
- **Pruebas y publicación** del 25 al 31 de enero
  ([#87](https://github.com/ceiba-ni/moica/issues/87)).

### Si queda margen antes de enero

Tres mejoras continúan la búsqueda de [#118](https://github.com/ceiba-ni/moica/issues/118).
Tienen la misma prioridad entre sí y están **en espera**: solo se toman si el
alcance comprometido de la v1.0 termina con margen antes de enero, y entonces van
antes de adelantar el mapa o los pagos. Si no hay margen quedan pendientes, sin
bloquear la v1.0 ni mover sus fechas. La semana de
[#87](https://github.com/ceiba-ni/moica/issues/87) sigue reservada para pruebas,
correcciones y publicación, sin funciones nuevas.

- Relacionar etiquetas según su uso conjunto
  ([#169](https://github.com/ceiba-ni/moica/issues/169)), como complemento de las
  relaciones elegidas a mano.
- Rotar los servicios al explorar sin consulta ni orden elegido, para dar
  oportunidades a prestadores nuevos
  ([#133](https://github.com/ceiba-ni/moica/issues/133)). La prioridad es solo de
  esa rotación: el resto de #133 conserva su planificación.
- Estimar el costo de un trabajo según cantidades y tarifas comparables
  ([#170](https://github.com/ceiba-ni/moica/issues/170)).

## 3. v1.1 — Mapa de cobertura

Issue principal: [#88](https://github.com/ceiba-ni/moica/issues/88).

Reemplaza la descripción de cobertura en texto libre por un área en el mapa:

1. El prestador marca en el mapa un punto base y elige un radio en kilómetros.
2. El área es el círculo que forman ese punto y ese radio, recortado al
   territorio permitido, salvo que el prestador indique que atiende fuera de
   él. Un círculo respeta mejor las distancias reales que una extensión igual
   hacia los cuatro puntos cardinales.
3. El cliente ve los servicios cuyo área incluye su ubicación, ordenados por
   distancia.

El perfil público nunca revela el punto base exacto. PostGIS, la extensión
geográfica de PostgreSQL, resuelve los recortes y las búsquedas. La biblioteca
de mapas se elige entre Leaflet y MapLibre, con teselas de OpenStreetMap y sin
costo por uso. La descripción en texto se conserva como complemento.

**Antes de programar hay que decidir**
([#89](https://github.com/ceiba-ni/moica/issues/89)):

- si se sigue limitado a Managua o se habilitan más departamentos;
- el radio máximo;
- cómo mostrar la cobertura sin que se pueda deducir la ubicación del
  prestador.

**Fuera de la v1.1:** elegir municipios completos o dibujar el contorno a mano,
para zonas irregulares.

## 4. v1.2 — Pagos en modo de pruebas

Issue principal: [#97](https://github.com/ceiba-ni/moica/issues/97).

Ceiba no estará constituida legalmente en febrero, así que los pagos llegan
funcionando **solo en el modo de pruebas del proveedor**, sin dinero real. Cobrar
de verdad exige una cuenta de comercio, que normalmente requiere una empresa
constituida y una cuenta bancaria. Febrero es el objetivo, pero no se fuerza si
compromete la calidad del mapa.

**Decidido** ([#98](https://github.com/ceiba-ni/moica/issues/98)): Moica cobra
**0 % de comisión al cliente y 0 % al prestador**, sin importar el importe del
servicio.

**Antes de implementar hay que definir** (también en #98):

- cómo se acuerda el precio y en qué momento se paga;
- qué pasa con el pago si la solicitud se cancela;
- cómo funcionan los reembolsos y las disputas.

**Promoción de visibilidad (aprobada, sin implementar).** Es la única venta
prevista: la aparición prioritaria en búsquedas, con como máximo una «Promoción
pagada» en la primera página. No altera la reputación, las calificaciones, las
insignias ni el orden orgánico de los demás servicios. Comprar una promoción y
pagar un servicio son operaciones distintas: la compra no es una comisión y no
condiciona el pago. Las condiciones comerciales se investigan en
[#129](https://github.com/ceiba-ni/moica/issues/129) y la prueba, oculta al
público y sin cobros ni créditos reales, está en
[#130](https://github.com/ceiba-ni/moica/issues/130).

El proveedor tiene que operar con comercios de Nicaragua
([#99](https://github.com/ceiba-ni/moica/issues/99)). Varios proveedores
internacionales no lo hacen.

## 5. Después de febrero

### 5.1 Prioridades siguientes

- **Chat en tiempo real** ([#104](https://github.com/ceiba-ni/moica/issues/104)):
  WebSockets en lugar de consultar la API cada pocos segundos.
- **Notificaciones** ([#105](https://github.com/ceiba-ni/moica/issues/105)):
  avisar de solicitudes, mensajes, verificaciones y medidas. Falta decidir los
  canales: dentro de la app, por correo o como notificación push de la PWA.

### 5.2 Ideas propuestas, sin fecha ni issue

Se crea un issue para cada una cuando se decida tomarla:

- **Pagos con dinero real**, cuando Ceiba esté constituida.
- **Mapa:** elegir municipios completos o dibujar el contorno de la cobertura.
- **Expiración de solicitudes ignoradas:** cancelar las pendientes que el
  prestador no responde en un plazo razonable. No debe confundirse con la
  expiración de sesiones, que ya forma parte del MVP.
- **Archivos en el chat:** imágenes, audios y documentos.
- **Cifrado de extremo a extremo** del chat. Antes hay que resolver cómo
  accedería la moderación a los mensajes de un caso reportado.
- **Temas visuales e ilustraciones vectoriales**, incluido un modo oscuro, a
  definir con el área de diseño.
- **Idiomas:** inglés y, si es viable, chino.
- **Aplicación móvil nativa**, cuando la PWA instalada se quede corta.
- **README breve y wiki**, si el repositorio sigue siendo público. El contrato
  de API, las decisiones técnicas y el modelo de datos seguirían versionados
  junto al código.
- **Moderación automatizada.** Sus reglas todavía no están definidas:
  - comprobaciones y reportes automáticos de cumplimiento;
  - detección de reincidencia;
  - umbrales de severidad. Hoy el nivel de severidad es solo descriptivo;
  - recomendación o escalamiento automático de medidas. No debe confundirse
    con la expiración de una medida temporal ya elegida por una persona, que sí
    forma parte del MVP.
- **Verificación automatizada de prestadores.** La verificación manual en dos
  niveles ya forma parte del MVP; las candidatas a automatizar son:
  - OCR y extracción de datos;
  - prueba de vida y biometría;
  - consultas a bases de datos externas;
  - un proveedor externo de identidad;
  - renovación y caducidad automática de niveles.

### 5.3 Descartado por ahora

- **Proveedores de insumos.** Conectar con proveedores de materia prima o
  equipos queda fuera: Moica se concentra en prestadores de servicios y en
  quienes los contratan.
