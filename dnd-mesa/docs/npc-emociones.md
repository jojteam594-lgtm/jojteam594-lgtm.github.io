# Emociones y "qué hace humano a un NPC"

Investigación hecha con 4 subagentes (teorías de la emoción, efecto en las decisiones, implementaciones en videojuegos, ingredientes de humanidad). Implementado en `js/emo.js` y `js/brain.js`. Las cifras son de diseño, no datos empíricos.

## Qué determina cada emoción (evaluación, modelo OCC simplificado)
Un evento se valora respecto a metas (¿me ayuda o me daña?), agente (¿quién lo causó, con intención?), normas (¿se rompió una?), control (¿puedo afrontarlo?) y expectativa:
- logro → alegría · meta bloqueada por otro con intención → enojo (sin intención → irritación) · pérdida sin control → tristeza · amenaza probable → miedo
- esperado y no ocurre → decepción · amenaza que no se cumple → alivio · norma propia rota → culpa (+ vergüenza si hay testigos) · logro que cumple una norma → orgullo
- beneficio intencional → gratitud · acto admirable → admiración · contaminación → asco · novedad → sorpresa · necesidad social/novedad insatisfecha → soledad/aburrimiento

20 emociones, cada una con valencia/activación/dominancia (PAD), vida media propia (sorpresa minutos, miedo decenas de minutos, enojo horas, tristeza y soledad casi un día) y tres grados de intensidad con nombre (molesto → enfadado → furioso).

## Cómo cambian lo que hace y dice
- **Tendencias de acción (Frijda)**: miedo → refugiarse, no pasear; tristeza/vergüenza → aislarse; alegría → socializar y festejar; soledad → buscar compañía; aburrimiento → vagar.
- **Temperamento**: los rasgos Big Five amplifican o apagan cada emoción (neuroticismo → más miedo/tristeza; amabilidad → menos enojo, más gratitud…).
- **Cuerpo**: cansancio, hambre, dolor, poco ánimo y estrés aumentan la reactividad negativa y bajan el autocontrol.
- **Estrés y ruptura (RimWorld / DF / CK3)**: el estrés se acumula y, con emoción intensa y poco autocontrol, hay estallido (gritar, llorar, pánico, huir…); después hay catarsis, y puede venir vergüenza. Los testigos se sorprenden y se contagian.
- **Regulación (Gross)**: según el temperamento, reevalúan (se calman), suprimen (lo ocultan, pero sube el estrés) o se distraen.
- **Percepción**: con enojo o miedo interpretan los gestos ambiguos como provocación (atribución hostil), y la emoción suma o resta a la disposición hacia el jugador.
- **Habla**: la emoción dominante decide la apertura, y con enojo/tristeza/miedo intensos responde más corto y seco. A una IA se le pasa el estado emocional como contexto.
- **Contagio**: charlar contagia parte del ánimo; charlar con un rival irrita; la charla agradable quita la soledad.

## Qué hace que algo se sienta humano (y qué falta)
Ingredientes ya presentes: necesidades corporales, rutinas por hora, memoria que decae, relaciones asimétricas, manías, reacciones desproporcionadas poco frecuentes, edad, inteligencia/aprendizaje, emociones con causa. Pendientes: motivaciones múltiples en conflicto (valores ≠ conducta), memoria que se distorsiona al recordar, creencias propias falsas (teoría de la mente), sesgos y autoengaño, narrativa personal con "herida", humor propio, metas propias que avanzan sin el jugador, etapa vital.
Lo que nunca se podrá programar es la improbabilidad real: se disimula con ruido controlado, biografías con huecos, contradicciones y eventos con causa retroactiva, y delegando la voz libre en una IA mientras las reglas siguen mandando sobre el estado.

## Fuentes principales
Ortony (OCC) https://users.cs.northwestern.edu/~ortony/Andrew_Ortony_files/2013%20-%20OCC%20and%20constructionism.pdf · Revisión de modelos para NPC https://arxiv.org/pdf/2307.10031 · Mehrabian 1996 https://www.cs.uky.edu/~sgware/reading/papers/mehrabian1996analysis.pdf · Lerner & Keltner https://pubmed.ncbi.nlm.nih.gov/11474720/ · Gross https://pubmed.ncbi.nlm.nih.gov/12212647/ · Dwarf Fortress https://dwarffortresswiki.org/Stress · RimWorld https://www.rimworldwiki.com/wiki/Mood · Versu https://www.cs.uky.edu/~sgware/reading/papers/evans2014versu.pdf · Comme il Faut https://cs.uky.edu/~sgware/reading/papers/mccoy2014cif.pdf
