// Ejercicio 4 del capítulo 10: seis pruebas que PASAN y, aun así,
// comprueban poco o nada. No las copies a test/. Ejecútalas con:
//   node --test plantilla/pruebas-malas.js
import test from "node:test";
import assert from "node:assert/strict";
import { crearSistema } from "../src/dominio/sistema.js";

function sistemaConSala() {
  const sistema = crearSistema({ ahora: () => new Date(2026, 2, 2, 7, 0) });
  sistema.altaRecurso({ nombre: "Sala A", tipo: "sala" });
  return sistema;
}

const PEDIDO = {
  persona: "Ana", recurso: "Sala A", fecha: "2026-03-02",
  inicio: "09:00", fin: "10:00",
};

test("RF-02 A: la duración de 09:00 a 10:30 son 90 minutos", () => {
  const duracion = 10 * 60 + 30 - (9 * 60);
  assert.equal(duracion, 90);
});

test("RF-02 B: reservar devuelve una reserva", () => {
  const reserva = sistemaConSala().reservar(PEDIDO);
  assert.ok(reserva);
});

test("RF-03 C: dos reservas iguales dan error", () => {
  const sistema = sistemaConSala();
  sistema.reservar(PEDIDO);
  assert.throws(() => sistema.reservar(PEDIDO));
});

test("RF-04 D: cancelar una reserva", () => {
  const sistema = sistemaConSala();
  const { id } = sistema.reservar(PEDIDO);
  try {
    sistema.cancelar({ persona: "Ana", id });
  } catch (error) {
    console.log("no se pudo cancelar");
  }
});

test("RF-04 E: cancelar deja la reserva en estado cancelada", () => {
  const sistema = sistemaConSala();
  const { id } = sistema.reservar(PEDIDO);
  const cancelada = sistema.cancelar({ persona: "Ana", id });
  assert.equal(typeof cancelada.estado, "string");
});

test("RF-05 F: consultar devuelve una lista", () => {
  const sistema = sistemaConSala();
  sistema.reservar(PEDIDO);
  const lista = sistema.consultar({ recurso: "Sala A", fecha: "2026-03-02" });
  assert.ok(Array.isArray(lista));
});
