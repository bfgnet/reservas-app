// Revisa que una refactorización no ha cambiado el comportamiento
// que se ve desde fuera: mismas pruebas, mismos mensajes de error,
// lo mismo exportado y la lista de mutaciones todavía aplicable.
// Uso: node scripts/comprobar-refactor.js [--desde etiqueta]
//      (por defecto compara con «inicio-refactor»)
// Compara el código actual (sin confirmar incluido) con la etiqueta.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const args = process.argv.slice(2);
const i = args.indexOf("--desde");
const desde = i >= 0 ? args[i + 1] : "inicio-refactor";

const resultados = [];
const ok = (m) => resultados.push(["OK", m]);
const aviso = (m) => resultados.push(["!!", m]);
const fallo = (m) => resultados.push(["XX", m]);
const info = (m) => resultados.push(["--", m]);

function git(...a) {
  return spawnSync("git", a, { encoding: "utf8" });
}

function archivosJs(carpeta) {
  if (!existsSync(carpeta)) {
    return [];
  }
  return readdirSync(carpeta).flatMap((nombre) => {
    const ruta = join(carpeta, nombre);
    if (statSync(ruta).isDirectory()) {
      return archivosJs(ruta);
    }
    return ruta.endsWith(".js") ? [ruta.split("\\").join("/")] : [];
  });
}

function antes(ruta) {
  const r = git("show", `${desde}:${ruta}`);
  return r.status === 0 ? r.stdout : null;
}

function exportados(texto) {
  const nombres = new Set();
  const re = /^export\s+(?:async\s+)?(?:function|const|let|class)\s+(\w+)/gm;
  for (const m of texto.matchAll(re)) {
    nombres.add(m[1]);
  }
  return nombres;
}

function mensajes(texto) {
  const lista = new Set();
  const re = /new\s+Error(?:Reserva|Http)\(\s*(?:\d+\s*,\s*)?"([^"]+)"/g;
  for (const m of texto.matchAll(re)) {
    lista.add(m[1]);
  }
  for (const m of texto.matchAll(/^\s*"([^"]+)":\s*\d{3},?$/gm)) {
    lista.add(m[1]);
  }
  return lista;
}

if (git("rev-parse", "--verify", "-q", `${desde}^{commit}`).status !== 0) {
  console.log(`[XX] falta la etiqueta «${desde}»: créala con git tag`);
  process.exit(1);
}

// 1. Las pruebas son el contrato: no se tocan al refactorizar.
const cambios = git("diff", "--name-only", desde, "--", "test")
  .stdout.trim().split("\n").filter(Boolean);
const nuevas = git("ls-files", "--others", "--exclude-standard", "test")
  .stdout.trim().split("\n").filter(Boolean);
if (cambios.length || nuevas.length) {
  fallo(`has cambiado las pruebas: ${[...cambios, ...nuevas].join(", ")}`);
} else {
  ok(`las pruebas no han cambiado desde ${desde}`);
}

// 2. Lo exportado y los mensajes de error, antes y después.
const actuales = archivosJs("src");
const previos = git("ls-tree", "-r", "--name-only", desde, "--", "src")
  .stdout.trim().split("\n").filter((r) => r.endsWith(".js"));
let exportOk = true;
let mensajesAntes = new Set();
let mensajesAhora = new Set();
for (const ruta of new Set([...actuales, ...previos])) {
  const viejo = antes(ruta);
  const nuevo = existsSync(ruta) ? readFileSync(ruta, "utf8") : null;
  if (viejo !== null) {
    mensajesAntes = new Set([...mensajesAntes, ...mensajes(viejo)]);
  }
  if (nuevo !== null) {
    mensajesAhora = new Set([...mensajesAhora, ...mensajes(nuevo)]);
  }
  if (viejo === null) {
    info(`archivo nuevo: ${ruta}`);
    continue;
  }
  if (nuevo === null) {
    fallo(`has borrado ${ruta}, que exportaba`
      + ` ${[...exportados(viejo)].join(", ") || "nada"}`);
    exportOk = false;
    continue;
  }
  const a = exportados(viejo);
  const b = exportados(nuevo);
  const quitados = [...a].filter((n) => !b.has(n));
  const puestos = [...b].filter((n) => !a.has(n));
  if (quitados.length) {
    fallo(`${ruta} ya no exporta ${quitados.join(", ")}`);
    exportOk = false;
  }
  if (puestos.length) {
    aviso(`${ruta} exporta algo nuevo: ${puestos.join(", ")}`);
    exportOk = false;
  }
}
if (exportOk) {
  ok("cada archivo de src/ exporta lo mismo que antes");
}
const perdidos = [...mensajesAntes].filter((m) => !mensajesAhora.has(m));
const inventados = [...mensajesAhora].filter((m) => !mensajesAntes.has(m));
if (perdidos.length) {
  fallo(`mensaje que ya no existe: «${perdidos.join("», «")}»`);
}
if (inventados.length) {
  fallo(`mensaje nuevo: «${inventados.join("», «")}»`);
}
if (!perdidos.length && !inventados.length) {
  ok(`los ${mensajesAhora.size} mensajes de error son los mismos`);
}

// 3. Las pruebas pasan.
const t = spawnSync(process.execPath, ["--test", "--test-reporter=tap"],
  { encoding: "utf8" });
const num = (k) => Number(
  new RegExp(`^# ${k} (\\d+)`, "m").exec(t.stdout)?.[1] ?? NaN,
);
const [pasan, fallan] = [num("pass"), num("fail")];
if (Number.isNaN(pasan)) {
  fallo("no pude leer el resultado de node --test");
} else if (fallan > 0) {
  fallo(`las pruebas no pasan (pass ${pasan}, fail ${fallan})`);
} else {
  ok(`las pruebas pasan (${pasan})`);
}

// 4. La red de mutaciones sigue enganchada al código.
const rutaMut = join(process.cwd(), "scripts", "mutaciones.js");
if (existsSync(rutaMut)) {
  const { MUTACIONES } = await import(pathToFileURL(rutaMut).href);
  const sueltas = MUTACIONES.filter(([, archivo, buscar]) => {
    if (!existsSync(archivo)) {
      return true;
    }
    return readFileSync(archivo, "utf8").split(buscar).length !== 2;
  }).map(([nombre]) => nombre);
  if (sueltas.length) {
    fallo(`${sueltas.length} mutación(es) sin su texto: actualízalas`);
    for (const nombre of sueltas) {
      resultados.push(["  ", `   - ${nombre}`]);
    }
  } else {
    ok(`las ${MUTACIONES.length} mutaciones encuentran su texto`);
  }
}

// 5. Para leer, no para aprobar: cuánto se ha movido.
const numstat = git("diff", "--numstat", desde, "--", "src").stdout.trim();
let mas = 0;
let menos = 0;
for (const linea of numstat.split("\n").filter(Boolean)) {
  const [a, b] = linea.split("\t");
  mas += Number(a) || 0;
  menos += Number(b) || 0;
}
info(`src/: ${mas} líneas nuevas y ${menos} quitadas desde ${desde}`);

for (const [marca, msg] of resultados) {
  console.log(marca.trim() ? `[${marca}] ${msg}` : msg);
}
const nFallos = resultados.filter(([m]) => m === "XX").length;
const nAvisos = resultados.filter(([m]) => m === "!!").length;
console.log(`\nFallos: ${nFallos} · Avisos: ${nAvisos}`);
console.log("Esto NO demuestra que el comportamiento sea el mismo:");
console.log("eso lo dicen tus pruebas.");
process.exit(nFallos ? 1 : 0);
