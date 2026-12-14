// Cerebro de los NPC (sin IA): rasgos numéricos, necesidades, horario, percepción, memoria, chisme y habla.
// Inspirado en lo que se observa de RDR2 / GTA VI: rutinas por oficio y hora, reacción a lo que ven, memoria que
// se propaga y personalidad que filtra TODO (qué hacen, qué dicen, cómo reaccionan a tu aspecto).
import { impression, intimidationLook } from './looks.js';

const rnd = n => Math.floor(Math.random() * n), pick = a => a[rnd(a.length)], clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const jit = (b, s) => clamp(Math.round(b + (Math.random() + Math.random() - 1) * s), 0, 100);
export const DT = 4; // minutos de juego por tick
export const BASE_H = { amanecer: 6.2, 'mañana': 9, 'mediodía': 12.5, tarde: 16, atardecer: 19, noche: 22.5 };
export const hourOf = clock => (clock / 60) % 24;
export const timeName = h => h < 5.5 ? 'noche' : h < 7.5 ? 'amanecer' : h < 11 ? 'mañana' : h < 14.5 ? 'mediodía' : h < 18 ? 'tarde' : h < 20.5 ? 'atardecer' : 'noche';
const inWin = (h, a, b) => a <= b ? h >= a && h < b : h >= a || h < b;
const clockTxt = c => { const h = Math.floor(hourOf(c)), m = Math.floor(c % 60); return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; };
export { clockTxt };

/* ---------- vida privada: hechos que hacen a cada persona única ---------- */
const LIFE = {
  worry: ['la cosecha de este año', 'las deudas con el molinero', 'unos ruidos raros en el desván', 'la tos que no se le va a su madre', 'que su hijo quiera irse a ser aventurero', 'que el invierno llegue pronto', 'un hermano del que no sabe nada desde hace meses', 'que suban los impuestos'],
  hobby: ['tallar figuritas de madera', 'criar palomas', 'coleccionar piedras con forma curiosa', 'cantar en la taberna', 'jugar a los dados', 'recoger setas', 'dibujar mapas', 'pescar al amanecer'],
  dream: ['abrir un negocio propio algún día', 'ver el mar una vez en la vida', 'ahorrar para una casa más grande', 'viajar a la capital', 'aprender a leer bien', 'que su pueblo sea famoso por algo'],
  grudge: ['su vecino, por una cerca movida', 'los recaudadores', 'el cura anterior', 'cierta familia del otro lado del arroyo', 'los bardos que no pagan', 'los lobos, por lo que hicieron a su ganado'],
  tic: ['se rasca la nuca', 'tararea una melodía', 'se limpia las manos en la ropa', 'mira al cielo antes de hablar', 'se frota las manos', 'mordisquea una brizna de paja', 'suspira largo', 'se atusa el pelo'],
  fav: ['el pan con miel', 'el estofado de los domingos', 'el vino aguado de la posada', 'las manzanas asadas', 'el queso curado'],
};
const TRAIT_RX = [
  [/cálid|amable|bondados|afable|amigable|encant/, { A: 22 }], [/descon|recel|seco|hostil|estricto|avaro/, { A: -22 }], [/orgullos|impaciente/, { A: -12, C: 6 }],
  [/chismos|cotilla|hablador|bromista|extrovert/, { E: 24, O: 6 }], [/callad|reserv|serena|observador|tímid/, { E: -24 }], [/curios|inquiet|revoltos/, { O: 26 }], [/astut|pícar/, { O: 12, C: -6 }],
  [/asustadiz|nervios|cobard|distraíd/, { N: 26, courage: -26 }], [/valient|fuerte|firme/, { courage: 24 }], [/meticul|ocupad|estricto/, { C: 24 }], [/despreocup/, { C: -18, N: -12 }], [/cansad/, { energyBias: -18 }],
];
const ROLE_RX = [[/herrer/, 'smith'], [/tabern|posader/, 'inn'], [/sacerdot|clérig|monj|acólit/, 'priest'], [/mercader|buhonero|tender|banquer/, 'trader'], [/guardia|soldado|capit|vigía/, 'guard'], [/campesin|granjer|pastor|labrador|molinero|aldean[oa]$/, 'farm'], [/niñ[oa]/, 'child'], [/viajer|mensajer/, 'trav'], [/cazador|leñador|ermita|explorador/, 'wild']];
export const roleKey = role => { for (const [rx, k] of ROLE_RX) if (rx.test(role || '')) return k; return 'other'; };
const SCHED = { smith: [7, 18], inn: [10, 24], priest: [6, 20], trader: [8, 19], guard: [6, 18], farm: [6, 16], other: [8, 17], child: [9, 15], trav: [0, 0], wild: [0, 0] };

