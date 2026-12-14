// Gente del mundo: aldeanos, viajeros y habitantes con aspecto único (ninguno se repite) y oficio propio.
import { RACES } from './data.js';
import { rnd, pick, clamp, randomBody, uid } from './rules.js';
import { OPT, defaultLook, randomLook, genTaste } from './looks.js';

const NAT_HAIR = ['#16100c', '#2b1d16', '#3b2a1e', '#6b4423', '#a2662a', '#c98a3a', '#e0b45a', '#f1e2a8', '#b5361f', '#8a8a92', '#e8602a', '#3b2a1e', '#6b4423'];
const NAT_EYES = ['#3b2a1e', '#6b4a2a', '#a8742a', '#3a7ab8', '#58a8e8', '#3a8a5a', '#78c868', '#8a8a3a', '#7a7a8a', '#2a2a2a', '#6b4a2a', '#3b2a1e'];
const EARTHY = ['#8a2a2a', '#b5651d', '#c8932f', '#3a7a3a', '#2a5a8a', '#7a5a3a', '#5a5a5a', '#e8e0d0', '#2a7a7a', '#7a2a6a', '#9a9aa8', '#78b858', '#c83a3a', '#e8d070', '#4a3a8a', '#f8f4ec', '#2a2a32'];
const FANTASY_HAIR = new Set(['spiky', 'shortspiky', 'longspiky', 'mohawk', 'wild']);
const SYL_A = ['Al', 'Be', 'Ca', 'De', 'El', 'Fa', 'Ga', 'Ha', 'Il', 'Jo', 'Ka', 'Lu', 'Ma', 'Ne', 'Or', 'Pe', 'Ra', 'Se', 'Ta', 'Ul', 'Va', 'Wi', 'Yo', 'Ze', 'Bro', 'Tha', 'Mor', 'Eri', 'Cor', 'Hil'];
const SYL_B = ['ric', 'na', 'wen', 'dra', 'lor', 'mir', 'sa', 'tan', 'vi', 'ren', 'dis', 'bert', 'la', 'ron', 'ta', 'el', 'mund', 'ven', 'dor', 'ki'];
const END_F = ['a', 'ia', 'ys', 'elle', 'wyn', 'ra', 'ina'], END_M = ['o', 'ric', 'dan', 'mund', 'ek', 'as', 'en', 'in'];
const SURN = ['del Molino', 'del Vado', 'Robledo', 'Piedrahonda', 'del Sauce', 'Altacolina', 'Rioclaro', 'Cardal', 'de la Fuente', 'Pradoverde', 'Bosquenegro', 'Tejedor', 'Hierbabuena', 'Cuervo', 'Vientoleste'];
export const makeName = (sex, used) => { for (let i = 0; i < 20; i++) { const n = pick(SYL_A) + (rnd(3) > 1 ? pick(SYL_B) : '') + pick(sex === 'f' ? END_F : END_M), full = rnd(3) === 1 ? n + ' ' + pick(SURN) : n; if (!used.has(full)) { used.add(full); return full; } } return pick(SYL_A) + pick(SYL_B) + rnd(99); };

