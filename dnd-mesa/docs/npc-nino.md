# Niño de 8 años (hijo del molinero) — una semana desde dentro

Estado interno que lo mueve: **aburrimiento** (sube rápido), **curiosidad** (sube con lo nuevo), **miedo a los adultos/ regañina**, **hambre** (muy frecuente), **lealtad al grupo de amigos**, **ganas de ser mayor**.

| Día | Mañana | Mediodía | Tarde | Noche |
|---|---|---|---|---|
| Lun | Obligado a ayudar en el molino; se escapa al arroyo a mirar renacuajos | Roba un panecillo de la panadería (hambre) | Juega a "aventureros" con 3 amigos con palos; discuten quién es el paladín | Cena; miedo a la oscuridad, pide vela |
| Mar | Escuela del santuario (aburrido, dibuja en la mesa) | Pelea con otro niño por una piedra "mágica" | Castigado: apila leña | Escucha a escondidas a los mayores en la posada |
| Mié | Lluvia: se queda en el desván inventando historias | Se pone a contar a su hermanita un cuento con monstruos que se inventa | Sale a los charcos pese a la prohibición | Resfriado leve |
| Jue | Llegan forasteros armados: los sigue a distancia, escondido | Les toca la espada cuando nadie mira / les hace preguntas atropelladas | Les cuenta un "secreto" (mitad verdad, mitad invento) por una moneda | Sueña con ser aventurero |
| Vie | Intenta imitar a los forasteros; se mete en el bosque más de lo permitido | Se pierde/asusta; ayuda inesperada de alguien | Regañina fuerte; llanto | Se reconcilia con su madre |
| Sáb | Día de mercado: caos, golosinas, juegos | Juega al escondite entre puestos; ve algo que no debía (un robo) | Duda si contarlo (miedo a ser culpado) | Fiesta en la plaza, se duerme en brazos |
| Dom | Santuario obligatorio; se aburre | Siesta | Visita a su abuelo (cuentos) | Piensa en lo que vio |

## Lo no predecible
- Cambia de tema a mitad de frase; pregunta "¿por qué?" cuatro veces seguidas.
- Exagera: el lobo "del tamaño de una vaca".
- Cree cualquier cosa que le diga un adulto simpático y desconfía de los que le asustan (por la cara, no por los hechos).
- Miente mal y se delata solo ("no he cogido nada" + migas en la cara).
- Repite lo que oyó a los mayores sin entenderlo (**fuente involuntaria de rumores/secretos**).
- Se hace amigo instantáneo por algo trivial (comparten un caramelo) y rompe la amistad por una tontería.
- Hace promesas solemnes ("juro por mi vida") y las olvida al día siguiente.
- Se queda mirando fijamente a quien tiene algo llamativo (cicatriz, cuernos, armadura).

## Qué cuenta a forasteros
Según confianza: nada si se asusta; todo si le caes bien, incluido lo que no debería ("mi tío esconde cosas debajo de la cama"). Información mezclada: ~60% cierta.

## Mecánicas para programar
1. `edad` → modifica `vocabulario`, `atención` (duración de actividad antes de cambiar), `miedo_base`.
2. `aburrimiento` (0-100): sube ~1/min en tareas obligatorias; al pasar de 70 provoca "escapada" (cambia a actividad de juego).
3. `atención_span` por edad: niños cambian de actividad cada 10-20 min de juego; ancianos cada 60+.
4. `supervisión` (cuántos adultos cerca): reduce travesuras; sin supervisión sube la probabilidad de actividad prohibida.
5. `regla_prohibida` por NPC (bosque, arroyo, posada de noche): romperla genera evento con consecuencias.
6. `credulidad` y `empatía_por_apariencia`: los niños juzgan por lo llamativo/amistoso (colores, sonrisa, mascota) más que por equipo.
7. **Rumor involuntario**: los niños que oyen conversaciones lo propagan con distorsión (memoria con `fidelidad` 0.6).
8. `hambre` mucho más frecuente (umbral 40) → roba/pide comida.
9. `grupo_juego`: pandillas de niños con jerarquía; el jugador puede ganarse a la pandilla (regalo, juego) → afinidad colectiva.
10. `testigo_de_crimen`: ve cosas; tiene que decidir contar/callar según miedo y lealtad.
11. `eventos de infancia`: resfriado, castigo, cumpleaños, lluvia → alteran la agenda del día.
12. Diálogo: frases cortas, preguntas encadenadas, exageraciones; el DM/IA debe cambiar "registro" por edad.
