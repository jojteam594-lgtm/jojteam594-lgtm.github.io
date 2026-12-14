// Capa de IA: tres roles (dm, world, npc), cada uno con su propio proveedor o desactivado.
// Reglas y dados SIEMPRE los resuelve el código; la IA solo narra, inventa mundo y da voz a los NPCs.
import { rnd, pick, uid } from './rules.js';
import { MONSTERS } from './data.js';
import { offlineBible, normalizeBible, BIBLE_JSON_SHAPE, bibleToText } from './bible.js';

export const PROVIDERS = {
  off: { label: 'Sin IA (modo automático)', needsKey: false },
  anthropic: { label: 'Claude (Anthropic)', needsKey: true, base: 'https://api.anthropic.com', model: 'claude-sonnet-5-5' },
  openai: { label: 'OpenAI / compatible', needsKey: true, base: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  gemini: { label: 'Google Gemini', needsKey: true, base: 'https://generativelanguage.googleapis.com', model: 'gemini-2.0-flash' },
  ollama: { label: 'Ollama (local, gratis)', needsKey: false, base: 'http://localhost:11434/v1', model: 'llama3.1' },
  lmstudio: { label: 'LM Studio (local, gratis)', needsKey: false, base: 'http://localhost:1234/v1', model: 'local-model' },
  custom: { label: 'Otro (API compatible con OpenAI)', needsKey: false, base: '', model: '' } };
export const ROLES = { dm: 'Dungeon Master', world: 'Creador de mundos', npc: 'Vida de los NPC' };

const KEY = 'dndmesa.ai.v1';
export function loadConfig() {
  try { return JSON.parse(localStorage.getItem(KEY)) || defaults(); } catch { return defaults(); }
}
export function saveConfig(c) { localStorage.setItem(KEY, JSON.stringify(c)); }
function defaults() { const r = () => ({ provider: 'off', base: '', model: '', key: '' }); return { dm: r(), world: r(), npc: r() }; }
export const roleOn = (cfg, role) => cfg[role] && cfg[role].provider !== 'off';

export async function callLLM(cfg, role, system, messages, { maxTokens = 700, temperature = 0.9, json = false } = {}) {
  const r = cfg[role]; if (!r || r.provider === 'off') throw new Error('IA desactivada');
  const P = PROVIDERS[r.provider]; const base = (r.base || P.base).replace(/\/$/, ''); const model = r.model || P.model;
  const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 60000);
  try {
    if (r.provider === 'anthropic') {
      const res = await fetch(base + '/v1/messages', { method: 'POST', signal: ctl.signal,
        headers: { 'content-type': 'application/json', 'x-api-key': r.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
        body: JSON.stringify({ model, max_tokens: maxTokens, temperature, system, messages }) });
      const j = await res.json(); if (!res.ok) throw new Error(j.error?.message || res.status);
      return (j.content || []).map(c => c.text || '').join('').trim();
    }
    if (r.provider === 'gemini') {
      const res = await fetch(`${base}/v1beta/models/${model}:generateContent?key=${encodeURIComponent(r.key)}`, { method: 'POST', signal: ctl.signal,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] },
          contents: messages.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
          generationConfig: { maxOutputTokens: maxTokens, temperature, ...(json ? { responseMimeType: 'application/json' } : {}) } }) });
      const j = await res.json(); if (!res.ok) throw new Error(j.error?.message || res.status);
      return (j.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').trim();
    }
    // OpenAI-compatible (openai, ollama, lmstudio, custom, openrouter, groq…)
    const headers = { 'content-type': 'application/json' }; if (r.key) headers.authorization = 'Bearer ' + r.key;
    const res = await fetch(base + '/chat/completions', { method: 'POST', signal: ctl.signal, headers,
      body: JSON.stringify({ model, max_tokens: maxTokens, temperature, messages: [{ role: 'system', content: system }, ...messages] }) });
    const j = await res.json(); if (!res.ok) throw new Error(j.error?.message || res.status);
    return (j.choices?.[0]?.message?.content || '').trim();
  } finally { clearTimeout(to); }
}

export function extractJSON(text) {
  const t = text.replace(/```json|```/g, ''); const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a < 0 || b < a) throw new Error('Sin JSON');
  return JSON.parse(t.slice(a, b + 1));
}

