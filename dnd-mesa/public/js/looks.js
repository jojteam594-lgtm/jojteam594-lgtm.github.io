// Apariencia: opciones del creador visual + efecto social (cómo reaccionan los NPC a tu aspecto).
import { RACES } from './data.js';
import { clamp, rnd, pick } from './rules.js';

export const SKIN_TONES = ['#fde6d2', '#f8d5b8', '#f0bf9a', '#e0a67c', '#c98c62', '#a56c46', '#80502f', '#5a3822', '#3a2418', '#a8d08d', '#7fb0c8', '#c8445a', '#8a5aa8', '#9a9a9a', '#d8d0b8', '#8aa87a'];
export const HAIR_COLORS = ['#16100c', '#2b1d16', '#3b2a1e', '#6b4423', '#a2662a', '#c98a3a', '#e0b45a', '#f1e2a8', '#f5f0e6', '#b5361f', '#e8602a', '#8a8a92', '#c8ccd8', '#2a4a8a', '#4a8ae0', '#2aa8b0', '#7a2a8a', '#b07ae0', '#2f7a4a', '#7ac85a', '#d85a9a', '#f4a0c0'];
export const EYE_COLORS = ['#3b2a1e', '#6b4a2a', '#a8742a', '#3a7ab8', '#58a8e8', '#3a8a5a', '#78c868', '#8a8a3a', '#7a7a8a', '#a83a8a', '#8a4ae0', '#c83a2a', '#e8602a', '#e0c83a', '#2a2a2a', '#40d0d0', '#e0709a'];
export const CLOTH_COLORS = ['#8a2a2a', '#c83a3a', '#b5651d', '#e8902a', '#c8932f', '#e8d070', '#3a7a3a', '#78b858', '#2a5a8a', '#4a8ad8', '#4a3a8a', '#7a5ad8', '#7a2a6a', '#d85a9a', '#5a5a5a', '#9a9aa8', '#e8e0d0', '#f8f4ec', '#2a2a32', '#7a5a3a', '#2a7a7a', '#4ac8c0'];
export const LIP_COLORS = ['', '#c8605a', '#8a2a3a', '#d8788a', '#e89aa8', '#5a2a4a', '#2a2a2a', '#b84a8a'];
export const BOOT_COLORS = ['#5a3a24', '#2a2a32', '#8a5a30', '#e8e0d0', '#8a2a2a', '#2a5a8a'];

