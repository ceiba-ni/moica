import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { relative } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = fileURLToPath(new URL("../", import.meta.url));
class ErrorDeCarga extends Error {}
const docker = (...args) =>
  execFileSync("docker", args, {
    cwd: raiz,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    maxBuffer: 10 * 1024 * 1024,
  }).trim();

let recuperacion = "Abre Docker Desktop o inicia Docker local y revisa el contexto activo.";
try {
  if (process.env.DOCKER_HOST) {
    throw new ErrorDeCarga("DOCKER_HOST está definido. Quítalo para seleccionar un contexto local inequívoco.");
  }
  const contexto = docker("context", "show");
  const [detalle] = JSON.parse(docker("context", "inspect", contexto));
  const destino = detalle?.Endpoints?.docker?.Host;
  if (!/^(unix:\/\/\/|npipe:\/\/\/\/\.\/pipe\/)[^\r\n]+$/.test(destino ?? "")) {
    throw new ErrorDeCarga("El contexto de Docker no usa un socket local. Selecciona un contexto local.");
  }

  const archivo = existsSync(new URL("../.env", import.meta.url)) ? ".env" : ".env.example";
  const compose = (...args) =>
    docker("--context", contexto, "compose", "--env-file", archivo, "-f", "docker-compose.yml", ...args);
  recuperacion = "Revisa Docker Compose y las variables locales de .env o .env.example.";
  const config = JSON.parse(compose("--profile", "demo", "config", "--format", "json"));
  const entorno = config.services.demo.environment;
  if (!["localhost", "127.0.0.1"].includes(entorno.MOICA_DB_HOST)) {
    throw new ErrorDeCarga("MOICA_DB_HOST debe ser localhost o 127.0.0.1. La carga se canceló antes de iniciar PostgreSQL.");
  }
  if (!/^[a-zA-Z_][a-zA-Z0-9_]{0,62}$/.test(entorno.MOICA_DB_NOMBRE)) {
    throw new ErrorDeCarga("MOICA_DB_NOMBRE debe ser un identificador simple de PostgreSQL, sin URL ni parámetros.");
  }

  recuperacion = "Comprueba que el nombre del contenedor y el puerto estén libres o pertenezcan al Compose de este clon.";
  const postgres = compose("ps", "--all", "--quiet", "postgres");
  if (postgres) {
    const [contenedor] = JSON.parse(docker("--context", contexto, "inspect", postgres));
    const etiquetas = contenedor.Config.Labels ?? {};
    const origen = etiquetas["com.docker.compose.project.working_dir"];
    const archivoCompose = etiquetas["com.docker.compose.project.config_files"];
    if (!origen || relative(raiz, origen) || !archivoCompose ||
        relative(raiz, archivoCompose) !== "docker-compose.yml") {
      throw new ErrorDeCarga("El PostgreSQL existente pertenece a otro clon o a otra configuración de Compose. Usa su configuración original o un proyecto local separado.");
    }
  } else {
    const volumenes = docker("--context", contexto, "volume", "ls", "--format", "{{.Name}}");
    if (volumenes.split(/\r?\n/).includes(config.volumes.postgres_data.name)) {
      throw new ErrorDeCarga("Ya existe un volumen sin contenedor PostgreSQL. Confirma que pertenece a este clon, inicia la base desde su Compose habitual y vuelve a ejecutar la carga.");
    }
  }
  console.log("Esperando al PostgreSQL local de Moica…");
  compose("up", "--wait", "--wait-timeout", "120", "--no-recreate", "postgres");

  recuperacion = "Falló la compilación del cargador. Revisa el acceso de Docker a las imágenes base y Maven, y vuelve a ejecutar el comando.";
  console.log("Preparando el cargador de Moica…");
  compose("build", "demo");

  recuperacion = "Falló la carga de demo. Comprueba las credenciales y el nombre de la base ya inicializada, las migraciones de Flyway y las cuentas reservadas. Corrige el problema y vuelve a ejecutar el comando.";
  const salida = compose("run", "--rm", "--no-deps", "-T", "demo");
  const resumen = salida.match(/Demo sincronizada: Resumen\[[a-zA-Z0-9=, ]+\]/);
  if (!resumen) throw new ErrorDeCarga("El proceso terminó sin confirmar la carga. Verifica el catálogo antes de reintentar.");
  console.log(resumen[0]);
} catch (error) {
  // Compose y Spring pueden incluir configuración privada en errores. Mostrar solo mensajes propios.
  console.error(error instanceof ErrorDeCarga ? error.message : recuperacion);
  process.exitCode = 1;
}
