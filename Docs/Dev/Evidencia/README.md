# Evidencia por entrega

**Norma de evidencia por entrega (#136).** Este es el único documento que explica el procedimiento; los demás solo lo enlazan. **Entra en vigor al integrarse en `develop`**, tras la aprobación humana del equipo. Desde entonces, las entregas nuevas aplicables registran su evidencia en una ficha independiente de esta carpeta, y [`MatrizCumplimiento.md`](../MatrizCumplimiento.md) queda como registro histórico del MVP: no se rellena con entregas nuevas y nunca se sobrescribe evidencia previa. Un PR abierto antes de esa integración puede terminar con la política anterior (filas de la matriz) y no necesita ficha.

## Para qué sirve

Una **ficha** responde, para una entrega, cuatro preguntas: qué capacidad cambió, qué decisión y qué requisito la respaldan, qué pruebas la comprueban y qué texto anterior deja de describir el comportamiento. Cada ficha es un archivo Markdown que GitHub muestra sin generar nada, y una herramienta local permite crearla, buscarla y validarla sin escribir `grep`.

- Una entrega con comportamiento nuevo o cambiado lleva **una** ficha: `Docs/Dev/Evidencia/<clave>.md`.
- Un PR **exclusivamente documental** (sin cambios de código, pruebas ni comportamiento) puede declarar «Evidencia: no aplica — <motivo>»; el motivo se revisa como el resto del PR. Un PR mixto no se considera documental.
- No se piden fichas retroactivas para el historial del MVP: sigue en la matriz y en los PR.
- La matriz solo recibe una **nota excepcional** (ver «Nota en la matriz») cuando una entrega sustituye una regla y una lectura histórica induciría a error. El texto anterior se conserva y nunca se sobrescribe evidencia previa.
- El índice se genera cuando se necesita y **no se versiona**.
- La CI es informativa al inicio: muestra los hallazgos y no bloquea la integración. Endurecerla requiere una decisión posterior.

## Flujo

Solo hacen falta Node 22 y Git. Las órdenes son iguales en PowerShell y en Bash; lo que empieza por `#` va entre comillas.

```text
node scripts/evidencia.mjs ayuda
node scripts/evidencia.mjs crear --clave recordarme --issue 80
node scripts/evidencia.mjs completar --clave recordarme --pr 110
node scripts/evidencia.mjs buscar "Recordarme"
node scripts/evidencia.mjs buscar "#81" --ref origin/develop
node scripts/evidencia.mjs indice
node scripts/evidencia.mjs validar
node scripts/evidencia.mjs validar --base origin/develop --entrega
```

1. **Crear.** Con la rama de la entrega abierta, `crear --clave <clave> --issue <N>` escribe un borrador válido. Sin `--clave` propone una a partir de la rama. La clave son minúsculas, dígitos y guiones, máximo 60 caracteres. Si ya existe en el árbol o en `origin/develop`, no crea nada y sugiere `<clave>-<issue>` o `<clave>-2`. Nunca sobrescribe ni renombra.
2. **Escribir.** Rellena a mano lo que está en `pendiente`: capacidad, requisito, decisión y los controles. La herramienta no inventa datos ni resultados.
3. **Probar y anotar.** Ejecuta las pruebas de la entrega. En cada control anota el commit probado y lo que viste. El commit probado es anterior al que añade la ficha.
4. **Validar.** `validar` revisa la ficha mientras se escribe (borrador). Con `--entrega` exige el PR y al menos un control ejecutado o afirmado.
5. **Completar.** Cuando exista el PR, `completar --clave <clave> --pr <N>` cambia solo la línea `PR: pendiente`. Repetirlo con el mismo número no hace nada.
6. **Consultar.** `buscar` y `indice` leen el árbol de trabajo o, con `--ref`, otra referencia Git sin cambiar de rama.

Si en PowerShell las tildes salen deformadas, ejecuta antes `[Console]::OutputEncoding = [System.Text.Encoding]::UTF8`.

### Qué hace cada orden

| Orden | Hace | No hace |
|---|---|---|
| `crear` | Propone clave y rama, anota la base comprobable (el punto de `develop` del que parte la rama) y deja un control `pendiente`. Muestra lo que escribió. | Decidir capacidad, requisito, decisión ni resultados. |
| `completar` | Sustituye `pendiente` por `#N` en el PR. | Cambiar ningún otro texto, ni reemplazar un PR ya anotado. |
| `buscar` | Busca texto, capacidad, requisito, `#issue`, `#PR`, decisión, prueba o referencia sustituida, sin importar tildes ni mayúsculas. Devuelve la ruta de la ficha, dónde coincide y sus controles. También señala líneas de la matriz del MVP. | Cambiar de rama. Decir «no existe» cuando la referencia no tiene fichas: lo distingue de «sin coincidencias». |
| `indice` | Vista Markdown ordenada por capacidad y entrega, con la búsqueda inversa de «Sustituye». Los enlaces del índice son relativos a la **raíz del repositorio**: funcionan al verlo en consola o desde la raíz, no desde otra carpeta. `--salida <archivo.md>` guarda una copia de consulta. | Dejar archivos por defecto. La copia solo se admite en la carpeta temporal del sistema, nunca dentro del repositorio (tampoco con otras mayúsculas, enlaces de directorio o rutas reales), y nunca sobrescribe. Así el índice no puede acabar entre las fichas ni indexarse a sí mismo. |
| `validar` | Aplica las reglas de abajo. Con `--base` compara con esa referencia. Con `--markdown` produce el resumen para Actions. | Ejecutar pruebas ni demostrar que pasaron. |

`completar` y `validar` aceptan solo números de PR canónicos (`110`, no `0` ni `0110`).

Códigos de salida: `0` correcto; `1` errores ciertos en `validar` o sin coincidencias en `buscar`; `2` uso incorrecto, referencia Git desconocida o fallo de la herramienta.

## Formato de la ficha

```text
<!-- ficha-evidencia: 1 -->
# Título
## Ficha
- **Campo:** valor
## Controles
### C1 · qué se comprueba
- **Campo:** valor
```

- La línea 1 es exactamente la marca. Hay un solo `# Título`, luego `## Ficha` y `## Controles`, en ese orden.
- Un campo es `- **Nombre:** valor` en la columna 0. Si el valor queda vacío, los elementos van debajo con `  - ` o `  1. `.
- Los controles son `### C<n> · título`, con `n` correlativo desde 1.
- El texto libre fuera de los campos se permite y no se interpreta. Un campo desconocido o repetido es error.
- `pendiente` es un valor reservado: el dato todavía no está.

### Campos de la ficha (todos obligatorios)

| Campo | Valor admitido |
|---|---|
| Clave | la clave; igual al nombre del archivo |
| Capacidad | texto |
| Requisito | criterio, regla o sección de `post-mvp.md` |
| Issue | `#N` (varios, separados por `, `) · `no aplica: <motivo>` |
| PR | `#N` · `pendiente` |
| Rama inicial | rama al crear la ficha; solo informativo, no se edita |
| Decisión | identificadores `D-XXX-nn` o un enlace a un documento · `no aplica: <motivo>` |
| Base verificada | SHA de `develop` sobre el que se construyó (7 a 40 hexadecimales) |
| Sustituye | `ninguna` o una lista (ver abajo) |
| Nota en la matriz | `no` · `sí: <sección o fila>` |

### Campos de cada control

| Campo | Cuándo | Valor admitido |
|---|---|---|
| Tipo | siempre | `java` · `vitest` · `playwright` · `comando` · `manual` |
| Localizador | si no es `manual` | `` `ruta` `` · `` `ruta` › `caso` `` (Playwright admite `` › `grupo` › `caso` ``) · para `comando`: `` `orden` en `directorio` `` |
| Pasos | si es `manual` | lista numerada |
| Resolución | si no es `manual` | `estática` · `dinámica: <motivo>` (nombres generados, `it.each`, plantillas) |
| Origen | siempre | `ejecutada` · `encontrada` · `afirmación humana` · `pendiente` |
| Revisión probada | siempre | SHA del código probado (o donde se encontró la prueba) · `pendiente` |
| Entorno | siempre | texto · `pendiente` |
| Resultado observado | siempre | texto · `sin ejecución` (solo con `encontrada`) · `pendiente` |
| Fuente | con `afirmación humana` | dónde consta lo afirmado: archivo y revisión, PR o comentario |
| Evidencia | siempre | resumen y enlaces durables (PR, comentario) · `pendiente` |

## Semántica

- **Qué demuestra cada origen.** `ejecutada`: quien firma la ficha corrió la prueba en «Revisión probada» y anota lo que vio. `encontrada`: la prueba existe en esa revisión, sin afirmar ningún resultado. `afirmación humana`: lo declara una persona o un PR y no se volvió a correr; exige «Fuente». `pendiente`: aún no hay nada. Que el nombre de una prueba resuelva solo demuestra que **existe**, nunca que pasó.
- **Base y código probado.** «Base verificada» es el punto de `develop` del que se partió. «Revisión probada» es un commit anterior al que añade o actualiza la ficha: un commit no puede contener su propio SHA.
- **Evidencia durable.** El resultado se resume en texto. Capturas y registros van adjuntos al PR o a un comentario, nunca al árbol. Una URL de CI puede acompañar el resumen, pero no ser el único respaldo.
- **«Sustituye».** Una entrada por elemento, y la ficha o el texto sustituido **no se reescribe**:
  - ``ficha `<clave>` `` y, opcionalmente, `(controles C2, C3)`;
  - `matriz «<sección>»`, opcionalmente con `fila «<primera celda>»`;
  - ``prueba retirada `<ruta>` › `<caso>` en `<sha>` ``, con un SHA en el que la prueba existe.
- **Nota en la matriz.** Es excepcional: solo cuando una lectura histórica induciría a error. Va junto al texto afectado, no borra nada y enlaza la ficha:

  `> **Nota posterior al MVP · ficha [`<clave>`](Evidencia/<clave>.md):** <cambio en una frase>. El texto siguiente se conserva como registro de <PR o incremento>.`

- **Un PR sin número** lleva `PR: pendiente`. Es válido como borrador y error en modo entrega.
- **Casos.** Dos ramas con la misma clave: quien llega segundo recibe la colisión al crear o, si ninguna está en la base, un conflicto de archivo añadido por ambos lados y cambia su clave antes de fusionar. Si la rama cambia de nombre, la clave y la «Rama inicial» no cambian. Un revert del merge retira la ficha y su nota a la vez. Una corrección posterior es una ficha nueva con «Sustituye». Con squash los SHA de rama pueden desaparecer: la referencia durable es ruta y caso.

## Reglas que valida

`E` es error cierto (salida `1`). `E-entrega` es error solo con `--entrega`. `A` es aviso. Un SHA que no existe en un clon superficial o sin Git es **«sin verificar»** (aviso), nunca una prueba inexistente.

| Id | Regla | Nivel |
|---|---|---|
| V01 | Marca de la línea 1, título único, orden de secciones, forma de los encabezados y campos | E |
| V02 | Campos obligatorios presentes y no vacíos; ninguno desconocido ni repetido | E |
| V03 | Clave válida e igual al nombre del archivo | E |
| V04 | Clave nueva que ya existe en el árbol o en la base (lo aplica `crear`, que no crea nada) | — |
| V05 | Con `--base`: ficha de la base borrada o renombrada, «Clave» o «Rama inicial» editadas. Aviso: la matriz pierde o cambia texto existente, o el PR cambia código sin añadir ficha | E / A |
| V06 | PR `pendiente` | E-entrega |
| V07 | Cualquier otro `pendiente`; en entrega se listan uno a uno | A |
| V08 | «Base verificada» y «Revisión probada» resuelven a un único commit; la revisión probada es ancestro de `HEAD` | E (sin Git, historial superficial o fallo de Git al comprobarlo: A «sin verificar») |
| V09 | Al menos un control; `C<n>` correlativos | E |
| V10 | En entrega, al menos un control `ejecutada` (con revisión y resultado) o `afirmación humana` con «Fuente» real | E-entrega |
| V11 | `encontrada` lleva `sin ejecución`; `afirmación humana` lleva «Fuente» con contenido (ni ausente, ni vacía, ni `pendiente`); `ejecutada` lleva revisión y resultado | E |
| V12 | El archivo existe en «Revisión probada» y el texto del caso aparece en él. Lo dinámico queda para revisión humana. **Es una coincidencia textual**: no demuestra que el texto sea una prueba ni que se haya ejecutado | E / A |
| V13 | Con `--base`: una prueba que resolvía en la base común y ya no resuelve necesita una `prueba retirada` (ruta y caso final, con grupo de Playwright si lo hay) en alguna ficha. Los retiros ya documentados y las pruebas que ya no resolvían en la base no se vuelven a exigir | E |
| V14 | ``prueba retirada … en `<sha>` `` resuelve en ese SHA: el archivo existe y contiene el texto del caso (misma salvedad que V12) | E |
| V15 | ``ficha `<x>` `` en «Sustituye» existe en la base o en el árbol | E |
| V16 | «Evidencia» o «Resultado observado» con solo un enlace y sin resumen | E |
| V17 | Enlace relativo a un binario (`png`, `jpg`, `webp`, `gif`, `zip`, `log`, `har`) | E |
| V18 | Enlaces relativos y anclas locales de la ficha, y enlaces de la matriz hacia `Evidencia/` | E |
| V19 | `Nota en la matriz: sí` exige que la matriz enlace la ficha; un enlace sin esa declaración es aviso | E / A |
| V20 | Cada `D-XXX-nn` existe en `DecisionesTecnicas.md` | E |
| V21 | El mismo PR en varias fichas, aunque se escriba con ceros a la izquierda | E |
| V22 | Valor fuera de lo admitido (PR no canónico como `#0` o `#081`, issue, SHA, tipo, origen, localizador, ruta con `..`, `\` o absoluta) | E |
| V23 | Entrada de «Sustituye» mal formada (E) o sección o fila de la matriz que no se encuentra (A) | E / A |

La herramienta distingue lo **encontrado** de lo **ejecutado**: comprobar que un caso existe en una revisión nunca se informa como que pasó. V12 y V14 verifican ruta y coincidencia textual: no hay verificación semántica (por ejemplo, un `class X` o un `import` coincidirían) y la revisión humana sigue siendo necesaria.

## Seguridad de la herramienta

- Procesa las fichas como texto: no ejecuta órdenes escritas en ellas ni mete datos de ramas o PR en un intérprete de comandos. Llama a Git sin shell.
- Solo escribe `Docs/Dev/Evidencia/<clave>.md` (crear y completar) y, si se pide, una copia del índice. Rechaza rutas que salen del repositorio, claves con barras o `..`, y no escribe a través de enlaces simbólicos. `crear` y `--salida` fallan si el archivo existe.
- Los datos de una ficha se limpian (controles, `::`, longitud) antes de mostrarse; no imprime correos, secretos ni rutas locales.
- No necesita red, cuenta de IA, Docker, Java ni Python.

## CI informativa

El job **Evidencia (informativo)** de `.github/workflows/convenciones.yml` ejecuta una sola vez por cambio del PR `validar --base origin/<rama base> --entrega --markdown` y muestra el resumen en la pantalla del job. No bloquea la integración ante hallazgos documentales (informativo al inicio). Un fallo de la propia herramienta (salida `2`) sí deja el job en rojo. Solo tiene permiso de lectura, no usa secretos ni comenta en el PR. Si el PR cambia `scripts/evidencia*`, el mismo job ejecuta además las pruebas de la herramienta.

## Pruebas de la herramienta

```text
node --test scripts/evidencia.test.mjs
```

Cada caso crea un repositorio temporal propio y cubre, entre otros: ficha válida, borrador sin PR, campos vacíos o repetidos, enlace o ancla rotos, decisión ausente, pruebas retiradas, ficha borrada, rutas inválidas, referencia Git desconocida, clon superficial, tildes, CRLF y LF, índice repetible, dos altas independientes y conservación de cambios humanos.

## Límites conocidos

- No ejecuta las pruebas de la entrega ni demuestra que pasaron.
- Los localizadores dinámicos y las comprobaciones manuales requieren revisión humana.
- No consulta GitHub. Que una ficha conste en `develop` no prueba vigencia funcional, revisión humana ni despliegue.
- Todavía no calcula el estado de una ficha (consta, retirada, sustituida) a lo largo del historial.
