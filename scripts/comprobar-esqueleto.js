// Revisa que el esqueleto del proyecto esté completo y coherente.
// Uso: node scripts/comprobar-esqueleto.js   (desde la raíz)
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { leerRequisitos } from "./lib/requisitos.js";

const resultados = [];
const ok = (m) => resultados.push(["OK", m]);
const aviso = (m) => resultados.push(["!!", m]);
const fallo = (m) => resultados.push(["XX", m]);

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

// 1. package.json
if (!existsSync("package.json")) {
  fallo("falta package.json");
} else {
  const pkg = JSON.parse(readFileSync("package.json", "utf8"));
  if (!pkg.scripts?.test) {
    fallo("package.json no tiene el script «test»");
  } else {
    ok("package.json con script «test»");
  }
  if (pkg.type !== "module") {
    aviso("package.json no declara «type»: «module»");
  }
  const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
  if (deps.length) {
    aviso(`dependencias (${deps.join(", ")}): ¿están en decisiones.md?`);
  }
}

// 2. Requisitos y pruebas
const doc = leerRequisitos("docs/requisitos.md");
const pruebas = archivos("test", (n) => /\.test\.[cm]?js$/.test(n));
if (!doc) {
  fallo("falta docs/requisitos.md");
} else if (pruebas.length === 0) {
  fallo("no hay ningún archivo *.test.js en test/");
} else {
  const texto = pruebas.map((p) => readFileSync(p, "utf8")).join("\n");
  const enPruebas = new Set(texto.match(/RF-\d+/g) ?? []);
  const enRequisitos = new Set(doc.rfs.map((rf) => rf.id));
  let sinPrueba = 0;
  for (const id of enRequisitos) {
    if (!enPruebas.has(id)) {
      fallo(`${id} no tiene prueba (ni siquiera pendiente)`);
      sinPrueba++;
    }
  }
  for (const id of enPruebas) {
    if (!enRequisitos.has(id)) {
      aviso(`una prueba nombra ${id}, que no está en requisitos.md`);
    }
  }
  if (!sinPrueba && enRequisitos.size) {
    ok(`los ${enRequisitos.size} requisitos tienen su prueba`);
  }
}

// 3. CLAUDE.md
if (!existsSync("CLAUDE.md")) {
  fallo("falta CLAUDE.md");
} else {
  const texto = readFileSync("CLAUDE.md", "utf8");
  if (!texto.includes("`npm test`")) {
    fallo("CLAUDE.md no dice cómo comprobar el trabajo (`npm test`)");
  } else {
    ok("CLAUDE.md dice cómo comprobar el trabajo");
  }
  if (/estructura de (carpetas|archivos)|^[-*]\s+`?(src|test)\/`?\s*[:=-]/mi
    .test(texto)) {
    aviso("CLAUDE.md parece describir la estructura de carpetas: "
      + "Claude la lee del repositorio");
  }
}

// 4. decisiones.md
if (!existsSync("docs/decisiones.md")) {
  fallo("falta docs/decisiones.md");
} else {
  const lineas = readFileSync("docs/decisiones.md", "utf8").split(/\r?\n/);
  // Una decisión es su línea numerada y las que siguen con sangría.
  const decisiones = [];
  for (const l of lineas) {
    if (/^\d+\.\s+\S/.test(l)) {
      decisiones.push(l);
    } else if (decisiones.length && /^\s+\S/.test(l)) {
      decisiones[decisiones.length - 1] += ` ${l.trim()}`;
    }
  }
  if (decisiones.length < 3) {
    fallo(`decisiones.md tiene ${decisiones.length} decisión(es): mínimo 3`);
  } else {
    ok(`decisiones.md anota ${decisiones.length} decisiones`);
  }
  decisiones.forEach((d) => {
    if (!/porque/i.test(d)) {
      aviso(`decisión sin «porque»: ${d.slice(0, 40)}…`);
    }
  });
}

// 5. src/ y .gitignore
if (archivos("src", () => true).length === 0) {
  fallo("src/ no existe o está vacío (Git no guarda carpetas vacías)");
} else {
  ok("src/ tiene contenido");
}
if (!existsSync(".gitignore")
  || !readFileSync(".gitignore", "utf8").includes("node_modules")) {
  aviso(".gitignore no ignora node_modules/");
}

// 6. Git
const git = spawnSync("git", ["log", "--oneline", "-1"], { encoding: "utf8" });
if (git.error) {
  aviso("no se pudo ejecutar git");
} else if (git.status !== 0) {
  aviso("todavía no hay ningún commit en este repositorio");
} else {
  ok("el repositorio tiene al menos un commit");
}

for (const [marca, msg] of resultados) {
  console.log(`[${marca}] ${msg}`);
}
const malos = resultados.filter(([m]) => m === "XX").length;
const avisos = resultados.filter(([m]) => m === "!!").length;
console.log(`\nFallos: ${malos} · Avisos: ${avisos}`);
console.log("Esto NO comprueba que la aplicación funcione.");
process.exit(malos ? 1 : 0);
