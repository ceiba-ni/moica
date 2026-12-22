<!-- ficha-evidencia: 1 -->
# Trazabilidad de entregas: herramienta local, guías y control informativo

La norma de #136 entra en vigor cuando el equipo apruebe el PR y se integre en `develop`. Los controles siguientes corresponden a las correcciones de la [revisión de #139](https://github.com/ceiba-ni/moica/pull/139#pullrequestreview-6452618641). La [ficha anterior](https://github.com/ceiba-ni/moica/blob/0a0c9d352e5295512f65edf3c90c0b5f21f1e594/Docs/Dev/Evidencia/trazabilidad-entregas.md) conserva los ensayos de la versión inicial.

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
- **Nota en la matriz:** sí: nota de transición de #136 en la introducción

## Controles

### C1 · Validación, creación y búsqueda

- **Tipo:** comando
- **Localizador:** `node --test --test-reporter=spec scripts/evidencia.test.mjs`
- **Origen:** ejecutada
- **Revisión probada:** 82d6eb95f6820dff674c7b258c7a9963cceb50e7
- **Entorno:** Windows, Node 22.23.2 y Git 2.49.0
- **Resultado observado:** 38 pruebas, 37 aprobadas, 0 fallidas y 1 omitida por falta de permiso para crear enlaces simbólicos en el entorno local.
- **Evidencia:** Se reprodujeron los fallos sobre `0a0c9d3`. La suite corregida cubre anclas y pendientes históricos, cambios desde la base común, duplicados de PR, SHA ausente o ajeno a la rama, reversión con y sin enlace residual, campos opcionales, búsqueda en texto libre y frases partidas. El resumen de CI indica qué comprueba el validador.

### C2 · Compatibilidad con las ocho entregas sin migrar

- **Tipo:** manual
- **Pasos:**
  1. Comparar con `git merge-tree --write-tree` el árbol de la corrección con cada punta de #108 a #113, #137 y #138 por separado.
  2. Invertir los argumentos en cada par y cotejar los identificadores de árbol. No actualizar las ramas.
- **Origen:** ejecutada
- **Revisión probada:** 82d6eb95f6820dff674c7b258c7a9963cceb50e7
- **Entorno:** Git local sobre la base común `2111f2f`
- **Resultado observado:** Los ocho pares se combinaron sin conflictos y cada par produjo el mismo árbol en ambos órdenes.
- **Evidencia:** Puntas en orden de PR, `f656415`, `7290b09`, `e76643e`, `91e2b85`, `98b2b91`, `77ba780`, `dfe7d58` y `1a00859`. El ensayo compara cada entrega con #139. Los cruces entre las otras entregas se revisan por separado.
