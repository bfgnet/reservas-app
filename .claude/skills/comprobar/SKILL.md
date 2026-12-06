---
description: Resume el estado del proyecto (pruebas, mutaciones, requisitos y git). Solo la lanzas tú con /comprobar.
disable-model-invocation: true
allowed-tools: Bash(npm run -s resumen)
argument-hint: "[foco opcional]"
---

Estado del proyecto, calculado ahora mismo por `npm run -s resumen`:

!`npm run -s resumen`

Con ese resultado:

1. Dime en una frase si el proyecto está en verde o en rojo.
2. Si alguna línea está en `[XX]` o `[!!]`, nómbrala y dime qué orden
   la reproduce. No la arregles.
3. No edites archivos, no hagas commits y no ejecutes nada más.

Si he escrito algo detrás del comando, céntrate en ello: $ARGUMENTS
