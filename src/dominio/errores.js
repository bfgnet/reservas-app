// Error de una regla de negocio. El mensaje es el que ve la persona.
export class ErrorReserva extends Error {
  constructor(mensaje) {
    super(mensaje);
    this.name = "ErrorReserva";
  }
}
