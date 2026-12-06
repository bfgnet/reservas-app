// Revisa un CLAUDE.md con comprobaciones mecánicas.
// Uso: node scripts/comprobar-claudemd.js [ruta]
// No sustituye a leer el archivo: solo caza lo que se puede medir.
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const ruta = process.argv[2] ?? "CLAUDE.md";
const LIMITE_OFICIAL = 200; // objetivo de la documentación
const LIMITE_LIBRO = 60; // criterio de este libro

const VAGAS = [
  "código limpio", "buenas prácticas", "correctamente",
  "de forma adecuada", "siempre que sea posible", "intenta",
  "cuando proceda", "de manera eficiente", "bien estructurado",
];
const SECRETO =
  /(password|contrase[ñn]a|api[_-]?key|secret|token)\s*[:=]\s*\S+/i;
// Comandos que trae Claude Code: no hace falta que existan en .claude/
const INTEGRADOS = new Set([
  "clear", "compact", "context", "help", "init", "memory", "skills",
  "usage", "cost", "model", "review", "code-review", "reload-skills",
  "skill-doctor",
]);

const resultados = [];
const ok = (m) => resultados.push(["OK", m]);
const aviso = (m) => resultados.push(["!!", m]);
const fallo = (m) => resultados.push(["XX", m]);

if (!existsSync(ruta)) {
  console.log(`[XX] No existe ${ruta}`);
  process.exit(2);
}
// La raíz del proyecto es la carpeta más cercana con package.json.
function buscarRaiz(carpeta) {
  let dir = carpeta;
  while (!existsSync(resolve(dir, "package.json"))) {
    const padre = dirname(dir);
    if (padre === dir) {
      return carpeta;
    }
    dir = padre;
  }
  return dir;
}
const base = buscarRaiz(dirname(resolve(ruta)));
const lineas = readFileSync(ruta, "utf8").split(/\r?\n/);
const n = lineas.length;

if (n > LIMITE_OFICIAL) {
  fallo(`${n} líneas: supera las ${LIMITE_OFICIAL} recomendadas`);
} else if (n > LIMITE_LIBRO) {
  aviso(`${n} líneas: más de ${LIMITE_LIBRO} (criterio del libro)`);
} else {
  ok(`${n} líneas`);
}

let scripts = {};
const pkg = resolve(base, "package.json");
if (existsSync(pkg)) {
  scripts = JSON.parse(readFileSync(pkg, "utf8")).scripts ?? {};
}

let enBloque = false;
const problemas = { vaga: 0, ruta: 0, cmd: 0, secreto: 0 };
lineas.forEach((texto, i) => {
  const num = i + 1;
  if (texto.trim().startsWith("```")) {
    enBloque = !enBloque;
  }
  const bajo = texto.toLowerCase();
  for (const v of VAGAS) {
    if (bajo.includes(v)) {
      aviso(`línea ${num}: instrucción vaga («${v}»)`);
      problemas.vaga++;
    }
  }
  if (SECRETO.test(texto)) {
    fallo(`línea ${num}: parece un secreto`);
    problemas.secreto++;
  }
  for (const m of texto.matchAll(/`([^`]+)`/g)) {
    const t = m[1].trim();
    const run = t.match(/^npm run ([\w:-]+)/);
    const corto = t.match(/^npm (test|start)\b/);
    if (run || corto) {
      const nombre = run ? run[1] : corto[1];
      if (!(nombre in scripts)) {
        fallo(`línea ${num}: «${t}» no existe en package.json`);
        problemas.cmd++;
      }
      continue;
    }
    // «/comprobar» es un comando o una skill, no una ruta.
    const barra = t.match(/^\/([\w:-]+)$/);
    if (barra) {
      const n = barra[1];
      const existe = INTEGRADOS.has(n)
        || existsSync(resolve(base, ".claude/skills", n, "SKILL.md"))
        || existsSync(resolve(base, ".claude/commands", `${n}.md`));
      if (!existe) {
        fallo(`línea ${num}: el comando «${t}» no existe en .claude/`);
        problemas.cmd++;
      }
      continue;
    }
    const esRuta = /^[\w./-]+$/.test(t)
      && (t.includes("/") || /\.\w{1,4}$/.test(t))
      && !t.startsWith("http");
    if (esRuta && !existsSync(resolve(base, t))) {
      fallo(`línea ${num}: la ruta «${t}» no existe`);
      problemas.ruta++;
    }
  }
  const imp = texto.match(/(?:^|\s)@([\w./-]+)/);
  if (!enBloque && imp && !existsSync(resolve(base, imp[1]))) {
    fallo(`línea ${num}: la importación @${imp[1]} no existe`);
    problemas.ruta++;
  }
});

if (!problemas.vaga) ok("sin frases vagas de la lista");
if (!problemas.ruta) ok("las rutas e importaciones existen");
if (!problemas.cmd) ok("los comandos npm existen");
if (!problemas.secreto) ok("sin secretos evidentes");

for (const [marca, msg] of resultados) {
  console.log(`[${marca}] ${msg}`);
}
const malos = resultados.filter(([m]) => m === "XX").length;
const avisos = resultados.filter(([m]) => m === "!!").length;
console.log(`\nFallos: ${malos} · Avisos: ${avisos}`);
console.log("Esto NO comprueba que lo que dices sea verdad.");
process.exit(malos ? 1 : 0);