export function ensureBrain(npc) {
  if (npc.brain) return npc.brain;
  const t = { O: jit(50, 30), C: jit(50, 30), E: jit(50, 34), A: jit(52, 30), N: jit(45, 30) }, v = { greed: jit(40, 30), piety: jit(40, 30), courage: jit(50, 30), gossip: jit(55, 30) };
  const p = (npc.personality || '').toLowerCase(), rk = roleKey(npc.role); let eb = 0;
  for (const [rx, m] of TRAIT_RX) if (rx.test(p)) for (const k in m) { if (k === 'energyBias') eb += m[k]; else if (k in t) t[k] = clamp(t[k] + m[k], 3, 97); else v[k] = clamp(v[k] + m[k], 3, 97); }
  if (rk === 'guard') v.courage = clamp(v.courage + 25, 0, 100); if (rk === 'priest') v.piety = clamp(v.piety + 35, 0, 100); if (rk === 'trader') v.greed = clamp(v.greed + 25, 0, 100); if (rk === 'child') { v.courage -= 15; t.O += 15; }
  const sc = SCHED[rk] || SCHED.other; let [ws, we] = sc; if (rk === 'guard' && Math.random() < .5) { ws = 14; we = 22; }
  const wake = rk === 'inn' ? 9 : 5.5 + Math.random() * 2, sleep = rk === 'inn' ? 25.2 : 21 + Math.random() * 2.2;
  npc.brain = { t, v, life: { worry: pick(LIFE.worry), hobby: pick(LIFE.hobby), dream: pick(LIFE.dream), grudge: pick(LIFE.grudge), tic: pick(LIFE.tic), fav: pick(LIFE.fav) }, rk,
    need: { energy: 70 + eb + rnd(25), hunger: 20 + rnd(40), social: 30 + rnd(40) }, mood: jit(55, 20), scared: 0, ws, we, wake, sleep: sleep % 24, lastEat: -999,
    act: null, anch: null, mem: [], aff: {}, fam: {}, seen: {}, said: 0, gossiped: {} };
  return npc.brain;
}

/* ---------- mapa: puertas, puestos y lugares de reunión ---------- */
const WALL = ch => 'WDw+mk#TRs'.includes(ch);
export function mapAnchors(map) {
  const rows = map.rows, at = (x, y) => (rows[y] || '')[x] || '#', free = (x, y) => !WALL(at(x, y)) && at(x, y) !== '~' && at(x, y) !== 'h' || at(x, y) === 'h';
  const doors = [], stalls = [], fields = [];
  for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) { const c = at(x, y); if (c === 'D') doors.push({ x, y }); if (c === 'm') stalls.push({ x, y }); if (c === ':' || c === 'g') fields.push({ x, y }); }
  const front = d => [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([dx, dy]) => ({ x: d.x + dx, y: d.y + dy })).find(p => free(p.x, p.y) && at(p.x, p.y) !== 'W' && at(p.x, p.y) !== 'D') || d;
  const houses = (map.labels || []).filter(l => l.house);
  for (const d of doors) { let best = null, bd = 99; for (const l of houses) { const dd = Math.abs(l.x - d.x) + Math.abs(l.y - d.y); if (dd < bd) { bd = dd; best = l; } } d.kind = best?.text || 'Casa'; d.front = front(d); }
  const near = s => [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([dx, dy]) => ({ x: s.x + dx, y: s.y + dy })).find(p => free(p.x, p.y)) || s;
  const plaza = (map.spots || []).filter(s => s.k === 'plaza'), road = map.info?.roadY || [];
  return { doors, stalls: stalls.map(s => ({ ...s, front: near(s) })), fields: fields.filter(f => free(f.x, f.y + 1) || free(f.x + 1, f.y)).map(f => ({ ...f, front: near(f) })), plaza, road, w: map.w, h: map.h, town: !!map.info?.town };
}
const kindDoor = (A, rx) => A.doors.find(d => rx.test(d.kind));
export function assignAnchors(S) {
  const map = S.scene.map; if (!map) return; const A = S.scene.anch = mapAnchors(map), homes = A.doors.filter(d => d.kind === 'Casa'); let hi = 0;
  for (const n of S.scene.npcsHere) { const b = ensureBrain(n), rk = b.rk; let home = null, work = null;
    if (A.town) {
      if (rk === 'inn') home = work = kindDoor(A, /posada/i); else if (rk === 'smith') home = work = kindDoor(A, /herrer/i); else if (rk === 'priest') home = work = kindDoor(A, /santuario|templo/i);
      else if (rk === 'trader') work = pick(A.stalls) || null; else if (rk === 'farm') work = pick(A.fields) || null; else if (rk === 'guard') work = { patrol: true };
      if (!home) home = homes.length ? homes[hi++ % homes.length] : pick(A.doors) || null;
      if (!work && rk !== 'child' && rk !== 'trav' && rk !== 'wild') work = home ? { ...home.front, home: 1 } : null;
    }
    b.anch = { home, work, tav: A.town ? kindDoor(A, /posada/i) : null }; b.act = null;
  }
}

/* ---------- caminos ---------- */
function bfs(map, from, to, canStep) {
  if (from.x === to.x && from.y === to.y) return [];
  const W = map.w, H = map.h, key = (x, y) => y * W + x, prev = new Map([[key(from.x, from.y), null]]), q = [[from.x, from.y]];
  for (let i = 0; i < q.length && i < 900; i++) { const [x, y] = q[i]; if (x === to.x && y === to.y) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H || prev.has(key(nx, ny))) continue; if (!(nx === to.x && ny === to.y) && !canStep(nx, ny)) continue; prev.set(key(nx, ny), [x, y]); q.push([nx, ny]); } }
  if (!prev.has(key(to.x, to.y))) return null; const path = []; let c = [to.x, to.y]; while (c && !(c[0] === from.x && c[1] === from.y)) { path.unshift({ x: c[0], y: c[1] }); c = prev.get(key(c[0], c[1])); } return path;
}

