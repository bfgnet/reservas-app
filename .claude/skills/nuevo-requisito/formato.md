# Formato de un requisito

```
### RF-NN Título corto
Una frase: quién hace qué.
Ejemplo 1: entrada → resultado
Ejemplo 2: entrada → error «mensaje sin punto final»
```

Reglas del formato:

- El título empieza por `RF-` y dos cifras.
- Cada ejemplo va en una línea: `Ejemplo n: entrada → resultado`.
- Un error se escribe `error «mensaje»`. El mensaje es parte de lo
  prometido: no se cambia sin cambiar la página.
- Los valores límite se prueban en tres puntos: justo antes, en el
  borde y justo después.

Ejemplo completo (inventado, no es un requisito de la v1):

```
### RF-99 Reservar con aviso
Una persona pide un aviso antes de su reserva.
Ejemplo 1: Ana, reserva a las 10:00, aviso de 15 min → aviso a las 09:45
Ejemplo 2: Ana, aviso de 0 min → error «aviso no válido»
Ejemplo 3: Ana, aviso de 60 min → aviso a las 09:00
Ejemplo 4: Ana, aviso de 61 min → error «aviso no válido»
```
