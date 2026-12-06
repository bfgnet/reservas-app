# Requisitos de reservas-app (v1)

## Propósito
Permitir que las personas de una oficina pequeña reserven salas y
equipos compartidos desde una página web, sin que dos reservas se
pisen.

## Quién la usa
- Persona del equipo (hasta 30): reserva, consulta y cancela.
- Administración: da de alta los recursos (salas y equipos).

## Dentro de la v1
- Alta de recursos con nombre único y tipo.
- Reservar una franja de un recurso.
- Impedir que dos reservas se solapen en el mismo recurso.
- Cancelar una reserva propia con antelación.
- Consultar las reservas de un recurso en un día.
- No admitir reservas que empiezan antes de ahora.

## Fuera de la v1
- Inicio de sesión y contraseñas: la persona escribe su nombre.
- Pagos y facturación.
- Avisos por correo o por móvil.
- Reservas que se repiten cada semana.
- Editar una reserva: se cancela y se crea otra.
- Varios edificios o zonas horarias.

## Reglas
- Horario de reservas: de 08:00 a 20:00, todos los días.
- Las franjas empiezan y acaban en punto o y media (tramos de 30 min).
- Duración de una reserva: de 30 minutos a 4 horas.
- Una persona tiene como máximo 3 reservas activas el mismo día.
- Se puede cancelar hasta 60 minutos antes del inicio.
- El nombre de un recurso tiene entre 3 y 40 caracteres y no se repite.
- Formato: fecha 2026-03-02 y hora 09:30, siempre hora local.

## Requisitos

### RF-01 Alta de recurso
Administración da de alta un recurso con nombre y tipo (sala o equipo).
Ejemplo 1: nombre «Sala A», tipo sala → recurso creado
Ejemplo 2: nombre «Sala A» otra vez → error «nombre de recurso repetido»
Ejemplo 3: nombre «Ab» → error «nombre no válido»
Ejemplo 4: nombre «Mesa 1», tipo «mesa» → error «tipo no válido»

### RF-02 Reservar
Una persona reserva un recurso en una fecha y una franja libre.
Ejemplo 1: Ana, Sala A, 2026-03-02, 09:00-10:30 → reserva creada
Ejemplo 2: Ana, Sala A, 2026-03-02, 07:30-09:00 → error «fuera de horario»
Ejemplo 3: Ana, Sala A, 09:00-13:30 (4 h 30 min) → error «duración no permitida»
Ejemplo 4: Ana ya tiene 3 reservas activas ese día y pide otra → error «máximo de reservas del día»
Ejemplo 5: Ana, Sala A, 2026-03-02, 09:15-10:00 → error «franja no válida»
Ejemplo 6: Ana, Sala A, fecha 2026-13-40 → error «fecha no válida»
Ejemplo 7: Ana, «Sala Z», que no existe → error «recurso no existe»
Ejemplo 8: Ana, Sala A, fecha enviada como lista ["2026-03-02"] → error «fecha no válida»

### RF-03 Sin solapes
Dos reservas activas del mismo recurso no pueden compartir tiempo.
Ejemplo 1: Sala A reservada 09:00-10:00, pedir 09:30-10:30 → error «franja ocupada»
Ejemplo 2: Sala A reservada 09:00-10:00, pedir 10:00-11:00 → reserva creada
Ejemplo 3: Sala A reservada 09:00-10:00, pedir 09:30-10:30 en Sala B → reserva creada
Ejemplo 4: la reserva de 09:00-10:00 está cancelada, pedir 09:00-10:00 → reserva creada

### RF-04 Cancelar
La persona que reservó cancela su reserva hasta 60 minutos antes.
Ejemplo 1: reserva de Ana a las 10:00, cancela a las 08:30 → reserva cancelada
Ejemplo 2: reserva de Ana a las 10:00, cancela a las 09:00 → reserva cancelada
Ejemplo 3: reserva de Ana a las 10:00, cancela a las 09:30 → error «demasiado tarde para cancelar»
Ejemplo 4: Luis intenta cancelar la reserva de Ana → error «solo quien reservó puede cancelar»
Ejemplo 5: cancelar la reserva r-99, que no existe → error «reserva no encontrada»
Ejemplo 6: cancelar dos veces la misma reserva → error «reserva no encontrada»

### RF-05 Consultar el día
Se listan las reservas activas de un recurso en una fecha, por hora de inicio.
Ejemplo 1: Sala A el 2026-03-02 con reservas a las 11:00 y a las 09:00 → lista con la de las 09:00 primero
Ejemplo 2: Sala A sin reservas ese día → lista vacía
Ejemplo 3: consultar «Sala Z», que no existe → error «recurso no existe»

### RF-06 No reservar en el pasado
Una reserva no puede empezar antes de ahora. Empezar justo ahora vale.
Ejemplo 1: son las 10:00 del 2026-03-02, Ana pide Sala A 10:00-11:00 ese día → reserva creada
Ejemplo 2: son las 10:00 del 2026-03-02, Ana pide Sala A 09:30-10:30 ese día → error «reserva en el pasado»
Ejemplo 3: son las 10:00 del 2026-03-02, Ana pide Sala A el 2026-03-03 a las 08:00-09:00 → reserva creada
Ejemplo 4: son las 10:00 del 2026-03-02, Ana pide Sala A el 2026-03-01 a las 12:00-13:00 → error «reserva en el pasado»

## Preguntas abiertas
- ¿Qué pasa con las reservas futuras si se da de baja un recurso? De momento no hay baja.
- ¿Los datos deben sobrevivir a un reinicio? Se revisa al llegar al despliegue.
- ¿Cuántos caracteres puede tener el nombre de una persona? De momento no hay límite; se decide antes del despliegue.
- ¿«Sala A» y «sala a» son el mismo recurso? De momento no; se decide si hay más de una persona dando de alta.
