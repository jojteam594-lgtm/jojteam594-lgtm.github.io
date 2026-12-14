import { RACES, CLASSES, SKILLS, WEAPONS, ARMOR, SPELLS, ABILITIES, BODY_BUILDS } from './data.js';

export const mod = s => Math.floor((s - 10) / 2);
export const fmt = n => (n >= 0 ? '+' : '') + n;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const rnd = n => { const a = new Uint32Array(1); crypto.getRandomValues(a); return (a[0] % n) + 1; };
export const pick = arr => arr[rnd(arr.length) - 1];
export const uid = () => Math.random().toString(36).slice(2, 9);

export function rollDice(expr, { crit = false } = {}) {
  const m = String(expr).replace(/\s/g, '').match(/^(\d*)d(\d+)([+-]\d+)?$/i);
  if (!m) { const n = parseInt(expr) || 0; return { total: n, rolls: [], expr: String(expr) }; }
  let n = +(m[1] || 1); const s = +m[2], b = +(m[3] || 0);
  if (crit) n *= 2;
  const rolls = Array.from({ length: Math.min(n, 100) }, () => rnd(s));
  return { total: Math.max(0, rolls.reduce((a, c) => a + c, 0) + b), rolls, expr: (crit ? 'crit ' : '') + expr };
}
export function d20(bonus = 0, { adv = false, dis = false } = {}) {
  const a = rnd(20), b = rnd(20);
  if (adv && dis) { adv = dis = false; }
  const nat = adv ? Math.max(a, b) : dis ? Math.min(a, b) : a;
  return { nat, total: nat + bonus, bonus, adv, dis, rolls: adv || dis ? [a, b] : [a], crit: nat === 20, fumble: nat === 1 };
}
export const d20str = r => `d20${r.adv ? ' (ventaja ' + r.rolls.join(',') + ')' : r.dis ? ' (desventaja ' + r.rolls.join(',') + ')' : ''}[${r.nat}]${fmt(r.bonus)}=${r.total}`;

/* ---------- Cuerpo y entorno ---------- */
export function buildName(bmi) { return BODY_BUILDS.find(b => bmi < b[0])[1]; }

export function bodyStats(c) {
  const { h, w, age } = c.body, st = c.abilities.str;
  const rr = RACES[c.raceId] || RACES.human, rh = (rr.h[0] + rr.h[1]) / 2, rw = (rr.w[0] + rr.w[1]) / 2;
  const bmi = 22 * (w / Math.pow(h / 100, 2)) / (rw / Math.pow(rh / 100, 2)); // índice relativo a la raza (22 = complexión media)
  const shoulder = Math.round(0.26 * h + (bmi - 22) * 1.3);      // ancho de hombros (cm)
  const reach = Math.round(h * 1.28);                             // alcance con brazos en alto
  const baseKg = 6.8 * st;                                        // 15 lb × FUE
  const carry = Math.round(baseKg * clamp(Math.sqrt(w / 70), 0.75, 1.35) * 10) / 10;
  let stealth = 0; if (h < 130) stealth += 2; else if (h < 150) stealth++; if (h > 190) stealth--; if (h > 210) stealth--; if (bmi > 30) stealth--;
  let intim = 0; if (h > 185 && bmi >= 24) intim += 1; if (h > 200) intim += 1; if (h < 120) intim -= 1;
  let acro = 0; if (bmi < 20) acro += 1; if (bmi > 30) acro -= 1;
  let athl = 0; if (age > 60) athl -= 1; if (bmi > 26 && st >= 14) athl += 1;
  let wisdom = age >= 50 ? 1 : 0;
  let speedMod = 0; if (bmi > 32) speedMod -= 5; if (age > 70) speedMod -= 5;
  const load = c.inventory.reduce((a, i) => a + (i.kg || 0) * (i.qty || 1), 0);
  const overloaded = load > carry; const encumbered = load > carry * 0.66;
  return { bmi: Math.round(bmi * 10) / 10, build: buildName(bmi), shoulder, reach, carry, load: Math.round(load * 10) / 10,
    overloaded, encumbered, mods: { stealth, intimidation: intim, acrobatics: acro, athletics: athl, insight: wisdom, history: wisdom }, speedMod };
}