// [rol, sexo preferido, personalidades, voz]
const CATALOG = {
  village: [['campesino', 'm', ['trabajador y terco', 'amable y charlatán', 'callado y desconfiado'], 'habla pausado, con refranes del campo'], ['campesina', 'f', ['trabajadora y práctica', 'cotilla y alegre', 'cansada pero cálida'], 'habla rápido y mezcla chismes con consejos'],
    ['leñador', 'm', ['fuerte y parco en palabras', 'bromista y ruidoso'], 'voz grave, frases cortas'], ['pastora', 'f', ['soñadora y tímida', 'observadora y sabia'], 'habla bajito, mira al horizonte'], ['panadera', 'f', ['maternal y mandona', 'risueña'], 'llama "cariño" a todos'],
    ['herrero', 'm', ['seco y orgulloso', 'amigable y sudoroso'], 'frases cortas y directas'], ['curandera', 'f', ['serena y enigmática', 'regañona y bondadosa'], 'habla con calma, receta infusiones'], ['pescador', 'm', ['paciente y supersticioso', 'cuentista exagerado'], 'cuenta historias del "pez que se escapó"'],
    ['molinero', 'm', ['avaro y astuto', 'rechoncho y afable'], 'regatea hasta el saludo'], ['tejedora', 'f', ['meticulosa y callada', 'cotilla'], 'habla mientras teje, sin mirarte'], ['carpintero', 'm', ['metódico y quejica', 'alegre'], 'mide todo con los ojos'], ['cazadora', 'f', ['callada y observadora', 'dura y directa'], 'susurra, pocas palabras'],
    ['niño', 'm', ['curioso y revoltoso', 'asustadizo'], 'habla atropellado, hace mil preguntas'], ['niña', 'f', ['inquieta y valiente', 'tímida'], 'se esconde tras sus manos al hablar'], ['anciano', 'm', ['nostálgico y gruñón', 'sabio y lento'], 'cuenta "cuando yo era joven"'], ['anciana', 'f', ['mordaz y cariñosa', 'misteriosa'], 'habla con refranes antiguos'],
    ['aldeano', 'any', ['despreocupado', 'receloso con forasteros', 'hablador'], 'habla campechano'], ['aldeana', 'f', ['amable', 'ocupada y distraída'], 'habla campechano'], ['guardia', 'any', ['cansado y desconfiado', 'orgulloso de su puesto'], 'formal y cortante'], ['tabernero', 'm', ['cálido y chismoso', 'cínico'], 'habla campechano, con refranes'], ['sacerdotisa', 'f', ['serena y enigmática'], 'habla con calma y metáforas']],
  city: [['mercader', 'any', ['astuto y encantador', 'impaciente'], 'siempre regatea y adula'], ['guardia', 'any', ['cansado y desconfiado', 'estricto'], 'formal y cortante'], ['bardo', 'any', ['bromista y dramático', 'melancólico'], 'rima de vez en cuando'], ['noble', 'any', ['altivo y aburrido', 'curioso y generoso'], 'habla con elegancia'], ['sacerdote', 'any', ['sereno', 'severo'], 'habla con calma y metáforas'], ['artesano', 'any', ['meticuloso', 'orgulloso de su obra'], 'habla de su oficio'], ['mendigo', 'any', ['astuto y lastimero', 'sabio y harapiento'], 'susurra rumores a cambio de monedas'], ['panadero', 'm', ['afable'], 'llama "amigo" a todos'], ['escribano', 'any', ['pedante', 'tímido'], 'precisa cada palabra'], ['mozo de cuadra', 'm', ['simpático', 'callado'], 'huele a caballo y habla de ellos'], ['niña', 'f', ['inquieta'], 'corretea'], ['niño', 'm', ['revoltoso'], 'corretea']],
  road: [['viajero', 'any', ['cansado y amable', 'receloso'], 'habla de caminos y posadas'], ['buhonero', 'any', ['hablador y pícaro', 'cansado'], 'pregona su mercancía'], ['peregrino', 'any', ['devoto y sereno', 'perdido'], 'habla de su destino sagrado'], ['mensajero', 'any', ['apresurado', 'orgulloso de su misión'], 'habla rápido y mira atrás'], ['pastor', 'any', ['paciente'], 'habla con su perro más que con la gente'], ['campesino', 'any', ['callado'], 'habla pausado'], ['cazador', 'any', ['callado y observador'], 'susurra, pocas palabras']],
  forest: [['leñador', 'any', ['fuerte y reservado', 'bromista'], 'voz grave, frases cortas'], ['cazador', 'any', ['callado y observador', 'astuto'], 'susurra, pocas palabras'], ['herborista', 'any', ['distraída y sabia', 'excéntrica'], 'habla con las plantas'], ['ermitaño', 'any', ['extraño y sabio', 'desconfiado'], 'habla en acertijos'], ['niño', 'any', ['aventurero'], 'recoge bayas y hace preguntas'], ['carbonero', 'any', ['hosco y negro de hollín'], 'tose entre frases']] };
const RUMORS = ['en {L} se ven luces extrañas de noche', 'los lobos han bajado hasta {L} este invierno', 'un forastero rico se alojó cerca de {L} y pregunta por reliquias', 'alguien vio sombras moverse en {L}', 'los precios en {L} se han disparado', 'una caravana desapareció cerca de {L}', 'hay un tesoro enterrado cerca de {L}, dicen', 'el ganado enferma desde que se abrió {L}'];
const SECRETS = ['debe dinero a una banda de ladrones', 'vio algo terrible por la noche y calla', 'esconde que su hijo se fue con bandidos', 'roba un poco de la caja del pueblo', 'es más rico de lo que aparenta', 'sabe dónde se esconde un fugitivo', 'finge no saber leer', 'añora un amor que no volvió', 'tiene miedo de algo que vive en el bosque', 'guarda una moneda vieja con un símbolo extraño'];

