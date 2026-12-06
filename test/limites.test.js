// Pruebas de límites: justo en el borde de cada regla de la página.
// Salen de las mutaciones que sobrevivían (npm run mutar).
import test from "node:test";
import assert from "node:assert/strict";
import { crearSistema } from "../src/dominio/sistema.js";

function sistemaConSalas(hora = new Date(2026, 2, 2, 7, 0)) {
  const sistema = crearSistema({ ahora: () => hora });
  sistema.altaRecurso({ nombre: "Sala A", tipo: "sala" });
  sistema.altaRecurso({ nombre: "Sala B", tipo: "sala" });
  return sistema;
}

function pedir(sistema, extra = {}) {
  return sistema.reservar({
    persona: "Ana",
    recurso: "Sala A",
    fecha: "2026-03-02",
    inicio: "09:00",
    fin: "10:00",
    ...extra,
  });
}

test("RF-01 límite: un nombre de 3 caracteres es válido", () => {
  const sistema = crearSistema();
  const recurso = sistema.altaRecurso({ nombre: "Sal", tipo: "sala" });
  assert.equal(recurso.nombre, "Sal");
});

test("RF-01 límite: 40 caracteres sí, 41 no", () => {
  const sistema = crearSistema();
  const justo = "a".repeat(40);
  assert.equal(
    sistema.altaRecurso({ nombre: justo, tipo: "sala" }).nombre, justo,
  );
  assert.throws(
    () => sistema.altaRecurso({ nombre: "a".repeat(41), tipo: "sala" }),
    { message: "nombre no válido" },
  );
});

test("RF-01 límite: los espacios de los extremos se quitan", () => {
  const sistema = crearSistema();
  const recurso = sistema.altaRecurso({ nombre: "  Sala A  ", tipo: "sala" });
  assert.equal(recurso.nombre, "Sala A");
});

test("RF-02 límite: empezar a las 08:00 es válido", () => {
  const sistema = sistemaConSalas();
  const reserva = pedir(sistema, { inicio: "08:00", fin: "09:00" });
  assert.equal(reserva.estado, "activa");
});

test("RF-02 límite: acabar a las 20:00 es válido", () => {
  const sistema = sistemaConSalas();
  const reserva = pedir(sistema, { inicio: "19:00", fin: "20:00" });
  assert.equal(reserva.estado, "activa");
});

test("RF-02 límite: 4 horas exactas es válido", () => {
  const sistema = sistemaConSalas();
  const reserva = pedir(sistema, { inicio: "09:00", fin: "13:00" });
  assert.equal(reserva.estado, "activa");
});

test("RF-02 límite: un fin fuera de tramo → franja no válida", () => {
  const sistema = sistemaConSalas();
  assert.throws(
    () => pedir(sistema, { inicio: "09:00", fin: "10:15" }),
    { message: "franja no válida" },
  );
});

test("RF-02 límite: las horas 24:00 y 25:00 no existen", () => {
  const sistema = sistemaConSalas();
  for (const fin of ["24:00", "25:00"]) {
    assert.throws(
      () => pedir(sistema, { inicio: "19:00", fin }),
      { message: "hora no válida" },
    );
  }
});

test("RF-02 límite: el máximo de 3 es por persona", () => {
  const sistema = sistemaConSalas();
  for (const hora of ["08", "09", "10"]) {
    pedir(sistema, { inicio: `${hora}:00`, fin: `${hora}:30` });
  }
  const deLuis = pedir(sistema, {
    persona: "Luis", inicio: "11:00", fin: "12:00",
  });
  assert.equal(deLuis.persona, "Luis");
});

test("RF-05 límite: una reserva cancelada no aparece", () => {
  const sistema = sistemaConSalas();
  const reserva = pedir(sistema);
  sistema.cancelar({ persona: "Ana", id: reserva.id });
  const lista = sistema.consultar({ recurso: "Sala A", fecha: "2026-03-02" });
  assert.deepEqual(lista, []);
});

test("RF-02 tipos: fecha en lista → fecha no válida", () => {
  const sistema = sistemaConSalas();
  assert.throws(
    () => pedir(sistema, { fecha: ["2026-03-02"] }),
    { message: "fecha no válida" },
  );
});

test("RF-02 tipos: hora en lista → hora no válida", () => {
  const sistema = sistemaConSalas();
  assert.throws(
    () => pedir(sistema, { inicio: ["09:00"] }),
    { message: "hora no válida" },
  );
});

test("RF-03 tipos: fecha en lista no esquiva solapes", () => {
  const sistema = sistemaConSalas();
  pedir(sistema);
  assert.throws(
    () => pedir(sistema, { persona: "Luis", fecha: ["2026-03-02"] }),
    { message: "fecha no válida" },
  );
  assert.equal(
    sistema.consultar({ recurso: "Sala A", fecha: "2026-03-02" }).length, 1,
  );
});

// La hora de «ahora» se lee en la hora local del equipo. Esta prueba
// la fija en cuatro zonas para que el resultado no dependa de dónde
// se ejecuten las pruebas (capítulo 14).
const ZONAS = ["UTC", "Europe/Madrid", "Atlantic/Canary", "America/New_York"];

test("RF-06 límite: «ahora» no depende de la zona horaria", () => {
  const original = process.env.TZ;
  try {
    for (const zona of ZONAS) {
      process.env.TZ = zona;
      const sistema = sistemaConSalas(new Date(2026, 2, 2, 10, 0));
      assert.throws(
        () => pedir(sistema, { inicio: "09:30", fin: "10:30" }),
        { message: "reserva en el pasado" },
        `en ${zona}, 09:30 ya ha pasado a las 10:00`,
      );
      const reserva = pedir(sistema, { inicio: "10:00", fin: "11:00" });
      assert.equal(reserva.estado, "activa", `en ${zona}, 10:00 vale`);
    }
  } finally {
    if (original === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = original;
    }
  }
});