// Obstáculos físicos: gap (paso estrecho, v=ancho cm), low (techo bajo, v=altura cm), ledge (saliente, v=altura cm),
// door (puerta pesada, v=kg), water (agua profunda).
export function obstacleCheck(c, o) {
  const b = bodyStats(c), h = c.body.h;
  const r = { kind: o.t, ok: true, auto: false, skill: null, dc: 0, adv: false, dis: false, bonus: 0, note: '' };
  if (o.t === 'gap') {
    const free = b.shoulder + (c.inventory.some(i => i.armorHeavy) ? 6 : 0) <= o.v - 4;
    if (free) { r.auto = true; r.note = `Pasas sin problema (hombros ${b.shoulder} cm, paso ${o.v} cm).`; return r; }
    const over = b.shoulder - o.v;
    if (over > 14) { r.ok = false; r.note = `No cabes: tus hombros miden ${b.shoulder} cm y el paso solo ${o.v} cm.`; return r; }
    r.skill = 'acrobatics'; r.dc = 10 + Math.ceil(Math.max(over, 0) / 2); r.dis = b.encumbered;
    r.note = `Paso estrecho (${o.v} cm) para tus hombros (${b.shoulder} cm): hay que colarse.`; return r;
  }
  if (o.t === 'low') {
    if (h <= o.v - 5) { r.auto = true; r.note = `Techo bajo (${o.v} cm), pero con tus ${h} cm pasas de pie.`; return r; }
    const over = h - o.v;
    if (over > 80) { r.ok = false; r.note = `Con ${h} cm de altura no puedes agacharte lo bastante bajo un techo de ${o.v} cm.`; return r; }
    r.skill = 'athletics'; r.dc = 8 + Math.ceil(over / 8); r.note = `Techo de ${o.v} cm: tienes que agacharte/arrastrarte (mides ${h} cm).`; return r;
  }
  if (o.t === 'ledge') {
    if (o.v <= b.reach * 0.8) { r.auto = true; r.note = `El saliente (${o.v} cm) queda a tu alcance (${b.reach} cm).`; return r; }
    const over = o.v - b.reach;
    r.skill = 'athletics'; r.dc = 10 + Math.max(0, Math.ceil(over / 25)); r.dis = b.overloaded;
    r.note = `Saliente de ${o.v} cm; tu alcance es ${b.reach} cm${over > 0 ? ' (te quedas corto)' : ''}.`; return r;
  }
  if (o.t === 'door') {
    r.skill = 'athletics'; r.dc = 10 + Math.round(o.v / 20);
    const wb = clamp(Math.floor((c.body.w - 70) / 25), -1, 3); r.bonus = wb;
    r.note = `Puerta atrancada (~${o.v} kg). Tu peso corporal (${c.body.w} kg) ${wb > 0 ? 'ayuda a embestir (+' + wb + ')' : wb < 0 ? 'te resta fuerza de empuje (' + wb + ')' : 'no cambia nada'}.`; return r;
  }
  if (o.t === 'water') {
    r.skill = 'athletics'; r.dc = 10; r.dis = b.overloaded || c.armor === 'chainmail' || c.armor === 'splint' || c.armor === 'plate';
    r.note = 'Agua profunda: nadar' + (r.dis ? ' con tanto peso/armadura es muy difícil.' : '.'); return r;
  }
  r.auto = true; return r;
}

/* ---------- Personaje ---------- */
export function skillBonus(c, skill) {
  const [, ab] = SKILLS[skill];
  const prof = c.skills.includes(skill) ? c.prof : 0;
  const bm = bodyStats(c).mods[skill] || 0;
  return mod(c.abilities[ab]) + prof + bm;
}
export const saveBonus = (c, ab) => mod(c.abilities[ab]) + (c.saves.includes(ab) ? c.prof : 0);

export function computeAC(c) {
  const dex = mod(c.abilities.dex), a = ARMOR[c.armor] || ARMOR.none;
  let ac;
  if (c.armor === 'none') ac = 10 + dex + (c.classId === 'barbarian' ? mod(c.abilities.con) : c.classId === 'monk' ? mod(c.abilities.wis) : 0);
  else ac = a.base + (a.dex === 'full' ? dex : a.dex === 0 ? 0 : Math.min(dex, a.dex));
  return ac + (c.shield ? 2 : 0);
}