/* ---------- actividades ---------- */
const WORK_TXT = { smith: 'forjando en la herrería', inn: 'atendiendo la posada', priest: 'atendiendo el santuario', trader: 'atendiendo su puesto', guard: 'patrullando', farm: 'trabajando el campo', other: 'ocupado con su oficio', child: 'jugando', trav: 'de paso', wild: 'a lo suyo' };
const WORK_MURMUR = { smith: ['*golpea el yunque: ¡clang!*', '*sopla las brasas*'], inn: ['*limpia una jarra*', '*sirve una ronda*'], priest: ['*murmura una oración*'], trader: ['¡Fruta fresca, fruta fresca!', '*ordena la mercancía*'], guard: ['*vigila el camino*'], farm: ['*se seca el sudor*', '*arranca malas hierbas*'], other: ['*trabaja concentrado*'], child: ['¡Te pillé!', '*corretea*'] };
const ACT_TXT = { sleep: 'durmiendo', eat: 'comiendo', social: 'charlando con un vecino', leisure: 'descansando', wander: 'paseando', shelter: 'resguardado de la lluvia', flee: 'huyendo asustado', react: 'atento a un forastero', rest: 'descansando junto al camino' };
const wet = atm => atm && /lluvia|llovizna/.test(atm.weather);

function chooseAct(S, n, b, h) {
  const A = S.scene.anch, atm = S.scene.atm, c = S.scene.clock, an = b.anch || {}, cand = []; const ns = () => (Math.random() - .5) * 20;
  const asleep = inWin(h, b.sleep, b.wake), workWin = b.we > b.ws && inWin(h, b.ws, b.we) && an.work;
  if (b.scared > 0 && an.home) return { k: 'flee', target: an.home.front, inside: an.home, until: c + 30 };
  if (asleep) return an.home ? { k: 'sleep', target: an.home.front, inside: an.home, until: c + 45 } : { k: 'rest', until: c + 45 };
  if (wet(atm) && an.home && b.rk !== 'guard' && b.t.C < 75) cand.push([55 + b.t.N / 5 + ns(), { k: 'shelter', target: an.home.front, inside: an.home, until: c + 60 }]);
  if (workWin) cand.push([62 + b.t.C / 5 + ns(), { k: 'work', until: c + 40 + rnd(40) }]);
  if (b.need.hunger > 62 || (/^(7|8|13|19)$/.test(String(Math.floor(h))) && c - b.lastEat > 180)) { const tv = an.tav && b.rk !== 'inn' ? an.tav : null; cand.push([70 + ns(), tv && Math.random() < .5 ? { k: 'eat', target: tv.front, until: c + 30, where: 'en la posada' } : an.home ? { k: 'eat', target: an.home.front, inside: an.home, until: c + 30, where: 'en casa' } : { k: 'eat', until: c + 20 }]); }
  const others = S.scene.tokens.filter(t => t.kind === 'npc' && t.nid !== n.id && !t.inside);
  if (b.need.social > 55 && others.length) cand.push([40 + b.t.E / 3 + (b.v.gossip - 50) / 5 + ns(), { k: 'social', until: c + 25, with: pick(others).nid }]);
  if (inWin(h, 18, 22.5)) { const spot = (b.rk !== 'inn' && an.tav && Math.random() < .4 + b.t.E / 250) ? an.tav.front : pick(A.plaza?.length ? A.plaza : [{ x: 5 + rnd(20), y: 5 + rnd(8) }]); cand.push([46 + b.t.E / 6 + ns(), { k: 'leisure', target: { x: spot.x, y: spot.y }, until: c + 35 + rnd(30), where: an.tav && spot === an.tav.front ? 'en la posada' : 'en la plaza' }]); }
  cand.push([workWin ? 24 + ns() : 44 + ns(), { k: 'wander', until: c + 15 + rnd(20) }]);
  cand.sort((a, z) => z[0] - a[0]); return cand[0][1];
}
function resolveTarget(S, t, b, a) {
  const A = S.scene.anch, w = b.anch?.work;
  if (a.k === 'work') { if (!w) return null; if (w.patrol) { const side = (a.leg = (a.leg || 0) ^ 1) ? 3 : A.w - 4, y = A.road?.[side] ?? 8; return { x: side, y }; } return { x: w.front?.x ?? w.x, y: w.front?.y ?? w.y }; }
  if (a.k === 'social') { const o = S.scene.tokens.find(x => x.nid === a.with); return o ? { x: o.x, y: o.y } : null; }
  if (a.k === 'wander' || a.k === 'rest' || a.k === 'react') { return { x: clamp(t.ox + rnd(7) - 3, 1, A.w - 2), y: clamp(t.oy + rnd(5) - 2, 1, A.h - 2) }; }
  return a.target || null;
}

/* ---------- aspecto y números del jugador ---------- */
export function profile(char, npc) {
  const im = impression(char, npc || {}), l = char.look || {}, heavy = ['chainmail', 'splint', 'plate'].includes(char.armor) ? 2 : ['chainshirt', 'breastplate', 'studded'].includes(char.armor) ? 1 : 0;
  const martial = char.weapon && !['dagger', 'club', 'quarterstaff'].includes(char.weapon) ? 1 : 0, threat = clamp(intimidationLook(char) * 2 + heavy + martial + (char.classId === 'barbarian' ? 1 : 0), 0, 10);
  return { appeal: im.score, label: im.label, threat, reason: im.reasons[0]?.text, im };
}

