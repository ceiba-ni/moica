<!-- ficha-evidencia: 1 -->
# Trazabilidad de entregas: herramienta local, guías y control informativo

Ficha de la propia entrega de #136 (propuesta C). La norma entra en vigor al integrarse en `develop`. «Revisión probada» de C1 es el último commit de la herramienta (C2 y C3 se ejecutaron en `ce480f1`, anterior a las correcciones de la segunda pasada, y no se repitieron); la ficha y la sección de la matriz se añaden después, en otro commit.

## Ficha

- **Clave:** trazabilidad-entregas
- **Capacidad:** Trazabilidad de entregas
- **Requisito:** #136, propuesta C: ficha por entrega, herramienta local, guías y control informativo
- **Issue:** #136
- **PR:** #139
- **Rama inicial:** chore/trazabilidad-entregas
- **Decisión:** no aplica: sin decisión técnica con identificador; la norma de #136 la aprueba el equipo al revisar el PR
- **Base verificada:** 2111f2f09a5f427947260e8c093bdc22d6adde5a
- **Sustituye:** ninguna
- **Nota en la matriz:** sí: «Trazabilidad de entregas por ficha (#136)»

## Controles

### C1 · Pruebas de la herramienta con el ejecutor de Node

- **Tipo:** comando
- **Localizador:** `node --test scripts/evidencia.test.mjs`
- **Resolución:** estática
- **Origen:** ejecutada
- **Revisión probada:** c8c0a8bcbe01ae3e9442e6970db3c2cda8233148
- **Entorno:** Windows 11, Node 22.23.2, Git local; sin Docker, Java ni red
- **Resultado observado:** 39 pruebas en 4 suites, 39 correctas y 0 fallidas, en unos 47 s. Incluye las regresiones de la segunda pasada (Fuente, exportación del índice, V13, V08 superficial y PR canónico). Cada una usa un repositorio temporal propio.
- **Evidencia:** Resumen de esta ficha. No hay adjuntos. La ejecución en Linux y en GitHub Actions es el control C4.

### C2 · Flujo completo en PowerShell sobre un repositorio desechable

- **Tipo:** manual
- **Pasos:**
  1. En un repositorio Git desechable, con la rama `feature/recordarme`, ejecutar `crear --clave recordarme --issue 80`.
  2. Ejecutar `validar` y `validar --entrega`.
  3. Repetir `crear` con la misma clave.
  4. Ejecutar dos veces `completar --clave recordarme --pr 110`.
  5. Ejecutar `buscar "#80"` e `indice`.
- **Origen:** ejecutada
- **Revisión probada:** ce480f172cb78e72df7a3f76c76679b9db77c8da
- **Entorno:** Windows PowerShell 5.1, Windows 11, Node 22.23.2
- **Resultado observado:** Sin `--clave` propone una orden y no escribe. El borrador se crea con la base comprobable y valida con 0 errores y 1 aviso; en entrega da 2 errores (V06 y V10) y lista los pendientes. Repetir `crear` no modifica nada y sugiere `recordarme-2`. `completar` cambia solo la línea del PR y la segunda vez no cambia nada. `buscar` devuelve la ficha y `indice` una fila. Las tildes se ven bien.
- **Evidencia:** Resumen de esta ficha. El repositorio desechable no se conserva y no hay adjuntos.

### C3 · Fusión en seco con #138 y precedencia

- **Tipo:** manual
- **Pasos:**
  1. Con `git merge-tree --write-tree`, fusionar la rama de esta entrega con la punta de #138 (`1a00859`), en los dos órdenes. No se toca #138.
  2. Repetir con una variante hipotética que editara la fila 37 del mapa en lugar de añadir una fila al final de la tabla.
  3. Extraer el árbol fusionado, ejecutar `validar` y la suite.
- **Origen:** ejecutada
- **Revisión probada:** ce480f172cb78e72df7a3f76c76679b9db77c8da
- **Entorno:** Git local en Windows 11; #138 solo en lectura
- **Resultado observado:** Sin conflictos en ambos órdenes, y el árbol fusionado conserva el texto de #138 y la fila nueva del mapa. En ese árbol `validar` da 0 errores y la suite 34 de 34. La variante hipotética sí produce un conflicto en `MapaDocumentacionAgentes.md`. Por eso el mapa solo recibe una fila al final de la tabla y no se edita el §1 de `DecisionesTecnicas.md`.
- **Evidencia:** Resumen de esta ficha. Es una fusión de prueba: no prueba que #138 se integre sin conflicto con otras ramas.

### C4 · CI informativa y suite en Linux

- **Tipo:** comando
- **Localizador:** `node scripts/evidencia.mjs validar --base origin/develop --entrega --markdown`
- **Resolución:** estática
- **Origen:** ejecutada
- **Revisión probada:** 7456fbeb473bfa27fec0211c6edbcee9c1755de5
- **Entorno:** GitHub Actions, Ubuntu, Node 22
- **Resultado observado:** 39/39 pruebas sin fallos en Linux. El resumen de evidencia presentó V06 porque en esa revisión todavía no constaba el número del PR. El job informativo terminó en verde sin ocultar el hallazgo.
- **Evidencia:** [Evidencia (informativo), incluyendo las pruebas de Node y el aviso de validación](https://github.com/ceiba-ni/moica/actions/runs/50589641944/job/156100533449).
