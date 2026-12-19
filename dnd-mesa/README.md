# ⚔ Mesa D&D

Mesa virtual de rol con reglas de **D&D 5e (SRD 5.1)** para PC, Android e iOS. Se juega solo o con amigos por **WiFi/LAN**. Tres IA opcionales (Dungeon Master, creador de mundos, vida de NPC); **sin IA también funciona completo**.

## Cómo usarlo

**Con amigos (LAN)** — en la computadora del anfitrión (Node 18+, sin instalar dependencias):
```bash
cd dnd-mesa && node server.js
```
Imprime direcciones tipo `http://192.168.1.20:3000`. Todos abren esa dirección en el navegador (PC, Android o iPhone), crean personaje; el anfitrión pulsa **Crear mesa** y los demás escriben el **código de 4 letras**.

**Solo** — abre `public/index.html` servido por cualquier servidor estático (o la versión de GitHub Pages: `/dnd-mesa/public/`). Modo solo no necesita servidor.

**Como app**: iPhone/iPad → Safari → Compartir → *Añadir a pantalla de inicio*. Android → ⋮ → *Instalar app*. Más opciones iOS en `docs/ios-guia.md`.

## Qué incluye
- **Creador de personajes estilo anime en pixel art** (todo generado por código, sin imágenes externas) con vista previa en vivo, zoom al rostro, plantillas y aleatorio por pestaña. Siete categorías:
  - **Cuerpo**: sexo/complexión, musculatura, busto, caderas, cintura, hombros, altura, peso, edad y color de piel.
  - **Rostro**: forma de cara, expresión, nariz, 12 bocas (sonrisa, colmillo, gatuna…), labios, rubor, pecas, lunares, orejas y pendientes.
  - **Ojos**: 11 formas (kawaii, tsurime, tareme, estrellados, felices…), iris con degradado y doble brillo, heterocromía, pupila (redonda/rendija), pestañas, pliegue, sombra de ojos, cejas y su color.
  - **Cabello**: 25 peinados, 8 flequillos, brillo "anillo de ángel", tinte (degradado, puntas, mechas), mechón rebelde, barbas, lazos/diademas/flores/tiaras.
  - **Rasgos**: pintura facial, cicatrices, tatuajes, gafas/monóculo/parche/antifaz, orejas de bestia, cuernos, colas.
  - **Ropa**: 9 atuendos, estampados, 3 colores, mangas, piernas, calzado y guantes. **Accesorios**: sombreros, cinturones, collares, brazales, bufanda, capa, casco.
  - Armaduras SRD (acolchada → placas), escudo y 16 armas se ven en el personaje.
- **Fichas del tablero**: los jugadores son muñecos chibi con el pelo, piel y ropa de su personaje y tamaño según su altura; cada uno de los 14 monstruos tiene su propio sprite reconocible (rata, kobold, goblin, esqueleto, zombi, lobo, gnoll, orco, araña, osgo, oso, ogro, osolechuza…) con tamaño proporcional.
- Creador de reglas: 9 razas, 12 clases, compra de puntos (27) o **modo libre**, habilidades, trasfondo, conjuros.
- **Tu aspecto cambia el trato de los NPC**: cada NPC tiene su propio rostro y gustos (musculatura, figura, elegancia, rudeza, aspecto exótico, juventud/madurez). Se calcula su actitud (hostil → encantado), que modifica tus pruebas de Persuasión/Engaño/Actuación, y se pasa a la IA de NPC para que el trato cambie en la conversación. La Intimidación depende de tu porte, cicatrices y armadura. El creador te muestra en vivo cómo te ven distintos tipos de NPC.
- **Cuerpo que importa**: altura, peso y edad determinan ancho de hombros, alcance, carga y modificadores. El mapa tiene obstáculos físicos (pasos estrechos, techos bajos, salientes, puertas pesadas, agua) y cada personaje los resuelve distinto: una gnoma de 100 cm cruza un hueco de 36 cm sin tirada; un guerrero de 180 cm necesita Acrobacias. Pasa el cursor sobre un obstáculo para ver tu requisito.
- Mesa con mapa en cuadrícula, iniciativa, ataques, conjuros, salvaciones de muerte, furia, ataque furtivo, curación, descansos, dados y diario compartido.
- 14 monstruos del SRD, generador de mundos con lugares, facciones y NPC.
- Guardado automático (solo/anfitrión), exportar/importar partida.

## Biblia del mundo (📖)
Cada mundo trae una "biblia" en capas: origen y panteón, **verdad oculta** (lo que creen los mortales / lo que es cierto / quién lo sabe), tema central, arco de campaña por etapas, continentes con identidad, pueblos con claves de rasgos (B/N/M, Sr/Nr, Ag/P…), sitios especiales con reglas de **qué PUEDE y qué NO PUEDE** hacer, economía, rangos de gremio y un antagonista (motivo, qué sabe, qué oculta). La generan la IA o el modo automático.
- Es **solo narrativa**: no modifica las reglas base de D&D 5e; los efectos especiales equivalen a conjuros/objetos del SRD y la IA lo recibe como regla estricta.
- Los **secretos** (verdad oculta, antagonista, entidad sellada, notas del DM, secretos de NPC) solo los ve el anfitrión: no se envían a los jugadores por LAN.
- **Tu propia biblia**: pega o sube un `.txt`/`.md` (convierte tu PDF a texto antes). El DM lo tiene siempre presente; con una IA de mundos activada puede estructurarlo en secciones conservando tus nombres y datos.