/* ---------- memoria, afinidad y reputación ---------- */
export function remember(S, n, ev) {
  const b = ensureBrain(n); b.mem.unshift({ t: S.scene.clock, ...ev }); if (b.mem.length > 14) b.mem.length = 14;
  if (ev.pid) { b.aff[ev.pid] = clamp((b.aff[ev.pid] || 0) + (ev.v || 0) * (ev.src ? .5 : 1) * (1 + (b.t.N - 50) / 200), -100, 100); if (!ev.src) b.fam[ev.pid] = (b.fam[ev.pid] || 0) + 1; }
}
export const rep = (S, locId, pid) => (S.world?.rep?.[locId]?.[pid]) || 0;
function addRep(S, pid, v) { const w = S.world; if (!w || !pid) return; w.rep ||= {}; const r = w.rep[S.scene.locId] ||= {}; r[pid] = clamp((r[pid] || 0) + v, -60, 60); }
export const disposition = (S, n, pid, prof) => { const b = ensureBrain(n); return Math.round((prof?.appeal || 0) * 6 + (b.aff[pid] || 0) + rep(S, n.loc, pid) * .5 + (b.t.A - 50) / 3); };
const stanceOf = d => d <= -35 ? 'hostil' : d <= -12 ? 'receloso' : d < 14 ? 'neutral' : d < 38 ? 'amistoso' : 'afectuoso';
export { stanceOf };

// Sucesos que presencian los vecinos: combate, victoria, ayuda…
export function witness(S, kind, pid) {
  const ns = S.scene.npcsHere || [], toks = S.scene.tokens, pcs = toks.filter(t => t.kind === 'pc'); if (!ns.length) return;
  for (const n of ns) { const b = ensureBrain(n), t = toks.find(x => x.nid === n.id); if (!t || b.act?.k === 'sleep') continue;
    const who = pcs.map(p => p.pid).filter(Boolean);
    if (kind === 'combat') { const bold = b.v.courage + (b.rk === 'guard' ? 20 : 0); who.forEach(pid => remember(S, n, { k: 'violencia', pid, who: S.players[pid]?.char.name, v: -5 })); addRep(S, who[0], -2); if (bold < 55 || b.t.N > 70) { b.scared = 60; b.mood = clamp(b.mood - 25, 0, 100); b.act = null; say(t, pick(['¡Una pelea! ¡Al suelo!', '¡Auxilio!', '*se esconde*', '¡Ay, madre mía!']), 4); } else { b.mood = clamp(b.mood - 10, 0, 100); say(t, pick(['¡Eh, aquí no!', '*aprieta los puños*', '¡Basta ya!']), 4); } }
    if (kind === 'victory') { who.forEach(pid => remember(S, n, { k: 'ayudó', pid, who: S.players[pid]?.char.name, v: 8 })); b.scared = 0; b.mood = clamp(b.mood + 15, 0, 100); b.act = null; say(t, pick(['¡Gracias a los dioses!', '¡Habéis salvado el pueblo!', '*suspira aliviado*']), 4); if (n === ns[0]) addRep(S, who[0], 6); }
  }
}
function say(t, text, ticks = 3) { t.say = text; t.sayT = ticks; }