/* ---------- Directivas del DM: [[PRUEBA nombre|habilidad|CD|motivo]] [[ENCUENTRO id x n]] [[LUGAR id]] ---------- */
export function parseDirectives(text) {
  const out = { checks: [], spawns: [], goto: null };
  const clean = text.replace(/\[\[\s*([A-ZÁÉÍÓÚ]+)\s+([^\]]*)\]\]/gi, (_, k, rest) => {
    k = k.toUpperCase();
    if (k === 'PRUEBA') { const [who, skill, dc, why] = rest.split('|').map(s => s.trim()); out.checks.push({ who, skill, dc: +dc || 12, why: why || '' }); }
    else if (k === 'ENCUENTRO') { const m = rest.match(/([\w-]+)\s*(?:x\s*(\d+))?/i); if (m) out.spawns.push({ id: m[1].toLowerCase(), n: Math.min(+m[2] || 1, 6) }); }
    else if (k === 'LUGAR') out.goto = rest.trim();
    return '';
  }).replace(/\n{3,}/g, '\n\n').trim();
  return { text: clean, ...out };
}

const rulesBlock = `REGLAS DE TU TRABAJO:
- Eres el Dungeon Master de una partida de D&D 5e (reglas SRD). Narra en español, en segunda persona o tercera persona, con tono épico pero breve (máx. 120 palabras).
- NUNCA inventes resultados de dados ni daño: el sistema los resuelve. Cuando un jugador intente algo incierto, pide una prueba con: [[PRUEBA NombreJugador|habilidad|CD|motivo]] (habilidad en inglés: acrobatics, athletics, perception, stealth, investigation, persuasion, intimidation, deception, insight, arcana, history, nature, religion, survival, medicine, sleight, animal, performance).
- Para iniciar combate con monstruos del SRD usa: [[ENCUENTRO id x cantidad]] con ids: ${Object.keys(MONSTERS).join(', ')}.
- Para mover al grupo a un lugar conocido: [[LUGAR id_del_lugar]].
- Tienes en cuenta el cuerpo de cada personaje (altura, complexión, edad, carga) cuando describes pasos estrechos, techos bajos, salientes y puertas.
- Los NPC hablan con su propia voz; no hables por los jugadores ni decidas sus acciones.`;

export function dmSystem(state, players) {
  const w = state.world, loc = w?.locations.find(l => l.id === state.scene.locId);
  const party = players.map(p => `- ${p.name}: ${p.race} ${p.cls}, PG ${p.hp}/${p.maxHp}, ${p.body}`).join('\n');
  const npcs = (state.scene.npcsHere || []).map(n => `${n.name} (${n.role}, ${n.personality})`).join('; ');
  const mons = state.scene.tokens.filter(t => t.kind === 'monster' && !t.dead).map(t => `${t.name} PG ${t.hp}/${t.maxHp}`).join(', ');
  return `${rulesBlock}\n\nMUNDO: ${w ? `${w.name} — ${w.summary} Tono: ${w.tone}.` : 'sin definir'}\nLUGAR ACTUAL: ${loc ? `${loc.name} (${loc.type}) — ${loc.desc}` : 'desconocido'}\nLUGARES CONOCIDOS: ${(w?.locations || []).map(l => `${l.id}=${l.name}`).join(', ')}\nNPC PRESENTES: ${npcs || 'ninguno'}\nENEMIGOS EN ESCENA: ${mons || 'ninguno'}${state.combat.active ? ' (EN COMBATE)' : ''}\nGANCHO: ${w?.hook || ''}\nBIBLIA DEL MUNDO (respétala; no reveles lo marcado como secreto hasta que los jugadores lo descubran):\n${w?.bible ? bibleToText(w.bible, { secrets: true, max: 3500 }) : ''}\nGRUPO:\n${party}`;
}

export function npcSystem(world, npc, extra = '') {
  return `Eres ${npc.name}, ${npc.role} en el mundo "${world?.name}". Personalidad: ${npc.personality}. Forma de hablar: ${npc.voice}. Sabes: ${npc.knows}. Secreto (no lo reveles fácilmente): ${npc.secret}.\nCONTEXTO DEL MUNDO: ${world?.bible ? bibleToText(world.bible, { secrets: false, max: 900 }) : ''}
Responde SIEMPRE en español, en primera persona y en personaje, en 1-3 frases. Puedes añadir una breve acción entre asteriscos. No rompas el personaje ni menciones reglas o dados.${extra}`;
}