const B = [[false, 'No'], [true, 'Sí']];
export const OPT = {
  sex: [['f', 'Femenino'], ['m', 'Masculino'], ['n', 'Andrógino']],
  face: [['oval', 'Ovalado'], ['round', 'Redondo'], ['square', 'Cuadrado'], ['heart', 'Corazón'], ['long', 'Alargado'], ['diamond', 'Diamante']],
  eyes: [['normal', 'Normales'], ['big', 'Grandes'], ['round', 'Redondos (kawaii)'], ['almond', 'Almendrados'], ['narrow', 'Rasgados'], ['up', 'Felinos (tsurime)'], ['down', 'Caídos (tareme)'], ['sleepy', 'Somnolientos'], ['starry', 'Estrellados'], ['small', 'Pequeños'], ['happy', 'Felices ^ ^'], ['droopy', 'Muy caídos'], ['wide', 'Muy abiertos'], ['sharp', 'Afilados'], ['doe', 'De cervatillo'], ['hooded', 'Párpado caído'], ['sharpcat', 'Muy felinos'], ['oval', 'Ovalados'], ['glare', 'Mirada dura'], ['gentle', 'Suaves'], ['tired', 'Cansados'], ['wink', 'Guiño'], ['dreamy', 'Soñadores']],
  eyeSize: [[0, 'Muy pequeños'], [1, 'Pequeños'], [2, 'Medios'], [3, 'Grandes'], [4, 'Enormes']], eyeTilt: [[0, 'Muy caídos'], [1, 'Caídos'], [2, 'Rectos'], [3, 'Alzados'], [4, 'Muy alzados']], eyeGap: [[0, 'Juntos'], [1, 'Algo juntos'], [2, 'Normal'], [3, 'Algo separados'], [4, 'Separados']],
  pupil: [['round', 'Redonda'], ['slit', 'Rendija'], ['hidden', 'Sin pupila']],
  lash: [['none', 'Sin pestañas'], ['light', 'Ligeras'], ['normal', 'Normales'], ['long', 'Largas']],
  crease: B, brows: [['straight', 'Rectas'], ['arched', 'Arqueadas'], ['angled', 'Fieras'], ['thick', 'Pobladas'], ['thin', 'Finas'], ['soft', 'Suaves'], ['short', 'Cortas'], ['bushy', 'Muy pobladas'], ['none', 'Sin cejas']],
  expr: [['neutral', 'Neutral'], ['happy', 'Alegre'], ['serious', 'Seria'], ['angry', 'Enfadada'], ['sad', 'Triste'], ['shy', 'Tímida (sonrojo)'], ['smug', 'Burlona'], ['surprised', 'Sorprendida']],
  nose: [['small', 'Pequeña'], ['button', 'Respingona'], ['long', 'Larga'], ['wide', 'Ancha'], ['hooked', 'Aguileña'], ['flat', 'Chata']],
  mouth: [['neutral', 'Neutra'], ['smile', 'Sonrisa'], ['smirk', 'Sonrisa torcida'], ['cat', 'Gatuna  :3'], ['fang', 'Con colmillo'], ['grin', 'Sonrisa amplia'], ['open', 'Abierta'], ['full', 'Labios carnosos'], ['pout', 'Puchero'], ['shy', 'Tímida'], ['tongue', 'Lengua fuera'], ['frown', 'Seria'], ['o', 'Sorprendida (O)'], ['wide', 'Sonrisa ancha'], ['halfL', 'Media sonrisa'], ['smirkL', 'Sonrisa torcida (izq.)'], ['gritted', 'Dientes apretados'], ['pursed', 'Labios fruncidos'], ['laugh', 'Carcajada'], ['sad', 'Triste'], ['bite', 'Se muerde el labio'], ['dimple', 'Con hoyuelos'], ['tiny', 'Diminuta'], ['wavy', 'Nerviosa'], ['snaggle', 'Diente salido'], ['toothy', 'Dentuda']],
  blush: [[0, 'Ninguno'], [1, 'Leve'], [2, 'Medio'], [3, 'Intenso']], freckles: B,
  mole: [['', 'Ninguno'], ['left', 'Lunar izq.'], ['right', 'Lunar der.']],
  marks: [['none', 'Ninguna'], ['whiskers', 'Bigotes de gato'], ['warpaint', 'Pintura de guerra'], ['tears', 'Lágrimas'], ['star', 'Estrella'], ['runes', 'Runa en la frente'], ['stripes', 'Rayas de tigre'], ['dots', 'Puntos']],
  faceAcc: [['none', 'Ninguno'], ['glasses_round', 'Gafas redondas'], ['glasses_square', 'Gafas cuadradas'], ['monocle', 'Monóculo'], ['eyepatch', 'Parche en el ojo'], ['domino', 'Antifaz'], ['bandage', 'Tirita en la nariz']],
  earring: [['none', 'Ninguno'], ['stud', 'Pendientes pequeños'], ['hoop', 'Aros'], ['dangle', 'Colgantes']],
  ears: [['auto', 'Según raza'], ['round', 'Redondas'], ['small', 'Pequeñas'], ['pointed', 'Puntiagudas'], ['long', 'Largas de elfo']],
  beastEars: [['none', 'Ninguna'], ['cat', 'Gato'], ['fox', 'Zorro'], ['wolf', 'Lobo'], ['bunny', 'Conejo'], ['dog', 'Perro (caídas)']],
  horns: [['auto', 'Según raza'], ['none', 'Sin cuernos'], ['short', 'Cortos'], ['curved', 'Curvos'], ['long', 'Largos'], ['ram', 'De carnero']],
  tail: [['auto', 'Según raza'], ['none', 'Sin cola'], ['yes', 'Demoníaca'], ['cat', 'Gato'], ['fox', 'Zorro'], ['wolf', 'Lobo']],
  scar: [['none', 'Ninguna'], ['eye', 'Sobre el ojo'], ['cheek', 'Mejilla'], ['mouth', 'Labio'], ['cross', 'Cruz']],
  tattoo: [['none', 'Ninguno'], ['face', 'Runas en el rostro'], ['arm', 'Brazos tribales'], ['neck', 'Cuello']],
  hair: [['short', 'Corto desordenado'], ['crop', 'Corte corto'], ['buzz', 'Rapado'], ['pixie', 'Pixie'], ['bob', 'Bob'], ['bobL', 'Media melena'], ['long', 'Largo liso'], ['wavy', 'Largo ondulado'], ['verylong', 'Larguísimo'], ['hime', 'Hime (princesa)'], ['layered', 'En capas'], ['pony', 'Coleta alta'], ['sidepony', 'Coleta lateral'], ['lowpony', 'Coleta al hombro'], ['twin', 'Coletas dobles'], ['braid', 'Trenza'], ['twinbraid', 'Trenzas dobles'], ['bun', 'Moño'], ['twinbuns', 'Dos moños'], ['spiky', 'Puntiagudo'], ['undercut', 'Undercut'], ['curly', 'Rizado'], ['afro', 'Afro'], ['mohawk', 'Mohicano'], ['wild', 'Salvaje'], ['shag', 'Desfilado'], ['bobwavy', 'Bob ondulado'], ['sidebob', 'Bob asimétrico'], ['longpixie', 'Pixie largo'], ['messybob', 'Bob revuelto'], ['longmessy', 'Largo desordenado'], ['midwavy', 'Media melena ondulada'], ['curlylong', 'Rizos largos'], ['curlyshort', 'Rizos cortos'], ['sidelong', 'Largo con raya lateral'], ['princess', 'Largo con flequillo recto'], ['cropbangs', 'Corto con flequillo'], ['sidecrop', 'Corto de lado'], ['messycrop', 'Corto revuelto'], ['slick', 'Peinado hacia atrás'], ['quiff', 'Tupé'], ['shortspiky', 'Pinchos cortos'], ['longspiky', 'Pinchos largos'], ['ponylong', 'Coleta con mechones'], ['ponyshort', 'Coleta corta'], ['sidebraid', 'Trenza lateral'], ['halfbun', 'Medio recogido'], ['twinshort', 'Coletas cortas'], ['twinbunlong', 'Dos moños y melena'], ['bunlong', 'Moño con mechones'], ['topknot', 'Moño samurái'], ['mullet', 'Mullet'], ['dreads', 'Rastas'], ['bowl', 'Corte casco'], ['balding', 'Entradas'], ['bald', 'Calvo']],
  bangs: [['auto', 'Según peinado'], ['none', 'Sin flequillo'], ['blunt', 'Recto'], ['center', 'Partido al centro'], ['side', 'Lateral'], ['wispy', 'Desflecado'], ['messy', 'Revuelto'], ['long', 'Largo sobre un ojo'], ['swept', 'Hacia atrás']],
  hairMode: [['solid', 'Un solo color'], ['ombre', 'Degradado a las puntas'], ['tips', 'Puntas teñidas'], ['streaks', 'Mechas']], ahoge: B,
  hairAcc: [['none', 'Ninguno'], ['ribbon', 'Lazo'], ['headband', 'Diadema'], ['clip', 'Pasadores'], ['flower', 'Flor'], ['circlet', 'Cinta con gema'], ['bandana', 'Bandana'], ['tiara', 'Tiara'], ['feather', 'Pluma']],
  hat: [['none', 'Sin sombrero'], ['hood', 'Capucha'], ['wizard', 'Sombrero de mago'], ['beret', 'Boina'], ['cap', 'Gorra de cuero'], ['straw', 'Sombrero de paja']],
  beard: [['none', 'Ninguno'], ['stubble', 'Barba incipiente'], ['mustache', 'Bigote'], ['goatee', 'Perilla'], ['full', 'Barba completa'], ['long', 'Barba larga'], ['braided', 'Barba trenzada']],
  outfit: [['tunic', 'Túnica y pantalón'], ['robe', 'Túnica larga'], ['dress', 'Vestido'], ['vest', 'Chaleco y camisa'], ['gi', 'Kimono / gi'], ['coat', 'Abrigo largo'], ['noble', 'Jubón noble'], ['furs', 'Pieles bárbaras'], ['jerkin', 'Jubón de cuero sin mangas']],
  pattern: [['none', 'Liso'], ['trim', 'Ribete en bordes'], ['stripes', 'Rayas'], ['plaid', 'Cuadros'], ['dots', 'Lunares'], ['chevron', 'Zigzag'], ['emblem', 'Emblema en el pecho']],
  sleeves: [['auto', 'Según prenda'], ['none', 'Sin mangas'], ['short', 'Cortas'], ['long', 'Largas']],
  legwear: [['auto', 'Según prenda'], ['pants', 'Pantalón'], ['shorts', 'Shorts'], ['stockings', 'Medias altas'], ['leggings', 'Mallas'], ['bare', 'Piernas desnudas']],
  boots: [['boots', 'Botas'], ['tall', 'Botas altas'], ['shoes', 'Zapatos'], ['sandals', 'Sandalias'], ['none', 'Descalzo']],
  gloves: [['none', 'Sin guantes'], ['full', 'Guantes'], ['fingerless', 'Sin dedos']],
  belt: [['belt', 'Cinturón'], ['pouch', 'Cinturón y bolsa'], ['sash', 'Faja'], ['bandolier', 'Bandolera'], ['none', 'Ninguno']],
  neck: [['none', 'Nada'], ['choker', 'Gargantilla'], ['pendant', 'Colgante'], ['amulet', 'Amuleto'], ['chain', 'Cadena'], ['collar', 'Cuello alto']],
  bracers: [['none', 'Ninguno'], ['bracers', 'Brazales'], ['bangles', 'Pulseras'], ['both', 'Brazales y pulseras']],
  cape: B, scarf: B, helm: B,
  attire: [[0, 'Harapienta'], [1, 'Sencilla'], [2, 'Cuidada'], [3, 'Elegante']],
  groom: [[0, 'Desaliñado'], [1, 'Normal'], [2, 'Aseado'], [3, 'Impecable']],
  muscle: [[0, 'Frágil'], [1, 'Delgado'], [2, 'Tonificado'], [3, 'Musculoso'], [4, 'Hercúleo']],
  bust: [[0, 'Plano'], [1, 'Pequeño'], [2, 'Medio'], [3, 'Grande'], [4, 'Muy grande']],
  hips: [[0, 'Estrechas'], [1, 'Ajustadas'], [2, 'Medias'], [3, 'Anchas'], [4, 'Muy anchas']],
  waist: [[0, 'Muy fina'], [1, 'Fina'], [2, 'Media'], [3, 'Ancha'], [4, 'Robusta']],
  shoulders: [[0, 'Estrechos'], [1, 'Delgados'], [2, 'Medios'], [3, 'Anchos'], [4, 'Muy anchos']] };

