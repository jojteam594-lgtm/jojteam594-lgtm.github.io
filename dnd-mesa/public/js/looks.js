// Apariencia: opciones del creador visual + efecto social (cómo reaccionan los NPC a tu aspecto).
import { RACES } from './data.js';
import { clamp, rnd, pick } from './rules.js';

export const SKIN_TONES = ['#fde0c8', '#f5c9a6', '#e8b48a', '#d19a6e', '#b57a50', '#8d5a38', '#6b4328', '#4a2e1e', '#a8d08d', '#7fb0c8', '#c8445a', '#8a5aa8', '#9a9a9a', '#d8d0b8'];
export const HAIR_COLORS = ['#16100c', '#3b2a1e', '#6b4423', '#a2662a', '#d6a84a', '#e8d9a0', '#b5361f', '#8a8a92', '#f0f0f0', '#2a4a8a', '#7a2a8a', '#2f7a4a', '#d85a9a'];
export const EYE_COLORS = ['#3b2a1e', '#6b4a2a', '#3a7ab8', '#3a8a5a', '#8a8a3a', '#7a7a8a', '#a83a8a', '#c83a2a', '#e0c83a', '#2a2a2a'];
export const CLOTH_COLORS = ['#8a2a2a', '#b5651d', '#c8932f', '#3a7a3a', '#2a5a8a', '#4a3a8a', '#7a2a6a', '#5a5a5a', '#e8e0d0', '#2a2a2a', '#7a5a3a', '#2a7a7a'];
export const LIP_COLORS = ['', '#b5524a', '#8a2a3a', '#d8788a', '#5a2a4a', '#2a2a2a'];

export const OPT = {
  sex: [['f', 'Femenino'], ['m', 'Masculino'], ['n', 'Andrógino']],
  face: [['oval', 'Ovalado'], ['round', 'Redondo'], ['square', 'Cuadrado'], ['heart', 'Corazón']],
  eyes: [['normal', 'Normales'], ['big', 'Grandes'], ['narrow', 'Rasgados'], ['up', 'Felinos'], ['down', 'Caídos'], ['sleepy', 'Somnolientos']],
  brows: [['straight', 'Rectas'], ['arched', 'Arqueadas'], ['angled', 'Fieras'], ['thick', 'Pobladas'], ['thin', 'Finas'], ['none', 'Sin cejas']],
  nose: [['small', 'Pequeña'], ['long', 'Larga'], ['wide', 'Ancha'], ['button', 'Respingona']],
  mouth: [['neutral', 'Neutra'], ['smile', 'Sonrisa'], ['smirk', 'Sonrisa torcida'], ['frown', 'Seria'], ['open', 'Abierta'], ['full', 'Labios carnosos']],
  hair: [['short', 'Corto'], ['buzz', 'Rapado'], ['long', 'Largo'], ['pony', 'Coleta'], ['bun', 'Moño'], ['braid', 'Trenza'], ['mohawk', 'Mohicano'], ['curly', 'Rizado'], ['bob', 'Melena corta'], ['wild', 'Salvaje'], ['bald', 'Calvo']],
  beard: [['none', 'Ninguno'], ['stubble', 'Barba incipiente'], ['mustache', 'Bigote'], ['goatee', 'Perilla'], ['full', 'Barba completa'], ['long', 'Barba larga']],
  ears: [['auto', 'Según raza'], ['round', 'Redondas'], ['pointed', 'Puntiagudas'], ['long', 'Largas']],
  horns: [['auto', 'Según raza'], ['none', 'Sin cuernos'], ['short', 'Cuernos cortos'], ['curved', 'Cuernos curvos']],
  tail: [['auto', 'Según raza'], ['none', 'Sin cola'], ['yes', 'Con cola']],
  scar: [['none', 'Ninguna'], ['eye', 'Sobre el ojo'], ['cheek', 'Mejilla'], ['mouth', 'Labio']],
  tattoo: [['none', 'Ninguno'], ['face', 'Runas en el rostro'], ['arm', 'Brazos tribales'], ['neck', 'Cuello']],
  outfit: [['tunic', 'Túnica y pantalón'], ['robe', 'Túnica larga'], ['dress', 'Vestido'], ['vest', 'Chaleco']],
  attire: [[0, 'Harapienta'], [1, 'Sencilla'], [2, 'Cuidada'], [3, 'Elegante']],
  groom: [[0, 'Desaliñado'], [1, 'Normal'], [2, 'Aseado'], [3, 'Impecable']],
  muscle: [[0, 'Frágil'], [1, 'Delgado'], [2, 'Tonificado'], [3, 'Musculoso'], [4, 'Hercúleo']],
  bust: [[0, 'Plano'], [1, 'Pequeño'], [2, 'Medio'], [3, 'Grande'], [4, 'Muy grande']] };