export function worldPrompt(userIdea) {
  return `Crea un mundo de fantasía para una campaña de D&D 5e a partir de esta idea: "${userIdea || 'sorpréndeme'}".
Responde SOLO con JSON válido (sin texto extra) con esta forma exacta:
{"name":"","tone":"","summary":"(2-3 frases)","hook":"(gancho de aventura inicial)","factions":[{"name":"","desc":""}],
"locations":[{"id":"corto_sin_espacios","name":"","type":"ciudad|aldea|bosque|mazmorra|cueva|ruinas|camino|pantano|montaña|castillo","desc":"(1-2 frases)","danger":0-3,"monsters":["ids del SRD entre: ${Object.keys(MONSTERS).join(',')}"],"x":0-100,"y":0-100}],
"npcs":[{"name":"","role":"","personality":"","voice":"cómo habla","knows":"","secret":"","loc":"id de lugar"}]}
Incluye 6 lugares. El PRIMER lugar es donde empieza la aventura y debe ser AL AIRE LIBRE (type bosque o camino, nunca mazmorra, cueva ni ruinas), en plena naturaleza con colinas, arroyos y caminos, y el SEGUNDO debe ser una aldea cercana (coordenadas próximas al primero); incluye además al menos un lugar de tipo bosque/camino y las mazmorras o ruinas más lejos. Los habitantes comunes (aldeanos, viajeros) los genera el juego, así que en npcs pon solo 4 personajes importantes. (Cada lugar puede llevar \"role\": funciones del sitio como gremio, herrería, biblioteca) y 4 NPC.\nAdemás añade una BIBLIA DEL MUNDO dentro del mismo JSON, con esta forma: {BIBLE}.\nCapas de verdad: lo que creen los mortales vs lo que es cierto vs quién lo sabe. Los sitios especiales deben tener reglas con límites (qué PUEDE y qué NO PUEDE hacer) equivalentes a conjuros u objetos del SRD de D&D 5e. REGLAS ESTRICTAS: no modifiques las reglas base de D&D 5e; no inventes poderes, bendiciones ni estadísticas con mecánicas nuevas; usa solo criaturas SRD; nombres originales.`.replace("{BIBLE}", BIBLE_JSON_SHAPE);
}

/* ============ MODO SIN IA: generadores procedurales ============ */
const SYL = ['ar', 'el', 'dor', 'ven', 'mar', 'tal', 'kor', 'is', 'an', 'oth', 'ur', 'ley', 'gal', 'dun', 'ris', 'fen', 'tar', 'syl', 'bran', 'eth'];
const nm = (n = 2) => { let s = ''; for (let i = 0; i < n; i++) s += pick(SYL); return s[0].toUpperCase() + s.slice(1); };
const TONES = ['épico y heroico', 'oscuro y misterioso', 'aventurero y ligero', 'sombrío, de horror gótico', 'de intriga política'];
const LOC_TYPES = {
  aldea: { names: ['Villa', 'Aldea', 'Puerto'], monsters: [], danger: 0, desc: ['Casas de piedra y humo de chimeneas.', 'Una posada ruidosa en la plaza.'] },
  ciudad: { names: ['Ciudad de', 'Fuerte'], monsters: ['bandit'], danger: 0, desc: ['Murallas, mercados y gremios.', 'Calles estrechas llenas de rumores.'] },
  bosque: { names: ['Bosque de', 'Espesura de'], monsters: ['wolf', 'spider', 'bear'], danger: 1, desc: ['Árboles centenarios filtran una luz verdosa.', 'Se oyen ramas crujir entre la niebla.'] },
  mazmorra: { names: ['Mazmorra de', 'Catacumbas de'], monsters: ['skeleton', 'zombie', 'kobold', 'rat'], danger: 2, desc: ['Pasillos húmedos y antorchas moribundas.', 'Huellas recientes en el polvo.'] },
  cueva: { names: ['Cueva de', 'Gruta de'], monsters: ['goblin', 'spider', 'owlbear', 'bear'], danger: 2, desc: ['Goteo constante y un olor penetrante.', 'El eco devuelve pasos que no son tuyos.'] },
  ruinas: { names: ['Ruinas de', 'Templo caído de'], monsters: ['skeleton', 'gnoll', 'zombie'], danger: 2, desc: ['Columnas rotas cubiertas de hiedra.', 'Runas medio borradas brillan tenuemente.'] },
  camino: { names: ['Camino de', 'Paso de'], monsters: ['bandit', 'wolf', 'goblin'], danger: 1, desc: ['Un sendero polvoriento entre colinas.', 'Rodadas de carros y un viejo mojón.'] },
  pantano: { names: ['Ciénaga de', 'Marisma de'], monsters: ['zombie', 'gnoll', 'rat'], danger: 2, desc: ['Burbujas de gas y mosquitos sin fin.', 'El agua turbia oculta formas inquietantes.'] },
  castillo: { names: ['Castillo de', 'Fortaleza de'], monsters: ['orc', 'bugbear', 'ogre'], danger: 3, desc: ['Torres negras contra el cielo.', 'Estandartes raídos ondean en las almenas.'] } };
