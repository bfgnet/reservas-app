// Ejecuta las pruebas una vez por zona horaria y cuenta el resultado.
// Uso: node scripts/probar-zonas.js [zona ...]
//      (sin zonas: UTC, Europe/Madrid, Atlantic/Canary y America/New_York)
// Sirve para ver si un resultado depende del equipo donde se ejecuta.
import { spawnSync } from "node:child_process";

const elegidas = process.argv.slice(2);
const zonas = elegidas.length
  ? elegidas
  : ["UTC", "Europe/Madrid", "Atlantic/Canary", "America/New_York"];

let distintas = 0;
const vistas = new Set();
for (const zona of zonas) {
  const r = spawnSync(process.execPath, ["--test", "--test-reporter=tap"], {
    encoding: "utf8",
    env: { ...process.env, TZ: zona },
  });
  const num = (k) => new RegExp(`^# ${k} (\\d+)`, "m").exec(r.stdout)?.[1];
  const [pasan, fallan] = [num("pass"), num("fail")];
  if (pasan === undefined) {
    console.log(`[XX] ${zona}: no pude leer el resultado de node --test`);
    distintas += 1;
    continue;
  }
  const rotas = [...r.stdout.matchAll(/^not ok \d+ - (.+)$/gm)]
    .map((m) => m[1]);
  vistas.add(`${pasan}/${fallan}`);
  const marca = Number(fallan) > 0 ? "XX" : "OK";
  console.log(`[${marca}] ${zona}: ${pasan} pasan · ${fallan} fallan`);
  for (const nombre of rotas.slice(0, 3)) {
    console.log(`   - ${nombre}`);
  }
  if (rotas.length > 3) {
    console.log(`   - ... y ${rotas.length - 3} más`);
  }
  if (Number(fallan) > 0) {
    distintas += 1;
  }
}
if (zonas.length === 1) {
  process.exit(distintas ? 1 : 0);
}
console.log("");
if (vistas.size > 1) {
  console.log("El resultado cambia según la zona horaria.");
} else {
  console.log("El mismo resultado en todas las zonas probadas.");
}
process.exit(distintas ? 1 : 0);
