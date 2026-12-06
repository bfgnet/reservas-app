// Revisa las skills y comandos del proyecto con comprobaciones mecánicas.
// Uso: node scripts/comprobar-skills.js [carpeta-del-proyecto]
// Lee .claude/skills/*/SKILL.md y .claude/commands/**/*.md.
// Caza lo que Claude Code NO te dice: un campo mal escrito se ignora
// sin error y un YAML roto carga la skill sin campos.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";

const raiz = resolve(process.argv[2] ?? ".");
const CONOCIDOS = new Set([
  "name", "description", "when_to_use", "disable-model-invocation",
  "user-invocable", "allowed-tools", "disallowed-tools", "argument-hint",
  "arguments", "context", "agent", "model", "effort", "paths", "hooks",
]);
const LIMITE_LISTADO = 1536; // descripción + when_to_use, según la docu
const DESC_LARGA = 300; // criterio de este libro
const AMPLIAS = /\b(todo|todos|todas|cualquier|general|ayuda con|siempre)\b/i;
const PELIGROSO = /\b(git (push|commit|reset|clean)|rm |curl |deploy|sudo)\b/;

const resultados = [];
const marca = (m) => (t) => resultados.push([m, t]);
const ok = marca("OK");
const aviso = marca("!!");
const fallo = marca("XX");

let scriptsNpm = {};
const pkg = join(raiz, "package.json");
if (existsSync(pkg)) {
  scriptsNpm = JSON.parse(readFileSync(pkg, "utf8")).scripts ?? {};
}

function listar(dir, filtro) {
  if (!existsSync(dir)) {
    return [];
  }
  const salida = [];
  for (const nombre of readdirSync(dir)) {
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) {
      salida.push(...listar(ruta, filtro));
    } else if (filtro(ruta)) {
      salida.push(ruta);
    }
  }
  return salida;
}

// Lee el frontmatter. Devuelve { campos, cuerpo, errores }.
function leer(texto) {
  const l = texto.split(/\r?\n/);
  const errores = [];
  if (l[0] !== "---") {
    return { campos: null, cuerpo: texto, errores };
  }
  const fin = l.indexOf("---", 1);
  if (fin === -1) {
    errores.push("el frontmatter no se cierra con ---");
    return { campos: {}, cuerpo: "", errores };
  }
  const campos = {};
  let ultimo = null;
  l.slice(1, fin).forEach((linea, i) => {
    if (linea.trim() === "" || linea.trim().startsWith("#")) {
      return;
    }
    const m = linea.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (m) {
      ultimo = m[1];
      campos[ultimo] = m[2].trim();
    } else if (/^\s+\S/.test(linea) && ultimo) {
      campos[ultimo] += ` ${linea.trim()}`;
    } else {
      errores.push(`línea ${i + 2} del frontmatter: «${linea.trim()}»`);
    }
  });
  return { campos, cuerpo: l.slice(fin + 1).join("\n"), errores };
}

const pieza = (a) => a.replace(raiz + "/", "");
const skills = listar(join(raiz, ".claude", "skills"),
  (r) => basename(r) === "SKILL.md");
const comandos = listar(join(raiz, ".claude", "commands"),
  (r) => r.endsWith(".md"));
let automaticas = 0;
let soloManual = 0;
let caracteres = 0;