## Las IA (roles independientes)
Ajustes → ⚙ IA. Cada rol (**DM**, **creador de mundos**, **NPC**) elige su proveedor: Claude, OpenAI/compatible, Gemini, Ollama o LM Studio (locales y gratis), o *Sin IA*.
- **Regla de diseño:** los dados, el daño y las reglas los resuelve siempre el código; la IA solo narra, inventa mundo y da voz a los NPC. Así no hace trampa ni se inventa resultados.
- El DM pide pruebas y encuentros con directivas (`[[PRUEBA ...]]`, `[[ENCUENTRO ...]]`, `[[LUGAR ...]]`) que el motor ejecuta.
- La IA corre en el dispositivo del **anfitrión**; las claves se guardan solo en su `localStorage`.
- Si una IA falla, el juego cae automáticamente al modo sin IA.

## Arquitectura
```
server.js          servidor LAN sin dependencias: estático + WebSocket (salas, retransmisión)
public/js/game.js  motor de partida (autoridad en el anfitrión)
public/js/rules.js dados, personaje, cuerpo y obstáculos
public/js/anime.js  personaje anime pixel art (cuerpo, ropa, armadura, armas); sprite.js lo reexporta
public/js/face.js   rostro: ojos, cejas, boca, marcas · hair.js: peinados y sombreado de mechones
public/js/tokens.js fichas chibi y monstruos del tablero · gfx.js: máscaras, sombreado, contorno
public/js/looks.js opciones de apariencia + reacción social de los NPC
public/js/data.js  datos SRD (razas, clases, armas, conjuros, monstruos)
public/js/ai.js    proveedores de IA + generadores/DM/NPC automáticos
public/js/net.js   red LAN y modo local
public/js/app.js   interfaz
```

## Licencia del contenido
Usa únicamente contenido del SRD 5.1 de Wizards of the Coast (CC-BY-4.0). No incluye contenido propietario fuera del SRD.

## Pendiente / ideas
- Referencia «Lands of the Adventure» (PDF aún no recibido): servirá de plantilla para variantes de mundo/campaña.
- Subida de nivel, más conjuros y monstruos, niebla de guerra, música/ambiente, empaquetado Capacitor para iOS/Android.

## Mundo abierto y aldeanos únicos

- **La aventura empieza al aire libre** (bosque/camino), no en una mazmorra: colinas, flores, rocas, arroyos y estanques con puentes, caminos sinuosos, claros con fogata, carteles que indican la aldea más cercana.
- **Aldeas y ciudades**: calle principal, plaza con pozo y puestos, casas con tejados de colores y rótulos (Posada, Herrería, Santuario…), campos de cultivo con vallas.
- **Hora y clima** aleatorios (amanecer…noche; lluvia, niebla, nubes) con tinte visual y descripción narrada de la escena.
- **Aldeanos generados por el diseñador de personajes**: 7–13 por aldea/ciudad, con oficio, personalidad, rumores y secretos. Un motor de aspecto único elige entre muchas combinaciones (56 peinados, 23 formas de ojos, 26 bocas, tamaño/inclinación/separación de ojos, colores naturales…) la que más se diferencia de todas las ya usadas, así que ninguno se parece a otro. Pasean por el mapa y se les puede tocar para hablar.

- **Inteligencia y aprendizaje**: cada NPC tiene un `iq`. Con 85+ detecta el peligro sin caer en él (se refugia antes y avisa); con 35-84 aprende de lo que le pasa y no repite el error; por debajo de 35 olvida la lección y puede volver a caer. Sus miedos y rasgos evolucionan con lo vivido (un susto sube su nerviosismo; una victoria, su valentía).
- **Edad, dolor y manías**: ancianos y niños se comportan distinto (siestas, olvidos, preguntas), el dolor sube con la lluvia y cada NPC tiene 3 manías. Hay mercado el miércoles y fiesta el sábado.
- Conclusiones de la "semana en la vida de un NPC" en `docs/npc-semana.md`.
- **Emociones** (`js/emo.js`): 20 emociones con causa (evaluación de eventos), intensidad, decaimiento y mezcla; estrés acumulado, estallidos con catarsis, regulación según temperamento, contagio entre vecinos. La emoción cambia qué hacen (refugiarse, socializar, aislarse), cómo ven al jugador (atribución hostil) y cómo hablan; la pestaña NPC muestra su estado y *por qué*. Ver `docs/npc-emociones.md`.
