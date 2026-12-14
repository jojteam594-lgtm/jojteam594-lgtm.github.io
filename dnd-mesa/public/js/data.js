// Datos de reglas basados en el SRD 5.1 de D&D (licencia CC-BY-4.0, Wizards of the Coast).
// Solo se usa contenido del SRD: nada de contenido propietario fuera de él.
export const ABILITIES = [
  ['str', 'Fuerza'], ['dex', 'Destreza'], ['con', 'Constitución'],
  ['int', 'Inteligencia'], ['wis', 'Sabiduría'], ['cha', 'Carisma']];

export const SKILLS = {
  acrobatics: ['Acrobacias', 'dex'], animal: ['Trato con animales', 'wis'], arcana: ['Arcanos', 'int'],
  athletics: ['Atletismo', 'str'], deception: ['Engaño', 'cha'], history: ['Historia', 'int'],
  insight: ['Perspicacia', 'wis'], intimidation: ['Intimidación', 'cha'], investigation: ['Investigación', 'int'],
  medicine: ['Medicina', 'wis'], nature: ['Naturaleza', 'int'], perception: ['Percepción', 'wis'],
  performance: ['Interpretación', 'cha'], persuasion: ['Persuasión', 'cha'], religion: ['Religión', 'int'],
  sleight: ['Juego de manos', 'dex'], stealth: ['Sigilo', 'dex'], survival: ['Supervivencia', 'wis'] };

// alturas en cm, pesos en kg
export const RACES = {
  human: { name: 'Humano', bonus: { str: 1, dex: 1, con: 1, int: 1, wis: 1, cha: 1 }, speed: 30, size: 'M', h: [150, 195], w: [50, 110], age: [18, 80], skills: [], note: 'Versátil: +1 a todo.' },
  dwarf: { name: 'Enano (de las colinas)', bonus: { con: 2, wis: 1 }, speed: 25, size: 'M', h: [125, 150], w: [60, 95], age: [30, 300], skills: [], hpPerLevel: 1, note: 'Visión en la oscuridad, resistencia al veneno, dureza enana.' },
  elf: { name: 'Elfo (alto)', bonus: { dex: 2, int: 1 }, speed: 30, size: 'M', h: [150, 190], w: [45, 80], age: [100, 700], skills: ['perception'], note: 'Visión en la oscuridad, sentidos agudos, ventaja contra encantamiento.' },
  halfling: { name: 'Mediano (piesligeros)', bonus: { dex: 2, cha: 1 }, speed: 25, size: 'S', h: [85, 110], w: [15, 25], age: [20, 150], skills: [], note: 'Suerte (repite 1 naturales), valiente, sigiloso.' },
  dragonborn: { name: 'Dracónido', bonus: { str: 2, cha: 1 }, speed: 30, size: 'M', h: [180, 210], w: [100, 160], age: [15, 80], skills: [], note: 'Aliento de dragón y resistencia a su elemento.' },
  gnome: { name: 'Gnomo (de las rocas)', bonus: { int: 2, con: 1 }, speed: 25, size: 'S', h: [90, 120], w: [16, 24], age: [40, 450], skills: [], note: 'Astucia gnoma: ventaja en salvaciones mentales de INT/SAB/CAR.' },
  halfelf: { name: 'Semielfo', bonus: { cha: 2, dex: 1, con: 1 }, speed: 30, size: 'M', h: [150, 190], w: [50, 90], age: [20, 180], skills: [], note: 'Linaje feérico, visión en la oscuridad.' },
  halforc: { name: 'Semiorco', bonus: { str: 2, con: 1 }, speed: 30, size: 'M', h: [165, 205], w: [70, 130], age: [14, 75], skills: ['intimidation'], note: 'Resistencia implacable, ataques salvajes.' },
  tiefling: { name: 'Tiefling', bonus: { cha: 2, int: 1 }, speed: 30, size: 'M', h: [150, 190], w: [50, 100], age: [18, 100], skills: [], note: 'Resistencia al fuego, visión en la oscuridad, legado infernal.' } };

