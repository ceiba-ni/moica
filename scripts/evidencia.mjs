#!/usr/bin/env node
// Fichas de evidencia por entrega (#136): crear, completar, buscar, indice y validar.
// Solo Node 22 y Git. Lee fichas como texto: no ejecuta nada de lo que contienen.
// Procedimiento y reglas V01-V23: Docs/Dev/Evidencia/README.md.
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const DIR = 'Docs/Dev/Evidencia';
const MATRIZ = 'Docs/Dev/MatrizCumplimiento.md';
const DECISIONES = 'Docs/Dev/DecisionesTecnicas.md';
const MARCA = '<!-- ficha-evidencia: 1 -->';
const CLAVE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const HEX = /^[0-9a-f]{7,40}$/i;
const BINARIOS = /\.(png|jpe?g|webp|gif|zip|log|har)$/i;
const CAMPOS_FICHA = ['Clave', 'Capacidad', 'Requisito', 'Issue', 'PR', 'Rama inicial', 'Decisión', 'Base verificada', 'Sustituye', 'Nota en la matriz'];
const CAMPOS_CTRL = ['Tipo', 'Localizador', 'Pasos', 'Resolución', 'Origen', 'Revisión probada', 'Entorno', 'Resultado observado', 'Fuente', 'Evidencia'];
const OBLIG_CTRL = ['Tipo', 'Origen', 'Revisión probada', 'Entorno', 'Resultado observado', 'Evidencia'];
const TIPOS = ['java', 'vitest', 'playwright', 'comando', 'manual'];
const ORIGENES = ['ejecutada', 'encontrada', 'afirmacion humana', 'pendiente'];

const AYUDA = `Fichas de evidencia de Moica (#136). Solo necesita Node 22 y Git.

  node scripts/evidencia.mjs crear --clave recordarme --issue 80
  node scripts/evidencia.mjs completar --clave recordarme --pr 110
  node scripts/evidencia.mjs buscar "Recordarme" [--ref origin/develop]
  node scripts/evidencia.mjs indice [--ref origin/develop] [--salida indice.md]
  node scripts/evidencia.mjs validar [--base origin/develop] [--entrega] [--markdown]
  node scripts/evidencia.mjs ayuda

  crear      Escribe Docs/Dev/Evidencia/<clave>.md como borrador válido. Nunca sobrescribe.
             Sin --clave propone una. Opciones: --issue 80,81  --rama R  --base REF  --titulo T
  completar  Cambia solo «PR: pendiente» por #N. No toca nada más de la ficha.
  buscar     Texto, #issue, #PR, decisión, prueba o referencia sustituida. No cambia de rama.
  indice     Vista por capacidad y entrega, en Markdown, con enlaces relativos a la raíz del repositorio.
             --salida guarda una copia solo en la carpeta temporal del sistema (nunca dentro del repo);
             no sobrescribe.
  validar    Errores ciertos (salida 1) y avisos. --entrega exige PR y pruebas ejecutadas o afirmadas;
             --base compara con una referencia (fichas retiradas, filas históricas, pruebas retiradas).

En PowerShell y Bash, entrecomilla lo que empiece por #: buscar "#81".
Salida: 0 correcto · 1 errores ciertos (validar) o sin coincidencias (buscar) · 2 uso o fallo de la herramienta.`;

class Uso extends Error {}

// ---------- utilidades ----------
const plegar = (s) => String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
// Todo dato que viene de un archivo se limpia antes de mostrarse: sin controles ni «::» de Actions.
const limpio = (s, n = 140) => {
  s = String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/::/g, ': :');
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
};
const pendiente = (v) => /^pendiente\b/i.test(v ?? '');
const rutaSegura = (r) => !!r && !r.startsWith('/') && !/[\\:\u0000-\u001f]/.test(r) && !r.split('/').includes('..');
const slug = (t) => t.toLowerCase().replace(/[^\p{L}\p{N}\p{M}_ -]/gu, '').replace(/ /g, '-');

let RAIZ = process.cwd();
let HAY_GIT = false;
function git(args, cwd = RAIZ) {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 });
  } catch {
    return null;
  }
}
function iniciarRaiz() {
  const top = git(['rev-parse', '--show-toplevel'], process.cwd());
  HAY_GIT = top !== null;
  RAIZ = path.resolve(top ? top.trim() : process.cwd());
}
const refOk = (r) => {
  if (!r || r.startsWith('-') || /[\s\u0000-\u001f]/.test(r)) throw new Uso(`Referencia no válida: «${limpio(r)}».`);
  return r;
};
const commit = (r) => (HAY_GIT ? (git(['rev-parse', '--verify', '--quiet', `${r}^{commit}`]) ?? '').trim() || null : null);
const blob = (rev, ruta) => git(['show', `${rev}:${ruta}`]);
const superficial = () => HAY_GIT && (git(['rev-parse', '--is-shallow-repository']) ?? '').trim() === 'true';
const leerArbol = (rel) => {
  const p = path.join(RAIZ, rel);
  return existsSync(p) && lstatSync(p).isFile() ? readFileSync(p, 'utf8') : null;
};

// ---------- lector único de fichas ----------
const txt = (c) => (c ? c.valor || c.items.join('; ') : undefined);