/* ---------- especificaciones de aspecto por oficio ---------- */
const SPECS = [
  { re: /niñ[oa]|crío/, child: 1, outfit: ['tunic', 'dress', 'vest'], attire: [0, 1], muscle: [0, 0] },
  { re: /guardia|soldado|capit|vigía/, armor: ['chainshirt', 'leather', 'studded', 'breastplate'], shield: .5, weapon: ['spear', 'shortsword', 'longsword'], muscle: [2, 3], outfit: ['tunic', 'coat'], attire: [1, 2], hat: ['none', 'none', 'cap'] },
  { re: /herrer/, weapon: ['warhammer'], muscle: [3, 4], outfit: ['vest', 'jerkin'], attire: [1, 1], beard: .7, bracers: 'bracers', shoulders: [3, 4] },
  { re: /sacerdot|clérig|monj|acólit|peregrin/, outfit: ['robe'], attire: [2, 3], groom: [2, 3], weapon: ['mace', 'quarterstaff'], neck: ['amulet', 'pendant'], muscle: [0, 1], hat: ['none', 'hood'] },
  { re: /mercader|noble|banquer|comerci|escribano/, outfit: ['noble', 'coat', 'vest'], attire: [3, 3], groom: [2, 3], neck: ['pendant', 'chain', 'none'], hat: ['beret', 'none'], weapon: ['dagger', 'rapier'], muscle: [0, 1] },
  { re: /posader|tabern/, outfit: ['vest', 'tunic'], muscle: [2, 3], weapon: ['club'], attire: [1, 2] },
  { re: /ermita|anciano|anciana|viej|abuel|mendig/, old: 1, outfit: ['robe', 'tunic', 'coat'], attire: [0, 1], groom: [0, 1], weapon: ['quarterstaff'], muscle: [0, 1] },
  { re: /bardo|juglar|músic/, outfit: ['noble', 'vest', 'coat'], attire: [2, 3], weapon: ['rapier'], hat: ['beret', 'none'], earring: ['hoop', 'dangle', 'stud'], muscle: [1, 2] },
  { re: /cazador|explorador|guía|rastread/, armor: ['leather', 'hide'], weapon: ['shortbow', 'longbow'], outfit: ['tunic', 'jerkin'], hat: ['hood', 'cap', 'none'], cape: .4, muscle: [1, 2], attire: [1, 1] },
  { re: /leñador|carbonero/, weapon: ['handaxe'], muscle: [3, 4], outfit: ['vest', 'jerkin'], beard: .7, attire: [0, 1] },
  { re: /curander|herbor|botic/, outfit: ['robe', 'dress', 'vest'], neck: ['pendant'], hat: ['hood', 'none'], attire: [1, 2], weapon: ['quarterstaff'], muscle: [0, 1], scarf: .4 },
  { re: /pescador|pastor/, outfit: ['tunic', 'vest', 'jerkin'], hat: ['straw', 'cap', 'straw'], attire: [0, 1], weapon: ['quarterstaff'], muscle: [1, 2] },
  { re: /campesin|aldean|molinero|panader|mozo/, outfit: ['tunic', 'vest', 'jerkin', 'dress'], attire: [0, 1], hat: ['straw', 'none', 'cap', 'none'], weapon: ['club'], muscle: [1, 3] },
  { re: /tejedor|artesan|carpinter|costurer/, outfit: ['tunic', 'vest', 'dress'], attire: [1, 2], weapon: ['dagger'], muscle: [1, 2] },
  { re: /mensajer|viajer|buhonero/, outfit: ['coat', 'tunic', 'vest'], cape: .6, hat: ['hood', 'cap', 'none'], attire: [0, 2], weapon: ['dagger', 'quarterstaff'], muscle: [1, 2], belt: 'pouch' }];
const GENERIC = { outfit: ['tunic', 'vest', 'dress'], attire: [0, 2], weapon: ['club', 'dagger'], muscle: [1, 2] };
const RACE_POOL = ['human', 'human', 'human', 'human', 'human', 'human', 'halfling', 'halfling', 'dwarf', 'dwarf', 'elf', 'gnome', 'halfelf', 'halfelf', 'halforc', 'tiefling', 'dragonborn'];
const between = ([a, b]) => a + rnd(b - a + 1) - 1;