export const WEAPONS = {
  club: { name: 'Garrote', dmg: '1d4', type: 'melee' }, dagger: { name: 'Daga', dmg: '1d4', type: 'melee', finesse: true },
  handaxe: { name: 'Hacha de mano', dmg: '1d6', type: 'melee' }, javelin: { name: 'Jabalina', dmg: '1d6', type: 'melee' },
  mace: { name: 'Maza', dmg: '1d6', type: 'melee' }, quarterstaff: { name: 'Bastón', dmg: '1d6', type: 'melee' },
  spear: { name: 'Lanza', dmg: '1d6', type: 'melee' }, shortsword: { name: 'Espada corta', dmg: '1d6', type: 'melee', finesse: true },
  scimitar: { name: 'Cimitarra', dmg: '1d6', type: 'melee', finesse: true }, rapier: { name: 'Estoque', dmg: '1d8', type: 'melee', finesse: true },
  longsword: { name: 'Espada larga', dmg: '1d8', type: 'melee' }, warhammer: { name: 'Martillo de guerra', dmg: '1d8', type: 'melee' },
  greataxe: { name: 'Gran hacha', dmg: '1d12', type: 'melee' }, greatsword: { name: 'Espadón', dmg: '2d6', type: 'melee' },
  sling: { name: 'Honda', dmg: '1d4', type: 'ranged', range: 30 }, shortbow: { name: 'Arco corto', dmg: '1d6', type: 'ranged', range: 80 },
  lightxbow: { name: 'Ballesta ligera', dmg: '1d8', type: 'ranged', range: 80 }, longbow: { name: 'Arco largo', dmg: '1d8', type: 'ranged', range: 150 } };

export const ARMOR = {
  none: { name: 'Sin armadura', base: 10, dex: 'full', kg: 0 }, padded: { name: 'Acolchada', base: 11, dex: 'full', kg: 4 },
  leather: { name: 'Cuero', base: 11, dex: 'full', kg: 5 }, studded: { name: 'Cuero tachonado', base: 12, dex: 'full', kg: 6.5 },
  hide: { name: 'Pieles', base: 12, dex: 2, kg: 6 }, chainshirt: { name: 'Camisote de mallas', base: 13, dex: 2, kg: 10 },
  breastplate: { name: 'Coraza', base: 14, dex: 2, kg: 10 }, chainmail: { name: 'Cota de mallas', base: 16, dex: 0, kg: 27, heavy: true },
  splint: { name: 'Bandas', base: 17, dex: 0, kg: 30, heavy: true }, plate: { name: 'Placas', base: 18, dex: 0, kg: 32, heavy: true } };

