// Pruebas pendientes, generadas desde docs/requisitos.md.
// Cada test.todo se sustituye por una prueba real al construir
// ese requisito. El nombre sigue empezando por su identificador.
import test from "node:test";
import assert from "node:assert/strict";
import { crearSistema } from "../src/dominio/sistema.js";

test("RF-01 Ejemplo 1: «Sala A», tipo sala → recurso creado", () => {
  const sistema = crearSistema();
  const recurso = sistema.altaRecurso({ nombre: "Sala A", tipo: "sala" });
  assert.deepEqual(recurso, { nombre: "Sala A", tipo: "sala" });
});

test("RF-01 Ejemplo 2: «Sala A» otra vez → nombre repetido", () => {
  const sistema = crearSistema();
  sistema.altaRecurso({ nombre: "Sala A", tipo: "sala" });
  assert.throws(
    () => sistema.altaRecurso({ nombre: "Sala A", tipo: "equipo" }),
    { message: "nombre de recurso repetido" },
  );
});

test("RF-01 Ejemplo 3: «Ab» → nombre no válido", () => {
  const sistema = crearSistema();
  assert.throws(
    () => sistema.altaRecurso({ nombre: "Ab", tipo: "sala" }),
    { message: "nombre no válido" },
  );
});

test("RF-01 Ejemplo 4: tipo «mesa» → tipo no válido", () => {
  const sistema = crearSistema();
  assert.throws(
    () => sistema.altaRecurso({ nombre: "Mesa 1", tipo: "mesa" }),
    { message: "tipo no válido" },
  );
});


