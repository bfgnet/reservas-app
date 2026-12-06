---
description: Añade o cambia un requisito RF-NN en docs/requisitos.md con sus ejemplos y su prueba pendiente. Úsala cuando la persona pida un requisito nuevo o un cambio de comportamiento; no escribe código.
allowed-tools: Bash(npm run requisitos)
argument-hint: [qué debe hacer]
---

Vas a escribir un requisito en la página, no a construirlo.
El formato y un ejemplo completo están en [formato.md](formato.md).

1. Lee `docs/requisitos.md` entero: reglas, requisitos y preguntas
   abiertas.
2. Si la petición no dice qué pasa en un caso (un valor límite, un
   dato que falta, un error), **pregunta** y espera. No lo inventes:
   anótalo en «Preguntas abiertas» con su condición si la persona
   prefiere decidirlo luego.
3. Usa el siguiente número libre `RF-NN`, un título corto y una frase.
4. Escribe al menos cuatro ejemplos: el caso normal, un borde de cada
   regla con número que toque, y un ejemplo por cada mensaje de error.
   Mensajes entre «», en español, sin punto final.
5. Si el requisito cambia una regla de la sección «Reglas», cámbiala
   allí y di qué pruebas existentes dejan de valer. No las toques.
   Si responde a una «Pregunta abierta», quítala de esa sección y
   dilo.
6. Añade `test.todo("RF-NN título");` al final de
   `test/requisitos.test.js`. No escribas la prueba real.
7. Ejecuta `npm run requisitos`. Si falla, corrige la página.
8. No toques `src/`. Termina con tres líneas: el RF creado, las
   preguntas que quedan abiertas y cuántas pruebas pendientes hay.

Petición de la persona: $ARGUMENTS