export function defaultLook(raceId = 'human', sex = 'n') {
  const tiefling = raceId === 'tiefling', dragon = raceId === 'dragonborn', orc = raceId === 'halforc';
  return { sex, face: 'oval', skin: tiefling ? '#c8445a' : dragon ? '#a8d08d' : orc ? '#8aa87a' : pick(SKIN_TONES.slice(0, 6)), eyes: 'normal', eyeColor: pick(EYE_COLORS), brows: 'straight', nose: 'small', mouth: 'neutral', lips: '',
    hair: sex === 'f' ? 'long' : 'short', hairColor: pick(HAIR_COLORS.slice(0, 7)), beard: 'none', ears: 'auto', horns: 'auto', tail: 'auto', scar: 'none', tattoo: 'none',
    outfit: 'tunic', attire: 1, groom: 1, muscle: 1, bust: sex === 'f' ? 2 : 0, cloth1: '#8a2a2a', cloth2: '#5a4a3a', cape: false, helm: false, color: '#c0392b', emoji: '🧙', notes: '', hairTxt: '', eyesTxt: '', skinTxt: '' };
}
export function ensureLook(c) { const d = defaultLook(c.raceId, 'n'); c.look = { ...d, ...(c.look || {}) }; for (const k of Object.keys(OPT)) { if (!OPT[k].some(o => String(o[0]) === String(c.look[k]))) c.look[k] = d[k]; } return c.look; }
export function randomLook(raceId) {
  const sex = pick(['f', 'm', 'n']); const l = defaultLook(raceId, sex);
  for (const k of ['face', 'eyes', 'brows', 'nose', 'mouth', 'hair']) l[k] = pick(OPT[k])[0];
  l.eyeColor = pick(EYE_COLORS); l.hairColor = pick(HAIR_COLORS); l.cloth1 = pick(CLOTH_COLORS); l.cloth2 = pick(CLOTH_COLORS);
  l.muscle = rnd(4); l.bust = sex === 'f' ? rnd(4) - 1 : sex === 'n' ? rnd(2) - 1 : 0; l.bust = clamp(l.bust, 0, 4); l.beard = sex === 'f' ? 'none' : pick(OPT.beard)[0];
  if (rnd(5) === 1) l.scar = pick(OPT.scar.slice(1))[0]; if (rnd(6) === 1) l.tattoo = pick(OPT.tattoo.slice(1))[0]; l.attire = rnd(4) - 1; l.groom = rnd(4) - 1; l.lips = pick(LIP_COLORS);
  l.outfit = sex === 'f' ? pick(['dress', 'tunic', 'robe', 'vest']) : pick(['tunic', 'robe', 'vest']); return l;
}

/* ---------- Lectura de la apariencia ---------- */
const lab = (arr, v) => (arr.find(a => a[0] === v) || [0, v])[1];
export function describeLook(c) {
  const L = c.look, r = RACES[c.raceId]; const sex = { f: 'mujer', m: 'hombre', n: 'persona de rasgos andróginos' }[L.sex];
  const parts = [`${sex} ${r.name.split(' ')[0].toLowerCase()}`, `${c.body.h} cm`, `complexión ${lab(OPT.muscle, L.muscle).toLowerCase()}`, `cabello ${lab(OPT.hair, L.hair).toLowerCase()}`, `rostro ${lab(OPT.face, L.face).toLowerCase()}`, `ropa ${lab(OPT.attire, L.attire).toLowerCase()}`, `aseo ${lab(OPT.groom, L.groom).toLowerCase()}`];
  if (L.bust >= 3) parts.push('figura voluptuosa'); if (L.beard !== 'none') parts.push('barba'); if (L.scar !== 'none') parts.push('cicatriz visible'); if (L.tattoo !== 'none') parts.push('tatuajes'); if (L.horns === 'short' || L.horns === 'curved') parts.push('cuernos');
  return parts.join(', ');
}