const ROLES_NPC = [['posadero', 'cálido y chismoso', 'habla campechano, con refranes'], ['herrero', 'seco y orgulloso', 'frases cortas y directas'], ['sacerdotisa', 'serena y enigmática', 'habla con calma y metáforas'],
  ['mercader', 'astuto y encantador', 'siempre regatea y adula'], ['guardia', 'cansado y desconfiado', 'formal y cortante'], ['ermitaño', 'extraño y sabio', 'habla en acertijos'], ['bardo', 'bromista y dramático', 'rima de vez en cuando'], ['cazador', 'callado y observador', 'susurra, pocas palabras']];
const SECRETS = ['trabaja en secreto para un culto', 'debe dinero a una banda de ladrones', 'vio algo terrible en las ruinas y calla', 'es de linaje noble y huye de su pasado', 'guarda un mapa que no entiende'];
const HOOKS = ['Los niños del pueblo desaparecen cada luna nueva.', 'Un meteoro cayó cerca y algo respira bajo el cráter.', 'La cosecha se pudre y todos culpan a las ruinas del norte.', 'El señor local ofrece oro por una reliquia perdida.', 'Una caravana no ha llegado y su guardia fue vista huyendo.'];

export function offlineWorld(idea) {
  const w = { name: nm(2) + (idea ? '' : 'ia'), tone: pick(TONES), summary: '', hook: pick(HOOKS), factions: [], locations: [], npcs: [] };
  if (idea && idea.trim()) w.name = idea.trim().split(/\s+/).slice(0, 3).map(s => s[0].toUpperCase() + s.slice(1)).join(' ');
  w.summary = `Una tierra de ${pick(['colinas ventosas', 'bosques antiguos', 'islas brumosas', 'reinos en guerra', 'desiertos y oasis'])} donde ${pick(['los dioses callan', 'la magia se desvanece', 'viejos pactos se rompen', 'las bestias se vuelven audaces'])}. Tono ${w.tone}.`;
  w.factions = [{ name: `Gremio de ${nm()}`, desc: 'Mercaderes y aventureros que pagan por problemas resueltos.' }, { name: `Orden de ${nm()}`, desc: 'Guardianes de un secreto antiguo.' }];
  const start = pick(['camino', 'bosque']), types = [start, 'aldea', start === 'camino' ? 'bosque' : 'camino', pick(['mazmorra', 'cueva']), pick(['ruinas', 'pantano']), pick(['castillo', 'ciudad'])];
  const used = [];
  types.forEach((t, i) => {
    const T = LOC_TYPES[t]; const id = 'l' + (i + 1); const x0 = 12 + rnd(10), y0 = 14 + rnd(10);
    const pos = i === 0 ? [x0, y0] : i === 1 ? [x0 + 12 + rnd(6), y0 + 6 + rnd(6)] : [12 + ((i * 37) % 76) + rnd(8), 14 + ((i * 53) % 66) + rnd(8)];
    if (i === 1) { w.locations[0].x = x0; w.locations[0].y = y0; }
    w.locations.push({ id, name: `${pick(T.names)} ${nm()}`, type: t, desc: pick(T.desc), danger: i === 0 ? 0 : T.danger, monsters: T.monsters, x: pos[0], y: pos[1] });
    used.push(id);
  });
  w.bible = offlineBible(); const feats = ['gremio de aventureros, herrería, posada, mercado', 'sendero con carteles y mojones', 'claros y lagos escasos', 'mazmorra artificial con varios pisos', 'ruinas con inscripciones', 'biblioteca real y mercado amplio']; w.locations.forEach((l, i) => l.role = feats[i] || '');
  for (let i = 0; i < 4; i++) {
    const [role, personality, voice] = ROLES_NPC[(rnd(ROLES_NPC.length) - 1 + i) % ROLES_NPC.length];
    w.npcs.push({ id: 'n' + (i + 1), name: nm(), role, personality, voice, knows: `rumores sobre ${pick(w.locations).name}`, secret: pick(SECRETS), loc: i === 0 ? 'l2' : pick(used.slice(1)) });
  }
  return w;
}
export function normalizeWorld(j) {
  const w = { name: j.name || 'Mundo sin nombre', tone: j.tone || '', summary: j.summary || '', hook: j.hook || '', factions: j.factions || [], locations: [], npcs: [] };
  (j.locations || []).forEach((l, i) => w.locations.push({ id: String(l.id || 'l' + (i + 1)).replace(/\s+/g, '_'), name: l.name || 'Lugar', type: LOC_TYPES[l.type] ? l.type : 'camino', desc: l.desc || '', danger: Math.max(0, Math.min(3, +l.danger || 0)),
    monsters: (l.monsters || []).filter(m => MONSTERS[m]), x: Math.max(5, Math.min(95, +l.x || rnd(90))), y: Math.max(5, Math.min(95, +l.y || rnd(90))), role: l.role || '' }));
  (j.npcs || []).forEach((n, i) => w.npcs.push({ id: 'n' + (i + 1), name: n.name || 'Forastero', role: n.role || 'viajero', personality: n.personality || 'reservado', voice: n.voice || 'habla normal', knows: n.knows || 'poco', secret: n.secret || 'ninguno', loc: n.loc && w.locations.some(l => l.id === n.loc) ? n.loc : w.locations[0]?.id }));
  if (!w.locations.length) throw new Error('Mundo sin lugares');
  const OUT = ['bosque', 'camino', 'aldea', 'ciudad', 'pantano', 'montaña'], wild = ['bosque', 'camino'];
  if (!wild.includes(w.locations[0].type)) { const i = w.locations.findIndex(l => wild.includes(l.type)); if (i > 0) w.locations.unshift(...w.locations.splice(i, 1)); else { const v = w.locations.find(l => OUT.includes(l.type)); w.locations.unshift({ id: 'l_inicio', name: 'Camino de ' + (v ? v.name : 'los viajeros'), type: 'camino', desc: 'Un sendero polvoriento entre colinas y bosquecillos.', danger: 0, monsters: [], x: Math.max(5, (v?.x || 20) - 12), y: Math.max(5, (v?.y || 20) - 7), role: '' }); } }
  w.bible = normalizeBible(j.bible);
  return w;
}

