// Revisa cómo has construido la aplicación: commits pequeños,
// pruebas que dejan de estar pendientes y un dominio sin HTTP.
// Uso: node scripts/comprobar-bucles.js [--final] [--desde etiqueta]
//      (por defecto cuenta desde «inicio-bucles» o, si no, «v1-cap08»)
//      node scripts/comprobar-bucles.js --json historial.json
// Los límites de tamaño son criterio de este libro, no de Git.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { leerRequisitos } from "./lib/requisitos.js";

const args = process.argv.slice(2);
const valor = (nombre) => {
  const i = args.indexOf(nombre);
  return i >= 0 ? args[i + 1] : undefined;
};
const final = args.includes("--final");
const hayInicio = spawnSync("git", ["rev-parse", "--verify", "-q",
  "inicio-bucles^{commit}"]).status === 0;
const desde = valor("--desde") ?? (hayInicio ? "inicio-bucles" : "v1-cap08");
const rutaJson = valor("--json");

const AVISO_ARCHIVOS = 10;
const AVISO_LINEAS = 400;
const FALLO_ARCHIVOS = 20;
const FALLO_LINEAS = 1000;

const resultados = [];
const ok = (m) => resultados.push(["OK", m]);
const aviso = (m) => resultados.push(["!!", m]);
const fallo = (m) => resultados.push(["XX", m]);

function git(...a) {
  return spawnSync("git", a, { encoding: "utf8" });
}

// 1. Los commits: de un JSON de ejemplo o del historial real.
let commits = [];
if (rutaJson) {
  if (!existsSync(rutaJson)) {
    console.log(`[XX] No existe ${rutaJson}`);
    process.exit(2);
  }
  commits = JSON.parse(readFileSync(rutaJson, "utf8"));
} else {
  if (git("rev-parse", "--verify", `${desde}^{commit}`).status !== 0) {
    console.log(`[XX] No existe la etiqueta ${desde}: ¿terminaste el cap. 8?`);
    process.exit(2);
  }
  const log = git("log", "--reverse", "--no-merges", "--numstat",
    "--format=@@%h%x09%s", `${desde}..HEAD`);
  let actual = null;
  for (const linea of log.stdout.split(/\r?\n/)) {
    if (linea.startsWith("@@")) {
      const [id, ...resto] = linea.slice(2).split("\t");
      actual = { id, mensaje: resto.join("\t"), archivos: [] };
      commits.push(actual);
    } else if (actual && /^\S+\t\S+\t/.test(linea)) {
      const [a, b, ruta] = linea.split("\t");
      actual.archivos.push({
        ruta, anadidas: Number(a) || 0, borradas: Number(b) || 0,
      });
    }
  }
}

if (commits.length === 0) {
  fallo("no hay ningún commit nuevo: nada que revisar");
} else if (commits.length < 4) {
  aviso(`${commits.length} commit(s): ¿cuatro bucles en menos de cuatro?`);
} else if (commits.length > 12) {
  aviso(`${commits.length} commits: ¿bucles demasiado pequeños?`);
} else {
  ok(`${commits.length} commits desde ${rutaJson ? "el historial" : desde}`);
}

// 2. Cada commit.
let malos = 0;
commits.forEach((c, i) => {
  const etiqueta = `commit ${i + 1} (${c.id ?? "?"}) «${c.mensaje}»`;
  const n = c.archivos.length;
  const lineas = c.archivos.reduce((t, a) => t + a.anadidas, 0);
  if (n >= FALLO_ARCHIVOS || lineas >= FALLO_LINEAS) {
    fallo(`${etiqueta}: ${n} archivos y ${lineas} líneas nuevas; `
      + "no se puede revisar de una vez");
    malos++;
  } else if (n > AVISO_ARCHIVOS || lineas > AVISO_LINEAS) {
    aviso(`${etiqueta}: ${n} archivos y ${lineas} líneas nuevas; grande`);
    malos++;
  }
  if (!/RF-\d+|bucle/i.test(c.mensaje)) {
    aviso(`${etiqueta}: el mensaje no nombra un RF ni un bucle`);
    malos++;
  }
  const toca = (prefijo) => c.archivos.some((a) => a.ruta.startsWith(prefijo));
  if (toca("src/") && !toca("test/")) {
    aviso(`${etiqueta}: cambia src/ sin tocar ninguna prueba`);
    malos++;
  }
  const pruebas = c.archivos.filter((a) => a.ruta.startsWith("test/"));
  const nuevas = pruebas.reduce((t, a) => t + a.anadidas, 0);
  const quitadas = pruebas.reduce((t, a) => t + a.borradas, 0);
  if (quitadas > nuevas) {
    aviso(`${etiqueta}: quita ${quitadas} líneas de prueba y añade `
      + `${nuevas}`);
    malos++;
  }
  if (c.archivos.some((a) => a.ruta.endsWith("package-lock.json"))) {
    aviso(`${etiqueta}: incluye package-lock.json (¿instalaste algo?)`);
    malos++;
  }
});
if (commits.length && !malos) {
  ok("todos los commits son pequeños, con prueba y con mensaje claro");
}