// Etiquetas visuales con intensidad 0..1
export function appearanceTags(c) {
  const L = c.look, r = RACES[c.raceId], ageRel = (c.body.age - r.age[0]) / Math.max(1, r.age[1] - r.age[0]);
  const exotic = c.raceId !== 'human' && c.raceId !== 'halfelf' || L.horns === 'short' || L.horns === 'curved' || ['#a8d08d', '#7fb0c8', '#c8445a', '#8a5aa8', '#9a9a9a'].includes(L.skin);
  const heavy = ['chainmail', 'splint', 'plate'].includes(c.armor);
  return { musculo: clamp((L.muscle - 1) / 3, 0, 1), figura: clamp((L.bust - 1) / 3, 0, 1), elegancia: clamp((L.attire + L.groom - 1) / 5, 0, 1),
    rudeza: clamp((L.scar !== 'none' ? .6 : 0) + (L.tattoo !== 'none' ? .5 : 0) + (L.attire === 0 ? .4 : 0) + (L.groom === 0 ? .4 : 0), 0, 1), exotico: exotic ? 1 : 0,
    juventud: clamp(1 - ageRel * 3, 0, 1), madurez: clamp((ageRel - .15) * 2.5, 0, 1), imponente: clamp((c.body.h >= 185 ? .5 : 0) + (heavy ? .5 : 0) + (L.muscle >= 3 ? .5 : 0), 0, 1) };
}
const TAG_TXT = { musculo: ['tu porte musculoso', 'te ve demasiado fornido'], figura: ['tu figura llamativa', 'tu figura le incomoda'], elegancia: ['tu aspecto cuidado y elegante', 'tanta pulcritud le parece pretenciosa'], rudeza: ['tu aire curtido y rudo', 'tu aspecto rudo le inquieta'],
  exotico: ['tu aspecto exótico', 'tu aspecto extraño le causa recelo'], juventud: ['tu juventud', 'te ve demasiado joven'], madurez: ['tu madurez', 'tu edad le parece un lastre'] };
const TASTE_KEYS = Object.keys(TAG_TXT);

export function genTaste(role = '') {
  const t = {}; TASTE_KEYS.forEach(k => t[k] = pick([-1, 0, 0, 1]));
  const r = role.toLowerCase();
  if (/guardia|herrero|cazador/.test(r)) { t.musculo = 1; t.elegancia = pick([-1, 0]); }
  if (/mercader|noble|posadero/.test(r)) { t.elegancia = 1; t.rudeza = pick([-1, 0]); }
  if (/sacerdot|ermita/.test(r)) { t.rudeza = pick([-1, 0]); t.figura = pick([-1, 0]); }
  if (/bardo/.test(r)) { t.exotico = 1; t.figura = pick([0, 1]); }
  return t;
}
export function impression(c, npc) {
  const tags = appearanceTags(c), taste = npc.taste || {}, reasons = []; let score = 0;
  for (const k of TASTE_KEYS) { const w = (taste[k] || 0) * tags[k]; if (Math.abs(w) >= .3) { score += w * 1.6; reasons.push({ k, like: w > 0, text: TAG_TXT[k][w > 0 ? 0 : 1] }); } }
  const personality = (npc.personality || '').toLowerCase(); if (/descon|seco|cansado|orgullos|callad|reserv/.test(personality)) score -= .8; if (/cálid|encant|bromista|amable|sereno|astuto y encantador/.test(personality)) score += .8;
  score = clamp(Math.round(score), -4, 4);
  const label = score <= -3 ? 'hostil' : score <= -1 ? 'receloso' : score === 0 ? 'neutral' : score <= 2 ? 'amistoso' : 'encantado';
  return { score, label, mod: clamp(Math.round(score / 2), -2, 3), reasons };
}
export function intimidationLook(c) { const t = appearanceTags(c); return clamp(Math.round(t.musculo * 1.2 + (c.look.scar !== 'none' ? 1 : 0) + (c.look.tattoo !== 'none' ? .5 : 0) + t.imponente * .6), 0, 3); }
export function socialBonus(c, npc, skill) {
  const im = impression(c, npc);
  if (skill === 'intimidation') { const v = intimidationLook(c); return { mod: v, reasons: v ? ['tu aspecto intimida (+' + v + ')'] : [], im }; }
  return { mod: im.mod, reasons: im.reasons.map(r => r.text), im };
}

