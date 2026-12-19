# Una semana en la vida de un NPC — conclusiones de diseño

Siete NPC distintos "vivieron" una semana (anciano de 78, aventurero de 24, aventurera de 15, veterana de 52, aventurera de 40 con hijo, posadero de 45, niño de 8). Lo común que salió y cómo se refleja en `js/brain.js`:

| Hallazgo | Implementación |
|---|---|
| Agenda por franjas que un evento interrumpe | horario por oficio + calendario semanal (mercado el miércoles, fiesta el sábado), lluvia, combate |
| Necesidades que compiten (hambre, sueño, soledad, dolor) | `need.hunger/energy/social/pain`; dolor sube con lluvia y edad |
| La edad cambia todo | edad real (ajustada por longevidad de raza): ancianos madrugan, hacen siesta y olvidan hilos; niños se aburren pronto, tienen hambre antes y hablan con preguntas |
| Confianza por jugador con umbrales de secretos | `aff` + `fam` + rasgos → desconfía / insinúa / revela |
| Memoria con decaimiento (lo grave pesa más) | afinidad decae hacia 0 salvo recuerdos fuertes; los chismes se propagan entre vecinos |
| Reacción al aspecto del jugador | atractivo y amenaza (armadura, arma, músculo) × valentía/nervios |
| Comportamientos improbables | manías por NPC (habla sola, tararea, llora a escondidas, revisa el cerrojo…) y tangentes al hablar |
| Relaciones entre NPC | `rel[npc]`: con quién charlan, a quién evitan |
| **Inteligencia y aprendizaje** | `iq` 5-100: ≥85 prevé el peligro y no cae; 35-84 aprende tras un golpe y casi no olvida; <35 olvida y repite el error. Aprenden zonas peligrosas y se avisan entre sí |

Pendiente (ideas aún no implementadas): deuda/dinero y trueque, mentiras con detección, duelo y disparadores ambientales, hijos/familia, enfermedad y muerte, metas con progreso.