export const CLASSES = {
  barbarian: { name: 'Bárbaro', hit: 12, saves: ['str', 'con'], pick: 2, skills: ['animal', 'athletics', 'intimidation', 'nature', 'perception', 'survival'], weapon: 'greataxe', armor: 'none', prio: ['str', 'con', 'dex', 'wis', 'cha', 'int'], feature: 'rage', desc: 'Furia: +2 al daño cuerpo a cuerpo y resistencia a daño físico.' },
  bard: { name: 'Bardo', hit: 8, saves: ['dex', 'cha'], pick: 3, skills: ['acrobatics','animal','arcana','athletics','deception','history','insight','intimidation','investigation','medicine','nature','perception','performance','persuasion','religion','sleight','stealth','survival'], anySkill: true, weapon: 'rapier', armor: 'leather', prio: ['cha', 'dex', 'con', 'wis', 'int', 'str'], caster: { ability: 'cha', cantrips: 2, known: 4, slots: 2, cantripList: ['vicious-mockery', 'light', 'mage-hand'], list: ['cure-wounds', 'healing-word', 'thunderwave'] }, desc: 'Magia, inspiración y labia.' },
  cleric: { name: 'Clérigo', hit: 8, saves: ['wis', 'cha'], pick: 2, skills: ['history', 'insight', 'medicine', 'persuasion', 'religion'], weapon: 'mace', armor: 'chainshirt', shield: true, prio: ['wis', 'con', 'str', 'cha', 'dex', 'int'], caster: { ability: 'wis', cantrips: 3, known: 4, slots: 2, cantripList: ['sacred-flame', 'guidance', 'light'], list: ['cure-wounds', 'healing-word', 'guiding-bolt', 'inflict-wounds'] }, desc: 'Sanador y guerrero divino.' },
  druid: { name: 'Druida', hit: 8, saves: ['int', 'wis'], pick: 2, skills: ['arcana', 'animal', 'insight', 'medicine', 'nature', 'perception', 'religion', 'survival'], weapon: 'quarterstaff', armor: 'leather', shield: true, prio: ['wis', 'con', 'dex', 'int', 'cha', 'str'], caster: { ability: 'wis', cantrips: 2, known: 4, slots: 2, cantripList: ['guidance', 'light'], list: ['cure-wounds', 'healing-word', 'thunderwave'] }, desc: 'Magia de la naturaleza.' },
  fighter: { name: 'Guerrero', hit: 10, saves: ['str', 'con'], pick: 2, skills: ['acrobatics', 'animal', 'athletics', 'history', 'insight', 'intimidation', 'perception', 'survival'], weapon: 'longsword', armor: 'chainmail', shield: true, prio: ['str', 'con', 'dex', 'wis', 'cha', 'int'], feature: 'secondwind', desc: 'Maestro de las armas. Tomar aliento: cura 1d10+1.' },
  monk: { name: 'Monje', hit: 8, saves: ['str', 'dex'], pick: 2, skills: ['acrobatics', 'athletics', 'history', 'insight', 'religion', 'stealth'], weapon: 'shortsword', armor: 'none', prio: ['dex', 'wis', 'con', 'str', 'cha', 'int'], desc: 'Artes marciales y agilidad (CA = 10 + DES + SAB).' },
  paladin: { name: 'Paladín', hit: 10, saves: ['wis', 'cha'], pick: 2, skills: ['athletics', 'insight', 'intimidation', 'medicine', 'persuasion', 'religion'], weapon: 'longsword', armor: 'chainmail', shield: true, prio: ['str', 'cha', 'con', 'wis', 'dex', 'int'], feature: 'layonhands', desc: 'Imposición de manos: reserva de 5 PG de curación.' },
  ranger: { name: 'Explorador', hit: 10, saves: ['str', 'dex'], pick: 3, skills: ['animal', 'athletics', 'insight', 'investigation', 'nature', 'perception', 'stealth', 'survival'], weapon: 'longbow', armor: 'studded', prio: ['dex', 'wis', 'con', 'str', 'int', 'cha'], desc: 'Cazador, rastreador, arquero.' },
  rogue: { name: 'Pícaro', hit: 8, saves: ['dex', 'int'], pick: 4, skills: ['acrobatics', 'athletics', 'deception', 'insight', 'intimidation', 'investigation', 'perception', 'performance', 'persuasion', 'sleight', 'stealth'], weapon: 'rapier', armor: 'leather', prio: ['dex', 'con', 'int', 'cha', 'wis', 'str'], feature: 'sneak', desc: 'Ataque furtivo: +1d6 una vez por combate.' },
  sorcerer: { name: 'Hechicero', hit: 6, saves: ['con', 'cha'], pick: 2, skills: ['arcana', 'deception', 'insight', 'intimidation', 'persuasion', 'religion'], weapon: 'dagger', armor: 'none', prio: ['cha', 'con', 'dex', 'wis', 'int', 'str'], caster: { ability: 'cha', cantrips: 4, known: 2, slots: 2, cantripList: ['fire-bolt', 'ray-of-frost', 'shocking-grasp', 'mage-hand', 'light'], list: ['magic-missile', 'burning-hands', 'thunderwave'] }, desc: 'Magia innata.' },
  warlock: { name: 'Brujo', hit: 8, saves: ['wis', 'cha'], pick: 2, skills: ['arcana', 'deception', 'history', 'intimidation', 'investigation', 'nature', 'religion'], weapon: 'dagger', armor: 'leather', prio: ['cha', 'con', 'dex', 'wis', 'int', 'str'], caster: { ability: 'cha', cantrips: 2, known: 2, slots: 1, cantripList: ['eldritch-blast', 'mage-hand', 'shocking-grasp'], list: ['inflict-wounds', 'burning-hands', 'thunderwave'] }, desc: 'Pacto con una entidad. Descarga sobrenatural.' },
  wizard: { name: 'Mago', hit: 6, saves: ['int', 'wis'], pick: 2, skills: ['arcana', 'history', 'insight', 'investigation', 'medicine', 'religion'], weapon: 'quarterstaff', armor: 'none', prio: ['int', 'con', 'dex', 'wis', 'cha', 'str'], caster: { ability: 'int', cantrips: 3, known: 6, slots: 2, cantripList: ['fire-bolt', 'ray-of-frost', 'shocking-grasp', 'mage-hand', 'light'], list: ['magic-missile', 'burning-hands', 'thunderwave', 'cure-wounds'] }, desc: 'Erudito arcano con libro de conjuros.' } };

