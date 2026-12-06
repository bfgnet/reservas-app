// Traduce HTTP a llamadas al sistema. Aquí no hay reglas de negocio.
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { ErrorReserva } from "../dominio/errores.js";

const PAGINA = readFileSync(new URL("./pagina.html", import.meta.url));
const LIMITE_CUERPO = 10_000; // bytes

// Estado HTTP de cada error de regla; los demás son 400.
const ESTADOS = {
  "recurso no existe": 404,
  "reserva no encontrada": 404,
  "franja ocupada": 409,
  "nombre de recurso repetido": 409,
  "demasiado tarde para cancelar": 409,
  "solo quien reservó puede cancelar": 403,
};

class ErrorHttp extends Error {
  constructor(estado, mensaje) {
    super(mensaje);
    this.estado = estado;
  }
}

function responder(res, estado, cuerpo) {
  const texto = JSON.stringify(cuerpo);
  res.writeHead(estado, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(texto),
  });
  res.end(texto);
}

async function leerJson(req) {
  const tipo = (req.headers["content-type"] ?? "").toLowerCase();
  if (!tipo.startsWith("application/json")) {
    throw new ErrorHttp(415, "tipo de contenido no permitido");
  }
  let total = 0;
  const trozos = [];
  for await (const trozo of req) {
    total += trozo.length;
    if (total > LIMITE_CUERPO) {
      throw new ErrorHttp(413, "cuerpo demasiado grande");
    }
    trozos.push(trozo);
  }
  try {
    const dato = JSON.parse(Buffer.concat(trozos).toString("utf8"));
    if (dato === null || typeof dato !== "object") {
      throw new Error("no es un objeto");
    }
    return dato;
  } catch {
    throw new ErrorHttp(400, "JSON no válido");
  }
}

async function atender(sistema, req, res) {
  let url;
  let partes;
  try {
    url = new URL(req.url, "http://localhost");
    partes = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);
  } catch {
    throw new ErrorHttp(400, "ruta no válida");
  }
  const [a, , c] = partes;
  const n = partes.length;
  const metodo = req.method;

  if (metodo === "GET" && n === 0) {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(PAGINA);
    return;
  }
  if (metodo === "POST" && a === "recursos" && n === 1) {
    responder(res, 201, sistema.altaRecurso(await leerJson(req)));
    return;
  }
  if (metodo === "POST" && a === "reservas" && n === 1) {
    responder(res, 201, sistema.reservar(await leerJson(req)));
    return;
  }
  if (metodo === "POST" && a === "reservas" && n === 3
    && c === "cancelar") {
    const { persona } = await leerJson(req);
    responder(res, 200, sistema.cancelar({ persona, id: partes[1] }));
    return;
  }
  if (metodo === "GET" && a === "recursos" && n === 3
    && c === "reservas") {
    const fecha = url.searchParams.get("fecha");
    responder(res, 200, sistema.consultar({ recurso: partes[1], fecha }));
    return;
  }
  throw new ErrorHttp(404, "ruta no encontrada");
}

export function crearServidor(sistema) {
  return createServer(async (req, res) => {
    try {
      await atender(sistema, req, res);
    } catch (error) {
      if (error instanceof ErrorHttp) {
        responder(res, error.estado, { error: error.message });
      } else if (error instanceof ErrorReserva) {
        responder(res, ESTADOS[error.message] ?? 400, {
          error: error.message,
        });
      } else {
        console.error(error);
        responder(res, 500, { error: "error interno" });
      }
    }
  });
}