export const PRESETS = [
  { n: 'Espadachín de pelo azul', sex: 'm', hair: 'short', hairColor: '#2a4a8a', eyeColor: '#58a8e8', eyes: 'up', brows: 'angled', mouth: 'smirk', outfit: 'coat', cloth1: '#2a2a32', cloth2: '#3a3a4a', cloth3: '#c8932f', pattern: 'trim', muscle: 3, boots: 'tall', scarf: true, scarfColor: '#c83a3a' },
  { n: 'Maga de cabello rosa', sex: 'f', hair: 'twin', hairColor: '#f4a0c0', hairTip: '#b07ae0', hairMode: 'ombre', eyeColor: '#8a4ae0', eyes: 'starry', mouth: 'cat', blush: 2, outfit: 'dress', cloth1: '#7a5ad8', cloth2: '#4a3a8a', cloth3: '#e8d070', pattern: 'trim', hairAcc: 'ribbon', accColor: '#e8d070', legwear: 'stockings', boots: 'shoes', bust: 2 },
  { n: 'Guerrera pelirroja', sex: 'f', hair: 'pony', hairColor: '#b5361f', eyeColor: '#3a8a5a', eyes: 'almond', brows: 'angled', mouth: 'smirk', scar: 'cheek', outfit: 'jerkin', cloth1: '#7a5a3a', cloth2: '#4a3a2a', cloth3: '#c8932f', muscle: 3, bust: 2, gloves: 'fingerless', bracers: 'bracers', freckles: true, belt: 'pouch' },
  { n: 'Ladrón encapuchado', sex: 'm', hair: 'wild', hairColor: '#16100c', eyeColor: '#e0c83a', eyes: 'narrow', brows: 'angled', mouth: 'grin', outfit: 'tunic', cloth1: '#3a3a4a', cloth2: '#2a2a32', cloth3: '#8a2a2a', hat: 'hood', cape: true, capeColor: '#2a2a32', belt: 'bandolier', faceAcc: 'domino', muscle: 1 },
  { n: 'Sacerdotisa de cabello plateado', sex: 'f', hair: 'verylong', hairColor: '#c8ccd8', eyeColor: '#40d0d0', eyes: 'big', mouth: 'smile', expr: 'happy', outfit: 'robe', cloth1: '#f8f4ec', cloth2: '#e8e0d0', cloth3: '#c8932f', pattern: 'trim', hairAcc: 'circlet', neck: 'amulet', ears: 'long', bust: 3 },
  { n: 'Bárbaro rubio', sex: 'm', hair: 'undercut', hairColor: '#e0b45a', eyeColor: '#3a7ab8', eyes: 'normal', brows: 'thick', mouth: 'grin', beard: 'full', outfit: 'furs', cloth3: '#7a5a3a', muscle: 4, marks: 'warpaint', markColor: '#2a5a8a', gloves: 'none', boots: 'boots', shoulders: 4 },
  { n: 'Bardo de ojos felices', sex: 'n', hair: 'bob', hairColor: '#2aa8b0', eyeColor: '#2a2a2a', eyes: 'happy', mouth: 'open', expr: 'happy', blush: 1, outfit: 'noble', cloth1: '#7a2a6a', cloth2: '#2a2a32', cloth3: '#e8d070', pattern: 'trim', hat: 'beret', earring: 'dangle', boots: 'tall' },
  { n: 'Chica gato aventurera', sex: 'f', hair: 'layered', hairColor: '#e8602a', eyeColor: '#78c868', eyes: 'up', mouth: 'cat', blush: 1, beastEars: 'cat', tail: 'cat', outfit: 'vest', cloth1: '#2a7a7a', cloth2: '#ece4d2', cloth3: '#c8932f', marks: 'whiskers', markColor: '#6a3a24', legwear: 'shorts', boots: 'shoes', gloves: 'fingerless', bust: 2 } ];