// kind: attack (tirada de ataque), save (salvación del objetivo), auto, heal, util
export const SPELLS = {
  'fire-bolt': { name: 'Rayo de fuego', lvl: 0, kind: 'attack', dmg: '1d10', type: 'fuego', range: 120 },
  'ray-of-frost': { name: 'Rayo de escarcha', lvl: 0, kind: 'attack', dmg: '1d8', type: 'frío', range: 60 },
  'shocking-grasp': { name: 'Toque electrizante', lvl: 0, kind: 'attack', dmg: '1d8', type: 'rayo', range: 5 },
  'eldritch-blast': { name: 'Descarga sobrenatural', lvl: 0, kind: 'attack', dmg: '1d10', type: 'fuerza', range: 120 },
  'sacred-flame': { name: 'Llama sagrada', lvl: 0, kind: 'save', save: 'dex', dmg: '1d8', type: 'radiante', range: 60, half: false },
  'vicious-mockery': { name: 'Mofa cruel', lvl: 0, kind: 'save', save: 'wis', dmg: '1d4', type: 'psíquico', range: 60, half: false },
  'mage-hand': { name: 'Mano de mago', lvl: 0, kind: 'util', range: 30, text: 'Una mano espectral manipula un objeto a distancia.' },
  light: { name: 'Luz', lvl: 0, kind: 'util', range: 5, text: 'Un objeto emite luz brillante durante una hora.' },
  guidance: { name: 'Guía', lvl: 0, kind: 'util', range: 5, text: 'Un aliado suma 1d4 a su próxima prueba de característica.' },
  'magic-missile': { name: 'Proyectil mágico', lvl: 1, kind: 'auto', darts: 3, dmg: '1d4+1', type: 'fuerza', range: 120 },
  'burning-hands': { name: 'Manos ardientes', lvl: 1, kind: 'save', save: 'dex', dmg: '3d6', type: 'fuego', range: 15, half: true },
  thunderwave: { name: 'Ola atronadora', lvl: 1, kind: 'save', save: 'con', dmg: '2d8', type: 'trueno', range: 15, half: true },
  'guiding-bolt': { name: 'Rayo guía', lvl: 1, kind: 'attack', dmg: '4d6', type: 'radiante', range: 120 },
  'inflict-wounds': { name: 'Infligir heridas', lvl: 1, kind: 'attack', dmg: '3d10', type: 'necrótico', range: 5 },
  'cure-wounds': { name: 'Curar heridas', lvl: 1, kind: 'heal', heal: '1d8', range: 5 },
  'healing-word': { name: 'Palabra de curación', lvl: 1, kind: 'heal', heal: '1d4', range: 60 } };