export function pointCost(v) { return v <= 13 ? v - 8 : (v - 8) + (v - 13); }
export function pointsSpent(base) { return Object.values(base).reduce((a, v) => a + pointCost(v), 0); }

export function buildCharacter(f) {
  const race = RACES[f.raceId], cls = CLASSES[f.classId];
  const abilities = {}; for (const [k] of ABILITIES) abilities[k] = clamp((f.base[k] || 8) + (race.bonus[k] || 0), 1, 20);
  const skills = [...new Set([...(f.skills || []), ...(f.bgSkills || []), ...race.skills])];
  const w = WEAPONS[cls.weapon];
  const inventory = [
    { id: cls.weapon, name: w.name, kg: w.type === 'ranged' ? 1.5 : 1.5, qty: 1, kind: 'weapon' },
    { id: 'pack', name: 'Mochila de aventurero (cuerda, raciones, antorchas)', kg: 12, qty: 1, kind: 'gear' },
    { id: 'potion', name: 'Poción de curación', kg: 0.5, qty: 1, kind: 'potion' }];
  if (cls.armor !== 'none') inventory.push({ id: cls.armor, name: ARMOR[cls.armor].name, kg: ARMOR[cls.armor].kg, qty: 1, kind: 'armor', armorHeavy: !!ARMOR[cls.armor].heavy });
  if (cls.shield) inventory.push({ id: 'shield', name: 'Escudo', kg: 3, qty: 1, kind: 'armor' });
  if (w.type === 'ranged') inventory.push({ id: 'dagger', name: 'Daga', kg: 0.5, qty: 1, kind: 'weapon' });
  const hp = cls.hit + mod(abilities.con) + (race.hpPerLevel || 0);
  const c = {
    name: f.name || 'Sin nombre', raceId: f.raceId, classId: f.classId, level: 1, prof: 2, xp: 0, gold: 15,
    abilities, skills, saves: [...cls.saves], bg: f.bg || 'Aventurero', weapon: cls.weapon, armor: cls.armor, shield: !!cls.shield,
    maxHp: Math.max(1, hp), hp: Math.max(1, hp), speed: race.speed, size: race.size, inventory,
    body: { h: f.body.h, w: f.body.w, age: f.body.age },
    look: { hair: f.look?.hair || '', eyes: f.look?.eyes || '', skin: f.look?.skin || '', notes: f.look?.notes || '', emoji: f.look?.emoji || '🧙', color: f.look?.color || '#c0392b' },
    cantrips: [], spells: [], slots: 0, slotsMax: 0, feats: {}, backstory: f.backstory || '' };
  if (cls.caster) {
    c.cantrips = (f.cantrips && f.cantrips.length ? f.cantrips : cls.caster.cantripList).slice(0, cls.caster.cantrips);
    c.spells = (f.spells && f.spells.length ? f.spells : cls.caster.list).slice(0, cls.caster.known);
    c.slotsMax = c.slots = cls.caster.slots;
  }
  if (cls.feature) c.feats[cls.feature] = cls.feature === 'layonhands' ? 5 : 1;
  c.ac = computeAC(c);
  return c;
}

export function weaponAttack(c) {
  const w = WEAPONS[c.weapon]; const s = mod(c.abilities.str), d = mod(c.abilities.dex);
  const ab = w.type === 'ranged' ? d : w.finesse ? Math.max(s, d) : s;
  return { w, bonus: ab + c.prof, dmgBonus: ab, range: w.type === 'ranged' ? w.range : 5 };
}
export function spellStats(c) {
  const ab = CLASSES[c.classId].caster?.ability; if (!ab) return null;
  return { ab, atk: mod(c.abilities[ab]) + c.prof, dc: 8 + mod(c.abilities[ab]) + c.prof, mod: mod(c.abilities[ab]) };
}

export function randomBody(raceId) {
  const r = RACES[raceId]; const t = () => (rnd(100) + rnd(100)) / 200; // sesgo hacia el centro
  const h = Math.round(r.h[0] + (r.h[1] - r.h[0]) * t());
  const w = Math.round(r.w[0] + (r.w[1] - r.w[0]) * t());
  return { h, w, age: Math.round(r.age[0] + (Math.min(r.age[1], r.age[0] + 40) - r.age[0]) * t()) };
}
export function dist(a, b) { return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)); }
export { SPELLS };
