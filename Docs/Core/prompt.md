# Directrices y Estándares de Código para IA (MOICA MVP)

Este documento contiene las reglas estrictas de arquitectura y desarrollo para la fase MVP de MOICA. Cualquier asistente de IA o desarrollador del equipo debe apegarse a estas convenciones. No se deben introducir librerías no solicitadas ni cambiar la arquitectura sin aprobación.

## 1. Arquitectura General
- **Enfoque:** Monolito Modular (una sola base de datos). **Prohibido sugerir microservicios**.
- **Backend:** Java + Spring Boot (API REST).
- **Frontend:** React + TypeScript (PWA, Mobile-First).
- **Base de Datos:** PostgreSQL.

### Bibliotecas aprobadas en uso
Además de las que nombran las secciones siguientes, estas bibliotecas forman parte del MVP y se consideran aprobadas:

- Backend `io.jsonwebtoken:jjwt` (api, impl, jackson): firma y lectura del JWT de sesión.
- Backend `com.eatthepath:java-otp`: algoritmo TOTP del segundo factor.
- Backend `commons-codec`: codificación Base32 del secreto TOTP.
- Backend `software.amazon.awssdk:s3` y `apache5-client`: almacenamiento de objetos en Cloudflare R2 mediante su compatibilidad S3.
- Backend Flyway (`spring-boot-starter-flyway` y `flyway-database-postgresql`): migraciones versionadas del esquema.
- Frontend `react-router`: enrutado de la PWA.
- Frontend `react-hook-form`: estado y envío de formularios.
- Frontend `zod`: esquemas de validación de formularios y respuestas.
- Frontend `@hookform/resolvers`: integración de `zod` con `react-hook-form`.
- Frontend `qrcode.react`: código QR de la activación del segundo factor.
- Frontend `vite-plugin-pwa`: manifiesto y service worker de la PWA (desarrollo).
- Frontend `otpauth`: generación de códigos TOTP en las pruebas automatizadas (desarrollo).

## 2. Convenciones de Backend (Spring Boot)
- **Patrón Arquitectónico:** Arquitectura por Capas Clásica (Controller, Service, Repository, Entity). No usar Arquitectura Hexagonal en el MVP.
- **Autenticación:** JWT (JSON Web Tokens) asociados a una sesión registrada en la base de datos. El token transporta el identificador de su sesión, de modo que esta pueda expirar y revocarse; la autenticación no es puramente stateless.
- **Contraseña (D-SEC-02):** de 8 a 72 caracteres, con al menos una mayúscula, una minúscula, un número y un símbolo. Además, BCrypt impone un tope de implementación de 72 bytes UTF-8: los 8–72 siguen midiendo caracteres; el límite en bytes es adicional y evita que caracteres multibyte (acentos, eñes, emojis) hagan fallar a BCrypt.
- **Tipos de Datos Críticos:** 
  - IDs en `BIGINT` (en Java, `Long`) en las entidades transaccionales. Los catálogos pequeños usan tipos menores: `departamento`, `categoria_servicio` y `medida_administrativa` usan `SMALLINT` (`Short`); `municipio` y `subcategoria_servicio` usan `INTEGER` (`Integer`).
  - Instantes en `TIMESTAMPTZ` (en Java, `OffsetDateTime` o `Instant` para manejar UTC). Las fechas de calendario sin hora usan `DATE` (en Java, `LocalDate`): `fecha_preferida` de la solicitud de servicio y `fecha_realizacion` del trabajo de portafolio.
  - Campos de auditoría según las migraciones:
    - `fecha_creacion` y `fecha_actualizacion`: `perfil_prestador`, `trabajo_portafolio`, `servicio_publicado`, `solicitud_servicio` y `segundo_factor_usuario`.
    - Fecha de alta con otro nombre más `fecha_actualizacion`: `usuario` (`fecha_registro`), `solicitud_verificacion_prestador` (`fecha_solicitud`) y `caso_moderacion` (`fecha_apertura`).
    - Solo fecha de alta, por ser registros que no se editan o que se versionan: `sesion` (`fecha_inicio`), `cambio_estado_solicitud` (`fecha_cambio`), `mensaje_solicitud` (`fecha_envio`), `calificacion_usuario` (`fecha_creacion`), `historial_caso` (`fecha_registro`), `documento_verificacion_prestador` (`fecha_carga`), `administrador` (`fecha_asignacion`), `imagen_trabajo_portafolio` e `imagen_servicio_publicado` (`fecha_creacion`).
    - `medio_contacto_prestador` tiene `fecha_creacion` y no tiene `fecha_actualizacion`, aunque se edita.
    - Sin campos de auditoría: los catálogos `departamento`, `municipio`, `categoria_servicio`, `subcategoria_servicio` y `medida_administrativa` (este último se edita desde el área administrativa).

## 3. Convenciones de Frontend (React)
- **Gestión de Estado Global:** el estado del servidor y la sesión viven en la caché de `React Query`; no se usa un almacén global adicional (Zustand no está instalado). Prohibido usar Redux o Context API abusivamente.
- **Data Fetching y Caché:** `React Query` (@tanstack/react-query). Usarlo para todas las peticiones a la API REST.
- **Estilos y CSS:** **Vanilla CSS (CSS Modules)**. Prohibido usar TailwindCSS, MUI, Bootstrap o similares. El equipo de diseño requiere control total (pixel-perfect) para el *Urban & Trust Design*.
- **Implementación de Chat (MVP):** Se debe implementar mediante **Short Polling** utilizando el `refetchInterval` de React Query apuntando a un endpoint REST normal. **Prohibido configurar WebSockets en la fase MVP**.