// 3. Estado actual (solo con el repositorio real).
function archivos(dir, filtro) {
  if (!existsSync(dir)) {
    return [];
  }
  const salida = [];
  for (const nombre of readdirSync(dir)) {
    const ruta = join(dir, nombre);
    if (nombre === "node_modules") {
      continue;
    }
    if (statSync(ruta).isDirectory()) {
      salida.push(...archivos(ruta, filtro));
    } else if (filtro(nombre)) {
      salida.push(ruta);
    }
  }
  return salida;
}

if (!rutaJson) {
  const prueba = spawnSync(process.execPath, ["--test", "--test-reporter=tap"], { encoding: "utf8" });
  const num = (nombre) => Number(
    new RegExp(`^# ${nombre} (\\d+)`, "m").exec(prueba.stdout)?.[1] ?? NaN,
  );
  const [pasan, fallan, pendientes] = [num("pass"), num("fail"), num("todo")];
  if (Number.isNaN(pasan) || fallan > 0 || prueba.status !== 0) {
    fallo(`las pruebas no pasan (pass ${pasan}, fail ${fallan})`);
  } else if (pasan === 0) {
    fallo("0 pruebas pasan: verde no es hecho");
  } else {
    ok(`pruebas: ${pasan} pasan, ${fallan} fallan, ${pendientes} pendientes`);
  }

  const doc = leerRequisitos("docs/requisitos.md");
  const textos = archivos("test", (n) => /\.test\.[cm]?js$/.test(n))
    .map((p) => readFileSync(p, "utf8")).join("\n");
  if (doc) {
    let sinConstruir = 0;
    for (const rf of doc.rfs) {
      const real = new RegExp(`\\btest\\(\\s*["'\`]${rf.id}\\b`).test(textos);
      const todo = new RegExp(`test\\.todo\\(\\s*["'\`]${rf.id}\\b`)
        .test(textos);
      if (real && !todo) {
        ok(`${rf.id} construido`);
      } else if (real && todo) {
        aviso(`${rf.id} en curso: tiene pruebas y una pendiente`);
        sinConstruir++;
      } else if (todo) {
        aviso(`${rf.id} pendiente`);
        sinConstruir++;
      } else {
        fallo(`${rf.id} no tiene ninguna prueba`);
      }
    }
    if (final && sinConstruir) {
      fallo(`con --final, ${sinConstruir} requisito(s) sin construir`);
    }
  }

  // 4. El dominio no sabe de HTTP.
  let dominioMal = 0;
  for (const f of archivos("src/dominio", (n) => n.endsWith(".js"))) {
    const t = readFileSync(f, "utf8");
    if (/from\s+["'](node:https?|https?|\.\.\/servidor)/.test(t)) {
      fallo(`${f}: el dominio importa HTTP o el servidor`);
      dominioMal++;
    }
  }
  if (!dominioMal) {
    ok("el dominio no importa HTTP ni el servidor");
  }

  // 5. Sin dependencias.
  if (existsSync("package.json")) {
    const pkg = JSON.parse(readFileSync("package.json", "utf8"));
    const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
    if (deps.length) {
      fallo(`dependencias nuevas (${deps.join(", ")}): decide y anota`);
    } else {
      ok("sin dependencias");
    }
  }
}

for (const [marca, msg] of resultados) {
  console.log(`[${marca}] ${msg}`);
}
const nFallos = resultados.filter(([m]) => m === "XX").length;
const nAvisos = resultados.filter(([m]) => m === "!!").length;
console.log(`\nFallos: ${nFallos} · Avisos: ${nAvisos}`);
console.log("Esto NO comprueba que el código sea correcto.");
process.exit(nFallos ? 1 : 0);