for (const ruta of [...skills, ...comandos]) {
  const esSkill = basename(ruta) === "SKILL.md";
  const id = esSkill ? basename(dirname(ruta)) : basename(ruta, ".md");
  const quien = `${esSkill ? "skill" : "comando"} ${id}`;
  const { campos, cuerpo, errores } = leer(readFileSync(ruta, "utf8"));

  if (campos === null) {
    (esSkill ? fallo : aviso)(
      `${quien}: no empieza con --- en la línea 1: no se leerá ningún campo`,
    );
    continue;
  }
  errores.forEach((e) => fallo(
    `${quien}: YAML que no se entiende (${e}): se carga sin campos`,
  ));
  if (errores.length > 0) {
    continue;
  }

  let limpio = true;
  for (const clave of Object.keys(campos)) {
    if (CONOCIDOS.has(clave)) {
      continue;
    }
    limpio = false;
    const parecido = clave.replace(/_/g, "-");
    if (CONOCIDOS.has(parecido)) {
      fallo(`${quien}: «${clave}» se ignora sin error; ¿«${parecido}»?`);
    } else {
      aviso(`${quien}: campo «${clave}» no está en la lista conocida`);
    }
  }

  const desc = campos.description ?? "";
  if (/: /.test(desc) && !/^["']/.test(desc)) {
    limpio = false;
    aviso(`${quien}: la description contiene «: » sin comillas; `
      + "en YAML eso es un error: ponla entre comillas");
  }
  const todo = desc + (campos.when_to_use ?? "");
  const manual = campos["disable-model-invocation"] === "true";
  if (manual) {
    soloManual += 1;
  } else {
    automaticas += 1;
  }
  caracteres += todo.length;

  if (desc === "") {
    limpio = false;
    fallo(`${quien}: sin description: Claude no sabrá cuándo usarla`);
  } else if (desc.length < 25) {
    limpio = false;
    aviso(`${quien}: description de ${desc.length} caracteres: muy corta`);
  }
  if (todo.length > LIMITE_LISTADO) {
    limpio = false;
    fallo(`${quien}: descripción de ${todo.length} caracteres: se corta`);
  } else if (todo.length > DESC_LARGA) {
    limpio = false;
    aviso(`${quien}: descripción de ${todo.length} caracteres (>${DESC_LARGA})`);
  }
  if (!manual && AMPLIAS.test(desc)) {
    limpio = false;
    aviso(`${quien}: description amplia («${desc.match(AMPLIAS)[0]}»): `
      + "puede activarse sin querer");
  }
  if (esSkill && campos.name && campos.name !== id) {
    limpio = false;
    aviso(`${quien}: name «${campos.name}» no coincide con la carpeta`);
  }

  const permisos = campos["allowed-tools"] ?? "";
  if (/Bash(\(\*\))?(\s|$|,)/.test(permisos)) {
    limpio = false;
    fallo(`${quien}: allowed-tools aprueba TODO Bash: lista órdenes concretas`);
  } else if (PELIGROSO.test(permisos) && !manual) {
    limpio = false;
    fallo(`${quien}: aprueba una orden con efectos (${permisos.match(PELIGROSO)[0].trim()}) `
      + "y Claude puede lanzarla sola: añade disable-model-invocation: true");
  }

  const orden = cuerpo.split("\n");
  if (cuerpo.trim() === "") {
    limpio = false;
    fallo(`${quien}: sin instrucciones tras el frontmatter`);
  }
  if (orden.length > 500) {
    limpio = false;
    aviso(`${quien}: ${orden.length} líneas (>500): mueve detalle a otro archivo`);
  }
  // Órdenes con ! (se ejecutan antes de que Claude lea la skill).
  let enBloque = false;
  const inyectadas = [];
  for (const linea of orden) {
    if (/^```!/.test(linea.trim())) {
      enBloque = true;
    } else if (enBloque && linea.trim().startsWith("```")) {
      enBloque = false;
    } else if (enBloque && linea.trim() !== "") {
      inyectadas.push(linea.trim());
    } else {
      const m = linea.match(/(?:^|\s)!`([^`]+)`/);
      if (m) {
        inyectadas.push(m[1]);
      }
    }
  }
  for (const c of inyectadas) {
    const npm = c.match(/^npm (?:run )?(?:-s )?([\w:-]+)/);
    if (PELIGROSO.test(c)) {
      limpio = false;
      fallo(`${quien}: la orden inyectada «${c}» tiene efectos`);
    }
    if (npm && npm[1] !== "test" && !(npm[1] in scriptsNpm)) {
      limpio = false;
      fallo(`${quien}: «${c}»: no existe el script npm «${npm[1]}»`);
    }
  }
  if (inyectadas.length > 0 && permisos === "") {
    limpio = false;
    aviso(`${quien}: usa órdenes ! sin allowed-tools: si no se aprueban, `
      + "la invocación se aborta");
  }
  for (const m of cuerpo.matchAll(/\]\(([^)#\s]+)\)/g)) {
    const destino = m[1];
    if (/^https?:/.test(destino)) {
      continue;
    }
    if (!existsSync(join(dirname(ruta), destino))) {
      limpio = false;
      fallo(`${quien}: enlaza a «${destino}» y no existe`);
    }
  }
  if (limpio) {
    ok(`${quien}: ${manual ? "solo manual" : "automática"} · `
      + `descripción de ${todo.length} caracteres`);
  }
}

if (skills.length + comandos.length === 0) {
  resultados.push(["--", "no hay skills ni comandos en .claude/"]);
}
for (const [m, t] of resultados) {
  console.log(`[${m}] ${t}`);
}
const nF = resultados.filter(([m]) => m === "XX").length;
const nA = resultados.filter(([m]) => m === "!!").length;
console.log(`\nSkills: ${skills.length} · comandos: ${comandos.length} · `
  + `automáticas: ${automaticas} · solo manuales: ${soloManual}`);
console.log(`Texto de descripciones en el listado: ${caracteres} caracteres`);
console.log(`Fallos: ${nF} · Avisos: ${nA}`);
console.log("Esto NO comprueba que Claude elija la skill cuando toca ni que "
  + "la siga: eso solo se ve usándola.");
process.exit(nF > 0 ? 1 : 0);
