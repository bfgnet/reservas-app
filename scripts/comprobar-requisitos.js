// Revisa docs/requisitos.md con comprobaciones mecánicas.
// Uso: node scripts/comprobar-requisitos.js [ruta]
// Caza lo que se puede medir; no sabe si tus requisitos son buenos.
import { leerRequisitos, plano, SECCIONES } from "./lib/requisitos.js";

const ruta = process.argv[2] ?? "docs/requisitos.md";
const VAGAS = [
  "rápido", "rápida", "rápidamente", "fácil", "sencillo", "sencilla",
  "intuitivo", "intuitiva", "bonito", "bonita", "moderno", "moderna",
  "adecuado", "adecuada", "adecuadamente", "suficiente", "suficientes",
  "similar", "flexible", "escalable", "robusto", "robusta", "mejor",
  "bien", "razonable", "razonables", "normalmente", "habitualmente",
  "amigable", "profesional", "óptimo", "etc", "y otros", "y demás",
  "entre otros", "si hace falta", "cuando sea posible",
  "cuando haga falta", "lo necesario",
];
const resultados = [];
const ok = (m) => resultados.push(["OK", m]);
const aviso = (m) => resultados.push(["!!", m]);
const fallo = (m) => resultados.push(["XX", m]);

const doc = leerRequisitos(ruta);
if (!doc) {
  console.log(`[XX] No existe ${ruta}`);
  process.exit(2);
}

// 1. Secciones presentes y con contenido.
for (const [clave, titulo] of SECCIONES) {
  const s = doc.secciones[clave];
  if (!s) {
    fallo(`falta la sección «${titulo}»`);
  } else if (s.lineas.length === 0) {
    fallo(`la sección «${titulo}» está vacía`);
  }
}
for (const d of doc.desconocidas) {
  aviso(`línea ${d.n}: sección «${d.titulo}» no es de la plantilla`);
}

// 2. Marcas sin rellenar.
let sinRellenar = 0;
doc.lineas.forEach((texto, i) => {
  if (texto.trim().startsWith("<!--")) {
    return;
  }
  if (texto.includes("__") || /\bTODO\b/.test(texto)) {
    fallo(`línea ${i + 1}: texto sin rellenar`);
    sinRellenar++;
  }
});
if (!sinRellenar) {
  ok("sin marcas «__» ni TODO");
}

// 3. Palabras vagas (todas las secciones menos las preguntas).
let vagas = 0;
for (const [clave] of SECCIONES) {
  if (clave === "preguntas" || !doc.secciones[clave]) {
    continue;
  }
  for (const l of doc.secciones[clave].lineas) {
    const t = ` ${plano(l.texto).replace(/[^a-z0-9ñ ]/g, " ")} `;
    for (const v of VAGAS) {
      if (t.includes(` ${plano(v)} `)) {
        aviso(`línea ${l.n}: «${v}» es vago; di cuánto o con qué ejemplo`);
        vagas++;
      }
    }
  }
}
if (!vagas) {
  ok("sin palabras vagas de la lista");
}

// 4. Lo que queda fuera.
const fuera = doc.secciones.fuera;
if (fuera) {
  const items = fuera.lineas.filter((l) => /^[-*]\s+\S/.test(l.texto));
  if (items.length < 2) {
    fallo(`«Fuera de la v1» tiene ${items.length} elemento(s): `
      + "lo que no escribes, el agente lo decide por ti (mínimo 2)");
  } else {
    ok(`«Fuera de la v1» nombra ${items.length} cosas`);
  }
}

// 5. Reglas con número.
const reglas = doc.secciones.reglas;
if (reglas) {
  let sinNumero = 0;
  for (const l of reglas.lineas) {
    if (/^[-*]\s+\S/.test(l.texto) && !/\d/.test(l.texto)) {
      aviso(`línea ${l.n}: regla sin ningún número ni ejemplo`);
      sinNumero++;
    }
  }
  if (!sinNumero) {
    ok("todas las reglas llevan algún número");
  }
}

// 6. Requisitos: identificadores, ejemplos y casos de error.
const ids = new Set();
let malosRF = 0;
for (const rf of doc.rfs) {
  const etiqueta = `${rf.id} ${rf.titulo}`.trim();
  if (ids.has(rf.id)) {
    fallo(`línea ${rf.n}: el identificador ${rf.id} está repetido`);
    malosRF++;
  }
  ids.add(rf.id);
  const ejemplos = rf.lineas.filter((l) => /^Ejemplo(\s+\d+)?\s*:/i
    .test(l.texto));
  const texto = rf.lineas.filter((l) => !/^Ejemplo/i.test(l.texto));
  if (texto.length === 0) {
    aviso(`línea ${rf.n}: ${etiqueta} no dice en una frase qué hace`);
  }
  if (ejemplos.length === 0) {
    fallo(`línea ${rf.n}: ${etiqueta} no tiene ningún ejemplo`);
    malosRF++;
    continue;
  }
  let hayError = false;
  for (const e of ejemplos) {
    const partes = e.texto.split(/→|->/);
    if (partes.length < 2 || !partes[0].replace(/^[^:]*:/, "").trim()
      || !partes[partes.length - 1].trim()) {
      fallo(`línea ${e.n}: el ejemplo no dice «entrada → resultado»`);
      malosRF++;
    } else if (/error/i.test(partes[partes.length - 1])) {
      hayError = true;
    }
  }
  if (!hayError) {
    aviso(`línea ${rf.n}: ${etiqueta} no tiene ningún ejemplo de error`);
  }
}
const numeros = [...ids].map((id) => Number(id.slice(3))).sort((a, b) => a - b);
const huecos = numeros.some((v, i) => v !== i + 1);
if (huecos) {
  aviso("los identificadores RF no son consecutivos desde RF-01");
}
if (doc.secciones.requisitos) {
  if (doc.rfs.length < 3) {
    fallo(`hay ${doc.rfs.length} requisito(s) RF-NN: mínimo 3`);
  } else if (doc.rfs.length > 8) {
    aviso(`hay ${doc.rfs.length} requisitos: tu v1 es grande (máximo 8)`);
  } else if (!malosRF) {
    ok(`${doc.rfs.length} requisitos con ejemplos de entrada → resultado`);
  }
}

// 7. Preguntas abiertas.
const preguntas = doc.secciones.preguntas;
if (preguntas) {
  const items = preguntas.lineas.filter((l) => /^[-*]\s+\S/.test(l.texto));
  if (items.length === 0) {
    aviso("sin preguntas abiertas: ¿de verdad no queda ninguna duda?");
  }
  for (const l of items) {
    if (!(l.texto.includes("¿") && l.texto.includes("?"))) {
      aviso(`línea ${l.n}: una pregunta abierta se escribe «¿…?»`);
    }
  }
  if (items.length) {
    ok(`${items.length} pregunta(s) abierta(s) anotada(s)`);
  }
}

// 8. Una página.
if (doc.noVacias > 100) {
  aviso(`${doc.noVacias} líneas con texto: más de una página`);
} else {
  ok(`${doc.noVacias} líneas con texto (cabe en una página)`);
}

for (const [marca, msg] of resultados) {
  console.log(`[${marca}] ${msg}`);
}
const malos = resultados.filter(([m]) => m === "XX").length;
const avisos = resultados.filter(([m]) => m === "!!").length;
console.log(`\nFallos: ${malos} · Avisos: ${avisos}`);
console.log("Esto NO comprueba que tus requisitos sean correctos.");
process.exit(malos ? 1 : 0);
