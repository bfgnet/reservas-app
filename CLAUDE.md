# reservas-app

Reservas de recursos compartidos. Node 20+, ES modules, sin dependencias.

## Comandos
- Arrancar: `npm start` (puerto con PORT, por defecto 3000)
- Pruebas: `npm test` (usa `node:test`; no instalar jest ni otros)
- Comprobar los requisitos: `npm run requisitos`
- Comprobar el esqueleto: `npm run esqueleto`
- Comprobar este archivo: `npm run claudemd`
- Resumen del estado: `npm run resumen` (o `/comprobar`)
- Comprobar las skills: `npm run skills`

## Reglas del código
- `docs/requisitos.md` manda. Si algo no está ahí, pregunta: no lo inventes.
- Cada requisito RF-NN tiene su prueba, y el nombre de la prueba empieza
  por ese identificador.
- Los mensajes de error van en español, en una frase, sin punto final.
- `src/dominio/` no importa nada de `src/servidor/` ni de `node:http`.
- Fechas como 2026-03-02 y horas como 09:30, siempre en hora local.

## Antes de dar algo por hecho
- Ejecuta `npm test` y pega las líneas `# pass`, `# fail` y `# todo`.
- No añadas dependencias sin preguntar.

## Skills del proyecto
- `/comprobar`: resume el estado. Solo la lanzo yo.
- `nuevo-requisito`: escribe un requisito en la página; no toca `src/`.