const SIG = ['hair', 'bangs', 'hairColor', 'eyes', 'eyeColor', 'mouth', 'face', 'skin', 'outfit', 'cloth1', 'brows', 'nose', 'beard', 'hat', 'hairAcc', 'marks'];
const sigOf = l => SIG.map(k => String(l[k]));
const dist = (a, b) => { let d = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d++; return d; };

// Genera un aspecto que difiera lo máximo posible de los ya usados en este mundo.
export function lookFor(role, raceId, sexHint, used) {
  const spec = SPECS.find(s => s.re.test(role.toLowerCase())) || GENERIC, rr = RACES[raceId];
  let best = null, bestD = -1;
  for (let t = 0; t < 36; t++) {
    const sex = sexHint === 'any' ? pick(['f', 'm', 'f', 'm', 'n']) : sexHint, l = randomLook(raceId); l.sex = sex;
    const exotic = ['tiefling', 'dragonborn', 'halforc'].includes(raceId);
    l.hairColor = pick(NAT_HAIR); l.eyeColor = rnd(14) === 1 ? pick(['#40d0d0', '#e0709a', '#8a4ae0', '#e8602a']) : pick(NAT_EYES); l.lips = rnd(4) === 1 ? pick(['#c8605a', '#8a2a3a', '#d8788a']) : '';
    l.cloth1 = pick(EARTHY); l.cloth2 = pick(EARTHY); l.cloth3 = pick(EARTHY); l.accColor = pick(EARTHY); l.bootColor = pick(['#5a3a24', '#2a2a32', '#8a5a30', '#4a2a1a']);
    l.pattern = pick(['none', 'none', 'none', 'trim', 'stripes', 'plaid', 'dots']); l.boots = pick(['boots', 'shoes', 'sandals', 'boots', 'tall']); l.belt = pick(['belt', 'belt', 'pouch', 'sash', 'none']);
    do { l.hair = pick(OPT.hair)[0]; } while (FANTASY_HAIR.has(l.hair) && rnd(12) > 1);
    if (spec.old) { l.hair = pick(['balding', 'bald', 'buzz', 'long', 'bun', 'bunlong', 'short', 'sidecrop', 'wavy', 'crop']); } if (sex === 'f') { l.beard = 'none'; l.bust = clamp(l.bust || rnd(3), 1, 3); } else l.bust = 0;
    if (sex !== 'f' && !spec.child) l.beard = rnd(100) / 100 < (spec.beard ?? .3) ? pick(['stubble', 'mustache', 'goatee', 'full', 'long', 'braided']) : 'none'; if (spec.child) l.beard = 'none';
    if (spec.outfit) l.outfit = pick(spec.outfit); if (sex === 'm' && l.outfit === 'dress') l.outfit = 'tunic'; if (sex === 'f' && rnd(3) === 1 && spec.outfit?.includes('dress')) l.outfit = 'dress';
    l.attire = between(spec.attire || [0, 2]); l.groom = spec.groom ? between(spec.groom) : rnd(4) - 1; l.muscle = between(spec.muscle || [1, 2]); if (spec.shoulders) l.shoulders = between(spec.shoulders);
    l.hat = spec.hat ? pick(spec.hat) : (rnd(8) === 1 ? pick(['hood', 'beret', 'cap', 'straw']) : 'none'); if (spec.neck) l.neck = pick(spec.neck); if (spec.earring) l.earring = pick(spec.earring); if (spec.bracers) l.bracers = spec.bracers; if (spec.scarf && rnd(100) / 100 < spec.scarf) l.scarf = true; if (spec.cape && rnd(100) / 100 < spec.cape) l.cape = true; if (spec.belt) l.belt = spec.belt;
    l.faceAcc = rnd(14) === 1 ? pick(['glasses_round', 'glasses_square', 'monocle', 'eyepatch', 'bandage']) : 'none'; l.freckles = rnd(6) === 1; l.blush = rnd(5) === 1 ? 1 : 0; l.expr = pick(['neutral', 'neutral', 'happy', 'serious', 'sad', 'shy', 'smug']);
    l.marks = rnd(14) === 1 ? pick(['stripes', 'dots']) : 'none'; l.scar = rnd(8) === 1 ? pick(['eye', 'cheek', 'mouth']) : 'none'; l.helm = false; l.hairAcc = (sex !== 'm' && rnd(5) === 1) ? pick(['ribbon', 'headband', 'clip', 'flower']) : (rnd(14) === 1 ? 'bandana' : 'none');
    l.ahoge = rnd(12) === 1; l.hairMode = rnd(25) === 1 ? 'tips' : 'solid'; l.eyeSize = rnd(5) - 1; l.eyeTilt = rnd(5) - 1; l.eyeGap = rnd(5) - 1; l.crease = rnd(4) === 1; l.mole = rnd(10) === 1 ? pick(['left', 'right']) : '';
    if (spec.child) { l.hair = pick(['cropbangs', 'pony', 'twinshort', 'bowl', 'messycrop', 'short', 'bob', 'twin', 'sidecrop', 'ponyshort', 'bobwavy']); l.muscle = 0; l.bust = 0; l.eyeSize = Math.max(l.eyeSize, 3); l.freckles = rnd(2) === 1; l.expr = pick(['happy', 'shy', 'neutral', 'surprised']); l.mouth = pick(['smile', 'open', 'o', 'dimple', 'toothy', 'wide', 'tiny', 'cat', 'snaggle']); }
    const sig = sigOf(l); let md = 99; for (const u of used) md = Math.min(md, dist(sig, u)); if (md > bestD) { bestD = md; best = l; } if (md >= 8) break;
  }
  used.push(sigOf(best)); if (used.length > 160) used.shift();
  return { look: best, spec };
}
function bodyFor(raceId, spec) {
  const r = RACES[raceId], b = randomBody(raceId), span = r.age[1] - r.age[0];
  if (spec.child) { b.h = Math.round(r.h[0] * (.62 + rnd(18) / 100)); b.w = Math.round(r.w[0] * .6); b.age = Math.round(r.age[0] * .5); }
  else if (spec.old) b.age = Math.round(r.age[0] + span * (.72 + rnd(22) / 100)); else b.age = Math.round(r.age[0] + span * (.04 + rnd(50) / 100));
  return b;
}
export function appFor(npc, used) {
  const raceId = npc.raceHint || pick(RACE_POOL), sexHint = npc.sexHint || 'any';
  const { look, spec } = lookFor(npc.role || 'aldeano', raceId, sexHint, used);
  const armor = spec.armor ? pick(spec.armor) : 'none';
  return { raceId, body: bodyFor(raceId, spec), look, armor, shield: !!(spec.shield && rnd(100) / 100 < spec.shield), weapon: pick(spec.weapon || ['club']) };
}
export function ensureNpcLooks(world) {
  world.looksUsed ||= [];
  const names = new Set(world.npcs.map(n => n.name));
  for (const n of world.npcs) { if (!n.app) n.app = appFor(n, world.looksUsed); if (!n.taste) n.taste = genTaste(n.role); }
}
// Puebla un lugar la primera vez que se visita.
export function populate(world, loc) {
  if (loc.populated) return; loc.populated = true; world.looksUsed ||= [];
  const kind = loc.type === 'ciudad' ? 'city' : loc.type === 'aldea' ? 'village' : ['camino', 'montaña', 'pantano'].includes(loc.type) ? 'road' : loc.type === 'bosque' ? 'forest' : null; if (!kind) return;
  const n = { village: 7 + rnd(4), city: 10 + rnd(4), road: rnd(3), forest: rnd(3) - 1 }[kind]; if (kind === 'village' || kind === 'city') { /* siempre un guardia, tabernero y sacerdotisa */ }
  const used = new Set(world.npcs.map(x => x.name)), cat = CATALOG[kind], must = kind === 'village' ? ['tabernero', 'herrero', 'sacerdotisa', 'guardia'] : [];
  const others = world.locations.filter(l => l.id !== loc.id);
  for (let i = 0; i < n; i++) {
    const row = i < must.length ? cat.find(c => c[0] === must[i]) : pick(cat), [role, sx, pers, voice] = row, sex = sx === 'any' ? pick(['f', 'm']) : sx;
    const npc = { id: 'n' + uid(), name: makeName(sex, used), role, personality: pick(pers), voice, knows: pick(RUMORS).replace('{L}', others.length ? pick(others).name : 'el bosque'), secret: pick(SECRETS), loc: loc.id, sexHint: sex, minor: true };
    npc.app = appFor(npc, world.looksUsed); npc.taste = genTaste(role); delete npc.sexHint; world.npcs.push(npc);
  }
}
