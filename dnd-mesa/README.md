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
- Creador de personajes: 9 razas, 12 clases, compra de puntos (27), habilidades, trasfondo, conjuros.
- **Cuerpo que importa**: altura, peso y edad determinan ancho de hombros, alcance, carga y modificadores. El mapa tiene obstáculos físicos (pasos estrechos, techos bajos, salientes, puertas pesadas, agua) y cada personaje los resuelve distinto: una gnoma de 100 cm cruza un hueco de 36 cm sin tirada; un guerrero de 180 cm necesita Acrobacias. Pasa el cursor sobre un obstáculo para ver tu requisito.
- Mesa con mapa en cuadrícula, iniciativa, ataques, conjuros, salvaciones de muerte, furia, ataque furtivo, curación, descansos, dados y diario compartido.
- 14 monstruos del SRD, generador de mundos con lugares, facciones y NPC.
- Guardado automático (solo/anfitrión), exportar/importar partida.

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
