// Resume el estado del proyecto en pocas líneas.
// Uso: node scripts/resumen.js [--rapido] [--estricto]
//   --rapido    no ejecuta las mutaciones (tardan unos segundos)
//   --estricto  sale con 1 si algo falla (para hooks y CI);
//               sin él sale siempre con 0, porque una skill que
//               ejecuta este script no debe abortarse si hay un rojo.
// No decide nada: cuenta lo que dicen los demás comprobadores.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

const args = process.argv.slice(2);
const rapido = args.includes("--rapido");
const estricto = args.includes("--estricto");
const lineas = [];
let hayFallo = false;

function anotar(marca, texto) {
  lineas.push(`[${marca}] ${texto}`);
  if (marca === "XX") {
    hayFallo = true;
  }
}
function correr(cmd, params) {
  const r = spawnSync(cmd, params, { encoding: "utf8" });
  return { salida: `${r.stdout ?? ""}${r.stderr ?? ""}`, codigo: r.status };
}
function numero(texto, clave) {
  const m = texto.match(new RegExp(`^# ${clave} (\\d+)`, "m"));
  return m ? Number(m[1]) : null;
}

// 1. Pruebas
const t = correr("node", ["--test", "--test-reporter=tap"]);
const [pass, fail, todo] = ["pass", "fail", "todo"].map(
  (k) => numero(t.salida, k),
);
if (pass === null) {
  anotar("XX", "pruebas: no pude leer el resultado de node --test");
} else {
  const texto = `pruebas: ${pass} pasan · ${fail} fallan · ${todo} pendientes`;
  anotar(fail > 0 ? "XX" : todo > 0 ? "!!" : "OK", texto);
}

// 2. Mutaciones
if (rapido) {
  anotar("--", "mutaciones: no ejecutadas (--rapido)");
} else if (existsSync("scripts/mutar.js")) {
  const m = correr("node", ["scripts/mutar.js", "--final"]);
  const dato = m.salida.match(/detectadas: (\d+) · sobreviven: (\d+)/);
  if (!dato) {
    anotar("XX", "mutaciones: no pude leer el resultado");
  } else {
    const sobreviven = Number(dato[2]);
    anotar(
      sobreviven > 0 ? "XX" : "OK",
      `mutaciones: ${dato[1]} detectadas · ${sobreviven} sobreviven`,
    );
  }
}

// 3. Comprobadores de documentos
for (const [nombre, script] of [
  ["requisitos", "scripts/comprobar-requisitos.js"],
  ["claudemd", "scripts/comprobar-claudemd.js"],
  ["skills", "scripts/comprobar-skills.js"],
]) {
  if (!existsSync(script)) {
    continue;
  }
  const c = correr("node", [script]);
  const d = c.salida.match(/Fallos: (\d+) · Avisos: (\d+)/);
  if (!d) {
    anotar("XX", `${nombre}: no pude leer el resultado`);
  } else {
    const marca = Number(d[1]) > 0 ? "XX" : Number(d[2]) > 0 ? "!!" : "OK";
    anotar(marca, `${nombre}: fallos ${d[1]} · avisos ${d[2]}`);
  }
}

// 4. Git
const g = correr("git", ["status", "--short"]);
if (g.codigo !== 0) {
  anotar("--", "git: esta carpeta no es un repositorio");
} else {
  const sinConfirmar = g.salida.split("\n").filter(Boolean).length;
  const ultimo = correr("git", ["log", "-1", "--format=%h %s"]).salida.trim();
  anotar(
    sinConfirmar > 0 ? "!!" : "OK",
    `git: ${sinConfirmar} archivo(s) sin confirmar · último: ${ultimo}`,
  );
}

console.log(lineas.join("\n"));
console.log(`\nEstado: ${hayFallo ? "ROJO" : "VERDE"}`);
console.log("Esto NO arregla nada ni dice por qué falla: solo cuenta.");
process.exit(estricto && hayFallo ? 1 : 0);