export function defaultLook(raceId = 'human', sex = 'n') {
  const tiefling = raceId === 'tiefling', dragon = raceId === 'dragonborn', orc = raceId === 'halforc';
  return { sex, face: 'oval', skin: tiefling ? '#c8445a' : dragon ? '#a8d08d' : orc ? '#8aa87a' : pick(SKIN_TONES.slice(0, 6)), eyes: 'normal', eyeColor: pick(EYE_COLORS), eyeColor2: '', pupil: 'round', lash: 'normal', crease: false, eyeshadow: '',
    brows: 'straight', browColor: '', expr: 'neutral', nose: 'small', mouth: 'smile', lips: '', blush: 0, freckles: false, mole: '', marks: 'none', markColor: '#b82838', faceAcc: 'none', earring: 'none',
    ears: 'auto', beastEars: 'none', horns: 'auto', tail: 'auto', scar: 'none', tattoo: 'none',
    hair: sex === 'f' ? 'long' : 'short', bangs: 'auto', hairColor: pick(HAIR_COLORS.slice(0, 9)), hairMode: 'solid', hairTip: '#f4a0c0', hairStreak: '#f1e2a8', ahoge: false, hairAcc: 'none', accColor: '#c83a3a', hat: 'none', beard: 'none', beardColor: '',
    outfit: 'tunic', cloth1: '#8a2a2a', cloth2: '#5a4a3a', cloth3: '#c8932f', pattern: 'none', sleeves: 'auto', legwear: 'auto', boots: 'boots', bootColor: '#5a3a24', gloves: 'none', gloveColor: '', belt: 'belt', neck: 'none', bracers: 'none', cape: false, capeColor: '', scarf: false, scarfColor: '', helm: false, shieldColor: '', hornColor: '',
    attire: 1, groom: 1, muscle: 1, bust: sex === 'f' ? 2 : 0, hips: 2, waist: 2, shoulders: 2, eyeSize: 2, eyeTilt: 2, eyeGap: 2, color: '#c0392b', emoji: '🧙', notes: '', hairTxt: '', eyesTxt: '', skinTxt: '' };
}
export function ensureLook(c) {
  const d = defaultLook(c.raceId, 'n'); c.look = { ...d, ...(c.look || {}) };
  for (const k of Object.keys(OPT)) { if (!OPT[k].some(o => String(o[0]) === String(c.look[k]))) c.look[k] = d[k]; }
  if (c.look.mouth === 'neutral' && !c.look._m) { /* compat */ }
  return c.look;
}
export function randomLook(raceId) {
  const sex = pick(['f', 'm', 'n']); const l = defaultLook(raceId, sex);
  for (const k of ['face', 'eyes', 'brows', 'nose', 'mouth', 'hair', 'expr', 'lash', 'bangs']) l[k] = pick(OPT[k])[0];
  l.eyeColor = pick(EYE_COLORS); l.hairColor = pick(HAIR_COLORS); l.cloth1 = pick(CLOTH_COLORS); l.cloth2 = pick(CLOTH_COLORS); l.cloth3 = pick(CLOTH_COLORS); l.accColor = pick(CLOTH_COLORS);
  l.muscle = rnd(4); l.bust = sex === 'f' ? rnd(4) - 1 : sex === 'n' ? rnd(2) - 1 : 0; l.bust = clamp(l.bust, 0, 4); l.beard = sex === 'f' ? 'none' : pick(['none', 'none', 'stubble', 'mustache', 'goatee', 'full']);
  if (rnd(5) === 1) l.scar = pick(OPT.scar.slice(1))[0]; if (rnd(6) === 1) l.tattoo = pick(OPT.tattoo.slice(1))[0]; l.attire = rnd(4) - 1; l.groom = rnd(4) - 1; l.lips = pick(LIP_COLORS);
  l.outfit = sex === 'f' ? pick(['dress', 'tunic', 'robe', 'vest', 'noble', 'jerkin']) : pick(['tunic', 'robe', 'vest', 'coat', 'noble', 'jerkin', 'gi']);
  l.pattern = pick(['none', 'none', 'trim', 'stripes']); l.boots = pick(['boots', 'tall', 'shoes']); l.belt = pick(['belt', 'pouch', 'sash']); if (rnd(4) === 1) l.hat = pick(['hood', 'beret', 'cap']); if (rnd(5) === 1) l.faceAcc = pick(['glasses_round', 'glasses_square', 'monocle']);
  l.blush = rnd(3) - 1; l.freckles = rnd(5) === 1; l.hips = rnd(4) - 1; l.waist = rnd(4) - 1; l.shoulders = sex === 'm' ? rnd(3) + 1 : rnd(4) - 1; l.hips = clamp(l.hips, 0, 4); l.waist = clamp(l.waist, 0, 4); l.shoulders = clamp(l.shoulders, 0, 4);
  if (rnd(8) === 1) l.hairMode = pick(['ombre', 'tips', 'streaks']); l.ahoge = rnd(8) === 1; return l;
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