/* ---------- el latido: un tick de la vida del pueblo ---------- */
export function tick(S, canStep, occupied) {
  const map = S.scene.map; if (!map || S.combat?.active) return false; const toks = S.scene.tokens.filter(t => t.kind === 'npc'); if (!toks.length) return false;
  S.scene.clock = (S.scene.clock ?? BASE_H[S.scene.atm?.time || 'mañana'] * 60) + DT; const c = S.scene.clock, h = hourOf(c); if (S.scene.atm) S.scene.atm.time = timeName(h);
  const pcs = S.scene.tokens.filter(t => t.kind === 'pc' && t.pid); let changed = true;
  for (const t of toks) { t.sayT > 0 && !--t.sayT && delete t.say; }
  for (const t of toks) {
    const n = S.scene.npcsHere.find(o => o.id === t.nid); if (!n) continue; const b = ensureBrain(n), asleep = b.act?.k === 'sleep' && t.inside;
    // necesidades
    b.need.hunger = clamp(b.need.hunger + DT * .09, 0, 100); b.need.social = clamp(b.need.social + DT * (.05 + b.t.E / 2200), 0, 100); b.need.energy = clamp(b.need.energy + (asleep ? DT * .35 : -DT * .06), 0, 100); b.scared = Math.max(0, b.scared - DT);
    b.mood = clamp(b.mood + (50 - b.mood) * .01 + (b.need.hunger > 80 ? -.4 : 0) + (b.need.energy < 20 ? -.4 : 0), 0, 100);
    // percepción de forasteros
    if (!t.inside && !asleep) for (const p of pcs) { if (Math.max(Math.abs(p.x - t.x), Math.abs(p.y - t.y)) > 3) continue; const key = p.pid; if (c - (b.seen[key] || -999) < 90) continue; b.seen[key] = c; react(S, n, b, t, p); }
    // ¿actividad nueva?
    if (!b.act || c >= b.act.until || (b.act.k === 'sleep' && !inWin(h, b.sleep, b.wake) && c > b.act.until - 30)) {
      if (t.inside) { t.inside = false; if (b.act?.k === 'sleep' && Math.random() < .5) say(t, pick(['*bosteza*', 'Buenos días…', '*se estira*']), 3); }
      b.act = chooseAct(S, n, b, h); b.act.path = null;
      if (b.act.k === 'eat') b.need.hunger = Math.max(0, b.need.hunger - 0); if (b.act.k === 'social') b.act.chat = 0;
    }
    const a = b.act; if (t.inside) continue;
    if (a.k === 'sleep' || a.k === 'flee' || a.k === 'shelter' || (a.k === 'eat' && a.inside)) { if (a.inside && !a.path) a.path = bfs(map, t, a.target, canStep); }
    if (!a.path && !a.stay) { const tg = resolveTarget(S, t, b, a); a.path = tg ? bfs(map, t, tg, canStep) : null; a.goal = tg; if (!a.path) a.stay = true; }
    if (a.path?.length) { const nx = a.path[0]; if (canStep(nx.x, nx.y) && !occupied(nx.x, nx.y, t.id)) { t.x = nx.x; t.y = nx.y; a.path.shift(); a.stuck = 0; } else if (++a.stuck > 3) { a.path = null; a.stuck = 0; } }
    else if (a.path && !a.path.length) arrive(S, n, b, t, a, c);
    else if (a.stay && a.k !== 'work') { if (Math.random() < .3) a.until = c; }
    // murmullos de oficio
    if (a.k === 'work' && !a.path?.length && Math.random() < .05) { const m = WORK_MURMUR[b.rk]; m && say(t, pick(m), 3); }
  }
  return changed;
}
function arrive(S, n, b, t, a, c) {
  if (a.inside) { t.inside = true; a.path = []; a.stay = true; if (a.k === 'eat') { b.need.hunger = 5; b.lastEat = c; } if (a.k === 'flee') say(t, '', 0); return; }
  if (a.k === 'eat') { b.need.hunger = 5; b.lastEat = c; say(t, pick(['*come con ganas*', '*bebe un trago*']), 3); a.path = null; a.stay = true; return; }
  if (a.k === 'social') { converse(S, n, b, t, a); return; }
  if (a.k === 'work' && b.anch?.work?.patrol) { a.path = null; a.until = Math.min(a.until, c + 2); return; }
  a.path = []; a.stay = true; if (a.k === 'work') { b.need.social = Math.max(0, b.need.social - 0); }
}
function converse(S, n, b, t, a) {
  const o = S.scene.npcsHere.find(x => x.id === a.with), ot = S.scene.tokens.find(x => x.nid === a.with); a.chat = (a.chat || 0) + 1;
  if (!o || !ot || Math.abs(ot.x - t.x) + Math.abs(ot.y - t.y) > 2) { a.path = null; if (a.chat > 4) a.until = 0; return; }
  const ob = ensureBrain(o); b.need.social = Math.max(0, b.need.social - 25); ob.need.social = Math.max(0, ob.need.social - 25);
  const L = [`¿Has oído que ${b.life.worry ? 'lo de ' + b.life.worry : 'algo raro pasa'}?`, `Hoy ${weatherWord(S)}, ¿eh?`, `Ando pensando en ${b.life.dream}.`, `${o.name}, ¿y tu ${pick(['familia', 'trabajo', 'huerto'])}?`, `*cuchichea*`];
  say(t, pick(L), 3); if (Math.random() < .5) say(ot, pick(['Ya ves…', '¡Ja! Qué me dices.', 'Mmm, no me extraña.', '*asiente*']), 3);
  // chisme: pasan lo que saben de los forasteros
  if (Math.random() < .35 + b.v.gossip / 250) { const gs = b.mem.filter(m => m.pid && !m.src && Math.abs(m.v) >= 4)[0]; if (gs && !ob.gossiped[n.id + gs.k + gs.pid]) { ob.gossiped[n.id + gs.k + gs.pid] = 1; remember(S, o, { k: gs.k, pid: gs.pid, who: gs.who, v: Math.round(gs.v * .6), src: `oído a ${n.name}` }); say(ot, pick(['¿En serio? Habrá que andarse con ojo.', '¿De verdad? Vaya.', 'Eso dicen también por la herrería.']), 3); } }
  if (a.chat >= 3) a.until = 0;
}
const weatherWord = S => ({ despejado: 'está despejado', soleado: 'hace un sol de justicia', nublado: 'está feo el cielo', llovizna: 'cae una llovizna', lluvia: 'llueve a cántaros', niebla: 'hay una niebla espesa', viento: 'sopla un viento de perros' }[S.scene.atm?.weather] || 'hace un día cualquiera');
function react(S, n, b, t, p) {
  const pl = S.players[p.pid]; if (!pl) return; const pr = profile(pl.char, n), d = disposition(S, n, p.pid, pr), fear = pr.threat * 7 - b.v.courage / 2 + b.t.N / 4, first = !b.fam[p.pid]; remember(S, n, { k: 'vio', pid: p.pid, who: pl.char.name, v: 0 });
  const reason = pr.reason ? ` ${pr.reason}` : '';
  if (fear > 38 && d < 30) { b.mood = clamp(b.mood - 8, 0, 100); say(t, pick(['*retrocede*', 'No quiero problemas…', `*te mira nervioso${reason ? ', fijándose en' + reason : ''}*`]), 4); b.act = { k: 'react', until: S.scene.clock + 12, path: null }; }
  else if (d <= -12) say(t, pick([`*frunce el ceño${reason ? ' ante' + reason : ''}*`, '*se aparta con desconfianza*', 'Mmm. Forasteros…']), 4);
  else if (d >= 14 && (b.t.E > 40 || d >= 30)) say(t, first ? pick(['¡Buenas, forastero!', '¡Bienvenido!', `*sonríe${reason ? ' al ver' + reason : ''}*`]) : pick(['¡Otra vez por aquí!', '¡Ey, amigo!', `¡Hola de nuevo, ${pl.char.name.split(' ')[0]}!`]), 4);
  else if (b.t.O > 62 && first) say(t, pick(['*te mira con curiosidad*', '¿De dónde vienes?']), 3);
}