/* ---------- Apariencia de NPC (determinada por su oficio) ---------- */
import { randomBody } from './rules.js';
const ROLE_LOOK = [
  [/guardia|soldado|capit/, { armor: 'chainshirt', shield: true, weapon: 'spear', muscle: [2, 3], attire: 1, outfit: 'tunic' }],
  [/herrero/, { armor: 'none', weapon: 'warhammer', muscle: [3, 4], attire: 1, outfit: 'vest', beard: true }],
  [/sacerdot|clérig|monj/, { armor: 'none', weapon: 'mace', muscle: [0, 1], attire: 2, groom: 2, outfit: 'robe' }],
  [/mercader|noble|banquer/, { armor: 'none', weapon: 'dagger', muscle: [0, 1], attire: 3, groom: 3, outfit: 'vest' }],
  [/posadero|tabern/, { armor: 'none', weapon: 'club', muscle: [1, 3], attire: 1, outfit: 'vest' }],
  [/ermita|viej/, { armor: 'none', weapon: 'quarterstaff', muscle: [0, 1], attire: 0, groom: 0, outfit: 'robe', beard: true, old: true }],
  [/bardo|juglar/, { armor: 'none', weapon: 'rapier', muscle: [1, 2], attire: 3, groom: 2, outfit: 'vest' }],
  [/cazador|explorador|guía/, { armor: 'leather', weapon: 'longbow', muscle: [1, 2], attire: 1, outfit: 'tunic' }]];
export function npcAppearance(npc) {
  const spec = (ROLE_LOOK.find(([re]) => re.test((npc.role || '').toLowerCase())) || [0, { armor: 'none', weapon: 'club', muscle: [1, 2], attire: 1, outfit: 'tunic' }])[1];
  const raceId = pick(['human', 'human', 'human', 'elf', 'dwarf', 'halfling', 'gnome', 'halforc', 'tiefling', 'halfelf']);
  const sex = pick(['f', 'm', 'm', 'f', 'n']); const l = randomLook(raceId); l.sex = sex;
  l.muscle = spec.muscle[0] + rnd(spec.muscle[1] - spec.muscle[0] + 1) - 1; l.attire = spec.attire; l.groom = spec.groom ?? l.groom; l.outfit = spec.outfit; l.beard = spec.beard && sex !== 'f' ? 'full' : (sex === 'f' ? 'none' : l.beard);
  if (sex === 'm') l.bust = 0; if (spec.old) l.hair = pick(['bald', 'long', 'short']); l.helm = false;
  const body = randomBody(raceId); if (spec.old) body.age = Math.round(RACES[raceId].age[0] + (RACES[raceId].age[1] - RACES[raceId].age[0]) * .8);
  return { raceId, body, look: l, armor: spec.armor, shield: !!spec.shield, weapon: spec.weapon };
}
export function npcChar(npc) {
  const a = npc.app; return { name: npc.name, raceId: a.raceId, classId: 'fighter', abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, inventory: [], skills: [], armor: a.armor, shield: a.shield, weapon: a.weapon, body: a.body, look: a.look, hp: 1, maxHp: 1 };
}
export function ensureNpcLooks(world) { for (const n of world.npcs) { if (!n.app) n.app = npcAppearance(n); if (!n.taste) n.taste = genTaste(n.role); } }
