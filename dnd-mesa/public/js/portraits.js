// Retratos de diálogo tipo novela visual. Cada set tiene una imagen por expresión; la expresión sale de la emoción dominante del NPC.
import { dominant } from './emo.js';
import { ensureBrain } from './brain.js';
const base = 'art/';
const EXPR = ['neutral', 'feliz', 'triste', 'enojo', 'sorpresa', 'verguenza'];
const files = id => Object.fromEntries(EXPR.map(e => [e, `${id}_${e}.png`]));
// sex: f|m; age: [min,max]; roles: palabras de oficio que puntúan más; todos los sets se reparten entre NPC distintos
export const SETS = {
  chica: { sex: 'f', age: [16, 40], roles: /aventur|ladr|cazador|viajer|buhoner|pastor/, files: files('chica') },
  nina: { sex: 'f', age: [4, 14], roles: /niñ|crío/, files: files('nina') },
  nino: { sex: 'm', age: [4, 14], roles: /niñ|crío/, files: files('nino') },
  joven: { sex: 'm', age: [15, 30], roles: /campesin|aprendiz|granjer|pescador|pastor|aldeano|leñador/, files: files('joven') },
  posadera: { sex: 'f', age: [28, 58], roles: /posad|tabern|mesoner|cociner|mercader|tejedor|aldeana/, files: files('posadera') },
  veterana: { sex: 'f', age: [38, 66], roles: /guardia|soldad|capit|vigía|cazador|herrer|veteran/, strict: 1, files: files('veterana') },
  herrero: { sex: 'm', age: [26, 58], roles: /herrer|carpint|minero|leñador|molinero/, strict: 1, files: files('herrero') },
  guardia: { sex: 'm', age: [22, 52], roles: /guardia|soldad|capit|vigía/, strict: 1, files: files('guardia') },
  anciana: { sex: 'f', age: [60, 120], roles: /curander|herbol|ermita|abuel|anciana|tejedor/, strict: 1, files: files('anciana') },
};
// emoción interna -> expresión disponible
const MAP = { alegria: 'feliz', orgullo: 'feliz', alivio: 'feliz', esperanza: 'feliz', gratitud: 'feliz', admiracion: 'sorpresa', sorpresa: 'sorpresa', miedo: 'sorpresa',
  enojo: 'enojo', irritacion: 'enojo', asco: 'enojo', celos: 'enojo', envidia: 'enojo', tristeza: 'triste', decepcion: 'triste', soledad: 'triste', culpa: 'triste', nostalgia: 'triste', aburrimiento: 'neutral',
  verguenza: 'verguenza' };
export function expressionFor(npc) {
  const d = npc?.brain ? dominant(npc.brain) : null; if (!d || d.I < .3) return 'neutral';
  return MAP[d.name] || 'neutral';
}
// Reparto de retratos: por cada set elige al NPC que mejor encaje (sexo y edad obligatorios; oficio y edad media puntúan).
// El resultado se guarda en world.portraits {npcId: setId}, así que es estable y se sincroniza con los demás jugadores.
export function portraitSetOf(world, npc) {
  if (!world || !npc) return null;
  const P = world.portraits = world.portraits || {}, taken = new Set(Object.values(P));
  if (P[npc.id]) return P[npc.id];
  for (const [id, st] of Object.entries(SETS)) {
    if (taken.has(id)) continue;
    let best = null, bs = -1e9;
    for (const n of world.npcs) {
      if (P[n.id]) continue; const sex = n.app?.look?.sex || n.look?.sex; if (sex !== st.sex) continue;
      ensureBrain(n); const age = n.brain.age; if (age < st.age[0] || age > st.age[1] || (st.strict && !st.roles.test(n.role || ''))) continue;
      const sc = (st.roles.test(n.role || '') ? 10 : 0) - Math.abs(age - (st.age[0] + st.age[1]) / 2) / 12;
      if (sc > bs) { bs = sc; best = n; }
    }
    if (best) { P[best.id] = id; taken.add(id); }
  }
  return P[npc.id] || null;
}
export const portraitUrl = (setId, expr) => { const s = SETS[setId]; return s ? base + (s.files[expr] || s.files.neutral) : null; };
