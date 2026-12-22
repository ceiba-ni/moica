<!-- ficha-evidencia: 1 -->
# Correo local con Mailpit

## Ficha

- **Clave:** correo-local
- **Capacidad:** Envío SMTP local desde el backend
- **Requisito:** Leer un mensaje ficticio sin proveedor y conservar el arranque habitual
- **Issue:** #75
- **PR:** #140
- **Decisión:** [Correo local](../GuiaEntornoLocal.md#correo-local)
- **Base verificada:** 7952ddbc55db3c2afcdfa6709803753a6d6f0f16
- **Sustituye:** ninguna

## Controles

### C1 · Perfiles independientes

- **Tipo:** manual
- **Pasos:**
  1. Desde la raíz ejecutar `docker compose --env-file .env.example config --services`.
  2. Repetir con `--profile correo` y luego con `--profile demo` antes de `config`.
  3. Comprobar ArranqueConPostgresIT y CargaLocalDeDemoIT en `mvnw.cmd verify` desde backend.
- **Origen:** ejecutada
- **Revisión probada:** 8de33ece50eef1fdcf727d728698a28e016d32ac
- **Resultado observado:** postgres y pgadmin por defecto. Solo correo añadió mailpit. Demo añadió únicamente demo. Arranque con PostgreSQL real y carga de demo pasaron en Maven.
- **Evidencia:** Perfiles y pruebas de integración en [Resultados y comandos del PR](https://github.com/ceiba-ni/moica/pull/140)

### C2 · Entrega, fallo y recuperación

- **Tipo:** java
- **Localizador:** `backend/src/test/java/com/moica/correo/service/CorreoLocalServiceTest.java` › `enviaAMailpit`
- **Origen:** ejecutada
- **Revisión probada:** 8de33ece50eef1fdcf727d728698a28e016d32ac
- **Entorno:** Windows, Java 21.0.13.1, Maven 3.9.16, Mailpit v1.35.1 en puertos 21075 y 28075
- **Resultado observado:** Maven devolvió 0, 1 (conexión rechazada al detener Mailpit) y 0. El buzón conservó ambos asuntos únicos. La API y el MIME confirmaron destinatario .invalid, tildes, cuerpo UTF-8 y enlace localhost.
- **Evidencia:** Dos entregas tras reiniciar el buzón en [Captura del buzón y procedimiento](https://github.com/ceiba-ni/moica/pull/140)
