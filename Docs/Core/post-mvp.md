# Hoja de ruta posterior al MVP de Moica

Este documento reúne lo que queda fuera del MVP y el trabajo que el equipo de
Ceiba prevé para las siguientes fases. Es la única lista de trabajo futuro del
proyecto: lo que ya está implementado no figura aquí, y lo que se implemente
debe retirarse de esta lista en el mismo PR.

Cada punto lleva un estado:

- **Decidido:** el equipo aprobó el comportamiento y queda pendiente de
  implementar.
- **Propuesto:** idea registrada que todavía debe evaluarse por su costo, su
  fiabilidad y, cuando corresponda, sus implicaciones legales antes de
  aprobarse.

Última revisión: 9 de diciembre de 2026.

## 1. Experiencia y producto

### 1.1 Completar las páginas pendientes — Propuesto

Once enlaces del encabezado y del pie todavía apuntan a anclas de maqueta sin
página detrás: «Cómo funciona», «Para empresas», «Trabaja con nosotros»,
«Blog», «Centro de ayuda», «Seguridad», «Términos y condiciones», «Privacidad»,
«Conviértete en proveedor», «Recomendaciones» y «Eventos». Términos y
condiciones y Privacidad son los prioritarios, porque una plataforma con
cuentas y datos personales debe publicarlos. Al construirlas, se revisa que
todas las pantallas compartan componentes y estilos y que funcionen en
teléfono, tableta y escritorio.

### 1.2 Recuperación de contraseña — Propuesto

Hoy el enlace «¿Olvidaste tu contraseña?» está deshabilitado a propósito. El
flujo enviaría por correo un enlace de un solo uso y de corta duración, y al
cambiar la contraseña revocaría todas las sesiones, igual que el cambio de
clave actual (D-SEC-02 en `Docs/Dev/DecisionesTecnicas.md`). La casilla
«Recordarme» tampoco tiene efecto, porque la sesión siempre dura siete días:
hay que darle un comportamiento real o retirarla.

### 1.3 Temas visuales e ilustraciones vectoriales — Propuesto

Definir con el área de diseño la vectorización de las ilustraciones e
interfaces y la personalización por temas, incluido un modo oscuro. Los colores
ya viven en variables CSS, así que un tema nuevo consiste sobre todo en definir
otra paleta y comprobar su contraste.

### 1.4 Idiomas — Propuesto

Ofrecer una versión nativa en inglés y, si resulta viable, en chino. Supone:

- extraer todos los textos de la interfaz a archivos de traducción;
- traducir los mensajes de error, apoyándose en que la API ya devuelve códigos
  estables;
- adaptar los formatos de fecha y de moneda (córdobas);
- aceptar que el contenido que escriben las personas usuarias, como servicios,
  mensajes o reseñas, no se traduce.

### 1.5 Aplicación móvil nativa — Propuesto

Llevar la experiencia de la PWA a una aplicación publicada en las tiendas de
aplicaciones, cuando la PWA instalada se quede corta.

## 2. Contratación y pagos

### 2.1 Cancelar las solicitudes pendientes al revocar la verificación — Decidido

Cuando una persona administradora revoca la verificación básica de un
prestador, sus solicitudes en `PENDIENTE` pasan automáticamente a `CANCELADA`
en la misma operación. Cada cancelación queda en el historial con un motivo que
explica la revocación. Hoy esas solicitudes quedan pendientes: el prestador ya
no puede aceptarlas, pero sí rechazarlas, y el cliente puede cancelarlas. Las
solicitudes ya aceptadas no cambian.

### 2.2 Expiración de solicitudes ignoradas — Propuesto

Una tarea programada cancelaría las solicitudes pendientes que el prestador no
responde en un plazo razonable. No debe confundirse con la expiración de
sesiones, que ya forma parte del MVP.

### 2.3 Pagos dentro de Moica — Propuesto

Permitir pagar el servicio en la aplicación, con la posibilidad de retenciones o
comisiones. Antes de diseñarlo hay que elegir un proveedor de pagos que opere
en Nicaragua y definir reembolsos, disputas y obligaciones fiscales.

### 2.4 Proveedores de insumos — Propuesto

Ampliar Moica más allá de la contratación de servicios, para conectar también
con proveedores de materia prima y equipos.

## 3. Mapa y área de cobertura — Propuesto

Reemplazar la descripción de cobertura en texto libre por un área en el mapa:

1. El prestador marca en el mapa un punto base y elige un radio en kilómetros.
2. El área es el círculo que forman ese punto y ese radio, recortado
   automáticamente al departamento y al país, salvo que el prestador indique
   que también atiende fuera de ellos. Un círculo respeta mejor las distancias
   reales que una extensión igual hacia los cuatro puntos cardinales.
3. Para zonas irregulares, como una costa o una zona industrial, el prestador
   puede elegir municipios completos o dibujar el contorno a mano.
4. El cliente ve los prestadores cuya área incluye su ubicación, ordenados por
   distancia.

Por privacidad, el perfil público muestra el área aproximada, nunca el punto
base exacto. En el plano técnico, PostGIS (la extensión geográfica de
PostgreSQL) resuelve los recortes y las búsquedas por distancia, y los límites
administrativos pueden tomarse de fuentes abiertas como OpenStreetMap. Hay que
elegir entre una biblioteca de mapas abierta (Leaflet o MapLibre con
OpenStreetMap) y un servicio comercial (Google Maps o Mapbox), comparando el
costo por uso. La descripción en texto se conserva como complemento.

## 4. Comunicación