function parsear(texto, ruta) {
  const h = [];
  const E = (id, linea, msg) => h.push({ nivel: 'E', id, ruta, linea, msg });
  const L = texto.replace(/^\uFEFF/, '').split(/\r?\n/);
  const f = { ruta, titulo: null, campos: new Map(), controles: [], enlaces: [], encabezados: [], h, lineaFicha: 1 };
  const nombreF = new Map(CAMPOS_FICHA.map((n) => [plegar(n), n]));
  const nombreC = new Map(CAMPOS_CTRL.map((n) => [plegar(n), n]));
  if (L[0] !== MARCA) E('V01', 1, `La línea 1 debe ser exactamente ${MARCA}`);
  let seccion = null;
  let ctl = null;
  let dentro = false;
  let titulos = 0;
  const orden = [];
  for (let i = 0; i < L.length; i++) {
    const l = L[i];
    const n = i + 1;
    if (/^\s*(```|~~~)/.test(l)) { dentro = !dentro; continue; }
    if (dentro) continue;
    const sinCodigo = l.replace(/`[^`]*`/g, (m) => ' '.repeat(m.length));
    for (const m of sinCodigo.matchAll(/\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
      f.enlaces.push({ destino: m[1], linea: n, nota: /^\s*>/.test(l) && l.includes('Nota posterior al MVP') });
    }
    let m = /^(#{1,6}) +(.*?)\s*$/.exec(l);
    if (m) {
      const nivel = m[1].length;
      f.encabezados.push(m[2]);
      if (nivel === 1) { titulos++; f.titulo = m[2]; }
      if (nivel === 2) {
        const s = plegar(m[2]);
        seccion = s === 'ficha' || s === 'controles' ? s : 'otra';
        if (seccion !== 'otra') { if (orden.includes(seccion)) E('V01', n, `La sección «${m[2]}» está repetida.`); orden.push(seccion); }
        if (seccion === 'ficha') f.lineaFicha = n;
        ctl = null;
      }
      if (nivel === 3 && seccion === 'controles') {
        const c = /^C(\d+) · (.+)$/.exec(m[2]);
        if (!c) { E('V01', n, `Encabezado de control mal formado: se espera «### C<n> · <título>».`); ctl = null; continue; }
        ctl = { n: Number(c[1]), titulo: c[2], campos: new Map(), linea: n };
        f.controles.push(ctl);
      }
      continue;
    }
    m = /^- \*\*([^*]+?):\*\* ?(.*?)\s*$/.exec(l);
    if (!m || (seccion !== 'ficha' && seccion !== 'controles')) continue;
    if (seccion === 'controles' && !ctl) { E('V01', n, 'Campo fuera de un control («### C<n> · …»).'); continue; }
    const conocidos = ctl ? nombreC : nombreF;
    const nombre = conocidos.get(plegar(m[1]));
    if (!nombre) { E('V02', n, `Campo desconocido «${limpio(m[1], 40)}».`); continue; }
    const items = [];
    if (!m[2]) {
      let j = i + 1;
      for (let x; j < L.length && (x = /^ {2}(?:- |\d+\. )(.*?)\s*$/.exec(L[j])); j++) items.push(x[1]);
      i = j - 1;
    }
    const destino = ctl ? ctl.campos : f.campos;
    if (destino.has(nombre)) { E('V02', n, `Campo repetido «${nombre}».`); continue; }
    destino.set(nombre, { nombre, valor: m[2], items, linea: n });
  }
  if (titulos !== 1) E('V01', 1, `Debe haber un solo «# Título» (hay ${titulos}).`);
  if (orden.join() !== 'ficha,controles') E('V01', 1, 'Faltan las secciones «## Ficha» y «## Controles», en ese orden.');
  return f;
}

function fichasDe(ref) {
  const salida = { ref, sha: null, existeDir: false, fichas: [] };
  if (!ref) {
    const dir = path.join(RAIZ, DIR);
    if (!existsSync(dir)) return salida;
    salida.existeDir = true;
    for (const e of readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      if (!e.name.endsWith('.md') || e.name === 'README.md') continue;
      const ruta = `${DIR}/${e.name}`;
      salida.fichas.push({ ruta, texto: e.isSymbolicLink() || !e.isFile() ? null : readFileSync(path.join(dir, e.name), 'utf8') });
    }
  } else {
    if (!HAY_GIT) throw new Uso('--ref necesita un repositorio Git.');
    salida.sha = commit(refOk(ref));
    if (!salida.sha) throw new Uso(`Referencia Git desconocida: «${limpio(ref)}».${superficial() ? ' El clon es superficial: falta historial.' : ' Prueba con git fetch.'}`);
    const lista = (git(['ls-tree', '-r', '-z', '--name-only', salida.sha, '--', DIR]) ?? '').split('\0');
    salida.existeDir = lista.some(Boolean);
    for (const ruta of lista.sort()) {
      if (new RegExp(`^${DIR}/[^/]+\\.md$`).test(ruta) && ruta !== `${DIR}/README.md`) salida.fichas.push({ ruta, texto: blob(salida.sha, ruta) ?? '' });
    }
  }
  for (const x of salida.fichas) if (x.texto !== null) Object.assign(x, parsear(x.texto, x.ruta), { texto: x.texto });
  return salida;
}

// Entradas de «Sustituye»; las no reconocidas llevan tipo 'invalida'.
function sustituciones(f) {
  const c = f.campos.get('Sustituye');
  if (!c) return [];
  const crudo = c.valor ? [c.valor] : c.items;
  return crudo.filter((e) => plegar(e) !== 'ninguna').map((e) => {
    let m;
    if ((m = /^ficha `([a-z0-9-]+)`(?: \(controles? (C\d+(?:, C\d+)*)\))?$/.exec(e))) return { tipo: 'ficha', clave: m[1], texto: e };
    if ((m = /^matriz «([^»]+)»(?: fila «([^»]+)»)?$/.exec(e))) return { tipo: 'matriz', seccion: m[1], fila: m[2], texto: e };
    if ((m = /^prueba retirada `([^`]+)` › `([^`]+)` en `([0-9a-f]{7,40})`$/i.exec(e))) return { tipo: 'prueba', ruta: m[1], caso: m[2], sha: m[3], texto: e };
    return { tipo: 'invalida', texto: e };
  });
}

// ---------- validación ----------
const cacheBlob = new Map();
const contenidoEn = (rev, ruta) => {
  const k = `${rev}:${ruta}`;
  if (!cacheBlob.has(k)) cacheBlob.set(k, blob(rev, ruta));
  return cacheBlob.get(k);
};
const cacheSlugs = new Map();
function ancla(rel, a) {
  if (!cacheSlugs.has(rel)) {
    const set = new Set();
    const vistos = new Map();
    let dentro = false;
    for (const l of (leerArbol(rel) ?? '').split(/\r?\n/)) {
      if (/^\s*(```|~~~)/.test(l)) dentro = !dentro;
      const m = !dentro && /^#{1,6} +(.*?)\s*#*\s*$/.exec(l);
      if (!m) continue;
      const base = slug(m[1].replace(/\[([^\]]*)\]\([^)]*\)/g, '$1'));
      const k = vistos.get(base) ?? 0;
      vistos.set(base, k + 1);
      set.add(k ? `${base}-${k}` : base);
    }
    cacheSlugs.set(rel, set);
  }
  return cacheSlugs.get(rel).has(a);
}

// 'si' | 'no' (Git respondió que no) | 'fallo' (Git no pudo responder).
function ascendencia(a, b) {
  try { execFileSync('git', ['merge-base', '--is-ancestor', a, b], { cwd: RAIZ, stdio: 'ignore' }); return 'si'; } catch (e) { return e.status === 1 ? 'no' : 'fallo'; }
}

function resolver(sha) {
  if (!HAY_GIT) return { estado: 'sinGit' };
  const r = commit(sha);
  return r ? { estado: 'ok', sha: r } : { estado: superficial() ? 'superficial' : 'noResuelve' };
}

function validarFicha(f, ctx) {
  const E = (id, linea, msg) => f.h.push({ nivel: 'E', id, ruta: f.ruta, linea, msg });
  const A = (id, linea, msg) => f.h.push({ nivel: 'A', id, ruta: f.ruta, linea, msg });
  const nombre = path.posix.basename(f.ruta, '.md');
  const c = f.campos;
  const v = (n) => txt(c.get(n));
  const pend = [];
  const sinVerificar = (id, linea, msg) => A(id, linea, `${msg}: sin verificar (${HAY_GIT ? 'clon superficial' : 'sin Git'}).`);
  const enRevision = (id, linea, etiqueta, sha) => {
    const r = resolver(sha);
    if (r.estado === 'noResuelve') E(id, linea, `${etiqueta} «${sha}» no resuelve a un único commit.`);
    else if (r.estado !== 'ok') sinVerificar('V08', linea, `${etiqueta} «${sha}»`);
    return r.sha;
  };

  for (const n of CAMPOS_FICHA) {
    if (!c.has(n)) E('V02', f.lineaFicha, `Falta el campo «${n}».`);
    else if (!txt(c.get(n))) E('V02', c.get(n).linea, `El campo «${n}» está vacío.`);
  }
  const lin = (n) => c.get(n)?.linea ?? f.lineaFicha;

  // Clave
  if (!CLAVE.test(nombre) || nombre.length > 60) E('V03', 1, `El nombre del archivo «${limpio(nombre, 70)}» no es una clave válida (minúsculas, dígitos y guiones, máx. 60).`);
  if (v('Clave') && !pendiente(v('Clave')) && v('Clave') !== nombre) E('V03', lin('Clave'), `La clave «${limpio(v('Clave'), 70)}» no coincide con el nombre del archivo «${nombre}».`);

  const val = (n, ok, ayuda) => { const x = v(n); if (x && !pendiente(x) && !ok(x)) E('V22', lin(n), `«${n}»: ${ayuda}`); };
  val('Issue', (x) => /^#\d+(, #\d+)*$/.test(x) || /^no aplica: \S/i.test(x), 'se espera «#N» (varios separados por «, ») o «no aplica: <motivo>».');
  val('PR', (x) => /^#[1-9]\d*$/.test(x), 'se espera «#N» sin ceros a la izquierda (N ≥ 1) o «pendiente».');
  val('Base verificada', (x) => HEX.test(x), 'se espera un SHA de 7 a 40 caracteres hexadecimales.');
  val('Nota en la matriz', (x) => /^(no|s[ií]: \S.*)$/i.test(x), 'se espera «no» o «sí: <sección o fila>».');
  const deci = v('Decisión');
  if (deci && !pendiente(deci)) {
    const ids = deci.match(/\bD-[A-Z]+-\d+\b/g) ?? [];
    for (const id of ids) {
      if (!ctx.decisiones) A('V20', lin('Decisión'), `No se pudo leer ${DECISIONES}: «${id}» sin verificar.`);
      else if (!ctx.decisiones.has(id)) E('V20', lin('Decisión'), `La decisión «${id}» no existe en ${DECISIONES}.`);
    }
    if (!ids.length && !/\]\(/.test(deci) && !/^no aplica: \S/i.test(deci)) E('V22', lin('Decisión'), 'se espera un identificador «D-XXX-nn», un enlace a un documento o «no aplica: <motivo>».');
  }

  // PR pendiente
  if (v('PR') && pendiente(v('PR')) && ctx.entrega) E('V06', lin('PR'), 'El PR sigue «pendiente»: en modo entrega debe llevar su número.');
  for (const n of ['Clave', 'Capacidad', 'Requisito', 'Issue', 'Rama inicial', 'Decisión', 'Base verificada']) if (pendiente(v(n))) pend.push({ n, linea: lin(n) });

  // Base verificada
  if (HEX.test(v('Base verificada') ?? '')) enRevision('V08', lin('Base verificada'), 'La base verificada', v('Base verificada'));

  // Sustituye
  for (const s of sustituciones(f)) {
    const l = lin('Sustituye');
    if (s.tipo === 'invalida') E('V23', l, `Entrada de «Sustituye» no reconocida: «${limpio(s.texto, 80)}».`);
    else if (s.tipo === 'ficha' && !ctx.claves.has(s.clave)) E('V15', l, `«Sustituye» nombra la ficha «${s.clave}», que no existe en la base ni en el árbol.`);
    else if (s.tipo === 'prueba') {
      if (!rutaSegura(s.ruta)) { E('V22', l, `Ruta no válida en «prueba retirada»: «${limpio(s.ruta, 80)}».`); continue; }
      const sha = enRevision('V14', l, 'La revisión de «prueba retirada»', s.sha);
      if (sha && (contenidoEn(sha, s.ruta) ?? '').includes(s.caso) === false) E('V14', l, `La prueba retirada «${limpio(s.caso, 60)}» no existe en ${s.ruta} en ${s.sha}.`);
    } else if (s.tipo === 'matriz' && ctx.secciones) {
      const sec = ctx.secciones.get(s.seccion);
      if (!sec) A('V23', l, `La matriz no tiene la sección «${limpio(s.seccion, 60)}».`);
      else if (s.fila && !sec.some((fila) => fila === s.fila)) A('V23', l, `La sección «${limpio(s.seccion, 40)}» no tiene una fila que empiece por «${limpio(s.fila, 40)}».`);
    }
  }

  // Matriz
  const enlazada = ctx.matriz?.includes(`Evidencia/${nombre}.md`);
  const nota = /^s[ií]:/i.test(v('Nota en la matriz') ?? '');
  if (nota && ctx.matriz !== null && !enlazada) E('V19', lin('Nota en la matriz'), `«Nota en la matriz: sí», pero ${MATRIZ} no enlaza Evidencia/${nombre}.md.`);
  if (!nota && enlazada) A('V19', lin('Nota en la matriz'), `${MATRIZ} enlaza esta ficha y «Nota en la matriz» no lo declara.`);

  // Enlaces
  for (const e of f.enlaces) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(e.destino)) continue;
    let [rel, a] = e.destino.split('#');
    try { rel = decodeURI(rel); } catch { /* se deja tal cual */ }
    if (!rel) { if (a && !ancla(f.ruta, a)) E('V18', e.linea, `El ancla «#${limpio(a, 40)}» no existe en esta ficha.`); continue; }
    if (BINARIOS.test(rel)) { E('V17', e.linea, `Enlace relativo a un binario del árbol: «${limpio(rel, 60)}». Adjúntalo al PR.`); continue; }
    const candidatos = [path.posix.normalize(path.posix.join(path.posix.dirname(f.ruta), rel))];
    if (e.nota) candidatos.push(path.posix.normalize(path.posix.join(path.posix.dirname(MATRIZ), rel)));
    const dest = candidatos.find((x) => !x.startsWith('..') && existsSync(path.join(RAIZ, x)));
    if (!dest) { E('V18', e.linea, `El enlace «${limpio(e.destino, 70)}» no resuelve a un archivo del repositorio.`); continue; }
    if (a && dest.endsWith('.md') && !ancla(dest, a)) E('V18', e.linea, `El ancla «#${limpio(a, 40)}» no existe en ${dest}.`);
  }

  // Controles
  if (!f.controles.length) E('V09', f.lineaFicha, 'La ficha no tiene ningún control.');
  f.controles.forEach((k, i) => {
    if (k.n !== i + 1) E('V09', k.linea, `Los controles deben ser correlativos: se esperaba C${i + 1} y hay C${k.n}.`);
  });
  let sustantivo = false;
  for (const k of f.controles) {
    const cv = (n) => txt(k.campos.get(n));
    const lk = (n) => k.campos.get(n)?.linea ?? k.linea;
    const etiqueta = `C${k.n}`;
    for (const n of OBLIG_CTRL) {
      if (!k.campos.has(n)) E('V02', k.linea, `${etiqueta}: falta el campo «${n}».`);
      else if (!txt(k.campos.get(n))) E('V02', lk(n), `${etiqueta}: el campo «${n}» está vacío.`);
    }
    const tipo = plegar(cv('Tipo') ?? '');
    const origen = plegar(cv('Origen') ?? '');
    if (cv('Tipo') && !pendiente(cv('Tipo')) && !TIPOS.includes(tipo)) E('V22', lk('Tipo'), `${etiqueta}: «Tipo» debe ser ${TIPOS.join(', ')} o pendiente.`);
    if (cv('Origen') && !ORIGENES.includes(origen)) E('V22', lk('Origen'), `${etiqueta}: «Origen» debe ser ejecutada, encontrada, afirmación humana o pendiente.`);
    const fuenteOk = !!cv('Fuente') && !pendiente(cv('Fuente'));
    if ((origen === 'ejecutada' && !pendiente(cv('Revisión probada')) && !pendiente(cv('Resultado observado'))) || (origen === 'afirmacion humana' && fuenteOk)) sustantivo = true;
    for (const n of ['Tipo', 'Localizador', 'Resolución', 'Origen', 'Revisión probada', 'Entorno', 'Resultado observado', 'Evidencia']) {
      if (pendiente(cv(n)) && !(n === 'Origen')) pend.push({ n: `${etiqueta} · ${n}`, linea: lk(n) });
    }
    if (origen === 'pendiente') pend.push({ n: `${etiqueta} · Origen`, linea: lk('Origen') });

    // V11: origen y campos
    if (origen === 'encontrada' && plegar(cv('Resultado observado') ?? '') !== 'sin ejecucion') E('V11', lk('Resultado observado'), `${etiqueta}: una prueba «encontrada» lleva «sin ejecución» como resultado.`);
    if (origen !== 'encontrada' && plegar(cv('Resultado observado') ?? '') === 'sin ejecucion') E('V11', lk('Resultado observado'), `${etiqueta}: «sin ejecución» solo vale con origen «encontrada».`);
    if (origen === 'afirmacion humana' && !fuenteOk) E('V11', lk('Fuente'), `${etiqueta}: una «afirmación humana» exige «Fuente» con contenido (ni ausente, ni vacía, ni «pendiente»).`);
    if (origen === 'ejecutada' && (pendiente(cv('Revisión probada')) || pendiente(cv('Resultado observado')))) E('V11', k.linea, `${etiqueta}: una prueba «ejecutada» necesita «Revisión probada» y el resultado observado.`);
    for (const n of ['Resultado observado', 'Evidencia']) {
      const x = cv(n);
      if (x && /^(<?https?:\/\/\S+>?|\[[^\]]*\]\(https?:[^)]*\))(\s+(<?https?:\/\/\S+>?|\[[^\]]*\]\(https?:[^)]*\)))*$/.test(x)) E('V16', lk(n), `${etiqueta}: «${n}» es solo un enlace; añade un resumen en texto.`);
    }

    // Localizador / pasos
    const manual = tipo === 'manual';
    if (manual && !k.campos.get('Pasos')?.items.length) E('V02', k.linea, `${etiqueta}: un control manual necesita «Pasos» como lista numerada.`);
    if (!manual && TIPOS.includes(tipo)) {
      const loc = cv('Localizador');
      const din = cv('Resolución');
      if (!loc) E('V02', k.linea, `${etiqueta}: falta el «Localizador».`);
      if (!din) E('V02', k.linea, `${etiqueta}: falta la «Resolución».`);
      else if (!pendiente(din) && plegar(din) !== 'estatica' && !/^dinamica: \S/.test(plegar(din))) E('V22', lk('Resolución'), `${etiqueta}: «Resolución» debe ser «estática» o «dinámica: <motivo>».`);
      if (loc && !pendiente(loc)) comprobarLocalizador(k, etiqueta, tipo, loc, lk('Localizador'), plegar(din ?? '').startsWith('dinamica'), cv('Revisión probada'));
    }
    const rp = cv('Revisión probada');
    if (rp && !pendiente(rp)) {
      if (!HEX.test(rp)) E('V22', lk('Revisión probada'), `${etiqueta}: «Revisión probada» debe ser un SHA o «pendiente».`);
      else {
        const sha = enRevision('V08', lk('Revisión probada'), `${etiqueta}: la revisión probada`, rp);
        const cabeza = commit('HEAD');
        const asc = sha && cabeza ? ascendencia(sha, cabeza) : 'si';
        if (asc === 'fallo') A('V08', lk('Revisión probada'), `${etiqueta}: Git falló al comprobar si ${rp} es ancestro de HEAD: sin verificar.`);
        else if (asc === 'no' && superficial()) A('V08', lk('Revisión probada'), `${etiqueta}: la ascendencia de ${rp} no es demostrable con historial superficial: sin verificar.`);
        else if (asc === 'no') E('V08', lk('Revisión probada'), `${etiqueta}: la revisión probada ${rp} no es ancestro de HEAD.`);
      }
    }
  }
  if (ctx.entrega && f.controles.length && !sustantivo) E('V10', f.lineaFicha, 'En entrega hace falta al menos un control «ejecutada» o «afirmación humana».');

  // V07
  const total = pend.length + (pendiente(v('PR')) ? 1 : 0);
  if (ctx.entrega) for (const p of pend) A('V07', p.linea, `Pendiente: ${p.n}.`);
  else if (pend.length) A('V07', f.lineaFicha, `${pend.length} datos pendientes (se listan uno a uno con --entrega).`);
  f.pendientes = total;

  function comprobarLocalizador(k, etiqueta, tipo, loc, linea, dinamica, revision) {
    const partes = [...loc.matchAll(/`([^`]*)`/g)].map((x) => x[1]);
    const forma = tipo === 'comando' ? /^`[^`]+`(?: en `[^`]+`)?$/ : /^`[^`]+`(?: › `[^`]+`)*$/;
    if (!forma.test(loc)) { E('V22', linea, `${etiqueta}: el localizador no sigue el formato del contrato (rutas y casos entre acentos graves).`); return; }
    const objetivo = tipo === 'comando' ? partes[1] : partes[0];
    if (objetivo === undefined) return;
    if (!rutaSegura(objetivo)) { E('V22', linea, `${etiqueta}: ruta no válida «${limpio(objetivo, 60)}» (absoluta, con «..», con «\\» o con «:»).`); return; }
    if (!HEX.test(revision ?? '')) return;
    const rev = resolver(revision);
    if (rev.estado !== 'ok') return;
    if (tipo === 'comando') {
      if (git(['cat-file', '-e', `${rev.sha}:${objetivo}`]) === null) E('V12', linea, `${etiqueta}: el directorio «${objetivo}» no existe en ${revision}.`);
      return;
    }
    const contenido = contenidoEn(rev.sha, objetivo);
    if (contenido === null) { E('V12', linea, `${etiqueta}: «${objetivo}» no existe en ${revision}.`); return; }
    const falta = partes.slice(1).filter((x) => !contenido.includes(x));
    if (dinamica) A('V12', linea, `${etiqueta}: localizador dinámico, revisión humana.`);
    else if (falta.length) E('V12', linea, `${etiqueta}: «${limpio(falta[0], 60)}» no aparece en ${objetivo} en ${revision}.`);
  }
}

// Secciones de la matriz → primeras celdas de sus filas (para comprobar «Sustituye»).
function seccionesMatriz(texto) {
  if (texto === null) return null;
  const mapa = new Map();
  let actual = null;
  for (const l of texto.split(/\r?\n/)) {
    const m = /^#{2,3} +(.*?)\s*$/.exec(l);
    if (m) { actual = []; mapa.set(m[1], actual); continue; }
    const fila = actual && /^\|\s*([^|]*?)\s*\|/.exec(l);
    if (fila) actual.push(fila[1]);
  }
  return mapa;
}

function analizarDiff(base, fichas, hallazgos, info) {
  const sha = commit(refOk(base));
  if (!sha) throw new Uso(`Referencia Git desconocida: «${limpio(base)}».${superficial() ? ' El clon es superficial: falta historial.' : ' Prueba con git fetch.'}`);
  const mb = (git(['merge-base', sha, 'HEAD']) ?? '').trim();
  if (!mb) { hallazgos.push({ nivel: 'A', id: 'V05', ruta: DIR, linea: 0, msg: `Sin ancestro común con «${limpio(base, 40)}»: no se comparó el diff (¿clon superficial?).` }); return null; }
  const enBase = fichasDe(mb);
  const hoy = new Map(fichas.map((x) => [x.ruta, x]));
  const antes = new Map(enBase.fichas.map((x) => [x.ruta, x]));
  const E = (id, ruta, msg) => hallazgos.push({ nivel: 'E', id, ruta, linea: 0, msg });
  const A = (id, ruta, msg) => hallazgos.push({ nivel: 'A', id, ruta, linea: 0, msg });
  const nuevas = [];
  const cambiadas = [];
  for (const [ruta, a] of antes) {
    const h = hoy.get(ruta);
    if (!h) { E('V05', ruta, 'La ficha existe en la base y falta en el árbol: no se borra ni se renombra. Corrige con otra ficha («Sustituye»).'); continue; }
    if (h.texto !== a.texto) cambiadas.push(ruta);
    for (const n of ['Clave', 'Rama inicial']) if (txt(a.campos?.get(n)) !== txt(h.campos?.get(n))) E('V05', ruta, `Se editó «${n}», que no se cambia después de crear la ficha.`);
  }
  for (const ruta of hoy.keys()) if (!antes.has(ruta)) nuevas.push(ruta);
  info.push(nuevas.length ? `El PR añade ${nuevas.length} ficha(s): ${nuevas.map((r) => path.posix.basename(r, '.md')).join(', ')}.` : 'El PR no añade fichas de evidencia.');
  if (cambiadas.length) info.push(`Modifica ficha(s) de la base: ${cambiadas.map((r) => path.posix.basename(r, '.md')).join(', ')}. Revisión humana: ¿es una corrección o debería ser una ficha nueva con «Sustituye»?`);

  // Filas históricas de la matriz: líneas de la base que ya no están.
  const dm = git(['diff', '-U0', '--no-color', mb, '--', MATRIZ]) ?? '';
  const quitadas = [...dm.matchAll(/^@@ -(\d+)(?:,(\d+))? \+\d+(?:,\d+)? @@/gm)].filter((m) => m[2] !== '0');
  if (quitadas.length) {
    const sitios = quitadas.slice(0, 6).map((m) => `${m[1]}${m[2] && m[2] !== '1' ? `-${Number(m[1]) + Number(m[2]) - 1}` : ''}`).join(', ');
    A('V05', MATRIZ, `El PR altera o elimina texto existente de la matriz (líneas de la base: ${sitios}${quitadas.length > 6 ? '…' : ''}). Revisión humana: confirma que son filas de este PR y no historial del MVP.`);
  }
  const cambios = (git(['diff', '--name-only', '-z', mb, 'HEAD']) ?? '').split('\0').filter(Boolean);
  const codigo = cambios.filter((x) => !/^Docs\//.test(x) && !/\.md$/.test(x) && !x.startsWith('.github/'));
  if (codigo.length && !nuevas.length) A('V05', DIR, `El PR cambia ${codigo.length} archivo(s) fuera de la documentación y no añade ficha. Si cambia comportamiento, falta la ficha; si no, el PR declara «Evidencia: no aplica — <motivo>».`);
  if (codigo.length && cambios.some((x) => /^Docs\/|\.md$/.test(x))) info.push('PR mixto (código y documentación): no se considera solo documental.');

  // V13
  // Retiradas ya documentadas (también de PR anteriores): solo se exige evidencia a las transiciones nuevas.
  const retiradas = fichas.flatMap((x) => sustituciones(x).filter((s) => s.tipo === 'prueba'));
  for (const a of antes.values()) {
    if (!a.controles) continue;
    for (const k of a.controles) {
      const loc = txt(k.campos.get('Localizador'));
      if (!loc || plegar(txt(k.campos.get('Resolución')) ?? '') !== 'estatica' || plegar(txt(k.campos.get('Tipo')) ?? '') === 'comando') continue;
      const partes = [...loc.matchAll(/`([^`]*)`/g)].map((x) => x[1]);
      if (!rutaSegura(partes[0])) continue;
      const antesC = blob(mb, partes[0]);
      if (antesC === null || !partes.slice(1).every((x) => antesC.includes(x))) continue; // no resolvía en la base: no es una transición nueva
      const cont = leerArbol(partes[0]);
      if (cont !== null && partes.slice(1).every((x) => cont.includes(x))) continue;
      const caso = partes.length > 1 ? partes.at(-1) : null; // con grupo, el caso es la última pieza
      const cubierta = retiradas.some((s) => s.ruta === partes[0] && (caso === null || s.caso === caso));
      if (!cubierta) E('V13', a.ruta, `C${k.n} cita «${limpio(partes.join(' › '), 90)}», que resolvía en la base y ya no; falta una «prueba retirada» (ruta y caso) en alguna ficha.`);
    }
  }
  return mb;
}

function cmdValidar(op) {
  const entrega = !!op.entrega;
  const fuente = fichasDe(null);
  const hallazgos = [];
  const info = [];
  const claves = new Set(fuente.fichas.map((x) => path.posix.basename(x.ruta, '.md')));
  const matriz = leerArbol(MATRIZ);
  const dec = leerArbol(DECISIONES);
  const ctx = { entrega, claves, matriz, secciones: seccionesMatriz(matriz), decisiones: dec === null ? null : new Set(dec.match(/\bD-[A-Z]+-\d+\b/g)) };
  const fichas = fuente.fichas.filter((x) => x.texto !== null);
  for (const x of fuente.fichas) if (x.texto === null) hallazgos.push({ nivel: 'E', id: 'V01', ruta: x.ruta, linea: 0, msg: 'No es un archivo normal (enlace simbólico o similar): no se sigue.' });
  let mb = null;
  if (op.base) mb = analizarDiff(op.base, fichas, hallazgos, info);
  if (mb) for (const x of fichasDe(mb).fichas) x.texto !== null && claves.add(path.posix.basename(x.ruta, '.md'));
  for (const f of fichas) validarFicha(f, ctx);
  const prs = new Map();
  for (const f of fichas) {
    const pr = txt(f.campos.get('PR'));
    const n = /^#0*([1-9]\d*)$/.exec(pr ?? '')?.[1];
    if (n) prs.set(`#${n}`, [...(prs.get(`#${n}`) ?? []), f]);
  }
  for (const [pr, lista] of prs) if (lista.length > 1) for (const f of lista) f.h.push({ nivel: 'E', id: 'V21', ruta: f.ruta, linea: f.campos.get('PR').linea, msg: `El PR ${pr} figura en varias fichas: ${lista.map((x) => path.posix.basename(x.ruta, '.md')).join(', ')}.` });
  if (matriz !== null) {
    matriz.split(/\r?\n/).forEach((l, i) => {
      for (const m of l.matchAll(/\]\((?:\.\/)?Evidencia\/([^)\s#]+)(?:#[^)\s]*)?\)/g)) {
        if (m[1] === 'README.md') continue;
        if (!claves.has(m[1].replace(/\.md$/, '')) || !m[1].endsWith('.md')) hallazgos.push({ nivel: 'E', id: 'V18', ruta: MATRIZ, linea: i + 1, msg: `El enlace a Evidencia/${limpio(m[1], 60)} no resuelve a una ficha.` });
      }
    });
  }
  for (const f of fichas) hallazgos.push(...f.h);
  if (!fichas.length) info.push(fuente.existeDir ? 'No hay fichas en Docs/Dev/Evidencia.' : 'Todavía no existe Docs/Dev/Evidencia: no hay fichas que validar.');
  if (!HAY_GIT) info.push('Sin Git: las comprobaciones de SHA, pruebas y diff quedan «sin verificar».');
  const clave = (x) => x.ruta + String(x.linea).padStart(6, '0') + x.id;
  const orden = (a, b) => (clave(a) < clave(b) ? -1 : clave(a) > clave(b) ? 1 : 0);
  hallazgos.sort(orden);
  const errores = hallazgos.filter((x) => x.nivel === 'E');
  const avisos = hallazgos.filter((x) => x.nivel === 'A');
  const sitio = (x) => `${x.ruta}${x.linea ? `:${x.linea}` : ''}`;
  const cab = `Evidencia · modo ${entrega ? 'entrega' : 'borrador'} · ${fichas.length} ficha(s)${mb ? ` · base ${mb.slice(0, 7)}` : ''}`;
  const resumen = `${errores.length} error(es), ${avisos.length} aviso(s).`;
  if (op.markdown) {
    const cel = (s) => limpio(s, 300).replace(/\|/g, '\\|');
    console.log(`### ${cab}\n\n**${resumen}** Informativo: no bloquea la integración.\n`);
    for (const i of info) console.log(`- ${cel(i)}`);
    if (hallazgos.length) console.log('\n| Nivel | Id | Dónde | Mensaje |\n|---|---|---|---|');
    for (const x of hallazgos) console.log(`| ${x.nivel === 'E' ? 'Error' : 'Aviso'} | ${x.id} | \`${cel(sitio(x))}\` | ${cel(x.msg)} |`);
  } else {
    console.log(cab);
    for (const i of info) console.log(`INFO   ${i}`);
    for (const x of hallazgos) console.log(`${x.nivel === 'E' ? 'ERROR ' : 'AVISO '} ${sitio(x)} [${x.id}] ${x.msg}`);
    console.log(resumen);
  }
  return errores.length ? 1 : 0;
}

// ---------- escritura segura ----------
function sinEnlaces(abs) {
  const rel = path.relative(RAIZ, abs);
  if (rel.startsWith('..') || path.isAbsolute(rel)) throw new Uso('La ruta sale del repositorio.');
  let p = RAIZ;
  for (const seg of rel.split(path.sep)) {
    p = path.join(p, seg);
    if (existsSync(p) && lstatSync(p).isSymbolicLink()) throw new Uso(`«${seg}» es un enlace simbólico: no se escribe a través de él.`);
  }
}
function escribirNuevo(rel, texto) {
  const abs = path.resolve(RAIZ, rel);
  sinEnlaces(abs);
  mkdirSync(path.dirname(abs), { recursive: true });
  sinEnlaces(abs);
  writeFileSync(abs, texto, { flag: 'wx' }); // «wx»: falla si existe, jamás sobrescribe
  return abs;
}

// ---------- comandos ----------
const sugerirClave = (rama) => plegar(rama.replace(/^(feature|fix|docs)\//, '')).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');

function cmdCrear(op) {
  const unaLinea = (n, x) => { if (/[\u0000-\u001f]/.test(x)) throw new Uso(`--${n} no puede tener saltos de línea ni caracteres de control.`); return x; };
  const rama = unaLinea('rama', op.rama ?? (HAY_GIT ? (git(['branch', '--show-current']) ?? '').trim() : '') ?? '') || 'pendiente';
  if (!op.clave) {
    console.log(`Falta --clave. Sugerencia: node scripts/evidencia.mjs crear --clave ${sugerirClave(rama) || '<clave>'}${op.issue ? ` --issue ${op.issue}` : ''}`);
    return 1;
  }
  const clave = op.clave;
  if (!CLAVE.test(clave) || clave.length > 60) throw new Uso('La clave solo admite minúsculas, dígitos y guiones (sin guiones al borde ni dobles), máximo 60 caracteres.');
  const issues = op.issue ? op.issue.split(/[,\s]+/).filter(Boolean) : [];
  for (const i of issues) if (!/^#?\d+$/.test(i)) throw new Uso(`--issue espera números: «${limpio(i, 20)}».`);
  const issue = issues.length ? issues.map((i) => `#${i.replace('#', '')}`).join(', ') : 'pendiente';
  const baseRef = op.base ? refOk(op.base) : ['origin/develop', 'develop'].find((r) => commit(r)) ?? null;
  if (op.base && !commit(baseRef)) throw new Uso(`Referencia Git desconocida: «${limpio(baseRef)}».`);
  const existentes = new Set(fichasDe(null).fichas.map((x) => path.posix.basename(x.ruta, '.md')));
  if (baseRef) for (const x of fichasDe(baseRef).fichas) existentes.add(path.posix.basename(x.ruta, '.md'));
  if (existentes.has(clave)) {
    let sug = issues.length ? `${clave}-${issues[0].replace('#', '')}` : `${clave}-2`;
    for (let n = 2; existentes.has(sug); n++) sug = `${clave}-${n}`;
    console.log(`La clave «${clave}» ya existe${baseRef ? ` en el árbol o en ${baseRef}` : ''}: no se creó ni se tocó nada. Prueba con --clave ${sug}`);
    return 1;
  }
  const mb = baseRef ? (git(['merge-base', baseRef, 'HEAD']) ?? '').trim() || commit(baseRef) : null;
  const titulo = unaLinea('titulo', op.titulo ?? 'Título pendiente');
  const cuerpo = `${MARCA}
# ${titulo}

## Ficha

- **Clave:** ${clave}
- **Capacidad:** pendiente
- **Requisito:** pendiente
- **Issue:** ${issue}
- **PR:** pendiente
- **Rama inicial:** ${rama}
- **Decisión:** pendiente
- **Base verificada:** ${mb || 'pendiente'}
- **Sustituye:** ninguna
- **Nota en la matriz:** no

## Controles

### C1 · Control pendiente de definir

- **Tipo:** pendiente
- **Localizador:** pendiente
- **Resolución:** pendiente
- **Origen:** pendiente
- **Revisión probada:** pendiente
- **Entorno:** pendiente
- **Resultado observado:** pendiente
- **Evidencia:** pendiente
`;
  escribirNuevo(`${DIR}/${clave}.md`, cuerpo);
  console.log(`Creada ${DIR}/${clave}.md (borrador válido).`);
  console.log(`  Issue: ${issue} · Rama inicial: ${rama} · Base verificada: ${mb ? `${mb.slice(0, 12)} (${baseRef})` : 'pendiente (sin referencia base)'} · PR: pendiente`);
  console.log('  Lo demás queda «pendiente»: completa Capacidad, Requisito, Decisión y los controles. No se inventó ningún dato.');
  console.log('Siguiente: node scripts/evidencia.mjs validar');
  return 0;
}

function cmdCompletar(op) {
  if (!op.clave || !CLAVE.test(op.clave)) throw new Uso('Indica --clave con una clave válida.');
  if (!/^#?[1-9]\d*$/.test(op.pr ?? '')) throw new Uso('Indica --pr con el número del PR sin ceros a la izquierda (≥ 1), por ejemplo --pr 110.');
  const pr = `#${op.pr.replace('#', '')}`;
  const rel = `${DIR}/${op.clave}.md`;
  const abs = path.resolve(RAIZ, rel);
  sinEnlaces(abs);
  if (!existsSync(abs) || !lstatSync(abs).isFile()) throw new Uso(`No existe ${rel}.`);
  const texto = readFileSync(abs, 'utf8');
  const campo = parsear(texto, rel).campos.get('PR');
  if (!campo) throw new Uso(`${rel} no tiene el campo «PR».`);
  if (campo.valor === pr) { console.log(`${rel} ya tiene PR: ${pr}. Sin cambios.`); return 0; }
  if (!pendiente(campo.valor)) throw new Uso(`${rel} ya tiene PR: ${limpio(campo.valor, 30)}. No se reemplaza; edítalo a mano si es una corrección.`);
  const piezas = texto.replace(/^\uFEFF/, '').split(/(?<=\n)/);
  const bom = texto.startsWith('\uFEFF') ? '\uFEFF' : '';
  piezas[campo.linea - 1] = piezas[campo.linea - 1].replace(/^(- \*\*PR:\*\* ?).*?(\r?\n?)$/, `$1${pr}$2`);
  writeFileSync(abs, bom + piezas.join(''));
  console.log(`${rel}: PR pendiente → ${pr}. No se tocó nada más.`);
  return 0;
}

const FILTRO_ID = /^#\d+$/;
function cmdBuscar(op, pos) {
  const q = pos.join(' ').trim();
  if (!q) throw new Uso('Indica qué buscar: buscar "Recordarme".');
  const fuente = fichasDe(op.ref);
  const etiqueta = op.ref ? `${op.ref}@${fuente.sha.slice(0, 7)}` : 'el árbol de trabajo';
  const aguja = plegar(q);
  const coincide = FILTRO_ID.test(q) ? (s) => new RegExp(`${q}(?!\\d)`).test(s) : (s) => plegar(s).includes(aguja);
  const fichas = fuente.fichas.filter((x) => x.texto !== null);
  const sustituidaPor = new Map();
  for (const f of fichas) for (const s of sustituciones(f)) if (s.tipo === 'ficha') sustituidaPor.set(s.clave, [...(sustituidaPor.get(s.clave) ?? []), path.posix.basename(f.ruta, '.md')]);
  let n = 0;
  for (const f of fichas) {
    const donde = [];
    if (coincide(f.titulo ?? '')) donde.push('Título');
    for (const c of f.campos.values()) if (coincide(`${c.valor} ${c.items.join(' ')}`)) donde.push(c.nombre);
    for (const k of f.controles) {
      if (coincide(k.titulo)) donde.push(`C${k.n} · título`);
      for (const c of k.campos.values()) if (coincide(`${c.valor} ${c.items.join(' ')}`)) donde.push(`C${k.n} · ${c.nombre}`);
    }
    if (coincide(path.posix.basename(f.ruta, '.md'))) donde.push('Clave del archivo');
    if (!donde.length) continue;
    n++;
    const clave = path.posix.basename(f.ruta, '.md');
    console.log(f.ruta);
    console.log(`  ${limpio(f.titulo, 90)} · ${limpio(txt(f.campos.get('Capacidad')) ?? '?', 40)} · PR ${txt(f.campos.get('PR')) ?? '?'} · Issue ${limpio(txt(f.campos.get('Issue')) ?? '?', 30)}`);
    console.log(`  Coincide en: ${[...new Set(donde)].join(', ')}`);
    console.log(`  Controles: ${f.controles.map((k) => `C${k.n} ${limpio(txt(k.campos.get('Tipo')) ?? '?', 12)} (${limpio(txt(k.campos.get('Origen')) ?? '?', 20)})`).join(' · ') || 'ninguno'}`);
    if (sustituidaPor.has(clave)) console.log(`  Sustituida por: ${sustituidaPor.get(clave).join(', ')}`);
  }
  const matriz = op.ref ? blob(fuente.sha, MATRIZ) : leerArbol(MATRIZ);
  const enMatriz = [];
  (matriz ?? '').split(/\r?\n/).forEach((l, i) => coincide(l) && enMatriz.push(`${MATRIZ}:${i + 1}: ${limpio(l.trim(), 110)}`));
  if (enMatriz.length) {
    console.log(`\nEn la matriz del MVP (historial anterior a las fichas): ${enMatriz.length} línea(s)${enMatriz.length > 8 ? ', primeras 8' : ''}`);
    for (const l of enMatriz.slice(0, 8)) console.log(`  ${l}`);
  }
  if (n) { console.log(`\n${n} ficha(s) de ${fichas.length} en ${etiqueta}.`); return 0; }
  if (!fuente.existeDir) console.log(`${etiqueta} no tiene ${DIR}: ahí todavía no hay fichas, así que no hay historial en este formato que consultar. No significa que la entrega no exista: mira la matriz y los PR.`);
  else console.log(`Sin coincidencias para «${limpio(q, 60)}» en ${fichas.length} ficha(s) de ${etiqueta}.`);
  if (HAY_GIT && !op.ref) console.log('Para mirar otra rama sin cambiar de rama: --ref origin/develop');
  return enMatriz.length ? 0 : 1;
}

function cmdIndice(op) {
  const fuente = fichasDe(op.ref);
  const fichas = fuente.fichas.filter((x) => x.texto !== null);
  const inversa = new Map();
  for (const f of fichas) for (const s of sustituciones(f)) {
    const k = s.tipo === 'ficha' ? `ficha \`${s.clave}\`` : s.texto;
    inversa.set(k, [...(inversa.get(k) ?? []), path.posix.basename(f.ruta, '.md')]);
  }
  const clave = (f) => path.posix.basename(f.ruta, '.md');
  const num = (f) => { const m = /^#(\d+)$/.exec(txt(f.campos.get('PR')) ?? ''); return m ? Number(m[1]) : Infinity; };
  const cel = (s) => limpio(s ?? '', 160).replace(/\|/g, '\\|');
  const porCap = new Map();
  for (const f of fichas) {
    const cap = txt(f.campos.get('Capacidad')) || 'Sin capacidad';
    porCap.set(cap, [...(porCap.get(cap) ?? []), f]);
  }
  const salida = ['# Índice de evidencia', '', `Fuente: ${op.ref ? `${op.ref} (${fuente.sha.slice(0, 7)})` : 'árbol de trabajo'} · ${fichas.length} ficha(s). Vista generada: no se versiona.`, ''];
  for (const cap of [...porCap.keys()].sort((a, b) => (plegar(a) < plegar(b) ? -1 : plegar(a) > plegar(b) ? 1 : 0))) {
    salida.push(`## ${cel(cap)}`, '', '| Entrega | Ficha | Requisito | Controles | Sustituye | Sustituida por |', '|---|---|---|---|---|---|');
    for (const f of porCap.get(cap).sort((a, b) => num(a) - num(b) || (clave(a) < clave(b) ? -1 : 1))) {
      const origen = new Map();
      for (const k of f.controles) { const o = txt(k.campos.get('Origen')) ?? '?'; origen.set(o, (origen.get(o) ?? 0) + 1); }
      const sust = sustituciones(f).map((s) => s.texto).join('; ') || 'ninguna';
      salida.push(`| ${cel(txt(f.campos.get('PR')))} | [${clave(f)}](${f.ruta}) | ${cel(txt(f.campos.get('Requisito')))} | ${f.controles.length} (${[...origen].map(([o, k]) => `${k} ${cel(o)}`).join(', ')}) | ${cel(sust)} | ${(inversa.get(`ficha \`${clave(f)}\``) ?? []).join(', ') || '—'} |`);
    }
    salida.push('');
  }
  if (inversa.size) {
    salida.push('## Referencias sustituidas', '', '| Sustituido | Por |', '|---|---|');
    for (const k of [...inversa.keys()].sort()) salida.push(`| ${cel(k)} | ${inversa.get(k).sort().join(', ')} |`);
    salida.push('');
  }
  if (!fichas.length) salida.push(fuente.existeDir ? 'No hay fichas.' : `No existe ${DIR} en esta referencia: todavía no hay fichas.`, '');
  const md = salida.join('\n');
  let abs = null;
  if (op.salida) {
    // La copia solo se admite en la carpeta temporal y nunca dentro del repositorio (ni por mayúsculas,
    // enlaces de directorio o rutas reales): así el índice no puede acabar entre las fichas.
    abs = path.resolve(process.cwd(), op.salida);
    if (!abs.endsWith('.md')) throw new Uso('--salida debe terminar en .md.');
    const real = (x) => (process.platform === 'win32' ? realpathSync(x).toLowerCase() : realpathSync(x));
    const dentro = (base, x) => { const r = path.relative(base, x); return r === '' || (!r.startsWith('..') && !path.isAbsolute(r)); };
    let dir;
    try { dir = real(path.dirname(abs)); } catch { throw new Uso('La carpeta de --salida no existe.'); }
    if (dentro(real(RAIZ), dir)) throw new Uso('El índice no se guarda dentro del repositorio: usa la carpeta temporal.');
    if (!dentro(real(tmpdir()), dir)) throw new Uso('--salida solo se admite en la carpeta temporal del sistema.');
  }
  console.log(md);
  if (abs) {
    writeFileSync(abs, `${md}\n`, { flag: 'wx' }); // «wx»: no sobrescribe
    console.error(`Copia local guardada en ${abs}. Sus enlaces son relativos a la raíz del repositorio.`);
  }
  return 0;
}

// ---------- entrada ----------
const OPCIONES = {
  crear: ['clave', 'issue', 'rama', 'base', 'titulo'],
  completar: ['clave', 'pr'],
  buscar: ['ref'],
  indice: ['ref', 'salida'],
  validar: ['base', 'entrega', 'markdown'],
  ayuda: [],
};
const BOOLEANAS = new Set(['entrega', 'markdown']);

function main(argv) {
  const [cmd = 'ayuda', ...resto] = argv;
  if (!(cmd in OPCIONES)) throw new Uso(`Orden desconocida «${limpio(cmd, 30)}». Prueba: node scripts/evidencia.mjs ayuda`);
  const op = {};
  const pos = [];
  for (let i = 0; i < resto.length; i++) {
    const a = resto[i];
    if (!a.startsWith('--')) { pos.push(a); continue; }
    const [k, ...vv] = a.slice(2).split('=');
    if (!OPCIONES[cmd].includes(k)) throw new Uso(`Opción desconocida «--${limpio(k, 30)}» para «${cmd}».`);
    if (BOOLEANAS.has(k)) { op[k] = true; continue; }
    const val = vv.length ? vv.join('=') : resto[++i];
    if (val === undefined || val.startsWith('--')) throw new Uso(`--${k} necesita un valor.`);
    op[k] = val;
  }
  if (cmd !== 'buscar' && pos.length) throw new Uso(`Sobra «${limpio(pos[0], 30)}»: «${cmd}» no recibe argumentos sueltos.`);
  if (cmd === 'ayuda') { console.log(AYUDA); return 0; }
  iniciarRaiz();
  return { crear: cmdCrear, completar: cmdCompletar, buscar: cmdBuscar, indice: cmdIndice, validar: cmdValidar }[cmd](op, pos);
}

try {
  process.exitCode = main(process.argv.slice(2));
} catch (e) {
  console.error(e instanceof Uso ? `Error: ${e.message}` : `Fallo de la herramienta: ${limpio(e?.message ?? e, 300)}`);
  process.exitCode = 2;
}
