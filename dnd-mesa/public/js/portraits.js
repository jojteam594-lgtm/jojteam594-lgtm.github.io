// Retratos de diálogo tipo novela visual. Cada set tiene una imagen por expresión; la expresión sale de la emoción dominante del NPC.
import { dominant } from './emo.js';
import { ensureBrain } from './brain.js';
const base = 'art/';
export const SETS = {
  chica: { sex: 'f', ageMin: 16, ageMax: 40, files: { neutral: 'chica_neutral.png', feliz: 'chica_feliz.png', triste: 'chica_triste.png', enojo: 'chica_enojo.png', sorpresa: 'chica_sorpresa.png', verguenza: 'chica_verguenza.png' } },
};
// emoción interna -> expresión disponible
const MAP = { alegria: 'feliz', orgullo: 'feliz', alivio: 'feliz', esperanza: 'feliz', gratitud: 'feliz', admiracion: 'sorpresa', sorpresa: 'sorpresa', miedo: 'sorpresa',
  enojo: 'enojo', irritacion: 'enojo', asco: 'enojo', celos: 'enojo', envidia: 'enojo', tristeza: 'triste', decepcion: 'triste', soledad: 'triste', culpa: 'triste', nostalgia: 'triste', aburrimiento: 'neutral',
  verguenza: 'verguenza' };
export function expressionFor(npc) {
  const d = npc?.brain ? dominant(npc.brain) : null; if (!d || d.I < .3) return 'neutral';
  return MAP[d.name] || 'neutral';
}
// Quién tiene retrato: el primer NPC del mundo que encaje con cada set (uno por set). Estable mientras no cambie el mundo.
export function portraitSetOf(world, npc) {
  if (!world || !npc) return null;
  for (const [id, s] of Object.entries(SETS)) {
    const el = world.npcs.find(n => (n.app?.look?.sex || n.look?.sex) === s.sex && (ensureBrain(n), n.brain.age >= s.ageMin && n.brain.age <= s.ageMax));
    if (el && el.id === npc.id) return id;
  }
  return null;
}
export const portraitUrl = (setId, expr) => { const s = SETS[setId]; return s ? base + (s.files[expr] || s.files.neutral) : null; };
