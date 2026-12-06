# Checklist de revisión

Úsalo antes de aceptar un cambio y como guion de la revisión del
proyecto. «Compila» y «las pruebas pasan» no son revisar.

## Contra la página
- [ ] 1. ¿Cada RF-NN tiene pruebas, con su identificador en el
      nombre? (`npm run bucles`)
- [ ] 2. ¿El código acepta algo que la página no permite, o rechaza
      algo que sí permite?
- [ ] 3. ¿Cada regla con número tiene una prueba en su borde?
      (`npm run mutar`)

## El cambio
- [ ] 4. ¿Tocó solo lo que pedí? (`git diff --stat`)
- [ ] 5. ¿Quitó o debilitó alguna prueba?
- [ ] 6. ¿Hay una dependencia, un archivo de bloqueo o una carpeta
      que no esperaba?

## Entradas y seguridad básica
- [ ] 7. ¿Qué pasa con un dato que no es texto, está vacío o es
      enorme?
- [ ] 8. ¿Algún dato de fuera se escribe como HTML? (usa
      `textContent`, no `innerHTML`)
- [ ] 9. ¿Quién puede llamar al servidor? ¿A qué dirección escucha y
      qué tipo de contenido acepta?
- [ ] 10. ¿Hay secretos, nombres reales o datos personales en el
      código, las pruebas o los ejemplos?

## Para el futuro
- [ ] 11. ¿Cada decisión está escrita con su «porque»?
- [ ] 12. ¿Puedes explicar con tus palabras lo que hace cada archivo
      nuevo? Si no puedes, no lo aceptes todavía.
