import { ErrorReserva } from "./errores.js";

// Devuelve los minutos desde 1970 hasta las 00:00 de esa fecha.
// Solo acepta texto: una lista como ["2026-03-02"] no es una fecha.
// Se trabaja siempre con la hora local de la oficina, sin zonas.
export function leerFecha(texto) {
  const m = typeof texto === "string"
    ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto) : null;
  if (m) {
    const [anio, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])];
    const d = new Date(Date.UTC(anio, mes - 1, dia));
    const igual = d.getUTCFullYear() === anio
      && d.getUTCMonth() === mes - 1
      && d.getUTCDate() === dia;
    if (igual) {
      return d.getTime() / 60000;
    }
  }
  throw new ErrorReserva("fecha no válida");
}

// Devuelve los minutos desde medianoche.
export function leerHora(texto) {
  const m = typeof texto === "string"
    ? /^([01]\d|2[0-3]):([0-5]\d)$/.exec(texto) : null;
  if (!m) {
    throw new ErrorReserva("hora no válida");
  }
  return Number(m[1]) * 60 + Number(m[2]);
}
