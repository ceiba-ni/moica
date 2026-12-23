<!-- ficha-evidencia: 1 -->
# Retirar JsonNode.asText() obsoleto de las pruebas del backend

## Ficha
- **Clave:** apis-obsoletas
- **Capacidad:** Saneamiento técnico del backend (solo pruebas; sin cambio de comportamiento)
- **Requisito:** Criterios de aceptación del issue #150
- **Issue:** #150
- **PR:** pendiente
- **Rama inicial:** fix/apis-obsoletas
- **Decisión:** no aplica: renombre mecánico sin decisión de producto ni de arquitectura
- **Base verificada:** c7ba230a6e5b214c62d8bb4499d68fdfe2fc3610
- **Sustituye:** ninguna
- **Nota en la matriz:** no

## Controles

### C1 · avisos del compilador antes y después, con las mismas opciones
- **Tipo:** comando
- **Localizador:** `JDK_JAVAC_OPTIONS="-Xlint:all -Xmaxwarns 100000 -Xmaxerrs 1000" ./mvnw -B -ntp clean test-compile -Dmaven.compiler.fork=true -Dmaven.compiler.showDeprecation=true -Dmaven.compiler.showWarnings=true` en `backend`
- **Origen:** ejecutada
- **Revisión probada:** 4c86eec481e19f435e1f5e572a57dfc40a92dac9
- **Entorno:** Windows 11, JDK 21.0.13.1; 254 fuentes de producción y 104 de pruebas
- **Resultado observado:** antes, sobre la base, 199 avisos, todos `[deprecation] asText() in JsonNode`, en 33 archivos de pruebas y ninguno en producción. Después, 0 líneas `WARNING`.
- **Evidencia:** resumen en esta ficha; los registros completos quedan fuera del repositorio, en el equipo de quien implementó.

### C2 · equivalencia de asText() y asString() en Jackson 3.1.4
- **Tipo:** manual
- **Pasos:**
  1. `javap -c` sobre `tools.jackson.databind.JsonNode` de `jackson-databind-3.1.4.jar`.
  2. Cotejar las 199 apariciones de `asText` en `backend/src` con los 199 avisos del compilador.
  3. Comparar cada archivo cambiado con su versión base tras aplicar solo el renombre, ignorando espacios y saltos de línea.
- **Origen:** ejecutada
- **Revisión probada:** 4c86eec481e19f435e1f5e572a57dfc40a92dac9
- **Resultado observado:** `asText()` es `final` y su cuerpo solo invoca `asString()`, así que nulos, coerciones y valores no textuales se comportan igual, incluidas las excepciones. Las 199 llamadas son sin argumentos sobre `JsonNode`; no hay referencias de método. El paso 3 no encontró diferencias.
- **Evidencia:** resumen en esta ficha.

### C3 · formato, pruebas unitarias, integración y análisis estático
- **Tipo:** comando
- **Localizador:** `./mvnw -B -ntp clean verify` en `backend`
- **Origen:** ejecutada
- **Revisión probada:** 4c86eec481e19f435e1f5e572a57dfc40a92dac9
- **Entorno:** Windows 11, JDK 21.0.13.1, Testcontainers con contenedores efímeros
- **Resultado observado:** éxito. 215 unitarias (1 omitida) y 668 de integración, sin fallos ni errores; SpotBugs 0. Son los mismos totales que la CI 51412360125 sobre la base.
- **Evidencia:** resumen en esta ficha.

## Residuales

- **Java en ejecución:** Mockito carga `byte-buddy-agent` de forma dinámica y la JVM avisa que una versión futura lo impedirá. No sale del compilador ni es una API obsoleta del código. Resolverlo implica configurar `-javaagent` en Surefire y Failsafe; conviene hacerlo aparte.
- Los `WARN` de aplicación que aparecen en `verify` no se clasificaron uno a uno; por su texto corresponden a escenarios de error o a configuración de las pruebas.
- No se revisaron diagnósticos propios de ningún IDE: el inventario es el de `javac -Xlint:all`.

## Propuesta: aviso automático informativo (no aplicada)

En el job `backend` de `.github/workflows/ci.yml`, reutilizando la compilación de `verify`:

```yaml
      - name: Formato, análisis estático, pruebas e integración
        shell: bash
        run: ./mvnw -B -ntp verify -Dmaven.compiler.showDeprecation=true -Dmaven.compiler.compilerArgument=-Xlint:all | tee verify.log

      - name: Avisos del compilador (informativo)
        if: always()
        run: |
          n=$(grep -cE '^\[WARNING\] .*\.java:\[' verify.log || true)
          echo "Avisos de javac: ${n:-sin registro}" >> "$GITHUB_STEP_SUMMARY"
          grep -E '^\[WARNING\] .*\.java:\[' verify.log >> "$GITHUB_STEP_SUMMARY" || true
```

- **Coste:** sin dependencias ni compilación extra; un paso de `grep`. `shell: bash` activa `pipefail`, así que un fallo de Maven sigue en rojo.
- **Comprobado en local:** las dos propiedades, con `test-compile` y un archivo devuelto temporalmente a `asText()`, muestran sus avisos. El workflow en sí no se ejecutó.
- **Límites:** `javac` corta en 100 avisos por compilación; basta para detectar que la cuenta dejó de ser 0. Un cambio en el formato del registro de Maven dejaría el contador en 0 sin avisar.
- No bloquea la integración. Volverlo obligatorio requiere aprobación del equipo.

## Riesgos

Bajo: solo cambian pruebas. Una rama abierta que añada `asText()` compilará igual, con el aviso de obsolescencia.