## 4. Reglas de Negocio Clave
- **Sin geolocalización:** El municipio principal se elige del catálogo `Departamento → Municipio` (solo de departamentos habilitados); la descripción de cobertura es texto libre. Nada de mapas interactivos o coordenadas.
- **Sin pasarela de pagos:** Todo precio es referencial o "A convenir".
- **Privacidad de Contactos:** Los medios de contacto y el chat solo se habilitan cuando la solicitud pasa a estado `ACEPTADA`.

## 5. Verificación de Prestadores (Expediente Documental)
- **Revisión manual obligatoria:** Toda solicitud de verificación la resuelve una persona con rol administrativo cuya sesión haya verificado el TOTP. **Prohibido** introducir aprobación, rechazo o revocación automáticas.
- **Prohibido en el MVP sin aprobación expresa del equipo:** OCR o extracción automática de datos, reconocimiento facial, prueba de vida, comparación biométrica, consulta a bases gubernamentales o de terceros y cualquier SDK o API de un proveedor externo de verificación. No se incorporan de forma silenciosa "porque simplifican el flujo".
- **Distinto del segundo factor:** El TOTP protege el inicio de sesión; la verificación documental respalda la identidad o trayectoria de un `PerfilPrestador`. Son mecanismos separados y no se sustituyen entre sí.
- **Archivos admitidos:** JPEG, PNG y PDF, con un máximo configurable de 5 MB por archivo. El tipo MIME y el tamaño se validan en el backend, nunca solo en el navegador.
- **Almacenamiento privado:** Los archivos se guardan en un recurso privado detrás de un servicio de almacenamiento configurable. La base de datos persiste una clave opaca y los metadatos del documento; **prohibido** guardar el binario en PostgreSQL o una URL pública permanente.
- **Autorización:** Solo la persona propietaria del perfil envía documentos y consulta los metadatos de su expediente. Solo un administrador con TOTP verificado abre los archivos y resuelve la solicitud. La entrega de un archivo se hace mediante autorización en el backend y acceso temporal; **prohibido** exponer el almacenamiento directamente o publicar enlaces permanentes.
- **Superficie pública:** Lo único público es la insignia o nivel vigente del perfil. Documentos, números de identificación, claves de almacenamiento y observaciones administrativas nunca se devuelven en un endpoint público.

## 6. Seguridad de la Cuenta y Autorización
- **401 y 403 no son intercambiables:** `401` significa que ya no hay sesión (ausente, expirada o revocada) y `403` que la hay pero no alcanza. Cuando ya existe una sesión (cambio de contraseña, desactivación del segundo factor o verificación del código en una sesión provisional), una contraseña o un código de segundo factor equivocados devuelven `403`, nunca `401`: la sesión sigue viva y un `401` haría que la interfaz creyera que acaba de morir. En el inicio de sesión, donde todavía no hay sesión, unas credenciales equivocadas devuelven `401`.
- **Autorización cerrada por omisión:** en la cadena de seguridad, lo que no se declara exige una sesión plena. Agregar un endpoint sin pensar en sus permisos debe dejarlo protegido, no abierto.
- **Cambio de credenciales:** cambiar la contraseña o desactivar el segundo factor revoca **todas** las sesiones de la cuenta —incluida aquella desde la que se hizo el cambio— en la misma transacción, con motivo `CAMBIO_CREDENCIALES`.
- **Segundo factor TOTP:** se usa una biblioteca mantenida; **prohibido** implementar el algoritmo a mano. Los dígitos, el periodo y la tolerancia se declaran en un solo lugar (`moica.segundo-factor.*`) y son los mismos que anuncia la URI `otpauth://`.
- **Secreto TOTP:** se genera con una fuente criptográficamente segura y se guarda cifrado con AES-GCM y un nonce aleatorio por cifrado, con una clave que llega por variable de entorno. Una configuración ausente o inválida impide el arranque. El secreto solo sale de Moica una vez, al iniciar la activación y hacia la propia persona autenticada; después no se puede recuperar.
- **Sesión provisional:** cuando la cuenta tiene el segundo factor `ACTIVO`, la sesión recién abierta solo puede consultarse, verificar su código y cerrarse. Verificar completa **esa** sesión, no las demás de la cuenta. `segundoFactorVerificado = false` por sí solo no significa «provisional»: hay que mirar también la configuración de la cuenta.
- **Rol administrativo:** **prohibido** el registro público de administradores, un endpoint de promoción, una contraseña fija o un secreto versionado. El rol se asigna al arrancar, de forma idempotente, sobre una cuenta ordinaria ya registrada que indica una variable de entorno.
- **Estado de cuenta:** `Usuario.estadoCuenta` es una proyección operativa que solo cambia la moderación. Las suspensiones bloquean el acceso; quien las lea no las recalcula ni las expira por su cuenta.
- **Ocultar un control en React no es autorización.** Toda regla se aplica en el backend y se prueba allí; la interfaz solo evita proponer algo que el servidor va a rechazar.

## 7. Evidencia visual de Pull Requests
La evidencia visual de un PR no forma parte del árbol fuente. Antes de versionar PNG, JPG, WebP o `medidas*.json` generados al validar la interfaz, consultar `Docs/Core/GIT_WORKFLOW.md` y `.github/pull_request_template.md`. Por defecto se adjuntan al PR; no se hace commit.
