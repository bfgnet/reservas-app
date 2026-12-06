// Crea test/requisitos.test.js con una prueba pendiente por requisito.
// Uso: node scripts/generar-pruebas.js [requisitos] [salida]
// Si el archivo de salida ya existe, no lo toca.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { leerRequisitos } from "./lib/requisitos.js";

const ruta = process.argv[2] ?? "docs/requisitos.md";
const salida = process.argv[3] ?? "test/requisitos.test.js";

const doc = leerRequisitos(ruta);
if (!doc) {
  console.log(`[XX] No existe ${ruta}`);
  process.exit(2);
}
if (doc.rfs.length === 0) {
  console.log("[XX] No hay ningún requisito «### RF-NN» en la página");
  process.exit(1);
}
if (existsSync(salida)) {
  console.log(`[!!] ${salida} ya existe: no lo toco`);
  process.exit(0);
}
const nombre = (rf) => JSON.stringify(`${rf.id} ${rf.titulo}`.trim());
const cuerpo = doc.rfs.map((rf) => `test.todo(${nombre(rf)});`);
const texto = [
  "// Pruebas pendientes, generadas desde docs/requisitos.md.",
  "// Cada test.todo se sustituye por una prueba real al construir",
  "// ese requisito. El nombre sigue empezando por su identificador.",
  'import test from "node:test";',
  "",
  ...cuerpo,
  "",
].join("\n");
mkdirSync(dirname(salida), { recursive: true });
writeFileSync(salida, texto, "utf8");
console.log(`[OK] ${doc.rfs.length} pruebas pendientes en ${salida}`);