/* ---------- DM automático (sin IA) ---------- */
const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const FLAVOR = {
  perception: ['Notas huellas recientes que se internan hacia las sombras.', 'Percibes un destello metálico medio oculto entre el polvo.', 'Oyes un murmullo lejano; alguien más está cerca.'],
  investigation: ['Bajo unas piedras sueltas hallas un viejo bolsillo con monedas.', 'Descubres marcas deliberadas: alguien pasó por aquí hace poco.', 'Encuentras un nicho oculto con una nota ilegible.'],
  stealth: ['Te mueves como una sombra; nadie te detecta.'], athletics: ['Tus músculos responden y superas el obstáculo.'],
  persuasion: ['Tus palabras suenan sinceras y el otro asiente despacio.'], deception: ['La mentira cuela; nadie sospecha, por ahora.'], intimidation: ['Tu mirada hace que el otro retroceda.'],
  survival: ['Lees el terreno y reconoces un camino seguro.'], insight: ['Algo no encaja en lo que dicen; percibes tensión.'], arcana: ['Reconoces la firma de magia residual en el aire.'], acrobatics: ['Te mueves con ligereza y equilibrio perfectos.'] };
const FAIL = ['No encuentras nada útil.', 'Fallas: el esfuerzo solo te cansa y llama la atención.', 'Algo sale mal; el ruido resuena por el lugar.', 'Dudas y pierdes el momento.'];
const CHECKS = [[/busc|investig|registr|examin|revis|inspecc/, 'investigation', 12], [/escuch|percib|vigil|observ|mir[oa]/, 'perception', 12], [/sigil|escond|sneak|acech|furtiv/, 'stealth', 12],
  [/empuj|romp|derrib|levant|fuerza|forz|abr[oe]/, 'athletics', 13], [/trep|salt|escal|equilib|colarme|cuelo/, 'acrobatics', 12], [/convenc|persuad|negoci|pido|rue?go/, 'persuasion', 13],
  [/enga|mient|disfraz/, 'deception', 13], [/intimid|amenaz/, 'intimidation', 13], [/rastre|sigo|orient|camin/, 'survival', 12], [/arcan|magia|runa|hechiz/, 'arcana', 13], [/sospech|detect|leo (a|la)/, 'insight', 12]];

