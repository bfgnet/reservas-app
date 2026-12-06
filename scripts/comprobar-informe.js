// Revisa un informe de revisión: que cada hallazgo tenga sus campos,
// que las citas de código EXISTAN y que lo hayas clasificado.
// Uso: node scripts/comprobar-informe.js informe.md [--raiz carpeta]
//        [--clasificacion] [--final]
//   --raiz           carpeta del proyecto revisado (por defecto, esta)
//   --clasificacion  no comprueba las citas (el código ya cambió)
//   --final          un hallazgo sin clasificar es un fallo, no un aviso
// No comprueba que el informe tenga razón: solo que no se inventa
// archivos, líneas ni citas, y que cada hallazgo tiene una decisión.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";

const args = process.argv.slice(2);
const valor = (nombre) => {
  const i = args.indexOf(nombre);
  return i >= 0 ? args[i + 1] : undefined;
};
const raiz = resolve(valor("--raiz") ?? ".");
const final = args.includes("--final");
const soloClasificar = args.includes("--clasificacion");
const archivo = args.find((a, i) => !a.startsWith("--")
  && args[i - 1] !== "--raiz");
if (!archivo || !existsSync(archivo)) {
  console.log("[XX] indica el informe: node scripts/comprobar-informe.js"
    + " docs/revision-1.md");
  process.exit(2);
}

const plano = (t) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const compacto = (t) => t.replace(/\s+/g, " ").trim();
const GRAVEDADES = ["alta", "media", "baja"];
const CLASES = ["fallo", "hueco", "anotar", "descartado"];

let fallos = 0;
let avisos = 0;
const salida = [];
const xx = (m) => { fallos += 1; salida.push(`[XX] ${m}`); };
const aviso = (m) => { avisos += 1; salida.push(`[!!] ${m}`); };
const ok = (m) => salida.push(`[OK] ${m}`);

// --- leer el informe ---
const lineas = readFileSync(archivo, "utf8").split(/\r?\n/);
const cabecera = {};
const hallazgos = [];
let actual = null;
let campo = null;
for (const linea of lineas) {
  const titulo = /^###\s+(H-\d+)\s*[·\-–]\s*(.+)$/.exec(linea);
  if (titulo) {
    actual = { id: titulo[1], titulo: titulo[2], campos: {} };
    hallazgos.push(actual);
    campo = null;
    continue;
  }
  const dato = /^-\s+([^:]+):\s*(.*)$/.exec(linea);
  if (dato) {
    const nombre = plano(dato[1].trim());
    const destino = actual ? actual.campos : cabecera;
    (destino[nombre] ??= []).push(dato[2].trim());
    campo = { destino, nombre };
  } else if (campo && /^\s{2,}\S/.test(linea)) {
    const lista = campo.destino[campo.nombre];
    lista[lista.length - 1] += ` ${linea.trim()}`;
  } else if (!/^\s*$/.test(linea)) {
    campo = null;
  }
}

// --- comprobaciones generales ---
const independiente = (cabecera["sesion independiente"] ?? [""])[0];
if (!independiente) {
  aviso("falta «Sesión independiente: sí/no» en la cabecera");
} else if (!plano(independiente).startsWith("si")) {
  aviso("la revisión no fue de una sesión independiente: el revisor "
    + "vio cómo se escribió el código");
}
if (hallazgos.length === 0) {
  xx("no hay ningún hallazgo (### H-01 · título)");
}

