# Decisiones de diseño

1. **Node 20+, ES modules y sin dependencias.** Porque es lo mismo que
   en reservas-demo y no hay nada que instalar.
2. **Pruebas con `node:test`.** Porque ya viene con Node y evita
   instalar nada más.
3. **Los datos viven en memoria en la v1.** Porque la v1 solo tiene que
   demostrar las reglas; la persistencia se revisa al llegar al
   despliegue (última pregunta abierta de requisitos.md).
4. **Cada requisito lleva su identificador RF-NN en el nombre de su
   prueba.** Porque así se ve de un vistazo qué requisito no tiene
   prueba.
5. **Los requisitos dicen qué, no cómo.** Porque el cómo (estructura de
   módulos, formato de datos) se decide al construir y se anota aquí.
6. **Al reservar se comprueba, por este orden: formato, horario,
   duración, recurso, máximo del día y solape.** Porque así cada
   petición mala recibe un único error y siempre el mismo.
7. **Las reglas con número viven en `src/dominio/reglas.js`.** Porque
   un número repetido en dos sitios acaba valiendo dos cosas.
8. **El reloj entra como parámetro (`ahora`) al crear el sistema.**
   Porque así las pruebas de cancelación fijan la hora y no dependen
   de cuándo se ejecuten.
9. **Una reserva cancelada deja de existir para cancelar y consultar.**
   Porque la página habla siempre de reservas «activas».
10. **La interfaz es un servidor `node:http` con JSON y una sola página
    HTML.** Porque no necesita dependencias y se puede publicar tal
    cual.
11. **El servidor escucha en 127.0.0.1; `HOST` y `PORT` salen del
    entorno.** Porque en el equipo propio nada debe quedar abierto a
    la red sin que lo pidas.
12. **La página escribe las respuestas con `textContent`.** Porque
    nunca debe interpretar como HTML lo que viene del servidor.
13. **Los estados HTTP salen de una tabla en el servidor.** Porque el
    dominio no sabe de HTTP.
14. **Fecha y hora solo se aceptan como texto.** Porque el formato se
    comprobaba con una expresión regular, que convierte una lista
    como `["2026-03-02"]` en texto y la da por buena; después, al
    comparar fechas, la lista no era igual a ninguna otra y la
    reserva esquivaba los solapes y el máximo del día.
15. **Cada regla con número tiene una prueba justo en su borde** (en
    `test/limites.test.js`). Porque un `>` cambiado por un `>=` no
    debe pasar desapercibido.
16. **Las peticiones con cuerpo deben llegar como `application/json`;
    si no, el servidor responde 415.** Porque un navegador deja a
    cualquier web enviar un `text/plain` sin pedir permiso, y el
    servidor lo aceptaba. Con JSON obligatorio, el navegador exige una
    consulta previa que el servidor no contesta.
17. **La página avisa cuando la petición no se completa.** Porque una
    página que no responde y no dice nada parece rota.
18. **Lo que se repite vive en `.claude/skills/`, no en
    `.claude/commands/`.** Porque la documentación prefiere las skills
    para trabajo nuevo y los comandos antiguos siguen funcionando.
19. **`/comprobar` solo la lanza una persona** (`disable-model-invocation:
    true`). Porque ejecuta órdenes que tardan y gastan contexto; no debe
    ejecutarse porque el agente lo crea oportuno.
20. **El resumen lo calcula un script (`npm run resumen`), no el
    agente.** Porque cuenta siempre lo mismo, no gasta razonamiento y
    sale con 0 aunque haya rojos, para que la skill no se aborte.
