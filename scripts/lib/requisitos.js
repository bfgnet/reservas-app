// Lector de docs/requisitos.md, compartido por los comprobadores.
import { existsSync, readFileSync } from "node:fs";

export const SECCIONES = [
  ["proposito", "Propósito"],
  ["quien", "Quién la usa"],
  ["dentro", "Dentro de la v1"],
  ["fuera", "Fuera de la v1"],
  ["reglas", "Reglas"],
  ["requisitos", "Requisitos"],
  ["preguntas", "Preguntas abiertas"],
];

// Minúsculas y sin tildes, para comparar sin preocuparse de ellas.
export function plano(texto) {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

// Devuelve null si el archivo no existe.
export function leerRequisitos(ruta) {
  if (!existsSync(ruta)) {
    return null;
  }
  const lineas = readFileSync(ruta, "utf8").split(/\r?\n/);
  const secciones = {};
  const desconocidas = [];
  const rfs = [];
  let actual = null;
  let rf = null;
  lineas.forEach((texto, i) => {
    const n = i + 1;
    const h2 = texto.match(/^##\s+(.*\S)\s*$/);
    const h3 = texto.match(/^###\s+(RF-\d+)\b[\s·:—-]*(.*)$/);
    if (h2) {
      const clave = SECCIONES.find(([k]) => plano(h2[1]).startsWith(k));
      rf = null;
      if (clave) {
        actual = { clave: clave[0], titulo: h2[1], n, lineas: [] };
        secciones[clave[0]] = actual;
      } else {
        actual = null;
        desconocidas.push({ n, titulo: h2[1] });
      }
      return;
    }
    if (h3 && actual && actual.clave === "requisitos") {
      rf = { id: h3[1], titulo: h3[2].trim(), n, lineas: [] };
      rfs.push(rf);
      return;
    }
    const vacia = texto.trim() === "";
    const comentario = texto.trim().startsWith("<!--");
    if (vacia || comentario || !actual) {
      return;
    }
    const linea = { n, texto: texto.trim() };
    actual.lineas.push(linea);
    if (rf && actual.clave === "requisitos") {
      rf.lineas.push(linea);
    }
  });
  const noVacias = lineas.filter((l) => l.trim() !== "").length;
  return { lineas, secciones, desconocidas, rfs, noVacias };
}