/* ---------- estado para la interfaz y para la IA ---------- */
export function activityText(S, n) { const b = n.brain; if (!b) return ''; const a = b.act; if (!a) return 'quieto'; if (a.k === 'work') return WORK_TXT[b.rk] || WORK_TXT.other; return (ACT_TXT[a.k] || a.k) + (a.where ? ' ' + a.where : ''); }
export const moodEmoji = m => m < 20 ? '😠' : m < 40 ? '😟' : m < 62 ? '🙂' : m < 82 ? '😊' : '😄';
const needTxt = b => [b.need.energy < 25 && 'agotado', b.need.hunger > 75 && 'con hambre', b.need.social > 80 && 'con ganas de hablar'].filter(Boolean).join(', ');
export function stateForAI(S, n, pid) {
  const b = ensureBrain(n), pl = S.players[pid], pr = pl ? profile(pl.char, n) : null, d = pr ? disposition(S, n, pid, pr) : 0, h = hourOf(S.scene.clock ?? 600);
  const T = b.t, hi = (v, a, z) => v > 65 ? a : v < 35 ? z : null, tr = [hi(T.E, 'extrovertido', 'reservado'), hi(T.A, 'cordial', 'seco'), hi(T.O, 'curioso', 'tradicional'), hi(T.C, 'metódico', 'despreocupado'), hi(T.N, 'nervioso', 'sereno'), hi(b.v.courage, 'valiente', 'miedoso'), hi(b.v.greed, 'codicioso', null), hi(b.v.piety, 'devoto', null)].filter(Boolean).join(', ');
  const mem = b.mem.filter(m => m.pid === pid && m.k !== 'vio').slice(0, 4).map(m => `${m.k}${m.src ? ' (' + m.src + ')' : ''}`).join('; ');
  return `\nESTADO INTERNO (números → conducta; nunca los menciones):\n- Hora ${clockTxt(S.scene.clock ?? 600)} (${timeName(h)}), clima: ${S.scene.atm?.weather || 'despejado'}. Estás ${activityText(S, n)}. Ánimo ${Math.round(b.mood)}/100${needTxt(b) ? ', ' + needTxt(b) : ''}.\n- Carácter: ${tr || 'equilibrado'}. Preocupación: ${b.life.worry}. Afición: ${b.life.hobby}. Sueño: ${b.life.dream}. Rencor: ${b.life.grudge}. Tic: ${b.life.tic}.\n- Disposición hacia este forastero: ${d} (${stanceOf(d)}); lo conoces de ${b.fam[pid] || 0} encuentros${mem ? '. Recuerdas: ' + mem : ''}${pr?.threat > 5 ? '. Te intimida su aspecto' : ''}.\n- Sé humano e imperfecto: puedes desviarte del tema, dudar, interrumpirte, recordar algo a medias o estar distraído según tu ánimo. No seas siempre útil ni siempre amable.`;
}

