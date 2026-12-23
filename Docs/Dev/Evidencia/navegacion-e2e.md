<!-- ficha-evidencia: 1 -->
# La E2E institucional comprueba el destino definitivo de la sesión

El recorrido institucional aprobaba `/panel` para una cuenta sin perfil de prestador, que en realidad termina en `/explorar`. La spec separa ahora las cuentas con y sin perfil. No cambia la aplicación.

Causa: `PanelUsuario` se queda en `/panel` mientras consulta el perfil y redirige al recibir `PERFIL_NO_ENCONTRADO`; `toHaveURL` podía cumplirse en ese intervalo.

Al repetir el recorrido apareció un segundo fallo de la spec (1 de 40): la animación `.revelar` desplaza 2,5rem lo que entra por scroll, y el clic en «Ir a mi panel» cayó en y=359,7 con el botón ya en y≈319,5. La spec pide movimiento reducido, que la aplicación ya respeta.

## Ficha

- **Clave:** navegacion-e2e
- **Capacidad:** Navegación: enlaces de las páginas institucionales con sesión
- **Requisito:** El panel es exclusivo de prestadores; una cuenta sin perfil va a `/explorar` (`PanelUsuario`, control «Solo prestadores» de la matriz)
- **Issue:** #149
- **PR:** #151
- **Rama inicial:** fix/navegacion-e2e
- **Decisión:** no aplica: no cambia el comportamiento del producto
- **Base verificada:** 35dd325
- **Sustituye:** ninguna

## Controles

### C1 · La carrera se reproduce en la base

- **Tipo:** manual
- **Pasos:**
  1. En la base 35dd325, retener desde la prueba `GET /api/prestador/perfil` con `page.route` para una cuenta sin perfil.
  2. Pulsar «Ir a mi panel» y comprobar la URL y el texto de carga.
  3. Soltar la respuesta y volver a comprobar la URL.
- **Origen:** ejecutada
- **Revisión probada:** 35dd325
- **Entorno:** Windows, Chromium, proyecto Compose aislado con PostgreSQL 18
- **Resultado observado:** Con la respuesta retenida, la aserción original `/panel` pasa y se ve «Cargando panel de prestador…». Al responder 404 la URL es `/explorar` y la misma aserción falla. El caso original, sin retener nada, pasó 20 de 20 veces sin reintentos.
- **Evidencia:** La spec de reproducción fue temporal y no se versionó.

### C2 · Cuenta sin perfil: crear el perfil y explorar

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/paginas-institucionales.spec.ts` › `con sesión sin perfil de prestador llevan a crearlo y a explorar`
- **Origen:** ejecutada
- **Revisión probada:** 0b08275
- **Entorno:** el de C1
- **Resultado observado:** 40 de 40 sin reintentos.
- **Evidencia:** Comprueba el formulario «Crea tu perfil» en `/prestador` y el catálogo «Explorar servicios» en `/explorar`.

### C3 · Cuenta prestadora: perfil y panel

- **Tipo:** playwright
- **Localizador:** `frontend/e2e/paginas-institucionales.spec.ts` › `con sesión de prestador llevan a su perfil y a su panel`
- **Origen:** ejecutada
- **Revisión probada:** 0b08275
- **Entorno:** el de C1
- **Resultado observado:** 40 de 40 sin reintentos.
- **Evidencia:** Comprueba el subtítulo del panel y la región «Métricas clave» en `/panel`.

### C4 · Suite E2E completa

- **Tipo:** comando
- **Localizador:** `npx playwright test --retries=0` en `frontend`
- **Origen:** ejecutada
- **Revisión probada:** 0b08275
- **Entorno:** el de C1, con volumen de base recién creado
- **Resultado observado:** 23 de 23.
- **Evidencia:** En una pasada anterior sobre una base ya usada, `marketplace.spec.ts` falló porque encontró dos servicios con el mismo nombre; con base vacía pasa.

### C5 · Los dos recorridos sobre la base con los precios de #147

- **Tipo:** comando
- **Localizador:** `npx playwright test paginas-institucionales -g "con sesión" --repeat-each=20 --retries=0` en `frontend`
- **Origen:** ejecutada
- **Revisión probada:** ab5380a
- **Entorno:** el de C1, con `develop` c7ba230 integrado por merge y las imágenes reconstruidas
- **Resultado observado:** 40 de 40, 20 por caso, sin reintentos.
- **Evidencia:** #147 cambia `crearPrestadorApi` (modalidad `FIJO`, unidad `TRABAJO`) y una frase de «Para empresas»; destinos y contenido definitivo se mantienen. Las ejecuciones de C2 y C3 quedan como registro de la base anterior.

### C6 · Suite E2E completa sobre la base con los precios de #147

- **Tipo:** comando
- **Localizador:** `npx playwright test --retries=0` en `frontend`
- **Origen:** ejecutada
- **Revisión probada:** ab5380a
- **Entorno:** el de C5, con volumen de base recién creado
- **Resultado observado:** 31 de 31, sin reintentos.
- **Evidencia:** Incluye `precios.spec.ts` y `seguridad-publica.spec.ts`, llegadas con `develop`. Formato, lint y typecheck del frontend en verde en la misma revisión.