// Bestiario SRD (valores estándar del SRD 5.1). atk: [nombre, bonus, daño]
export const MONSTERS = {
  rat: { name: 'Rata gigante', cr: '1/8', xp: 25, hp: 7, ac: 12, speed: 30, dex: 15, atk: ['Mordisco', 4, '1d4+2'], emoji: '🐀', color: '#8a7560' },
  kobold: { name: 'Kobold', cr: '1/8', xp: 25, hp: 5, ac: 12, speed: 30, dex: 15, atk: ['Daga', 4, '1d4+2'], emoji: '🦎', color: '#b5651d' },
  bandit: { name: 'Bandido', cr: '1/8', xp: 25, hp: 11, ac: 12, speed: 30, dex: 12, atk: ['Cimitarra', 3, '1d6+1'], emoji: '🗡️', color: '#6b4f3a' },
  goblin: { name: 'Goblin', cr: '1/4', xp: 50, hp: 7, ac: 15, speed: 30, dex: 14, atk: ['Cimitarra', 4, '1d6+2'], emoji: '👺', color: '#4f8a3c' },
  skeleton: { name: 'Esqueleto', cr: '1/4', xp: 50, hp: 13, ac: 13, speed: 30, dex: 14, atk: ['Espada corta', 4, '1d6+2'], emoji: '💀', color: '#c9c3b0' },
  zombie: { name: 'Zombi', cr: '1/4', xp: 50, hp: 22, ac: 8, speed: 20, dex: 6, atk: ['Golpe', 3, '1d6+1'], emoji: '🧟', color: '#6a8a6a' },
  wolf: { name: 'Lobo', cr: '1/4', xp: 50, hp: 11, ac: 13, speed: 40, dex: 15, atk: ['Mordisco', 4, '2d4+2'], emoji: '🐺', color: '#7d7d85' },
  gnoll: { name: 'Gnoll', cr: '1/2', xp: 100, hp: 22, ac: 15, speed: 30, dex: 14, atk: ['Lanza', 4, '1d6+2'], emoji: '🐕', color: '#a07a3a' },
  orc: { name: 'Orco', cr: '1/2', xp: 100, hp: 15, ac: 13, speed: 30, dex: 12, atk: ['Gran hacha', 5, '1d12+3'], emoji: '👹', color: '#557a4a' },
  spider: { name: 'Araña gigante', cr: '1', xp: 200, hp: 26, ac: 14, speed: 30, dex: 16, atk: ['Mordisco', 5, '1d8+3'], emoji: '🕷️', color: '#3b2f4a' },
  bugbear: { name: 'Osgo', cr: '1', xp: 200, hp: 27, ac: 16, speed: 30, dex: 14, atk: ['Lucero del alba', 4, '2d8+2'], emoji: '🐻', color: '#8a5a2a' },
  bear: { name: 'Oso pardo', cr: '1', xp: 200, hp: 34, ac: 11, speed: 40, dex: 10, atk: ['Zarpazo', 6, '1d8+4'], emoji: '🐻', color: '#5a3d2a' },
  ogre: { name: 'Ogro', cr: '2', xp: 450, hp: 59, ac: 11, speed: 40, dex: 8, atk: ['Garrote', 6, '2d8+4'], emoji: '🧌', color: '#7a6a3a' },
  owlbear: { name: 'Osolechuza', cr: '3', xp: 700, hp: 59, ac: 13, speed: 40, dex: 12, atk: ['Garras', 7, '2d8+5'], emoji: '🦉', color: '#6a5a4a' } };

export const BODY_BUILDS = [
  [16, 'Muy delgado'], [19, 'Delgado'], [22, 'Atlético / normal'], [26, 'Robusto'], [31, 'Corpulento'], [99, 'Muy corpulento']];

export const SRD_CREDIT = 'Este juego usa contenido del Documento de Referencia del Sistema 5.1 (SRD 5.1) de Wizards of the Coast LLC, bajo licencia Creative Commons Attribution 4.0 (CC-BY-4.0).';
