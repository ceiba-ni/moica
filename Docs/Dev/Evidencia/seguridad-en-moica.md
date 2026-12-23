<!-- ficha-evidencia: 1 -->
# Página pública «Seguridad en Moica»

El enlace «Seguridad» del pie abre una guía pública en `/seguridad-en-moica` sobre verificación, contactos, reportes y protección de la cuenta. `/seguridad` no cambia: sigue siendo la pantalla protegida de ajustes. No hay cambios de backend, permisos ni esquema.

## Ficha

- **Clave:** seguridad-en-moica
- **Capacidad:** Páginas institucionales
- **Requisito:** #70 (solo describe medidas que existen y actualiza el enlace del pie), dentro de #66
- **Issue:** #70
- **PR:** #143
- **Rama inicial:** feature/seguridad-publica
- **Decisión:** D-VER-01, D-VER-02, D-VER-03, D-CON-01, D-SEC-01, D-SEC-02
- **Base verificada:** 25eb4b62f7e96de864205292bdd10f1549eb018f
- **Sustituye:** ninguna

## Controles

### C1 · Acceso desde el pie, respuesta principal, reglas visibles y destinos

- **Tipo:** vitest
- **Localizador:** `frontend/src/paginas/seguridadEnMoica/SeguridadEnMoica.test.tsx`
- **Origen:** ejecutada
- **Revisión probada:** 43e3970
- **Entorno:** Windows, Vitest
- **Resultado observado:** Aprobadas; la suite completa terminó con 475 pruebas en 52 archivos. También pasaron formato, lint, tipos y build.
- **Evidencia:** Sin sesión, el pie abre la guía; el primer apartado es «¿Quién puede ver mi contacto?», no hay desplegables y los enlaces apuntan a rutas reales.

### C2 · Recorrido real con y sin sesión

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/seguridad-publica.spec.ts`
- **Origen:** ejecutada
- **Revisión probada:** 43e3970
- **Entorno:** Windows, Docker Compose de smoke, `node scripts/e2e-local.mjs`
- **Resultado observado:** Aprobados los tres recorridos; la suite E2E completa terminó con 21 de 21.
- **Evidencia:** Pie, recarga, atrás y adelante, foco por teclado, acordeón «Ayuda» y ausencia de desborde a 320 px; `/seguridad` pide iniciar sesión a un visitante y abre los ajustes con sesión.

### C3 · Accesibilidad y capturas responsivas

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/calidad.spec.ts` › `audita accesibilidad crítica, PWA y overflow en los viewports finales`
- **Origen:** ejecutada
- **Revisión probada:** 43e3970
- **Entorno:** el de C2
- **Resultado observado:** Aprobada.
- **Evidencia:** La ruta entra en axe sin violaciones y sin desborde a 375, 768 y 1280 píxeles; las capturas están adjuntas al PR #143.
