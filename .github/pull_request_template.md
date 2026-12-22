<!--
Plantilla de Pull Request de Moica.

El título del PR sigue Conventional Commits, igual que los commits
(`Docs/Core/GIT_WORKFLOW.md`: la regla del título está en la sección 5 y el
formato con sus tipos, en la sección 3). El scope es opcional.
Ejemplos: `feat(auth): implementar inicio de sesión` o `docs: corregir enlaces`.

Borra las secciones que realmente no apliquen y escribe «No aplica» cuando
la sección aplique pero no haya cambios; no dejes casillas sin responder.
-->

## Objetivo

<!-- Qué resuelve este PR y qué recorrido funcional afecta. Una o dos frases. -->

## Tarjeta o issue

<!-- Enlace a la tarjeta de Trello o al issue. -->

## Cambios de base de datos

<!--
Migraciones Flyway agregadas (archivo y rango reservado), tablas o columnas
afectadas y procedimiento para aplicarlas. Escribe «No aplica» si no hay
cambios de esquema.
-->

- [ ] No hay cambios de esquema en este PR
- [ ] Hay migraciones y están en el mismo PR que el código que depende de ellas

## Consideraciones de autorización

<!--
Quién puede y quién no puede ejecutar cada acción nueva: rol, propiedad del
recurso, estado de cuenta y segundo factor cuando corresponda. Escribe
«No aplica» si el PR no toca endpoints ni datos protegidos.
-->

| Acción | Quién puede | Quién no puede | Dónde se aplica |
|---|---|---|---|
|  |  |  |  |

## Pruebas ejecutadas

<!-- Comandos reales y su resultado. No declares una prueba que no ejecutaste. -->

```text

```

- [ ] Pruebas positivas y negativas relevantes
- [ ] CI en verde

## Capturas

<!--
Obligatorias cuando cambia la interfaz: teléfono, tableta y escritorio.
Se adjuntan al PR mediante GitHub (arrastrar al cuerpo). No se guardan
en Docs/, frontend/, una carpeta Evidencias/ ni otra parte del repositorio,
salvo decisión documentada del equipo.
medidas.json (o medidas-*.json) sigue la misma regla.
Escribe «No aplica» si el PR no toca UI.
-->

## Variables de entorno nuevas

<!--
Nombre y para qué sirve cada variable, sin valores secretos. Confirma que
`.env.example` quedó actualizado.
-->

- [ ] No se agregaron variables
- [ ] Se agregaron y están documentadas en `.env.example` y en el `README.md`

## Evidencia

<!--
Si el PR cambia comportamiento: ruta de la ficha en `Docs/Dev/Evidencia/` y
resultado de `node scripts/evidencia.mjs validar --base origin/develop --entrega`.
Si es exclusivamente documental, escribe «Evidencia: no aplica — <motivo>».
Procedimiento: `Docs/Dev/Evidencia/README.md`.
-->

## Riesgos y pendientes

<!-- Lo que queda incompleto, lo que puede romperse y lo que se decidió posponer. -->

## Lista de verificación

- [ ] La rama nace de `develop` actualizado y no incluye cambios ajenos a la tarea
- [ ] Los commits siguen Conventional Commits con los tipos de `GIT_WORKFLOW.md`
- [ ] No hay secretos, `.env` reales, tokens ni credenciales versionados
- [ ] La evidencia real está en la ficha de `Docs/Dev/Evidencia/` (o el PR es exclusivamente documental y declara «Evidencia: no aplica — <motivo>»); la matriz solo recibe notas excepcionales
- [ ] La documentación afectada (README, variables, comandos) quedó al día
- [ ] Si hay ficha de evidencia, `validar` no muestra errores ciertos
- [ ] Las capturas y mediciones de UI están adjuntas al PR y no se versionaron como binarios de evidencia (solo si este PR cambia la interfaz)
- [ ] Otro integrante del equipo revisará este PR antes de integrarlo