/* ---------- habla sin IA ---------- */
const TONE = { rude: /idiota|est[uú]pid|imb[eé]cil|cállate|callate|largo|asco|maldit|basura|in[uú]til|c[aá]llate/, threat: /mato|matar[eé]|te voy a|mueres|pagar[aá]s|o si no|cuchillo|golpe[oa]r?/, kind: /gracias|por favor|amable|perd[oó]n|disculp|encantad|bonito|hermos|saludos/, ask: /\?|d[oó]nde|qu[eé]|qui[eé]n|c[oó]mo|cu[aá]ndo|cu[aá]nto/ };
const TOPICS = [['rumor', /rumor|noticia|cuent|novedad|que se dice|pasa por aqu/], ['quien', /qui[eé]n|gente|vecin|pueblo/], ['trabajo', /trabajo|oficio|a qu[eé] te dedic|negocio|tienda|vend|compr|precio|cuesta/], ['camino', /camino|d[oó]nde|llego|direcci|ruta|ciudad|aldea|cerca/], ['peligro', /peligr|monstruo|lobo|bandido|goblin|amenaza|miedo/], ['persona', /c[oó]mo est[aá]s|c[oó]mo te va|familia|vida|tu d[ií]a|qu[eé] tal/], ['secreto', /secreto|oculta|esconde|miente|verdad/], ['tiempo', /tiempo|lluvia|clima|calor|fr[ií]o|noche|hora/], ['nombre', /c[oó]mo te llamas|tu nombre|qui[eé]n eres/], ['adios', /adi[oó]s|me voy|hasta luego|nos vemos/], ['hola', /hola|buenas|saludo|qu[eé] hubo/]];
const OPEN = { hostil: ['*te corta con la mirada*', 'No tengo nada que decirte.', '¿Qué quieres ahora?'], receloso: ['Mmm…', '*te mira de arriba abajo*', 'Habla, pero rápido.'], neutral: ['*asiente*', 'Dime.', 'Claro.', '*te escucha*'], amistoso: ['¡Claro, amigo!', '*sonríe*', 'Para ti, siempre hay un rato.', '¡Dime, dime!'], afectuoso: ['¡Qué alegría verte!', '*te sonríe como a un viejo conocido*', '¡Ay, mira quién viene!'] };
const nearestTown = (S, n) => { const w = S.world, loc = w?.locations.find(l => l.id === S.scene.locId); if (!w || !loc) return null; return w.locations.filter(l => ['aldea', 'ciudad'].includes(l.type) && l.id !== loc.id).sort((a, z) => Math.hypot(a.x - loc.x, a.y - loc.y) - Math.hypot(z.x - loc.x, z.y - loc.y))[0]; };
export function reply(S, n, pid, text, outcome) {
  const b = ensureBrain(n), pl = S.players[pid], t = (text || '').toLowerCase(), c = S.scene.clock ?? 600, h = hourOf(c), pr = pl ? profile(pl.char, n) : { appeal: 0, threat: 0 };
  const tone = TONE.threat.test(t) ? 'threat' : TONE.rude.test(t) ? 'rude' : TONE.kind.test(t) ? 'kind' : 'plain', who = pl?.char.name || '?';
  // consecuencias del tono sobre la relación
  if (tone === 'rude') remember(S, n, { k: 'grosero', pid, who, v: -6 }); else if (tone === 'threat') { remember(S, n, { k: 'amenazó', pid, who, v: -12 }); b.scared = Math.max(b.scared, b.v.courage < 55 ? 40 : 0); addRep(S, pid, -3); } else if (tone === 'kind') remember(S, n, { k: 'amable', pid, who, v: 3 }); else remember(S, n, { k: 'charló', pid, who, v: 1 });
  if (outcome) remember(S, n, { k: /tuvo/.test(outcome) ? 'convenció' : 'fracasó', pid, who, v: /tuvo/.test(outcome) ? 3 : -3 });
  const d = disposition(S, n, pid, pr), stance = stanceOf(d), tic = Math.random() < .35 ? ` *${b.life.tic}.*` : '', mood = b.mood;
  const asleep = b.act?.k === 'sleep' && inWin(h, b.sleep, b.wake);
  if (asleep) return pick(['*entreabre un ojo, somnoliento* ¿Sabes qué hora es? Vuelve mañana…', '*gruñe desde la cama* Zzz… ¿eh? Déjame dormir.']);
  if (b.scared > 0 && tone !== 'kind') return pick(['¡No me hagas daño! ¡Por favor!', '*tiembla* Yo no quiero problemas… déjame ir.', '*mira a todos lados* No es buen momento, ¿sí?']);
  if (tone === 'threat') return b.v.courage > 60 ? pick([`*se yergue* No me amenaces. Aquí hay quien te hará pagar por eso.`, '*aprieta la mandíbula* Repítelo y llamo a la guardia.']) : pick(['*retrocede, pálido* ¡Vale, vale! No hace falta…', `*traga saliva* Por favor… no quiero líos.`]);
  if (tone === 'rude') return stance === 'hostil' || b.t.A < 45 ? pick(['*escupe al suelo* Con esos modales, no cuentes conmigo.', 'Lárgate antes de que me enfade.']) : pick(['*alza una ceja* Qué manera tan fea de hablar.', 'Ni así te voy a ayudar, forastero.']);
  const topic = (TOPICS.find(([, rx]) => rx.test(t)) || [])[0] || (TONE.ask.test(t) ? 'otro' : 'charla'), busy = b.act?.k === 'work' && b.t.C > 55 && Math.random() < .4, tired = b.need.energy < 22, hungry = b.need.hunger > 78;
  const loc = S.world?.locations.find(l => l.id === S.scene.locId), nt = nearestTown(S, n), others = S.scene.npcsHere.filter(o => o.id !== n.id);
  let open = pick(OPEN[stance]); if (outcome) open = /tuvo/.test(outcome) ? pick(['Está bien, me has convencido.', 'Hmm… tienes algo. Te escucho.', 'No sé por qué, pero te creo.']) : pick(['No me tomes por tonto.', 'Eso no cuela conmigo.', '*niega con la cabeza*']);
  let body = '';
  switch (topic) {
    case 'hola': body = `Soy ${n.name}, ${n.role}. ${busy ? 'Perdona, ando ocupado ' + activityText(S, n) + '.' : ''}`; break;
    case 'nombre': body = `${n.name}, ${n.role}${stance === 'hostil' ? '. ¿Por qué lo preguntas?' : '. Para servirte.'}`; break;
    case 'adios': body = pick(['Que el camino te sea leve.', 'Hasta la vista.', 'Cuídate por ahí.']) + (b.fam[pid] > 2 ? ' Y vuelve a verme.' : ''); break;
    case 'rumor': body = stance === 'hostil' || stance === 'receloso' && b.v.gossip < 50 ? 'No cuento chismes a desconocidos.' : `Mira, lo que yo sé es esto: ${n.knows}. ${b.v.gossip > 60 ? 'Y no es lo único, ¡mira, que yo oigo cosas!' : ''}`; break;
    case 'quien': const po = pick(others.length ? others : [n]); body = others.length ? `Aquí vive de todo. ${po.name}, ${po.role}, es de los que más conviene conocer. ${b.life.grudge ? 'En cambio, con ' + b.life.grudge + ', mejor no te metas.' : ''}` : 'Poca gente, por aquí. Nos conocemos todos.'; break;
    case 'trabajo': body = b.rk === 'smith' ? `Herraduras, hoces, espadas si hay metal. ${pr.threat > 3 ? 'Veo que sabes lo que es una buena hoja.' : 'Todo bien afilado.'}` : b.rk === 'inn' ? 'Cama caliente, estofado y cerveza. Y los chismes, de regalo.' : b.rk === 'trader' ? `Tengo de todo, y a buen precio${b.v.greed > 60 ? ' (para mí)' : ''}. ¿Qué buscas?` : b.rk === 'priest' ? 'Atiendo el santuario, bendigo cosechas y cuido a los enfermos.' : b.rk === 'guard' ? 'Mantener la paz. Y que ningún forastero cause problemas.' : b.rk === 'farm' ? 'La tierra no se trabaja sola, y este año va mal.' : `Me dedico a lo mío: ${n.role}. No da para ricos, pero vamos tirando.`; break;
    case 'camino': body = nt ? `${nt.name} queda ${Math.abs(nt.x - (loc?.x || 0)) > Math.abs(nt.y - (loc?.y || 0)) ? (nt.x > loc.x ? 'al este' : 'al oeste') : (nt.y > loc.y ? 'al sur' : 'al norte')}, siguiendo el camino. ${h > 19 || h < 6 ? 'Pero no viajes de noche.' : 'Sigue el sendero principal.'}` : 'Sigue el sendero principal y no te apartes.'; break;
    case 'peligro': body = loc?.danger > 0 ? `Sí, hay algo cerca. ${b.t.N > 55 ? '¡Y me tiene sin dormir!' : 'Ten cuidado.'}` : `Por aquí ${b.v.courage > 55 ? 'no pasa nada que no pueda manejarse' : 'se oyen cosas, pero nada confirmado'}.`; break;
    case 'persona': body = mood > 62 ? `Pues de maravilla, la verdad. ${b.life.hobby ? 'Me dedico a ' + b.life.hobby + ' cuando puedo.' : ''}` : mood < 38 ? `Regular… me tiene dando vueltas ${b.life.worry}.` : `Tirando. Ando pensando en ${b.life.dream}.`; break;
    case 'secreto': body = stance === 'amistoso' || stance === 'afectuoso' ? (b.t.A > 55 && Math.random() < .35 ? `*baja la voz* …No se lo digas a nadie: ${n.secret}.` : '*duda* Hay cosas que prefiero no contar, todavía.') : '*se pone tenso* No sé de qué hablas.'; break;
    case 'tiempo': body = `${weatherWord(S)[0].toUpperCase() + weatherWord(S).slice(1)}, ${timeName(h) === 'noche' ? 'y de noche es peor' : 'sí'}. ${wet(S.scene.atm) ? 'Con esta lluvia mejor estar bajo techo.' : ''}`; break;
    default: body = b.rk === 'inn' && h > 18 ? pick(['¿Una cerveza? Hoy hay estofado.', 'Siéntate, que se enfría el guiso.']) : pick(['*te mira con atención* Interesante… sigue.', `Eso es asunto serio. ¿Para qué lo quieres saber?`, `No sé si debería hablar de eso.`, `Hmm. Pregúntame otra cosa.`]);
  }
  if (outcome) body = /tuvo/.test(outcome) ? pick(['Dime qué necesitas.', 'Habla, te escucho.', '¿En qué puedo ayudarte?']) : pick(['Ahora, si no te importa, tengo cosas que hacer.', 'Hemos terminado de hablar.', '*te da la espalda*']);
  // reconocimiento de lo que hizo el grupo (memoria / chisme)
  const know = b.mem.find(m => m.pid === pid && (m.k === 'ayudó' || m.k === 'violencia' || m.k === 'amenazó') && Math.random() < .6);
  let extra = know ? (know.src ? ` ${know.k === 'ayudó' ? 'Me han contado que ayudasteis a la gente.' : 'He oído cosas feas de ti…'}` : ` ${know.k === 'ayudó' ? '¡Y gracias otra vez por lo del otro día!' : know.k === 'violencia' ? 'Y esa pelea… no la olvido.' : 'No he olvidado que me amenazaste.'}`) : '';
  // la improbabilidad humana: tangentes, distracciones, interrupciones
  const r = Math.random(); if (r < .1 && stance !== 'hostil') extra += ` ${pick([`Perdona, es que ando pensando en ${b.life.worry}.`, `¡Ah! Esto me recuerda a mi afición de ${b.life.hobby}…`, `¿Tienes hambre? Yo siempre pienso en ${b.life.fav}.`])}`;
  else if (r < .16 && (b.t.N > 50 || tired)) extra += ' …Perdona, ¿de qué hablábamos?'; else if (r < .22 && hungry) extra += ' *le ruge el estómago*';
  if (tired && Math.random() < .5) open = '*bosteza* ' + open;
  if (busy && topic !== 'hola') extra += ` (sigue ${activityText(S, n)} mientras habla)`;
  if (pr.appeal >= 2 && Math.random() < .15 && pr.reason) extra += ` *se fija en ${pr.reason}*`; else if (pr.appeal <= -2 && Math.random() < .15 && pr.reason) extra += ` *mira con recelo ${pr.reason}*`;
  return `${open} ${body}${extra}${tic}`.replace(/\s+/g, ' ').trim();
}

// Coloca a cada vecino donde "estaría" a esta hora (durmiendo en casa, trabajando en su puesto…).
export function settle(S) {
  const h = hourOf(S.scene.clock ?? 600), c = S.scene.clock ?? 600;
  for (const t of S.scene.tokens.filter(x => x.kind === 'npc')) { const n = S.scene.npcsHere.find(o => o.id === t.nid); if (!n) continue; const b = ensureBrain(n), an = b.anch || {};
    if (an.home && inWin(h, b.sleep, b.wake)) { t.x = t.ox = an.home.front.x; t.y = t.oy = an.home.front.y; t.inside = true; b.act = { k: 'sleep', target: an.home.front, inside: an.home, until: c + 30, path: [], stay: true }; }
    else if (an.work && !an.work.patrol && b.we > b.ws && inWin(h, b.ws, b.we) && Math.random() < .75) { const w = an.work; t.x = t.ox = w.front?.x ?? w.x; t.y = t.oy = w.front?.y ?? w.y; }
  }
}
