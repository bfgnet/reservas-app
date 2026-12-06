// Todo lo que el sistema guarda. En la v1 vive en memoria.
// La persistencia entra por aquí: otra pieza con la misma forma.
export function crearAlmacenMemoria() {
  return {
    recursos: [],
    reservas: [],
    contador: 0,
    guardar() {},
  };
}