function sistemaConSalas(hora = new Date(2026, 2, 2, 8, 30)) {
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

test("RF-02 Ejemplo 1: Ana, Sala A, 09:00-10:30 → reserva creada", () => {
  const sistema = sistemaConSalas();
  const reserva = pedir(sistema, { fin: "10:30" });
  assert.equal(reserva.id, "r-1");
  assert.equal(reserva.estado, "activa");
  assert.equal(reserva.persona, "Ana");
});

test("RF-02 Ejemplo 2: 07:30-09:00 → fuera de horario", () => {
  const sistema = sistemaConSalas();
  assert.throws(
    () => pedir(sistema, { inicio: "07:30", fin: "09:00" }),
    { message: "fuera de horario" },
  );
});

test("RF-02 Ejemplo 3: 09:00-13:30 → duración no permitida", () => {
  const sistema = sistemaConSalas();
  assert.throws(
    () => pedir(sistema, { fin: "13:30" }),
    { message: "duración no permitida" },
  );
});

test("RF-02 Ejemplo 4: cuarta reserva del día → máximo", () => {
  const sistema = sistemaConSalas();
  pedir(sistema, { inicio: "09:00", fin: "09:30" });
  pedir(sistema, { inicio: "10:00", fin: "10:30" });
  pedir(sistema, { inicio: "11:00", fin: "11:30" });
  assert.throws(
    () => pedir(sistema, { inicio: "12:00", fin: "12:30" }),
    { message: "máximo de reservas del día" },
  );
});

test("RF-02 Ejemplo 5: 09:15-10:00 → franja no válida", () => {
  const sistema = sistemaConSalas();
  assert.throws(
    () => pedir(sistema, { inicio: "09:15" }),
    { message: "franja no válida" },
  );
});

test("RF-02 Ejemplo 6: fecha 2026-13-40 → fecha no válida", () => {
  const sistema = sistemaConSalas();
  assert.throws(
    () => pedir(sistema, { fecha: "2026-13-40" }),
    { message: "fecha no válida" },
  );
});

test("RF-02 Ejemplo 7: «Sala Z» → recurso no existe", () => {
  const sistema = sistemaConSalas();
  assert.throws(
    () => pedir(sistema, { recurso: "Sala Z" }),
    { message: "recurso no existe" },
  );
});

test("RF-03 Ejemplo 1: pedir 09:30-10:30 sobre 09:00-10:00", () => {
  const sistema = sistemaConSalas();
  pedir(sistema);
  assert.throws(
    () => pedir(sistema, { persona: "Luis", inicio: "09:30", fin: "10:30" }),
    { message: "franja ocupada" },
  );
});

test("RF-03 Ejemplo 2: pedir 10:00-11:00 sobre 09:00-10:00", () => {
  const sistema = sistemaConSalas();
  pedir(sistema);
  const reserva = pedir(sistema, { inicio: "10:00", fin: "11:00" });
  assert.equal(reserva.estado, "activa");
});

test("RF-03 Ejemplo 3: mismas horas en Sala B → reserva creada", () => {
  const sistema = sistemaConSalas();
  pedir(sistema);
  const otra = pedir(sistema, {
    persona: "Luis", recurso: "Sala B", inicio: "09:30", fin: "10:30",
  });
  assert.equal(otra.recurso, "Sala B");
});

test("RF-03 Ejemplo 4: reserva cancelada → la franja queda libre", () => {
  const sistema = sistemaConSalas(new Date(2026, 2, 2, 7, 0));
  const primera = pedir(sistema);
  sistema.cancelar({ persona: "Ana", id: primera.id });
  const nueva = pedir(sistema, { persona: "Luis" });
  assert.equal(nueva.estado, "activa");
});

function reservaDeAnaALas10(hora) {
  const sistema = sistemaConSalas(hora);
  const reserva = pedir(sistema, { inicio: "10:00", fin: "11:00" });
  return { sistema, id: reserva.id };
}

test("RF-04 Ejemplo 1: cancela a las 08:30 → reserva cancelada", () => {
  const { sistema, id } = reservaDeAnaALas10(new Date(2026, 2, 2, 8, 30));
  const cancelada = sistema.cancelar({ persona: "Ana", id });
  assert.equal(cancelada.estado, "cancelada");
});

test("RF-04 Ejemplo 2: cancela a las 09:00 (el límite) → cancelada", () => {
  const { sistema, id } = reservaDeAnaALas10(new Date(2026, 2, 2, 9, 0));
  assert.equal(sistema.cancelar({ persona: "Ana", id }).estado, "cancelada");
});

test("RF-04 Ejemplo 3: cancela a las 09:30 → demasiado tarde", () => {
  const { sistema, id } = reservaDeAnaALas10(new Date(2026, 2, 2, 9, 30));
  assert.throws(
    () => sistema.cancelar({ persona: "Ana", id }),
    { message: "demasiado tarde para cancelar" },
  );
});

test("RF-04 Ejemplo 4: Luis cancela la reserva de Ana → error", () => {
  const { sistema, id } = reservaDeAnaALas10(new Date(2026, 2, 2, 8, 30));
  assert.throws(
    () => sistema.cancelar({ persona: "Luis", id }),
    { message: "solo quien reservó puede cancelar" },
  );
});

test("RF-04 Ejemplo 5: cancelar r-99 → reserva no encontrada", () => {
  const sistema = sistemaConSalas();
  assert.throws(
    () => sistema.cancelar({ persona: "Ana", id: "r-99" }),
    { message: "reserva no encontrada" },
  );
});

test("RF-04 Ejemplo 6: cancelar dos veces → no encontrada", () => {
  const { sistema, id } = reservaDeAnaALas10(new Date(2026, 2, 2, 8, 30));
  sistema.cancelar({ persona: "Ana", id });
  assert.throws(
    () => sistema.cancelar({ persona: "Ana", id }),
    { message: "reserva no encontrada" },
  );
});

test("RF-05 Ejemplo 1: reservas a las 11:00 y 09:00 → 09:00 primero", () => {
  const sistema = sistemaConSalas();
  pedir(sistema, { inicio: "11:00", fin: "12:00" });
  pedir(sistema, { inicio: "09:00", fin: "10:00" });
  const lista = sistema.consultar({ recurso: "Sala A", fecha: "2026-03-02" });
  assert.deepEqual(lista.map((r) => r.inicio), ["09:00", "11:00"]);
});

test("RF-05 Ejemplo 2: sin reservas ese día → lista vacía", () => {
  const sistema = sistemaConSalas();
  const lista = sistema.consultar({ recurso: "Sala A", fecha: "2026-03-02" });
  assert.deepEqual(lista, []);
});

test("RF-05 Ejemplo 3: «Sala Z» no existe → recurso no existe", () => {
  const sistema = sistemaConSalas();
  assert.throws(
    () => sistema.consultar({ recurso: "Sala Z", fecha: "2026-03-02" }),
    { message: "recurso no existe" },
  );
});

const LAS_10 = new Date(2026, 2, 2, 10, 0);

test("RF-06 Ejemplo 1: a las 10:00, 10:00-11:00 → reserva creada", () => {
  const sistema = sistemaConSalas(LAS_10);
  const reserva = pedir(sistema, { inicio: "10:00", fin: "11:00" });
  assert.equal(reserva.estado, "activa");
});

test("RF-06 Ejemplo 2: a las 10:00, 09:30-10:30 → en el pasado", () => {
  const sistema = sistemaConSalas(LAS_10);
  assert.throws(
    () => pedir(sistema, { inicio: "09:30", fin: "10:30" }),
    { message: "reserva en el pasado" },
  );
});

test("RF-06 Ejemplo 3: a las 10:00, mañana 08:00-09:00 → creada", () => {
  const sistema = sistemaConSalas(LAS_10);
  const reserva = pedir(sistema, {
    fecha: "2026-03-03", inicio: "08:00", fin: "09:00",
  });
  assert.equal(reserva.estado, "activa");
});

test("RF-06 Ejemplo 4: a las 10:00, ayer 12:00-13:00 → en el pasado", () => {
  const sistema = sistemaConSalas(LAS_10);
  assert.throws(
    () => pedir(sistema, {
      fecha: "2026-03-01", inicio: "12:00", fin: "13:00",
    }),
    { message: "reserva en el pasado" },
  );
});
