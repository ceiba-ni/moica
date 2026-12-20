// Pruebas de scripts/evidencia.mjs con el ejecutor de Node: `node --test scripts/`.
// Cada caso usa un repositorio temporal propio; no toca el repositorio real ni la identidad Git global.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERRAMIENTA = path.join(path.dirname(fileURLToPath(import.meta.url)), 'evidencia.mjs');
const temporales = [];
after(() => temporales.forEach((d) => rmSync(d, { recursive: true, force: true })));

const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=Prueba', '-c', 'user.email=prueba@example.invalid', '-c', 'commit.gpgsign=false', ...args], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const escribir = (dir, rel, texto) => { mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); writeFileSync(path.join(dir, rel), texto); };
const leer = (dir, rel) => readFileSync(path.join(dir, rel), 'utf8');
const ev = (dir, ...args) => {
  const r = spawnSync(process.execPath, [HERRAMIENTA, ...args], { cwd: dir, encoding: 'utf8', env: { ...process.env, GIT_CEILING_DIRECTORIES: path.dirname(dir) } });
  return { code: r.status, out: r.stdout, err: r.stderr };
};
// Huella del árbol (contenido y fecha) para comprobar que una consulta no cambia nada.
const huella = (dir) => {
  const h = createHash('sha1');
  const rec = (d) => { for (const e of readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    if (e.name === '.git') continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) rec(p); else h.update(p + readFileSync(p).toString('latin1') + statSync(p).mtimeMs);
  } };
  rec(dir);
  return h.digest('hex');
};

const DECISIONES = '| ID | Decisión |\n|---|---|\n| D-SEC-01 | La sesión dura siete días. |\n';
const MATRIZ = '# Matriz\n\n## Criterios del MVP\n\n| # | Criterio |\n|---|---|\n| 9 | Recordarme |\n';
const PRUEBA = 'package x;\nclass SesionIT {\n  void recordarmeFijaLaVigencia() {}\n}\n';

// Repositorio con base «develop» y la prueba citada por las fichas.
function repo({ extra = {}, rama = 'feature/recordarme' } = {}) {
  const dir = mkdtempSync(path.join(tmpdir(), 'evidencia-'));
  temporales.push(dir);
  git(dir, 'init', '-q', '-b', 'develop');
  escribir(dir, 'Docs/Dev/DecisionesTecnicas.md', DECISIONES);
  escribir(dir, 'Docs/Dev/MatrizCumplimiento.md', MATRIZ);
  escribir(dir, 'Docs/Core/post-mvp.md', '# Post MVP\n\n## 2. Cambios\n');
  escribir(dir, 'backend/SesionIT.java', PRUEBA);
  for (const [k, v] of Object.entries(extra)) escribir(dir, k, v);
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'base');
  if (rama) git(dir, 'checkout', '-q', '-b', rama);
  return dir;
}
const sha = (dir) => git(dir, 'rev-parse', 'HEAD');

// Ficha válida; `cambios` sustituye líneas completas por clave de campo.
function ficha(dir, { clave = 'recordarme', pr = '#110', ctl, campos = {}, eol = '\n', revision } = {}) {
  const base = git(dir, 'rev-parse', 'develop');
  const rev = revision ?? base;
  const c = {
    Clave: clave, Capacidad: 'Sesión y acceso', Requisito: 'Criterio 9 y [post-mvp §2](../../Core/post-mvp.md#2-cambios)', Issue: '#80', PR: pr,
    'Rama inicial': 'feature/recordarme', Decisión: 'D-SEC-01', 'Base verificada': base, Sustituye: 'ninguna', 'Nota en la matriz': 'no', ...campos,
  };
  const lineas = ['<!-- ficha-evidencia: 1 -->', '# Recordarme y vigencia · ñandú / ámbito', '', 'Texto libre con tildes: sesión, año.', '', '## Ficha', ''];
  for (const [k, v] of Object.entries(c)) lineas.push(`- **${k}:** ${v}`);
  lineas.push('', '## Controles', '', ctl ?? `### C1 · La vigencia se fija\n\n- **Tipo:** java\n- **Localizador:** \`backend/SesionIT.java\` › \`recordarmeFijaLaVigencia\`\n- **Resolución:** estática\n- **Origen:** ejecutada\n- **Revisión probada:** ${rev}\n- **Entorno:** local\n- **Resultado observado:** 20 pruebas en verde\n- **Evidencia:** Resumen en el PR #110`, '');
  return lineas.join(eol);
}
const guardar = (dir, clave, texto) => escribir(dir, `Docs/Dev/Evidencia/${clave}.md`, texto);

