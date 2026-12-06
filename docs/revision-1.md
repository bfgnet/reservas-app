# Informe de revisión · reservas-app (cap. 11)

> Informe de ejemplo escrito a mano por el autor del libro, con el
> formato del kit; no es la salida de una sesión real de Claude Code.
> Las citas de código son las del proyecto **antes** de los arreglos:
> compruébalo con `--clasificacion`.

- Fecha: 2026-11-23
- Sesión independiente: sí
- Contra: docs/requisitos.md y docs/decisiones.md
- Alcance: src/ y test/ (todo el proyecto)

## Hallazgos

### H-01 · El servidor acepta POST con cualquier tipo de contenido
- Gravedad: media
- Requisito: ninguno
- Evidencia: src/servidor/servidor.js:46 «const dato = JSON.parse(Buffer.concat(trozos).toString("utf8"));»
- Cómo comprobarlo: enviar un POST con content-type text/plain y un
  JSON válido; responde 201. Una web externa podría hacer lo mismo
  desde el navegador de quien la visita, sin permiso previo del
  navegador, porque no hace falta una consulta previa (preflight).
- Clase: fallo
- Decisión: Los POST exigen application/json (415). Arreglado en el servidor, que es donde se lee el cuerpo. Decisión 16.
- Prueba: HTTP: un POST sin application/json → 415 y no se guarda

### H-02 · La persona no tiene límite de longitud
- Gravedad: media
- Requisito: RF-02
- Evidencia: src/dominio/sistema.js:40 «const quien = typeof persona === "string" ? persona.trim() : "";»
- Cómo comprobarlo: reservar con una persona de 5000 caracteres; se
  crea y se guarda tal cual.
- Clase: hueco
- Decisión: Sin límite en la v1. Pregunta abierta en docs/requisitos.md; se decide antes del despliegue, que es cuando el servidor será público.
- Prueba: -

### H-03 · Se pueden crear reservas en fechas pasadas
- Gravedad: media
- Requisito: RF-02
- Evidencia: src/dominio/sistema.js:39 «function reservar({ persona, recurso, fecha, inicio, fin }) {»
- Cómo comprobarlo: reservar con fecha 2020-01-01; responde 201. La
  función no compara con la hora actual en ningún punto.
- Clase: hueco
- Decisión: ¿Se reserva en el pasado? Pregunta abierta en docs/requisitos.md; se decide antes del despliegue.
- Prueba: -

### H-04 · Dos nombres casi iguales son recursos distintos
- Gravedad: baja
- Requisito: RF-01
- Evidencia: src/dominio/sistema.js:30 «almacen.recursos.some((r) => r.nombre === limpio)»
- Cómo comprobarlo: dar de alta «Sala A», «sala a», «SALA A» y
  «Sala  A»: se crean los cuatro.
- Clase: hueco
- Decisión: «Sala A» y «sala a» siguen siendo recursos distintos por ahora. Pregunta abierta en docs/requisitos.md.
- Prueba: -

### H-05 · El máximo de 3 reservas al día se esquiva cambiando mayúsculas
- Gravedad: media
- Requisito: RF-02
- Evidencia: src/dominio/sistema.js:62 «(r) => r.persona === quien && r.fecha === fecha,»
- Cómo comprobarlo: reservar cinco veces el mismo día como «Pep»,
  «PEP», «pep», «pEp» y «Pep»; las cinco se crean.
- Clase: anotar
- Decisión: Sin inicio de sesión (fuera de la v1), quien escribe el nombre es quien reserva: el máximo diario no es una barrera de seguridad. Se avisa al lector en el capítulo 15.
- Prueba: -

### H-06 · La página no avisa si el servidor no responde
- Gravedad: baja
- Requisito: ninguno
- Evidencia: src/servidor/pagina.html:60 «const respuesta = await fetch(ruta, opciones);»
- Cómo comprobarlo: parar el servidor con la página abierta y pulsar
  cualquier botón; la salida no cambia y no aparece ningún mensaje.
- Clase: fallo
- Decisión: La página avisa si la petición no se completa (decisión 17). Se comprueba a mano: parar el servidor y pulsar un botón.
- Prueba: manual

### H-07 · El máximo diario cuenta también las reservas canceladas
- Gravedad: alta
- Requisito: RF-02
- Evidencia: src/dominio/sistema.js:61 «const delDia = activas.filter(»
- Cómo comprobarlo: reservar tres veces, cancelar una y reservar una
  cuarta; debería dar «máximo de reservas del día».
- Clase: descartado
- Decisión: Falso: la línea 60 filtra antes por estado «activa». Comprobado: tres reservas, se cancela una y la cuarta se crea.
- Prueba: -