const paginaRuta = join(raiz, "docs", "requisitos.md");
const requisitos = existsSync(paginaRuta)
  ? [...readFileSync(paginaRuta, "utf8").matchAll(/^###\s+(RF-\d+)/gm)]
    .map((m) => m[1])
  : null;

function archivosDeTest(carpeta) {
  const resultado = [];
  if (!existsSync(carpeta)) return resultado;
  for (const nombre of readdirSync(carpeta)) {
    const ruta = join(carpeta, nombre);
    if (statSync(ruta).isDirectory()) {
      if (nombre !== "node_modules") resultado.push(...archivosDeTest(ruta));
    } else if (nombre.endsWith(".js")) {
      resultado.push(ruta);
    }
  }
  return resultado;
}
const textoPruebas = archivosDeTest(join(raiz, "test"))
  .map((r) => readFileSync(r, "utf8")).join("\n");

const ids = new Set();
for (const h of hallazgos) {
  const f = h.campos;
  const antes = fallos + avisos;
  const uno = (n) => (f[n] ?? [""])[0];
  const etiqueta = `${h.id}`;

  if (ids.has(h.id)) xx(`${etiqueta}: identificador repetido`);
  ids.add(h.id);

  const gravedad = plano(uno("gravedad"));
  if (!GRAVEDADES.includes(gravedad)) {
    xx(`${etiqueta}: «Gravedad» debe ser alta, media o baja`);
  }

  const reqs = uno("requisito");
  if (!reqs) {
    xx(`${etiqueta}: falta «Requisito» (un RF-NN o «ninguno»)`);
  } else if (plano(reqs) !== "ninguno") {
    for (const rf of reqs.split(/[,\s]+/).filter(Boolean)) {
      if (!/^RF-\d+$/.test(rf)) {
        xx(`${etiqueta}: «${rf}» no es un RF-NN ni «ninguno»`);
      } else if (requisitos && !requisitos.includes(rf)) {
        xx(`${etiqueta}: ${rf} no existe en docs/requisitos.md`);
      }
    }
  }

  if (!uno("como comprobarlo")) {
    (gravedad === "baja" ? aviso : xx)(
      `${etiqueta}: falta «Cómo comprobarlo»: sin eso no se puede`
      + " confirmar ni descartar",
    );
  }

  // evidencia
  const evidencias = (f["evidencia"] ?? []).filter(Boolean);
  if (evidencias.length === 0 || evidencias.every(
    (e) => plano(e) === "ninguna")) {
    (gravedad === "baja" ? aviso : xx)(
      `${etiqueta}: sin evidencia (archivo:línea): sin evidencia no hay`
      + " hallazgo",
    );
  } else if (!soloClasificar) {
    for (const e of evidencias) {
      const m = /^(\S+?):(\d+)(?:-(\d+))?\s*(?:«(.+)»)?\s*$/.exec(e);
      if (!m) {
        xx(`${etiqueta}: evidencia mal escrita: «${e.slice(0, 50)}»`);
        continue;
      }
      const ruta = resolve(raiz, m[1].replaceAll("\\", "/"));
      if (relative(raiz, ruta).startsWith("..") || !existsSync(ruta)
        || statSync(ruta).isDirectory()) {
        xx(`${etiqueta}: el archivo ${m[1]} no existe`);
        continue;
      }
      const texto = readFileSync(ruta, "utf8").split(/\r?\n/);
      const desde = Number(m[2]);
      const hasta = Number(m[3] ?? m[2]);
      if (desde < 1 || hasta > texto.length || hasta < desde) {
        xx(`${etiqueta}: ${m[1]} no llega a la línea ${hasta}`
          + ` (tiene ${texto.length} líneas)`);
        continue;
      }
      if (m[4]) {
        const trozo = compacto(texto.slice(desde - 1, hasta).join(" "));
        if (!trozo.includes(compacto(m[4]))) {
          xx(`${etiqueta}: la cita no está en ${m[1]}:${desde}`
            + `${m[3] ? `-${hasta}` : ""}`);
        }
      } else {
        aviso(`${etiqueta}: ${m[1]}:${desde} sin cita «…»: no se puede`
          + " comprobar que la línea sea esa");
      }
    }
  }

  // clasificación
  const clase = plano(uno("clase"));
  if (!clase) {
    (final ? xx : aviso)(`${etiqueta}: sin clasificar (fallo, hueco,`
      + " anotar o descartado)");
  } else if (!CLASES.includes(clase)) {
    xx(`${etiqueta}: «Clase» debe ser fallo, hueco, anotar o descartado`);
  } else {
    const decision = uno("decision");
    if (!decision) {
      xx(`${etiqueta}: clase «${clase}» sin «Decisión» (qué hiciste y por qué)`);
    }
    if (clase === "fallo") {
      const prueba = uno("prueba");
      if (!prueba) {
        xx(`${etiqueta}: un fallo necesita «Prueba» (su nombre, o «manual»)`);
      } else if (plano(prueba) !== "manual"
        && !textoPruebas.includes(prueba.replace(/^«|»$/g, ""))) {
        xx(`${etiqueta}: no encuentro la prueba «${prueba}» en test/`);
      }
    }
  }

  if (fallos + avisos === antes) {
    ok(`${etiqueta}: ${h.titulo}${clase ? ` (${clase})` : ""}`);
  }
}

if (soloClasificar) {
  salida.push("[--] las citas de código no se han comprobado "
    + "(--clasificacion)");
}
console.log(salida.join("\n"));
const cuenta = (c) => hallazgos.filter(
  (h) => plano((h.campos.clase ?? [""])[0]) === c).length;
console.log("");
console.log(`Hallazgos: ${hallazgos.length} · fallo: ${cuenta("fallo")}`
  + ` · hueco: ${cuenta("hueco")} · anotar: ${cuenta("anotar")}`
  + ` · descartado: ${cuenta("descartado")}`);
console.log(`Fallos: ${fallos} · Avisos: ${avisos}`);
console.log("Esto NO comprueba que el informe tenga razón: solo que sus "
  + "citas existen y que cada hallazgo tiene una decisión.");
process.exit(fallos > 0 ? 1 : 0);
