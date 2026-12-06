// Comprueba si tus pruebas notan un cambio pequeño en el código.
// Uso: node scripts/mutar.js [--final] [--lista]
// Trabaja sobre una COPIA en la carpeta temporal: tu código no se
// toca. Mide pocas mutaciones elegidas a mano; no es una prueba de
// que tus pruebas sean buenas.
import {
  cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, sep } from "node:path";
import { spawnSync } from "node:child_process";
import { MUTACIONES } from "./mutaciones.js";

const args = process.argv.slice(2);
const final = args.includes("--final");

if (args.includes("--lista")) {
  MUTACIONES.forEach(([nombre], i) => console.log(`${i + 1}. ${nombre}`));
  process.exit(0);
}

const IGNORAR = [".git", "node_modules", "laboratorio"];
const temporal = mkdtempSync(join(tmpdir(), "mutar-"));
const copia = join(temporal, "proyecto");
cpSync(process.cwd(), copia, {
  recursive: true,
  filter: (origen) =>
    !IGNORAR.includes(relative(process.cwd(), origen).split(sep)[0]),
});

function pruebas() {
  const r = spawnSync(process.execPath, ["--test"], {
    cwd: copia, encoding: "utf8", timeout: 60_000,
  });
  return r.status === 0;
}

function terminar(codigo) {
  rmSync(temporal, { recursive: true, force: true });
  process.exit(codigo);
}

if (!pruebas()) {
  console.log("[XX] las pruebas ya fallan sin tocar nada: arréglalas antes");
  terminar(2);
}

let muertas = 0;
let sobreviven = 0;
let noAplicables = 0;
MUTACIONES.forEach(([nombre, archivo, buscar, poner], i) => {
  const ruta = join(copia, ...archivo.split("/"));
  const etiqueta = `${i + 1}. ${nombre}`;
  if (!existsSync(ruta)) {
    noAplicables += 1;
    console.log(`[--] ${etiqueta}: no existe ${archivo}`);
    return;
  }
  const original = readFileSync(ruta, "utf8");
  if (original.split(buscar).length !== 2) {
    noAplicables += 1;
    console.log(`[--] ${etiqueta}: no encuentro el texto (una vez)`);
    return;
  }
  writeFileSync(ruta, original.replace(buscar, () => poner));
  const pasan = pruebas();
  writeFileSync(ruta, original);
  if (pasan) {
    sobreviven += 1;
    console.log(`[!!] ${etiqueta}: SOBREVIVE (ninguna prueba falla)`);
  } else {
    muertas += 1;
    console.log(`[OK] ${etiqueta}: detectada`);
  }
});

console.log("");
console.log(`Mutaciones: ${MUTACIONES.length} · detectadas: ${muertas}`
  + ` · sobreviven: ${sobreviven} · no aplicables: ${noAplicables}`);
console.log("Esto NO mide la calidad de tus pruebas: son pocas "
  + "mutaciones elegidas a mano.");
terminar(final && sobreviven > 0 ? 1 : 0);
