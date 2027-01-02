# Evidencia por entrega

**Norma de evidencia por entrega (#136).** Este es el único documento que explica el procedimiento; los demás solo lo enlazan. **Entra en vigor al integrarse en `develop`**, tras la aprobación humana del equipo. Desde entonces, las entregas nuevas aplicables registran su evidencia en una ficha independiente de esta carpeta, y [`MatrizCumplimiento.md`](../MatrizCumplimiento.md) queda como registro histórico del MVP: no se rellena con entregas nuevas y nunca se sobrescribe evidencia previa. Un PR abierto antes de esa integración puede terminar con la política anterior (filas de la matriz) y no necesita ficha.

## Para qué sirve

Una **ficha** responde, para una entrega, cuatro preguntas: qué capacidad cambió, qué decisión y qué requisito la respaldan, qué pruebas la comprueban y qué texto anterior deja de describir el comportamiento. Cada ficha es un archivo Markdown que GitHub muestra sin generar nada, y una herramienta local permite crearla, buscarla y validarla sin escribir `grep`.

- Una entrega con comportamiento nuevo o cambiado lleva **una** ficha: `Docs/Dev/Evidencia/<clave>.md`.
- Un PR **exclusivamente documental** (sin cambios de código, pruebas ni comportamiento) puede declarar «Evidencia: no aplica — <motivo>»; el motivo se revisa como el resto del PR. Un PR mixto no se considera documental.
- No se piden fichas retroactivas para el historial del MVP: sigue en la matriz y en los PR.
- La matriz solo recibe una **nota excepcional** (ver «Nota en la matriz») cuando una entrega sustituye una regla y una lectura histórica induciría a error. El texto anterior se conserva y nunca se sobrescribe evidencia previa.
- La CI es informativa al inicio: muestra los hallazgos y no bloquea la integración. Endurecerla requiere una decisión posterior.

## Flujo

Desde la raíz del repositorio, con Node 22 y Git, en PowerShell o Bash:

```sh
node scripts/evidencia.mjs crear --clave recordarme --issue 80
node scripts/evidencia.mjs validar --base origin/develop
node scripts/evidencia.mjs validar --base origin/develop --entrega
node scripts/evidencia.mjs buscar "#81" --ref origin/develop
```

1. **Crear.** Elige una clave de hasta 60 caracteres con minúsculas, dígitos y guiones. Sin `--clave`, la herramienta propone una según la rama. Si ya existe en el árbol o en la base, sugiere otra sin sobrescribir nada.
2. **Registrar.** Completa el borrador a mano. Anota la revisión probada y lo que observaste. Al abrir el PR, sustituye `pendiente` en el campo PR por su número, por ejemplo `#110`.
3. **Validar.** Con `--base`, solo se validan las fichas nuevas o editadas desde el ancestro común, incluidos los cambios locales y las fichas nuevas aún sin añadir a Git. Las fichas intactas sirven de referencia para detectar PR duplicados y sustituciones. Sin `--base` se revisan todas. El modo `--entrega` exige el número del PR y al menos un control ejecutado o una afirmación humana con fuente.
4. **Buscar.** Se consulta el texto completo de las fichas, incluidas las frases que ocupan varias líneas, y se busca por línea en la matriz del MVP. La búsqueda ignora mayúsculas y tildes y distingue `#81` de `#810`. Usa comillas para los números con `#`. Sin `--ref` se lee el árbol de trabajo. Con esa opción se lee la referencia indicada sin cambiar de rama: desde Git 2.42, todas las fichas llegan en un solo proceso (`git cat-file --batch -Z`). Con un Git anterior, si el lote supera 64 MiB o si su salida no cuadra, se leen una por una, como antes, con el mismo resultado.

`ayuda` muestra las opciones. El código de salida es `0` si la orden tuvo éxito, `1` ante errores de validación, una clave en uso o una búsqueda sin coincidencias y `2` ante un fallo de uso, de referencia Git o de la herramienta.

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

### Campos de la ficha

| Campo | Valor admitido |
|---|---|
| Clave | la clave, igual al nombre del archivo |
| Capacidad | texto |
| Requisito | criterio, regla o sección de `post-mvp.md` |
| Issue | `#N` (varios, separados por `, `) · `no aplica: <motivo>` |
| PR | `#N` · `pendiente` |
| Rama inicial | Opcional. Rama de origen de la entrega |
| Decisión | identificadores `D-XXX-nn` o un enlace a un documento · `no aplica: <motivo>` |
| Base verificada | Opcional. SHA de `develop` sobre el que se construyó (7 a 40 hexadecimales) |
| Sustituye | `ninguna` o una lista (ver abajo) |
| Nota en la matriz | Opcional. `no` · `sí: <sección o fila>` |

### Campos de cada control

| Campo | Cuándo | Valor admitido |
|---|---|---|
| Tipo | siempre | `java` · `vitest` · `playwright` · `comando` · `manual` |
| Localizador | si no es `manual` | `` `ruta` `` · `` `ruta` › `caso` `` (Playwright admite `` › `grupo` › `caso` ``) · para `comando`: `` `orden` en `directorio` `` |
| Pasos | si es `manual` | lista numerada |
| Resolución | opcional | `estática` por defecto · `dinámica: <motivo>` (nombres generados, `it.each`, plantillas) |
| Origen | siempre | `ejecutada` · `encontrada` · `afirmación humana` · `pendiente` |
| Revisión probada | siempre | SHA del código probado (o donde se encontró la prueba) · `pendiente` |
| Entorno | opcional | texto · `pendiente` |
| Resultado observado | siempre | texto · `sin ejecución` (solo con `encontrada`) · `pendiente` |
| Fuente | con `afirmación humana` | dónde consta lo afirmado: archivo y revisión, PR o comentario |
| Evidencia | siempre | resumen y enlaces durables (PR, comentario) · `pendiente` |

## Semántica

- **Qué demuestra cada origen.** `ejecutada`: quien firma la ficha corrió la prueba en «Revisión probada» y anota lo que vio. `encontrada`: la prueba existe en esa revisión, sin afirmar ningún resultado. `afirmación humana`: lo declara una persona o un PR y no se volvió a correr; exige «Fuente». `pendiente`: aún no hay nada. Que el nombre de una prueba resuelva solo demuestra que **existe**, nunca que pasó.
- **Base y código probado.** «Base verificada» es el punto de `develop` del que se partió. «Revisión probada» es un commit anterior al que añade o actualiza la ficha: un commit no puede contener su propio SHA.
- **Evidencia durable.** El resultado se resume en texto. Capturas y registros van adjuntos al PR o a un comentario, nunca al árbol. Una URL de CI puede acompañar el resumen, pero no ser el único respaldo.
- **«Sustituye».** Una entrada por elemento, y la ficha o el texto sustituido **no se reescribe**:
  - ``ficha `<clave>` `` y, opcionalmente, `(controles C2, C3)`;
  - `matriz «<sección>»`, opcionalmente con `fila «<primera celda>»`.
- **Nota en la matriz.** Es excepcional: solo cuando una lectura histórica induciría a error. Va junto al texto afectado, no borra nada y enlaza la ficha:

  `> **Nota posterior al MVP · ficha [`<clave>`](Evidencia/<clave>.md):** <cambio en una frase>. El texto siguiente se conserva como registro de <PR o incremento>.`

- **Un PR sin número** lleva `PR: pendiente`. Es válido como borrador y error en modo entrega.
- **Casos.** Dos ramas con la misma clave: quien llega segundo recibe la colisión al crear o, si ninguna está en la base, un conflicto de archivo añadido por ambos lados y cambia su clave antes de fusionar. Si la rama cambia de nombre, la clave y la «Rama inicial» no cambian. Una reversión retira la ficha y su nota a la vez. La retirada produce un aviso para revisión humana. Si la matriz sigue enlazando una ficha retirada, hay que corregir el enlace. Una corrección posterior es una ficha nueva con «Sustituye». Tras un squash o un rebase, el SHA puede desaparecer o quedar fuera del historial de la rama. Conserva el identificador probado y el respaldo de la ejecución. La ruta y el caso permiten localizar la prueba.

## Reglas que valida

`E` es error cierto (salida `1`). `E-entrega` es error solo con `--entrega`. `A` es aviso. Un SHA que no existe en un clon superficial o sin Git es **«sin verificar»** (aviso), nunca una prueba inexistente.

| Id | Regla | Nivel |
|---|---|---|
| V01 | Marca de la línea 1, título único, orden de secciones, forma de los encabezados y campos | E |
| V02 | Campos obligatorios presentes y no vacíos; ninguno desconocido ni repetido | E |
| V03 | Clave válida e igual al nombre del archivo | E |
| V04 | Clave nueva que ya existe en el árbol o en la base (lo aplica `crear`, que no crea nada) | — |
| V05 | Con `--base`, cambiar la clave o la rama inicial declarada es error. Se avisa si se retira una ficha, se altera la matriz o se cambia código sin tocar fichas | E / A |
| V06 | PR `pendiente` | E-entrega |
| V07 | Cualquier otro `pendiente`; en entrega se listan uno a uno | A |
| V08 | SHA no verificable o revisión probada fuera de la ascendencia de `HEAD`, incluso tras squash o rebase. Un SHA mal formado sigue siendo error V22 | A |
| V09 | Al menos un control; `C<n>` correlativos | E |
| V10 | En entrega, al menos un control `ejecutada` (con revisión y resultado) o `afirmación humana` con «Fuente» real | E-entrega |
| V11 | `encontrada` lleva `sin ejecución`; `afirmación humana` lleva «Fuente» con contenido (ni ausente, ni vacía, ni `pendiente`); `ejecutada` lleva revisión y resultado | E |
| V12 | El archivo existe en «Revisión probada» y el texto del caso aparece en él. Lo dinámico queda para revisión humana. **Es una coincidencia textual**: no demuestra que el texto sea una prueba ni que se haya ejecutado | E / A |
| V15 | ``ficha `<x>` `` en «Sustituye» existe en la base o en el árbol | E |
| V16 | «Evidencia» o «Resultado observado» con solo un enlace y sin resumen | E |
| V17 | Enlace relativo a un binario (`png`, `jpg`, `webp`, `gif`, `zip`, `log`, `har`) | E |
| V18 | Enlaces relativos y anclas locales de la ficha, y enlaces de la matriz hacia `Evidencia/` | E |
| V19 | `Nota en la matriz: sí` exige que la matriz enlace la ficha; un enlace con declaración negativa es aviso | E / A |
| V20 | Cada `D-XXX-nn` existe en `DecisionesTecnicas.md` | E |
| V21 | El mismo PR en varias fichas, aunque se escriba con ceros a la izquierda | E |
| V22 | Valor fuera de lo admitido (PR no canónico como `#0` o `#081`, issue, SHA, tipo, origen, localizador, ruta con `..`, `\` o absoluta) | E |
| V23 | Entrada de «Sustituye» mal formada (E) o sección o fila de la matriz que no se encuentra (A) | E / A |

La herramienta distingue lo **encontrado** de lo **ejecutado**: comprobar que un caso existe en una revisión nunca se informa como que pasó. V12 verifica ruta y coincidencia textual. No hay verificación semántica (por ejemplo, un `class X` o un `import` coincidirían) y la revisión humana sigue siendo necesaria.

## Seguridad de la herramienta

- Procesa las fichas como texto: no ejecuta órdenes escritas en ellas ni mete datos de ramas o PR en un intérprete de comandos. Llama a Git sin shell.
- Solo `crear` escribe una ficha. Rechaza claves con barras o `..`, enlaces simbólicos en la ruta de escritura y archivos existentes.
- La herramienta limita la longitud de los textos mostrados y limpia caracteres de control. Evita incluir datos personales y secretos en las fichas.
- No necesita red, cuenta de IA, Docker, Java ni Python.

## CI informativa

El job **Evidencia (informativo)** de `.github/workflows/convenciones.yml` ejecuta una sola vez por cambio del PR `validar --base origin/<rama base> --entrega --markdown` y muestra el resumen en la pantalla del job. **El validador revisa formato y referencias. No ejecuta pruebas ni comprueba los resultados declarados.** No bloquea la integración ante hallazgos documentales (informativo al inicio). Un fallo de la propia herramienta (salida `2`) sí deja el job en rojo. Solo tiene permiso de lectura, no usa secretos ni comenta en el PR. Si el PR cambia `scripts/evidencia*`, el mismo job ejecuta además las pruebas de la herramienta.

## Pruebas de la herramienta

```text
node --test scripts/evidencia.test.mjs
```

Las pruebas usan repositorios temporales y cubren fichas nuevas y modificadas, reversiones, historial incompleto, PR duplicados, referencias rotas, campos opcionales y búsqueda por línea.

## Límites conocidos

- No ejecuta las pruebas de la entrega ni demuestra que pasaron.
- Los localizadores dinámicos y las comprobaciones manuales requieren revisión humana.
- No consulta GitHub. Que una ficha conste en `develop` no prueba vigencia funcional, revisión humana ni despliegue.
- Todavía no calcula el estado de una ficha (consta, retirada, sustituida) a lo largo del historial.