### 4.1 Chat en tiempo real — Propuesto

Hoy el chat consulta la API cada pocos segundos. Se reemplazaría por WebSockets
bidireccionales (Spring WebSockets y STOMP), con manejo de desconexiones y
presencia en línea.

### 4.2 Archivos en el chat — Propuesto

Admitir imágenes, audios y documentos en la conversación, con las mismas
validaciones de tipo y tamaño que ya se aplican a las imágenes públicas.

### 4.3 Cifrado de extremo a extremo — Propuesto

Cifrar los mensajes del chat de extremo a extremo. Debe resolverse antes cómo
seguiría la moderación accediendo a los mensajes de un caso reportado.

## 5. Moderación y cumplimiento normativo — Propuesto

En el MVP, una persona administradora revisa cada caso y decide cada medida.
Las capacidades siguientes quedan fuera y **sus reglas todavía no están
definidas**: deben diseñarse y aprobarse antes de implementarlas.

- **Automatización del cumplimiento normativo:** comprobaciones y reportes
  automáticos sobre las cuentas y los casos.
- **Detección y reglas de reincidencia:** identificar conductas repetidas y las
  consecuencias que se deriven de ellas.
- **Umbrales de severidad:** criterios que asocien un nivel de severidad con
  una consecuencia. Hoy el nivel de severidad del catálogo es solo descriptivo.
- **Recomendación, selección o escalamiento automático de medidas:** que Moica
  proponga, elija o agrave una medida sin la decisión de una persona. No debe
  confundirse con la expiración automática de una medida temporal ya elegida
  por una persona, que sí forma parte del MVP.

## 6. Verificación automatizada de prestadores — Propuesto

La verificación manual en dos niveles ya forma parte del MVP; lo que se pospone
es automatizarla. Ninguna de estas mejoras está aprobada:

- **OCR y extracción de datos:** leer los campos del documento para prellenar
  la revisión.
- **Prueba de vida y biometría:** comparar el rostro del documento con el de la
  persona o detectar su presencia real durante la carga.
- **Consultas externas:** contrastar la documentación con bases de datos
  gubernamentales, gremiales o de terceros.
- **Proveedor externo de identidad:** delegar total o parcialmente la
  verificación en un servicio especializado.
- **Renovación y caducidad automática de niveles:** revalidar periódicamente
  una verificación vigente sin intervención humana.

## 7. Infraestructura, operación y repositorio

### 7.1 Alojamiento de producción — Propuesto

El despliegue en Railway está inactivo desde octubre de 2026. Antes de
reactivarlo conviene comparar alternativas, con estos criterios: costo, región
cercana a Nicaragua, copias de seguridad de PostgreSQL y acceso de
administración para ambos owners. Hay tres caminos:

- **Seguir en Railway** con un espacio de trabajo compartido.
- **Separar las piezas:** frontend en un servicio de sitios estáticos, como
  Vercel, más backend en contenedor y una base de datos gestionada. Vercel
  sirve para el frontend, pero no ejecuta el backend Java ni aloja
  PostgreSQL. Para conservar el mismo origen que exige D-DEP-01, el frontend
  debe reenviar `/api` al backend.
- **Un servidor propio (VPS) con Docker Compose:** más control y menos costo,
  a cambio de más mantenimiento.

Al reactivar producción hay que configurar un correo de soporte de Ceiba en
`MOICA_SOPORTE_CANAL`, en lugar del actual de la etapa anterior.

### 7.2 Acceso compartido a la configuración — Propuesto

Las dos personas owners deben poder administrar todo sin depender una de la
otra. En GitHub queda resuelto cuando ambas sean owners de la organización
`ceiba-ni`. En el proveedor de despliegue requiere un espacio de trabajo
compartido, no un proyecto en una cuenta personal.

### 7.3 Datos de demostración en local con un comando — Propuesto

Hoy los datos de demostración se cargan al arrancar el backend con
`MOICA_SEED_DEMO_ENABLED=true`. Se añadiría un comando único, por ejemplo
`npm run seed` o `node scripts/seed.mjs`, que levante la base local y cargue
los datos sin tocar variables a mano. La carga ya es idempotente, así que
puede repetirse sin duplicar nada.

### 7.4 Higiene de ramas — Propuesto

- Activar en el repositorio el borrado automático de las ramas al mergear sus
  PR. Es una opción del repositorio, no un ruleset.
- Proteger `develop` también contra *force-push*. Hoy solo está protegida
  contra el borrado; `main` ya está protegida contra ambas cosas.

## 8. Documentación y calidad

### 8.1 README breve y wiki — Propuesto

Si el repositorio sigue siendo público, acortar el README y hacerlo más visual
(colores, imágenes y animaciones), tomando como referencia el de PyGebra, y
llevar las guías extensas a la wiki. La wiki no pasa por PR ni por CI, así que
el contrato de API, las decisiones técnicas y el modelo de datos deberían seguir
versionados junto al código.

### 8.2 Alinear marketing y diseño con lo implementado — Propuesto

Revisar `Docs/Marketing/` y `Docs/Design/` contra la aplicación actual. Esos
documentos no entraron en la auditoría de diciembre de 2026. Lo que no coincida
se corrige en el documento o se registra como tarea en esta lista.

### 8.3 Probar la PWA instalada — Propuesto

Instalar la PWA en un teléfono Android y en un escritorio Linux, no solo usarla
en el navegador, y comprobar:

- el icono y el nombre al instalarla;
- que abra en su propia ventana;
- el comportamiento sin conexión;
- que reciba las actualizaciones de versión.
