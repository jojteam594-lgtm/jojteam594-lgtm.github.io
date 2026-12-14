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
- **Creador visual con vista previa en vivo** (pixel art generado por código, sin imágenes externas): cuerpo femenino / masculino / andrógino, musculatura, busto, altura, peso y edad (el sprite crece y engorda/adelgaza), 4 formas de cara, 6 tipos de ojos + color, 6 de cejas, 4 de nariz, 6 de boca + maquillaje, 11 peinados con color, barbas, orejas, cuernos, cola, cicatrices, tatuajes, 14 tonos de piel (incluye fantásticos), ropa (túnica, túnica larga, vestido, chaleco), colores, capa y casco. Armadura, arma y escudo elegidos se dibujan en el personaje. La edad avanzada canosa el cabello y marca arrugas.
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
public/js/sprite.js dibujo pixel art por capas (cuerpo, rostro, cabello, ropa, armadura, armas)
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