export function offlineDM(state, player, text) {
  const t = norm(text), out = { text: '', checks: [], spawns: [], goto: null };
  const loc = state.world?.locations.find(l => l.id === state.scene.locId);
  for (const [re, skill, dc] of CHECKS) if (re.test(t)) { out.checks.push({ who: player.name, skill, dc: dc + (loc?.danger || 0) - 1, why: text.slice(0, 80) }); out.text = ''; return out; }
  if (/descans|duerm|acamp/.test(t)) { out.text = 'Pueden descansar con el botón «Descanso» de la barra de acciones.'; return out; }
  if (/atac|ataco|golpe|lucho|pele/.test(t) && !state.combat.active) { out.text = 'No hay enemigos a la vista. Si buscas pelea, el anfitrión puede provocar un encuentro.'; return out; }
  if (!state.combat.active && loc && loc.danger > 0 && loc.monsters?.length && rnd(100) <= 12 + 8 * loc.danger) {
    const id = pick(loc.monsters); out.spawns.push({ id, n: Math.max(1, Math.min(4, rnd(2) + loc.danger - 1)) });
    out.text = `¡De pronto, ${MONSTERS[id].name.toLowerCase()} surge de entre las sombras!`; return out;
  }
  out.text = pick(['El mundo responde a tu acción: ' + (loc ? loc.desc : 'todo está en calma') + ' ¿Qué hacen ahora?', 'Nada ocurre de inmediato, pero el ambiente se carga de tensión.', 'Tu acción no pasa inadvertida. Un silencio extraño se asienta.']);
  return out;
}
export function offlineOutcome(skill, success) { return success ? pick(FLAVOR[skill] || ['Lo consigues.']) : pick(FAIL); }

/* ---------- NPC sin IA ---------- */
const PRE = { hostil: '*te mira con desprecio* ', receloso: '*te observa con recelo* ', neutral: '', amistoso: '*sonríe* ', encantado: '*se muestra encantado* ' };
export function offlineNPC(npc, text, label = 'neutral', outcome = '') {
  const t = norm(text);
  if (outcome) return (PRE[label] || '') + (/tuvo/.test(outcome) ? pick(['Está bien, me has convencido. Te escucho.', 'Hmm... tienes algo. Hablemos entonces.', 'De acuerdo, no sé por qué, pero te creo.']) : pick(['No me tomes por tonto. Vete.', 'Eso no funcionará conmigo.', 'Prueba suerte con otro.']));
  const topics = [[/rumor|noticia|que (se )?cuenta|novedad/, `*se inclina* Dicen por ahí que ${npc.knows}.`], [/precio|compr|vend|cuanto/, '*sonríe* Todo tiene su precio, forastero. Primero dime qué buscas.'],
    [/camino|donde|como llego|direccion/, 'Sigue el sendero principal y no te apartes al caer la noche.'], [/mision|trabajo|ayuda|encargo/, 'Hay problemas, sí... pero no los cuento a cualquiera. Demuestra tu valía.'],
    [/secreto|ocultas|miente/, '*frunce el ceño* ¿Qué insinúas? No tengo nada que esconder.'], [/hola|saludo|buenas/, `Bienvenido. Soy ${npc.name}, ${npc.role}.`], [/adios|me voy|hasta/, 'Que el camino te sea leve.']];
  for (const [re, line] of topics) if (re.test(t)) return (PRE[label] || '') + line;
  return (PRE[label] || '') + pick(['*te mira con atención* Interesante... sigue.', 'Hmm. Eso es asunto serio. ¿Por qué quieres saberlo?', `*${npc.personality.split(' ')[0]}* No sé si debería hablar de eso.`]);
}
export function offlineAmbient(npc) {
  return pick([`*${npc.name} ordena sus cosas, tarareando.*`, `*${npc.name} mira de reojo a los recién llegados.*`, `*${npc.name} murmura algo y escribe una nota.*`, `*${npc.name} se asoma a la puerta, inquieto.*`]);
}