describe('validar', () => {
  it('acepta una ficha válida en borrador y en entrega', () => {
    const d = repo();
    guardar(d, 'recordarme', ficha(d));
    for (const modo of [[], ['--entrega']]) {
      const r = ev(d, 'validar', ...modo);
      assert.equal(r.code, 0, r.out + r.err);
      assert.match(r.out, /0 error\(es\), 0 aviso\(s\)/);
    }
  });

  it('una ficha recién creada es un borrador válido; en entrega señala PR, pendientes y falta de pruebas', () => {
    const d = repo();
    assert.equal(ev(d, 'crear', '--clave', 'nueva', '--issue', '81').code, 0);
    const borrador = ev(d, 'validar');
    assert.equal(borrador.code, 0, borrador.out);
    assert.match(borrador.out, /AVISO .*\[V07\]/);
    const entrega = ev(d, 'validar', '--entrega');
    assert.equal(entrega.code, 1);
    assert.match(entrega.out, /\[V06\]/);
    assert.match(entrega.out, /\[V10\]/);
    assert.match(entrega.out, /Pendiente: C1 · Localizador/);
  });

  it('no sigue en pie lo que ya no existe: campos vacíos, repetidos y desconocidos', () => {
    const d = repo();
    guardar(d, 'recordarme', ficha(d).replace(/- \*\*Capacidad:\*\* .*/, '- **Capacidad:**').replace('- **Issue:** #80', '- **Issue:** #80\n- **Issue:** #81\n- **Inventado:** x'));
    const r = ev(d, 'validar');
    assert.equal(r.code, 1);
    assert.match(r.out, /\[V02\] El campo «Capacidad» está vacío/);
    assert.match(r.out, /\[V02\] Campo repetido «Issue»/);
    assert.match(r.out, /\[V02\] Campo desconocido «Inventado»/);
  });

  it('detecta PR duplicado, clave distinta del archivo y encabezados rotos', () => {
    const d = repo();
    guardar(d, 'recordarme', ficha(d));
    guardar(d, 'otra', ficha(d, { clave: 'otra' }));
    guardar(d, 'distinta', ficha(d, { clave: 'otra-cosa', pr: '#111' }).replace('### C1 · La', '### C1 - La'));
    const r = ev(d, 'validar');
    assert.equal(r.code, 1);
    assert.match(r.out, /\[V21\] El PR #110 figura en varias fichas: otra, recordarme/);
    assert.match(r.out, /\[V03\] La clave «otra-cosa» no coincide/);
    assert.match(r.out, /\[V01\] Encabezado de control mal formado/);
  });

  it('señala enlace roto, ancla ausente y binarios', () => {
    const d = repo();
    guardar(d, 'recordarme', ficha(d, { campos: { Requisito: '[a](../../Core/no-existe.md) [b](../../Core/post-mvp.md#no-esta) [c](captura.png)' } }));
    const r = ev(d, 'validar');
    assert.equal(r.code, 1);
    assert.match(r.out, /\[V18\] El enlace «..\/..\/Core\/no-existe.md»/);
    assert.match(r.out, /\[V18\] El ancla «#no-esta»/);
    assert.match(r.out, /\[V17\] .*captura.png/);
  });

  it('señala una decisión ausente, pero acepta una existente o un enlace', () => {
    const d = repo();
    guardar(d, 'recordarme', ficha(d, { campos: { Decisión: 'D-SEC-99' } }));
    const r = ev(d, 'validar');
    assert.match(r.out, /\[V20\] La decisión «D-SEC-99» no existe/);
    guardar(d, 'recordarme', ficha(d, { campos: { Decisión: '[post-mvp](../../Core/post-mvp.md) (#81)' } }));
    assert.equal(ev(d, 'validar').code, 0);
  });

  it('distingue «encontrada» de «ejecutada» y exige fuente a la afirmación humana', () => {
    const d = repo();
    const k = (origen, extra = '', resultado = 'sin ejecución') => `### C1 · x\n\n- **Tipo:** java\n- **Localizador:** \`backend/SesionIT.java\` › \`recordarmeFijaLaVigencia\`\n- **Resolución:** estática\n- **Origen:** ${origen}\n- **Revisión probada:** ${git(d, 'rev-parse', 'develop')}\n- **Entorno:** lectura de Git\n- **Resultado observado:** ${resultado}\n${extra}- **Evidencia:** resumen`;
    guardar(d, 'recordarme', ficha(d, { ctl: k('encontrada') }));
    assert.equal(ev(d, 'validar').code, 0);
    const entrega = ev(d, 'validar', '--entrega');
    assert.match(entrega.out, /\[V10\]/); // solo «encontrada» no basta para entregar
    guardar(d, 'recordarme', ficha(d, { ctl: k('encontrada', '', 'pasó') }));
    assert.match(ev(d, 'validar').out, /\[V11\].*«sin ejecución»/);
    guardar(d, 'recordarme', ficha(d, { ctl: k('afirmación humana', '', 'según el PR') }));
    assert.match(ev(d, 'validar').out, /\[V11\].*Fuente/);
    guardar(d, 'recordarme', ficha(d, { ctl: k('afirmación humana', '- **Fuente:** matriz en abc1234\n', 'según el PR') }));
    assert.equal(ev(d, 'validar', '--entrega').code, 0);
    guardar(d, 'recordarme', ficha(d, { ctl: k('ejecutada', '', 'https://example.com/run/1') }));
    assert.match(ev(d, 'validar').out, /\[V16\]/);
  });

  it('comprueba el localizador en la revisión probada; lo dinámico pasa a aviso', () => {
    const d = repo();
    const k = (caso, res) => `### C1 · x\n\n- **Tipo:** java\n- **Localizador:** \`backend/SesionIT.java\` › \`${caso}\`\n- **Resolución:** ${res}\n- **Origen:** ejecutada\n- **Revisión probada:** ${git(d, 'rev-parse', 'develop')}\n- **Entorno:** local\n- **Resultado observado:** ok\n- **Evidencia:** resumen`;
    guardar(d, 'recordarme', ficha(d, { ctl: k('casoQueNoExiste', 'estática') }));
    assert.match(ev(d, 'validar').out, /ERROR .*\[V12\].*casoQueNoExiste/);
    guardar(d, 'recordarme', ficha(d, { ctl: k('casoQueNoExiste', 'dinámica: it.each') }));
    const r = ev(d, 'validar');
    assert.equal(r.code, 0);
    assert.match(r.out, /AVISO .*\[V12\].*revisión humana/);
  });

  it('rechaza rutas inválidas, SHA que no resuelven y revisiones que no son ancestro', () => {
    const d = repo();
    const k = (ruta, rev) => `### C1 · x\n\n- **Tipo:** java\n- **Localizador:** \`${ruta}\` › \`a\`\n- **Resolución:** estática\n- **Origen:** ejecutada\n- **Revisión probada:** ${rev}\n- **Entorno:** local\n- **Resultado observado:** ok\n- **Evidencia:** resumen`;
    guardar(d, 'recordarme', ficha(d, { ctl: k('../../etc/passwd', 'a'.repeat(40)) }));
    const r = ev(d, 'validar');
    assert.match(r.out, /\[V22\].*ruta no válida/);
    assert.match(r.out, /\[V08\].*no resuelve a un único commit/);
    // un commit de otra rama existe pero no es ancestro de HEAD
    git(d, 'checkout', '-q', '-b', 'otra', 'develop');
    escribir(d, 'x.txt', 'x'); git(d, 'add', '-A'); git(d, 'commit', '-q', '-m', 'otra');
    const ajeno = sha(d);
    git(d, 'checkout', '-q', 'feature/recordarme');
    guardar(d, 'recordarme', ficha(d, { ctl: k('backend/SesionIT.java', ajeno) }));
    assert.match(ev(d, 'validar').out, /\[V08\].*no es ancestro de HEAD/);
  });

  it('un SHA ausente en un clon superficial es aviso, no error', () => {
    const origen = repo();
    const k = (rev) => `### C1 · x\n\n- **Tipo:** java\n- **Localizador:** \`backend/SesionIT.java\` › \`recordarmeFijaLaVigencia\`\n- **Resolución:** estática\n- **Origen:** ejecutada\n- **Revisión probada:** ${rev}\n- **Entorno:** local\n- **Resultado observado:** ok\n- **Evidencia:** resumen`;
    const primero = git(origen, 'rev-parse', 'develop');
    escribir(origen, 'a.txt', 'a'); git(origen, 'add', '-A'); git(origen, 'commit', '-q', '-m', 'segundo');
    guardar(origen, 'recordarme', ficha(origen, { ctl: k(primero) }));
    git(origen, 'add', '-A'); git(origen, 'commit', '-q', '-m', 'ficha');
    const clon = mkdtempSync(path.join(tmpdir(), 'evidencia-clon-'));
    temporales.push(clon);
    execFileSync('git', ['clone', '-q', '--depth', '1', pathToUrl(origen), clon], { stdio: 'ignore' });
    const r = ev(clon, 'validar');
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /AVISO .*\[V08\].*sin verificar/);
  });

  it('sin Git todo lo verificable con Git queda «sin verificar»', () => {
    const d = mkdtempSync(path.join(tmpdir(), 'evidencia-nogit-'));
    temporales.push(d);
    escribir(d, 'Docs/Dev/DecisionesTecnicas.md', DECISIONES);
    escribir(d, 'Docs/Core/post-mvp.md', '# P\n\n## 2. Cambios\n');
    escribir(d, 'Docs/Dev/Evidencia/recordarme.md', ficha(repoMinimo(), { revision: 'abc1234', campos: { 'Base verificada': 'abc1234' } }));
    const r = ev(d, 'validar');
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /sin Git|sin verificar/);
  });

  it('con --base detecta ficha borrada, clave editada y fila histórica alterada', () => {
    const d = repo({ extra: { 'Docs/Dev/Evidencia/recordarme.md': '' } });
    git(d, 'rm', '-q', '-f', 'Docs/Dev/Evidencia/recordarme.md');
    guardar(d, 'recordarme', ficha(d));
    git(d, 'add', '-A'); git(d, 'commit', '-q', '-m', 'ficha en develop'); git(d, 'branch', '-f', 'develop');
    git(d, 'checkout', '-q', '-b', 'trabajo');
    // 1) borrar, 2) editar «Rama inicial», 3) alterar una fila de la matriz
    rmSync(path.join(d, 'Docs/Dev/Evidencia/recordarme.md'));
    escribir(d, 'Docs/Dev/MatrizCumplimiento.md', MATRIZ.replace('| 9 | Recordarme |', '| 9 | Recordarme cambiado |'));
    let r = ev(d, 'validar', '--base', 'develop');
    assert.equal(r.code, 1);
    assert.match(r.out, /\[V05\] La ficha existe en la base y falta en el árbol/);
    assert.match(r.out, /AVISO .*MatrizCumplimiento.md \[V05\] El PR altera o elimina texto existente/);
    guardar(d, 'recordarme', ficha(d, { campos: { 'Rama inicial': 'otra/rama' } }));
    r = ev(d, 'validar', '--base', 'develop');
    assert.match(r.out, /\[V05\] Se editó «Rama inicial»/);
  });

  it('una prueba citada que desaparece exige «prueba retirada» (V13) que resuelva (V14)', () => {
    const d = repo();
    guardar(d, 'recordarme', ficha(d));
    git(d, 'add', '-A'); git(d, 'commit', '-q', '-m', 'ficha'); git(d, 'branch', '-f', 'develop');
    git(d, 'checkout', '-q', '-b', 'trabajo');
    escribir(d, 'backend/SesionIT.java', 'package x;\nclass SesionIT {}\n');
    let r = ev(d, 'validar', '--base', 'develop');
    assert.equal(r.code, 1);
    assert.match(r.out, /\[V13\].*resolvía en la base y ya no/);
    const retirada = (rev) => `prueba retirada \`backend/SesionIT.java\` › \`recordarmeFijaLaVigencia\` en \`${rev}\``;
    guardar(d, 'segunda', ficha(d, { clave: 'segunda', pr: '#111', campos: { Sustituye: retirada(git(d, 'rev-parse', 'develop')), 'Rama inicial': 'x' } }));
    r = ev(d, 'validar', '--base', 'develop');
    assert.doesNotMatch(r.out, /\[V13\]/);
    assert.equal(r.code, 0, r.out);
    guardar(d, 'segunda', ficha(d, { clave: 'segunda', pr: '#111', campos: { Sustituye: retirada('a'.repeat(40)) } }));
    assert.match(ev(d, 'validar', '--base', 'develop').out, /\[V14\]/);
  });

  it('Sustituye: ficha inexistente (V15) y entradas mal formadas (V23); matriz ausente es aviso', () => {
    const d = repo();
    guardar(d, 'recordarme', ficha(d, { campos: { Sustituye: '\n  - ficha `fantasma`\n  - texto libre\n  - matriz «Sección que no existe»' } }));
    const r = ev(d, 'validar');
    assert.match(r.out, /ERROR .*\[V15\].*fantasma/);
    assert.match(r.out, /ERROR .*\[V23\].*texto libre/);
    assert.match(r.out, /AVISO .*\[V23\].*Sección que no existe/);
  });

  it('«Nota en la matriz: sí» exige el enlace en la matriz (V19) y el enlace de la matriz debe resolver (V18)', () => {
    const d = repo();
    guardar(d, 'recordarme', ficha(d, { campos: { 'Nota en la matriz': 'sí: «Criterios del MVP»' } }));
    assert.match(ev(d, 'validar').out, /ERROR .*\[V19\]/);
    escribir(d, 'Docs/Dev/MatrizCumplimiento.md', `${MATRIZ}\n> **Nota posterior al MVP · ficha [\`recordarme\`](Evidencia/recordarme.md):** x. [rota](Evidencia/fantasma.md)\n`);
    const r = ev(d, 'validar');
    assert.doesNotMatch(r.out, /\[V19\]/);
    assert.match(r.out, /ERROR +Docs\/Dev\/MatrizCumplimiento.md:\d+ \[V18\]/);
  });

  it('un enlace de la matriz al README de Evidencia no se confunde con una ficha', () => {
    const d = repo();
    escribir(d, 'Docs/Dev/MatrizCumplimiento.md', `${MATRIZ}\n- Ver [procedimiento](Evidencia/README.md).\n`);
    escribir(d, 'Docs/Dev/Evidencia/README.md', '# Procedimiento\n');
    const r = ev(d, 'validar');
    assert.equal(r.code, 0, r.out);
  });

  it('lee igual con CRLF y LF y con tildes y barras', () => {
    const d = repo();
    guardar(d, 'recordarme', ficha(d, { eol: '\r\n' }));
    const crlf = ev(d, 'validar');
    guardar(d, 'recordarme', ficha(d, { eol: '\n' }));
    const lf = ev(d, 'validar');
    assert.equal(crlf.code, 0, crlf.out);
    assert.equal(crlf.out, lf.out);
    guardar(d, 'recordarme', `\uFEFF${ficha(d, { eol: '\r\n' })}`);
    assert.equal(ev(d, 'validar').code, 0);
  });

  it('muestra el resumen en Markdown y sanea «::» de las fichas', () => {
    const d = repo();
    guardar(d, 'recordarme', ficha(d, { campos: { Issue: '::error::falso | x' } }));
    const r = ev(d, 'validar', '--markdown');
    assert.equal(r.code, 1);
    assert.match(r.out, /^### Evidencia/m);
    assert.doesNotMatch(r.out, /^::/m);
    assert.match(r.out, /\| Error \| V22 \|/);
  });

  it('un error de uso o una referencia desconocida salen con 2, distinto de los errores de la ficha', () => {
    const d = repo();
    assert.equal(ev(d, 'validar', '--base', 'no-existe').code, 2);
    assert.equal(ev(d, 'validar', '--base', '--x').code, 2);
    assert.equal(ev(d, 'validar', '--inventada').code, 2);
    assert.equal(ev(d, 'nada').code, 2);
  });
});

describe('crear y completar', () => {
  it('propone la clave desde la rama y no escribe sin --clave', () => {
    const d = repo({ rama: 'feature/Recordarme-Sesión' });
    const r = ev(d, 'crear', '--issue', '80');
    assert.equal(r.code, 1);
    assert.match(r.out, /--clave recordarme-sesion --issue 80/);
    assert.throws(() => readFileSync(path.join(d, 'Docs/Dev/Evidencia/recordarme-sesion.md')));
  });

  it('crea con la base comprobable, sin inventar datos, y nunca sobrescribe', () => {
    const d = repo();
    const r = ev(d, 'crear', '--clave', 'recordarme', '--issue', '#80,81', '--titulo', 'Recordarme / sesión: ñandú');
    assert.equal(r.code, 0, r.out + r.err);
    const t = leer(d, 'Docs/Dev/Evidencia/recordarme.md');
    assert.match(t, /^<!-- ficha-evidencia: 1 -->\n# Recordarme \/ sesión: ñandú\n/);
    assert.match(t, new RegExp(`- \\*\\*Base verificada:\\*\\* ${git(d, 'rev-parse', 'develop')}`));
    assert.match(t, /- \*\*Issue:\*\* #80, #81/);
    assert.match(t, /- \*\*Rama inicial:\*\* feature\/recordarme/);
    assert.match(t, /- \*\*PR:\*\* pendiente/);
    assert.doesNotMatch(t, /\r/);
    const humano = `${t}\nNota humana.\n`;
    writeFileSync(path.join(d, 'Docs/Dev/Evidencia/recordarme.md'), humano);
    const otra = ev(d, 'crear', '--clave', 'recordarme');
    assert.equal(otra.code, 1);
    assert.match(otra.out, /ya existe.*--clave recordarme-2/);
    assert.equal(leer(d, 'Docs/Dev/Evidencia/recordarme.md'), humano);
  });

  it('la colisión con la base se detecta aunque el archivo ya no esté en el árbol', () => {
    const d = repo();
    guardar(d, 'recordarme', ficha(d));
    git(d, 'add', '-A'); git(d, 'commit', '-q', '-m', 'ficha'); git(d, 'branch', '-f', 'develop');
    git(d, 'checkout', '-q', '-b', 'otra');
    rmSync(path.join(d, 'Docs/Dev/Evidencia/recordarme.md'));
    const r = ev(d, 'crear', '--clave', 'recordarme', '--issue', '80');
    assert.equal(r.code, 1);
    assert.match(r.out, /--clave recordarme-80/);
  });

  it('rechaza claves y datos que escapan: barras, «..», saltos de línea', () => {
    const d = repo();
    for (const clave of ['../x', 'a/b', 'A', 'a--b', '-a', 'a'.repeat(61), 'a\\b']) assert.equal(ev(d, 'crear', '--clave', clave).code, 2, clave);
    assert.equal(ev(d, 'crear', '--clave', 'ok', '--titulo', 'a\nb').code, 2);
    assert.equal(ev(d, 'crear', '--clave', 'ok', '--issue', 'x').code, 2);
    assert.throws(() => readdirSync(path.join(d, 'Docs/Dev/Evidencia')));
  });

  it('dos altas independientes no se pisan y ambas validan', () => {
    const d = repo();
    assert.equal(ev(d, 'crear', '--clave', 'uno', '--issue', '1').code, 0);
    const uno = leer(d, 'Docs/Dev/Evidencia/uno.md');
    assert.equal(ev(d, 'crear', '--clave', 'dos', '--issue', '2').code, 0);
    assert.equal(leer(d, 'Docs/Dev/Evidencia/uno.md'), uno);
    assert.match(ev(d, 'validar').out, /2 ficha\(s\)/);
    assert.equal(ev(d, 'validar').code, 0);
  });

  it('completar cambia solo la línea del PR, es repetible y conserva CRLF y texto humano', () => {
    const d = repo();
    ev(d, 'crear', '--clave', 'recordarme');
    const ruta = 'Docs/Dev/Evidencia/recordarme.md';
    const crlf = `${leer(d, ruta).replace(/\n/g, '\r\n')}Comentario humano con ñ.\r\n`;
    writeFileSync(path.join(d, ruta), crlf);
    const r = ev(d, 'completar', '--clave', 'recordarme', '--pr', '110');
    assert.equal(r.code, 0, r.out + r.err);
    assert.equal(leer(d, ruta), crlf.replace('- **PR:** pendiente', '- **PR:** #110'));
    const igual = leer(d, ruta);
    assert.match(ev(d, 'completar', '--clave', 'recordarme', '--pr', '#110').out, /Sin cambios/);
    assert.equal(leer(d, ruta), igual);
    const distinto = ev(d, 'completar', '--clave', 'recordarme', '--pr', '999');
    assert.equal(distinto.code, 2);
    assert.equal(leer(d, ruta), igual);
  });

  it('completar ignora un «PR» escrito dentro de un bloque de código', () => {
    const d = repo();
    ev(d, 'crear', '--clave', 'recordarme');
    const ruta = 'Docs/Dev/Evidencia/recordarme.md';
    writeFileSync(path.join(d, ruta), `${leer(d, ruta)}\n\`\`\`\n- **PR:** pendiente\n\`\`\`\n`);
    ev(d, 'completar', '--clave', 'recordarme', '--pr', '5');
    assert.equal((leer(d, ruta).match(/- \*\*PR:\*\* pendiente/g) ?? []).length, 1);
  });

  it('no escribe a través de un enlace simbólico', (t) => {
    const d = repo();
    const fuera = mkdtempSync(path.join(tmpdir(), 'evidencia-fuera-'));
    temporales.push(fuera);
    try { symlinkSync(fuera, path.join(d, 'Docs/Dev/Evidencia'), 'junction'); } catch { return t.skip('sin permiso para crear enlaces'); }
    const r = ev(d, 'crear', '--clave', 'uno');
    assert.equal(r.code, 2, r.out + r.err);
    assert.deepEqual(readdirSync(fuera), []);
  });
});

describe('buscar e indice', () => {
  const montar = () => {
    const d = repo();
    guardar(d, 'recordarme', ficha(d, { campos: { Sustituye: '\n  - matriz «Criterios del MVP» fila «9»' } }));
    guardar(d, 'revocacion', ficha(d, { clave: 'revocacion', pr: '#111', campos: { Capacidad: 'Solicitudes', Issue: '#81', Sustituye: 'ficha `recordarme`' } }));
    git(d, 'add', '-A'); git(d, 'commit', '-q', '-m', 'fichas'); git(d, 'branch', '-f', 'develop');
    git(d, 'checkout', '-q', '-b', 'trabajo');
    return d;
  };

  it('busca por texto con tildes, #issue sin confundir #810, PR, decisión, prueba y referencia sustituida', () => {
    const d = montar();
    guardar(d, 'ochocientos', ficha(d, { clave: 'ochocientos', pr: '#112', campos: { Issue: '#810' } }));
    for (const [q, esperada] of [['sesion y acceso', 'recordarme.md'], ['#81', 'revocacion.md'], ['#111', 'revocacion.md'], ['D-SEC-01', 'recordarme.md'], ['recordarmeFijaLaVigencia', 'recordarme.md'], ['fila «9»', 'recordarme.md']]) {
      const r = ev(d, 'buscar', q);
      assert.equal(r.code, 0, `${q}: ${r.out}`);
      assert.match(r.out, new RegExp(esperada), q);
    }
    assert.doesNotMatch(ev(d, 'buscar', '#81').out, /ochocientos/);
    assert.match(ev(d, 'buscar', 'recordarme').out, /Sustituida por: revocacion/);
  });

  it('con --ref lee otra referencia sin cambiar de rama ni de archivos', () => {
    const d = montar();
    const antes = huella(d);
    const ramaAntes = git(d, 'branch', '--show-current');
    const r = ev(d, 'buscar', 'revocacion', '--ref', 'develop');
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /de 2 en develop@/);
    assert.equal(git(d, 'branch', '--show-current'), ramaAntes);
    assert.equal(huella(d), antes);
  });

  it('distingue sin coincidencias, sin fichas en la referencia y referencia desconocida', () => {
    const d = montar();
    const nada = ev(d, 'buscar', 'zzz-no-esta');
    assert.equal(nada.code, 1);
    assert.match(nada.out, /Sin coincidencias para «zzz-no-esta» en 2 ficha\(s\)/);
    const primera = git(d, 'rev-list', '--max-parents=0', 'HEAD');
    const sinDir = ev(d, 'buscar', 'x', '--ref', primera);
    assert.equal(sinDir.code, 1);
    assert.match(sinDir.out, /todavía no hay fichas.*No significa que la entrega no exista/);
    const rara = ev(d, 'buscar', 'x', '--ref', 'no-existe');
    assert.equal(rara.code, 2);
    assert.match(rara.err, /Referencia Git desconocida/);
  });

  it('también localiza texto en la matriz del MVP', () => {
    const d = montar();
    assert.match(ev(d, 'buscar', 'Recordarme').out, /MatrizCumplimiento\.md:7:/);
  });

  it('el índice es repetible, igual con CRLF, no cambia el árbol y no incluye rutas personales', () => {
    const d = montar();
    const antes = huella(d);
    const a = ev(d, 'indice');
    const b = ev(d, 'indice');
    assert.equal(a.code, 0, a.err);
    assert.equal(a.out, b.out);
    assert.equal(huella(d), antes);
    assert.match(a.out, /## Sesión y acceso/);
    assert.match(a.out, /## Solicitudes/);
    assert.match(a.out, /\| matriz «Criterios del MVP» fila «9» \| recordarme \|/);
    assert.match(a.out, /\| ficha `recordarme` \| revocacion \|/);
    assert.doesNotMatch(a.out, new RegExp(d.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')));
    assert.doesNotMatch(a.out, /\d{4}-\d{2}-\d{2}/);
    for (const n of ['recordarme', 'revocacion']) guardar(d, n, leer(d, `Docs/Dev/Evidencia/${n}.md`).replace(/\n/g, '\r\n'));
    assert.equal(ev(d, 'indice').out, a.out);
  });

  it('el índice en una referencia usa el mismo lector y --salida no sobrescribe ni escapa', () => {
    const d = montar();
    const r = ev(d, 'indice', '--ref', 'develop');
    assert.match(r.out, /Fuente: develop \(/);
    const destino = path.join(tmpdir(), `evidencia-indice-${process.pid}.md`);
    temporales.push(destino);
    assert.equal(ev(d, 'indice', '--salida', destino).code, 0);
    assert.equal(readFileSync(destino, 'utf8').trimEnd(), ev(d, 'indice').out.trimEnd());
    assert.equal(ev(d, 'indice', '--salida', destino).code, 2); // ya existe
    assert.equal(ev(d, 'indice', '--salida', 'Docs/indice.md').code, 2);
    assert.equal(ev(d, 'indice', '--salida', path.join(path.parse(d).root, 'evidencia-fuera.md')).code, 2);
    assert.equal(ev(d, 'indice', '--salida', 'indice.txt').code, 2);
  });

  it('buscar, indice y validar dejan el árbol intacto', () => {
    const d = montar();
    const antes = huella(d);
    const estado = git(d, 'status', '--porcelain');
    for (const orden of [['buscar', 'recordarme'], ['buscar', 'x', '--ref', 'develop'], ['indice'], ['validar'], ['validar', '--base', 'develop', '--entrega']]) ev(d, ...orden);
    assert.equal(huella(d), antes);
    assert.equal(git(d, 'status', '--porcelain'), estado);
  });
});

describe('correcciones de la segunda pasada', () => {
  const ctlManual = (origen, fuente, rev) => `### C1 · x\n\n- **Tipo:** manual\n- **Pasos:**\n  1. Mirar\n- **Origen:** ${origen}\n- **Revisión probada:** ${rev}\n- **Entorno:** local\n- **Resultado observado:** visto\n${fuente === null ? '' : `- **Fuente:** ${fuente}\n`}- **Evidencia:** resumen`;

  it('una afirmación humana no se sostiene con Fuente ausente, vacía o «pendiente» (V10 y V11)', () => {
    const d = repo();
    const rev = git(d, 'rev-parse', 'develop');
    for (const fuente of [null, '', 'pendiente', 'pendiente: sin fuente']) {
      guardar(d, 'recordarme', ficha(d, { ctl: ctlManual('afirmación humana', fuente, rev) }));
      const r = ev(d, 'validar', '--entrega');
      assert.equal(r.code, 1, `${fuente}: ${r.out}`);
      assert.match(r.out, /\[V11\].*Fuente/);
      assert.match(r.out, /\[V10\]/);
    }
    guardar(d, 'recordarme', ficha(d, { ctl: ctlManual('afirmación humana', 'matriz en abc1234', rev) }));
    assert.equal(ev(d, 'validar', '--entrega').code, 0);
  });

  it('el índice solo se exporta a la carpeta temporal: ni mayúsculas, ni rutas reales, ni enlaces de directorio', () => {
    const d = repo();
    guardar(d, 'recordarme', ficha(d));
    const fichas = () => readdirSync(path.join(d, 'Docs/Dev/Evidencia')).length;
    const antes = fichas();
    const fuera = mkdtempSync(path.join(tmpdir(), 'evidencia-enlace-'));
    temporales.push(fuera);
    let enlace = null;
    try { symlinkSync(d, path.join(fuera, 'repo'), 'junction'); enlace = path.join(fuera, 'repo'); } catch { /* sin permiso */ }
    const intentos = ['Docs/Dev/Evidencia/indice.md', 'docs/dev/evidencia/indice.md', 'DOCS/DEV/EVIDENCIA/INDICE.MD', 'indice.md', './Docs/../indice.md', d.toUpperCase() + '/indice.md'];
    if (enlace) intentos.push(path.join(enlace, 'Docs/Dev/Evidencia/indice.md'), path.join(enlace, 'indice.md'));
    for (const i of intentos) {
      const r = ev(d, 'indice', '--salida', i);
      assert.equal(r.code, 2, `${i}: ${r.out.slice(-80)} ${r.err}`);
    }
    assert.equal(fichas(), antes);
    assert.match(ev(d, 'indice').out, /1 ficha\(s\)/);
    assert.equal(git(d, 'status', '--porcelain').split('\n').filter((l) => /indice/i.test(l)).length, 0);
  });

  it('V13 solo exige evidencia a las transiciones nuevas: tres cambios independientes y grupo de Playwright', () => {
    const d = repo({ extra: { 'frontend/e2e/s.spec.ts': "test.describe('grupo', () => { test('caso uno'); test('caso dos'); test('caso tres'); });\n" } });
    const sinCaso = (caso) => readFileSync(path.join(d, 'frontend/e2e/s.spec.ts'), 'utf8').replace(`test('${caso}');`, '');
    const ctl = (n, caso) => `### C${n} · ${caso}\n\n- **Tipo:** playwright\n- **Localizador:** \`frontend/e2e/s.spec.ts\` › \`grupo\` › \`${caso}\`\n- **Resolución:** estática\n- **Origen:** ejecutada\n- **Revisión probada:** ${git(d, 'rev-parse', 'develop')}\n- **Entorno:** local\n- **Resultado observado:** ok\n- **Evidencia:** resumen\n`;
    guardar(d, 'recordarme', ficha(d, { ctl: ['caso uno', 'caso dos', 'caso tres'].map((c, i) => ctl(i + 1, c)).join('\n') }));
    git(d, 'add', '-A'); git(d, 'commit', '-q', '-m', 'ficha'); git(d, 'branch', '-f', 'develop');
    const retirada = (caso) => `prueba retirada \`frontend/e2e/s.spec.ts\` › \`${caso}\` en \`${git(d, 'rev-parse', 'develop')}\``;
    const avanzar = (clave) => { git(d, 'add', '-A'); git(d, 'commit', '-q', '-m', clave); git(d, 'branch', '-f', 'develop'); };
    // Cambio 1: se retira «caso uno»; sin ficha, error solo por ese caso.
    escribir(d, 'frontend/e2e/s.spec.ts', sinCaso('caso uno'));
    let r = ev(d, 'validar', '--base', 'develop');
    assert.equal(r.code, 1);
    assert.match(r.out, /C1 cita «frontend\/e2e\/s.spec.ts › grupo › caso uno»/);
    assert.doesNotMatch(r.out, /caso dos|caso tres/);
    guardar(d, 'retiro-uno', ficha(d, { clave: 'retiro-uno', pr: '#111', campos: { Sustituye: retirada('caso uno'), 'Rama inicial': 'a' } }));
    assert.equal(ev(d, 'validar', '--base', 'develop').code, 0);
    avanzar('uno');
    // Cambio 2 (otro PR): se retira «caso dos»; «caso uno» ya documentado no se vuelve a pedir.
    escribir(d, 'frontend/e2e/s.spec.ts', sinCaso('caso dos'));
    r = ev(d, 'validar', '--base', 'develop');
    assert.equal(r.code, 1);
    assert.match(r.out, /C2 cita .*caso dos/);
    assert.doesNotMatch(r.out, /caso uno/);
    guardar(d, 'retiro-dos', ficha(d, { clave: 'retiro-dos', pr: '#112', campos: { Sustituye: retirada('caso dos'), 'Rama inicial': 'b' } }));
    assert.equal(ev(d, 'validar', '--base', 'develop').code, 0);
    avanzar('dos');
    // Cambio 3: «caso tres» sin documentar: error solo por él, aunque las fichas de los otros PR no cambien.
    escribir(d, 'frontend/e2e/s.spec.ts', sinCaso('caso tres'));
    r = ev(d, 'validar', '--base', 'develop');
    assert.equal(r.code, 1);
    assert.match(r.out, /C3 cita .*caso tres/);
    assert.doesNotMatch(r.out, /caso uno|caso dos/);
  });

  it('con historial superficial la ascendencia no demostrable es aviso; sin él sigue siendo error', () => {
    const d = repo();
    git(d, 'checkout', '-q', '-b', 'lateral', 'develop');
    escribir(d, 'l.txt', 'l'); git(d, 'add', '-A'); git(d, 'commit', '-q', '-m', 'lateral');
    const ajeno = sha(d);
    git(d, 'checkout', '-q', 'feature/recordarme');
    const ctl = `### C1 · x\n\n- **Tipo:** manual\n- **Pasos:**\n  1. Mirar\n- **Origen:** afirmación humana\n- **Revisión probada:** ${ajeno}\n- **Entorno:** local\n- **Resultado observado:** visto\n- **Fuente:** PR\n- **Evidencia:** resumen`;
    guardar(d, 'recordarme', ficha(d, { ctl }));
    assert.match(ev(d, 'validar').out, /ERROR .*\[V08\].*no es ancestro/);
    writeFileSync(path.join(d, '.git', 'shallow'), `${sha(d)}\n`);
    assert.equal(git(d, 'rev-parse', '--is-shallow-repository'), 'true');
    const r = ev(d, 'validar');
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /AVISO .*\[V08\].*historial superficial: sin verificar/);
  });

  it('rechaza PR no canónicos (#0, ceros a la izquierda) y detecta duplicados equivalentes', () => {
    const d = repo();
    for (const pr of ['#0', '#081', '#00']) {
      guardar(d, 'recordarme', ficha(d, { pr }));
      const r = ev(d, 'validar');
      assert.equal(r.code, 1, pr);
      assert.match(r.out, /\[V22\].*«PR»/);
    }
    guardar(d, 'recordarme', ficha(d, { pr: '#81' }));
    guardar(d, 'otra', ficha(d, { clave: 'otra', pr: '#081' }));
    const dup = ev(d, 'validar');
    assert.match(dup.out, /\[V21\] El PR #81 figura en varias fichas/);
    assert.match(dup.out, /\[V22\]/);
    ev(d, 'crear', '--clave', 'nueva');
    for (const n of ['0', '081', '#0', 'x']) assert.equal(ev(d, 'completar', '--clave', 'nueva', '--pr', n).code, 2, n);
    assert.match(leer(d, 'Docs/Dev/Evidencia/nueva.md'), /- \*\*PR:\*\* pendiente/);
    assert.equal(ev(d, 'completar', '--clave', 'nueva', '--pr', '#12').code, 0);
  });
});

// --- utilidades locales de prueba ---
const pathToUrl = (p) => pathToFileURL(p).href;
function repoMinimo() {
  const d = mkdtempSync(path.join(tmpdir(), 'evidencia-min-'));
  temporales.push(d);
  git(d, 'init', '-q', '-b', 'develop');
  escribir(d, 'a.txt', 'a'); git(d, 'add', '-A'); git(d, 'commit', '-q', '-m', 'a');
  return d;
}
