
## Cerebro de los NPC (sin IA)

Cada vecino tiene un "cerebro" numérico (`js/brain.js`) que funciona incluso sin ninguna IA conectada:

- **Carácter en números**: 5 rasgos (apertura, responsabilidad, extroversión, amabilidad, nerviosismo) y valores (codicia, devoción, valentía, afición al chisme), derivados de su personalidad y oficio, más una vida privada (preocupación, afición, sueño, rencor, tic).
- **Necesidades y ánimo**: energía, hambre y sociabilidad cambian con el tiempo y modifican lo que hacen y cómo hablan.
- **Reloj y horarios**: el tiempo avanza (hora y clima cambian el tinte del mapa). Duermen en su casa (entran por la puerta), trabajan en su sitio (herrería, posada, santuario, puesto, campo, patrulla), comen, pasean, se juntan a charlar y se resguardan de la lluvia.
- **Percepción**: al acercarte te "leen" con números (tu atractivo según tu aspecto, tu amenaza por armadura/arma/musculatura, su valentía y nervios) y reaccionan: saludan, se apartan, se asustan o sienten curiosidad, con burbujas de texto sobre el token.
- **Memoria, reputación y chisme**: recuerdan lo que haces (ayudar, pelear, amenazar, ser amable o grosero) y se lo cuentan entre ellos, así que la reputación se extiende por el pueblo.
- **Habla**: sin IA se compone según estado, afinidad, tema, hora, clima y rasgos, con tangentes y distracciones. Con IA, el modelo recibe el estado numérico como contexto para improvisar con coherencia.
