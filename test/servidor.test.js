import test from "node:test";
import assert from "node:assert/strict";
import { crearSistema } from "../src/dominio/sistema.js";
import { crearServidor } from "../src/servidor/servidor.js";

// Arranca el servidor en un puerto libre y devuelve cómo hablarle.
async function abrir() {
  const sistema = crearSistema({ ahora: () => new Date(2026, 2, 2, 8, 30) });
  const servidor = crearServidor(sistema);
  await new Promise((listo) => servidor.listen(0, "127.0.0.1", listo));
  const base = `http://127.0.0.1:${servidor.address().port}`;
  async function pedir(metodo, ruta, cuerpo, tipo = "application/json") {
    const opciones = { method: metodo };
    if (cuerpo !== undefined) {
      opciones.headers = { "content-type": tipo };
      opciones.body = typeof cuerpo === "string"
        ? cuerpo : JSON.stringify(cuerpo);
    }
    const respuesta = await fetch(base + ruta, opciones);
    const texto = await respuesta.text();
    let datos = texto;
    try {
      datos = JSON.parse(texto);
    } catch {
      // la página inicial no es JSON
    }
    return { estado: respuesta.status, datos };
  }
  const cerrar = () => new Promise((listo) => {
    servidor.close(listo);
    servidor.closeAllConnections();
  });
  return { pedir, cerrar };
}

const SALA = { nombre: "Sala A", tipo: "sala" };
const RESERVA = {
  persona: "Ana", recurso: "Sala A", fecha: "2026-03-02",
  inicio: "10:00", fin: "11:00",
};

test("RF-01 HTTP: alta de recurso → 201; repetido → 409", async () => {
  const { pedir, cerrar } = await abrir();
  try {
    assert.equal((await pedir("POST", "/recursos", SALA)).estado, 201);
    const repetido = await pedir("POST", "/recursos", SALA);
    assert.equal(repetido.estado, 409);
    assert.deepEqual(repetido.datos, { error: "nombre de recurso repetido" });
  } finally {
    await cerrar();
  }
});

test("RF-02 y RF-03 HTTP: reservar → 201; solape → 409", async () => {
  const { pedir, cerrar } = await abrir();
  try {
    await pedir("POST", "/recursos", SALA);
    const creada = await pedir("POST", "/reservas", RESERVA);
    assert.equal(creada.estado, 201);
    assert.equal(creada.datos.id, "r-1");
    const solape = await pedir("POST", "/reservas", { ...RESERVA, persona: "Luis" });
    assert.equal(solape.estado, 409);
    assert.equal(solape.datos.error, "franja ocupada");
  } finally {
    await cerrar();
  }
});

test("RF-02 HTTP: hora fuera de horario → 400", async () => {
  const { pedir, cerrar } = await abrir();
  try {
    await pedir("POST", "/recursos", SALA);
    const malo = await pedir("POST", "/reservas", { ...RESERVA, inicio: "07:30" });
    assert.equal(malo.estado, 400);
    assert.equal(malo.datos.error, "fuera de horario");
  } finally {
    await cerrar();
  }
});

test("RF-04 HTTP: cancelar → 200; ajena → 403; inexistente → 404", async () => {
  const { pedir, cerrar } = await abrir();
  try {
    await pedir("POST", "/recursos", SALA);
    await pedir("POST", "/reservas", RESERVA);
    const ajena = await pedir("POST", "/reservas/r-1/cancelar", { persona: "Luis" });
    assert.equal(ajena.estado, 403);
    const buena = await pedir("POST", "/reservas/r-1/cancelar", { persona: "Ana" });
    assert.equal(buena.estado, 200);
    assert.equal(buena.datos.estado, "cancelada");
    const otra = await pedir("POST", "/reservas/r-99/cancelar", { persona: "Ana" });
    assert.equal(otra.estado, 404);
  } finally {
    await cerrar();
  }
});

test("RF-05 HTTP: consultar el día → lista; recurso inexistente → 404", async () => {
  const { pedir, cerrar } = await abrir();
  try {
    await pedir("POST", "/recursos", SALA);
    await pedir("POST", "/reservas", RESERVA);
    const dia = await pedir("GET", "/recursos/Sala%20A/reservas?fecha=2026-03-02");
    assert.equal(dia.estado, 200);
    assert.equal(dia.datos.length, 1);
    const falta = await pedir("GET", "/recursos/Sala%20Z/reservas?fecha=2026-03-02");
    assert.equal(falta.estado, 404);
  } finally {
    await cerrar();
  }
});

test("RF-05 HTTP: la página inicial se sirve en HTML", async () => {
  const { pedir, cerrar } = await abrir();
  try {
    const inicio = await pedir("GET", "/");
    assert.equal(inicio.estado, 200);
    assert.match(inicio.datos, /<form/);
  } finally {
    await cerrar();
  }
});

test("HTTP: JSON roto → 400; ruta desconocida → 404", async () => {
  const { pedir, cerrar } = await abrir();
  try {
    const roto = await pedir("POST", "/recursos", "{no es json");
    assert.equal(roto.estado, 400);
    assert.equal(roto.datos.error, "JSON no válido");
    const nada = await pedir("GET", "/no-existe");
    assert.equal(nada.estado, 404);
  } finally {
    await cerrar();
  }
});

test("RF-03 HTTP: fecha dentro de una lista → 400, no se guarda", async () => {
  const { pedir, cerrar } = await abrir();
  try {
    await pedir("POST", "/recursos", SALA);
    await pedir("POST", "/reservas", RESERVA);
    const lista = await pedir("POST", "/reservas", {
      ...RESERVA, persona: "Luis", fecha: ["2026-03-02"],
    });
    assert.equal(lista.estado, 400);
    assert.deepEqual(lista.datos, { error: "fecha no válida" });
    const dia = await pedir("GET", "/recursos/Sala%20A/reservas?fecha=2026-03-02");
    assert.equal(dia.datos.length, 1);
  } finally {
    await cerrar();
  }
});

test("HTTP: un POST sin application/json → 415 y no se guarda", async () => {
  const { pedir, cerrar } = await abrir();
  try {
    for (const tipo of ["text/plain", "application/x-www-form-urlencoded"]) {
      const r = await pedir("POST", "/recursos", SALA, tipo);
      assert.equal(r.estado, 415);
      assert.deepEqual(r.datos, { error: "tipo de contenido no permitido" });
    }
    assert.equal((await pedir("POST", "/recursos", SALA)).estado, 201);
  } finally {
    await cerrar();
  }
});
