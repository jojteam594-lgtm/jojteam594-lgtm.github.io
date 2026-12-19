# Paquete de instrucciones para generar arte con Gemini

Objetivo: hojas de retrato (6 expresiones) para NPC con cara, que el juego corta y recolorea solo.

## Reglas de oro (para que el juego pueda usar las imágenes)
1. **Un personaje por imagen**, 6 expresiones en una sola fila, mismo encuadre, misma pose, mismo tamaño.
2. **Columnas de igual ancho**, sin que los personajes se toquen ni se solapen.
3. Orden fijo: neutral, feliz, triste, enojado, sorprendido, avergonzado.
4. Fondo **verde plano #00FF00** (si el personaje lleva verde, usa magenta #FF00FF). Sin sombra de suelo, sin texto, sin marcas de agua.
5. Para poder recolorear: pelo de **un solo tono base** (sin mechas de otro color), ropa con **máximo 2 colores principales + 1 de detalle**, cuero/correas en marrón neutro.
6. Genera TODO en la misma conversación de Gemini y arranca con el bloque de estilo, para que el estilo no cambie entre personajes.
7. Nada de personajes ni marcas con derechos de autor. Personajes originales de fantasía medieval.

## Bloque de estilo (pégalo SIEMPRE al principio; adjunta tu imagen de referencia)
```
Use the attached image ONLY as a style reference (pixel art anime, proportions, level of detail, colored outlines, soft shading, cool violet-tinted shadows). Do not copy the character.
Detailed pixel art, anime visual-novel dialogue sprite. Visible clean pixels, limited palette, 3-4 tones per material, outline in a darker shade of each color (never pure black), light from the top-left, fabric folds and soft highlights. Original medieval-fantasy character.
```

## Plantilla de hoja de retratos (una por personaje)
```
[STYLE BLOCK]
Character sheet of ONE character as visual-novel dialogue portraits: bust from head to the waist, front view, 6 versions side by side in a single row, equal spacing, no overlap, identical pose, framing and size. Only the face changes, in this order: neutral, happy, sad, angry, surprised, embarrassed (blush, sweat drop).
Character: [DESCRIPCIÓN]
Hair: single flat base color with light and shadow tones, no other colored streaks. Clothes: max 2 main colors plus 1 accent color.
Background: flat solid green #00FF00, nothing else, no text.
```

## Los 12 personajes ([DESCRIPCIÓN] para cada hoja)
1. **Niña** 8-10 años, aldeana: vestido sencillo de lino con delantal, trenzas, ojos grandes, mejillas pecosas.
2. **Niño** 8-10 años, aldeano: camisa remangada y chaleco, pelo desordenado, rodillas raspadas, sonrisa traviesa.
3. **Joven mujer** 18-25, aventurera ágil (ya la tienes: chaqueta granate, top blanco).
4. **Joven hombre** 18-25, aprendiz o granjero: camisa de lino, tirantes de cuero, pelo corto despeinado, expresión amable.
5. **Mujer adulta** 35-45, posadera: blusa con delantal, pelo recogido en moño, brazos fuertes, sonrisa cansada pero cálida.
6. **Hombre adulto** 35-45, herrero: muy musculoso, barba corta, delantal de cuero, hollín en las mejillas, cejas gruesas.
7. **Mujer veterana** 45-55, guerrera retirada: cicatriz en una mejilla, pelo gris recogido, chaleco de cuero, mirada dura.
8. **Hombre adulto** 30-40, guardia: gambesón acolchado y hombreras de cuero, casco abierto bajo el brazo (cara visible), bigote.
9. **Anciana** 70+, curandera: chal de lana, pelo blanco en moño, arrugas, gafas pequeñas, sonrisa serena.
10. **Anciano** 70+, ermitaño sabio: barba blanca larga, túnica sencilla con capucha caída, ojos cansados y amables.
11. **Sacerdotisa o sacerdote** 30-45: túnica clara con bordado dorado, símbolo sagrado colgando del cuello, expresión serena.
12. **Bardo o mago extravagante** 20-30: ropa colorida, sombrero ladeado con pluma, gesto expresivo, laúd o libro asomando.

## Extras opcionales por personaje (misma conversación)
- **Token del tablero:** `Same character as the attached image, tiny board-game token: chibi, 2.5 heads tall, very simple shapes, readable silhouette, same colors, dark outline, flat solid green #00FF00 background.`
- **Cuerpo completo:** `Same character, full body, front view, relaxed natural pose, weight on one leg, flat solid green #00FF00 background.`

## Cómo me los pasas
Sube las imágenes al chat en orden y dime qué número es cada una (1 a 12). Yo corto las 6 expresiones, quito el fondo, las registro por sexo, edad y rol, y hago recoloreados automáticos de pelo y ropa.
