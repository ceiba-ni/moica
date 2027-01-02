<!-- ficha-evidencia: 1 -->
# Búsqueda de fichas por referencia en un solo proceso de Git

`buscar --ref` pide todas las fichas con `git cat-file --batch -Z` y conserva la lectura individual como alternativa. No cambia la salida, la sintaxis de las fichas, la creación ni la validación.

## Ficha

- **Clave:** busqueda-por-lotes
- **Capacidad:** Trazabilidad de entregas
- **Requisito:** #166, criterios de aceptación de la consulta por referencia
- **Issue:** #166
- **PR:** #182
- **Rama inicial:** perf/opt1-evidencias-git
- **Decisión:** no aplica: mejora de rendimiento de una herramienta local, sin decisión técnica nueva
- **Base verificada:** 3f7f4814c2d6189e87e5a73f4bebacc3f67cab13
- **Sustituye:** ninguna
- **Nota en la matriz:** no

## Controles

### C1 · Lote, vía individual y fallos del lote

- **Tipo:** comando
- **Localizador:** `node --test scripts/evidencia.test.mjs`
- **Origen:** ejecutada
- **Revisión probada:** 9ec5e099620768481832d38c5c5f07bb2642cf60
- **Entorno:** Windows 11 con Node 22.23.2 y Git 2.49.0; contenedores Linux con Node 22.24.0 y Git 2.39.5 o 2.47.3
- **Resultado observado:** 43 pruebas aprobadas, 0 fallidas y 0 omitidas en los tres entornos. Las pruebas nuevas contra el script anterior dan 40 de 43.
- **Evidencia:** Se cuentan los procesos Git y se estropea el lote real (sin `-Z`, vacío, cortado, incompleto, con bytes de más, otro tipo, objeto ausente, talla mayor o menor y más de 64 MiB). En todos se lee ficha por ficha con la misma salida. Resumen en el PR #182.

### C2 · Misma salida que el script anterior

- **Tipo:** manual
- **Pasos:**
  1. Ejecutar con el script de la base y con el de esta entrega las mismas órdenes sobre revisiones preparadas con casos límite y sobre el corpus real en seis referencias.
  2. Comparar byte a byte la salida estándar, la de errores y el código, y comprobar que ramas y archivos no cambian.
- **Origen:** ejecutada
- **Revisión probada:** 9ec5e099620768481832d38c5c5f07bb2642cf60
- **Entorno:** los tres entornos de C1
- **Resultado observado:** 557 comparaciones por entorno, sin diferencias. Ramas y archivos intactos.
- **Evidencia:** Casos: UTF-8 y bytes inválidos, NUL, CRLF, BOM, vacío y sin salto final, nombres con espacios, `--`, `$()` y salto de línea, enlace simbólico, submódulo, objeto ausente, referencia de reemplazo, referencias inválidas, sin directorio y árbol local. Resumen en el PR #182.

### C3 · Procesos y tiempos antes y después

- **Tipo:** manual
- **Pasos:**
  1. Contar los procesos Git de `buscar --ref` con cada script.
  2. Medir en pares alternados, descartar el primero y exigir salida idéntica en cada par, con las fichas reales y con 1, 60 y 200 sintéticas.
- **Origen:** ejecutada
- **Revisión probada:** 9ec5e099620768481832d38c5c5f07bb2642cf60
- **Entorno:** equipo de desarrollo con Windows 11, y contenedores Linux sobre WSL2
- **Resultado observado:** Windows, 18 fichas reales: de 22 a 5 procesos y mediana de 857 a 280 ms; 200 sintéticas: de 204 a 5 y de 6457 a 528 ms. Una sola ficha no mejora. Sin `-Z` o con un lote excesivo hay un proceso más.
- **Evidencia:** La tabla con medianas y rangos está en el PR #182. No se extrapola a CI ni a producción.
