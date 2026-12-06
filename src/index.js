// Arranca el servidor. PORT y HOST se leen del entorno.
import { crearSistema } from "./dominio/sistema.js";
import { crearServidor } from "./servidor/servidor.js";

const puerto = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? "127.0.0.1";

const servidor = crearServidor(crearSistema());
servidor.listen(puerto, host, () => {
  console.log(`reservas-app en http://${host}:${puerto}`);
});
