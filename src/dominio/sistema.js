import { ErrorReserva } from "./errores.js";
import { crearAlmacenMemoria } from "./almacen.js";
import { leerFecha, leerHora } from "./tiempo.js";
import {
  APERTURA, CANCELAR_ANTES, CIERRE, DURACION_MAX, DURACION_MIN, MAX_ACTIVAS_DIA,
  NOMBRE_MAX, NOMBRE_MIN, TIPOS, TRAMO,
} from "./reglas.js";

// Un texto sin espacios en los extremos; cualquier otra cosa, "".
function limpiarTexto(valor) {
  return typeof valor === "string" ? valor.trim() : "";
}

// Comprueba una franja y la devuelve en minutos desde medianoche.
function leerFranja(inicio, fin) {
  const desde = leerHora(inicio);
  const hasta = leerHora(fin);
  if (desde % TRAMO !== 0 || hasta % TRAMO !== 0) {
    throw new ErrorReserva("franja no válida");
  }
  if (desde < APERTURA || hasta > CIERRE) {
    throw new ErrorReserva("fuera de horario");
  }
  const duracion = hasta - desde;
  if (duracion < DURACION_MIN || duracion > DURACION_MAX) {
    throw new ErrorReserva("duración no permitida");
  }
  return { desde, hasta };
}

export function crearSistema({
  almacen = crearAlmacenMemoria(),
  ahora = () => new Date(),
} = {}) {
  // Minutos desde 1970, con los componentes de la hora local.
  function minutosAhora() {
    const d = ahora();
    return Date.UTC(
      d.getFullYear(), d.getMonth(), d.getDate(),
      d.getHours(), d.getMinutes(),
    ) / 60000;
  }

  function existeRecurso(nombre) {
    return almacen.recursos.some((r) => r.nombre === nombre);
  }

  function activas() {
    return almacen.reservas.filter((r) => r.estado === "activa");
  }

  function comprobarCupo(quien, fecha) {
    const delDia = activas().filter(
      (r) => r.persona === quien && r.fecha === fecha,
    );
    if (delDia.length >= MAX_ACTIVAS_DIA) {
      throw new ErrorReserva("máximo de reservas del día");
    }
  }

  function comprobarLibre(recurso, fecha, { desde, hasta }) {
    const solapa = activas().some(
      (r) => r.recurso === recurso && r.fecha === fecha
        && desde < leerHora(r.fin) && leerHora(r.inicio) < hasta,
    );
    if (solapa) {
      throw new ErrorReserva("franja ocupada");
    }
  }

  // Se compara en la hora local de la oficina, como minutosAhora:
  // getTime() da la hora universal y descuadraba según la zona.
  function comprobarNoPasado(fecha, { desde }) {
    if (leerFecha(fecha) + desde < minutosAhora()) {
      throw new ErrorReserva("reserva en el pasado");
    }
  }

  function altaRecurso({ nombre, tipo }) {
    const limpio = limpiarTexto(nombre);
    if (limpio.length < NOMBRE_MIN || limpio.length > NOMBRE_MAX) {
      throw new ErrorReserva("nombre no válido");
    }
    if (!TIPOS.includes(tipo)) {
      throw new ErrorReserva("tipo no válido");
    }
    if (existeRecurso(limpio)) {
      throw new ErrorReserva("nombre de recurso repetido");
    }
    const recurso = { nombre: limpio, tipo };
    almacen.recursos.push(recurso);
    almacen.guardar();
    return { ...recurso };
  }

  function reservar({ persona, recurso, fecha, inicio, fin }) {
    const quien = limpiarTexto(persona);
    if (quien === "") {
      throw new ErrorReserva("persona no válida");
    }
    leerFecha(fecha);
    const franja = leerFranja(inicio, fin);
    if (!existeRecurso(recurso)) {
      throw new ErrorReserva("recurso no existe");
    }
    comprobarNoPasado(fecha, franja);
    comprobarCupo(quien, fecha);
    comprobarLibre(recurso, fecha, franja);
    almacen.contador += 1;
    const reserva = {
      id: `r-${almacen.contador}`,
      persona: quien,
      recurso,
      fecha,
      inicio,
      fin,
      estado: "activa",
    };
    almacen.reservas.push(reserva);
    almacen.guardar();
    return { ...reserva };
  }

  function cancelar({ persona, id }) {
    const quien = limpiarTexto(persona);
    const reserva = activas().find((r) => r.id === id);
    if (!reserva) {
      throw new ErrorReserva("reserva no encontrada");
    }
    if (reserva.persona !== quien) {
      throw new ErrorReserva("solo quien reservó puede cancelar");
    }
    const inicio = leerFecha(reserva.fecha) + leerHora(reserva.inicio);
    if (minutosAhora() > inicio - CANCELAR_ANTES) {
      throw new ErrorReserva("demasiado tarde para cancelar");
    }
    reserva.estado = "cancelada";
    almacen.guardar();
    return { ...reserva };
  }

  function consultar({ recurso, fecha }) {
    leerFecha(fecha);
    if (!existeRecurso(recurso)) {
      throw new ErrorReserva("recurso no existe");
    }
    return activas()
      .filter((r) => r.recurso === recurso && r.fecha === fecha)
      .sort((a, b) => leerHora(a.inicio) - leerHora(b.inicio))
      .map((r) => ({ ...r }));
  }

  return { altaRecurso, reservar, cancelar, consultar };
}
