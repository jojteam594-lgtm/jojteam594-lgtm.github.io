// Cerebro de los NPC (sin IA): rasgos numéricos, necesidades, horario, percepción, memoria, chisme y habla.
// Inspirado en lo que se observa de RDR2 / GTA VI: rutinas por oficio y hora, reacción a lo que ven, memoria que
// se propaga y personalidad que filtra TODO (qué hacen, qué dicen, cómo reaccionan a tu aspecto).
import { impression, intimidationLook } from './looks.js';
import { ensureEmo, feel, appraise, decay, affect, dominant, labelOf, selfControl, tendency, emoBias, hostileP, NEG, EMO, OPEN as EOPEN, EMOTE } from './emo.js';
export { labelOf };

const rnd = n => Math.floor(Math.random() * n), pick = a => a[rnd(a.length)], clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const jit = (b, s) => clamp(Math.round(b + (Math.random() + Math.random() - 1) * s), 0, 100);
export const DT = 4; // minutos de juego por tick
export const BASE_H = { amanecer: 6.2, 'mañana': 9, 'mediodía': 12.5, tarde: 16, atardecer: 19, noche: 22.5 };
export const hourOf = clock => (clock / 60) % 24;
export const timeName = h => h < 5.5 ? 'noche' : h < 7.5 ? 'amanecer' : h < 11 ? 'mañana' : h < 14.5 ? 'mediodía' : h < 18 ? 'tarde' : h < 20.5 ? 'atardecer' : 'noche';
const inWin = (h, a, b) => a <= b ? h >= a && h < b : h >= a || h < b;
const clockTxt = c => { const h = Math.floor(hourOf(c)), m = Math.floor(c % 60); return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; };
export { clockTxt };
const DAYS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
export const dayName = c => DAYS[Math.floor(c / 1440) % 7];
// calendario semanal de la aldea: mercado (miércoles por la mañana) y fiesta (sábado por la tarde-noche)
const eventOf = c => { const d = Math.floor(c / 1440) % 7, h = hourOf(c); if (d === 2 && h >= 8 && h < 14) return { k: 'mercado', where: 'en el mercado', key: 'm' + Math.floor(c / 1440), msg: '🛒 Es día de mercado: la plaza se llena de gente y de voces.' }; if (d === 5 && h >= 17 && h < 23.5) return { k: 'fiesta', where: 'en la fiesta', key: 'f' + Math.floor(c / 1440), msg: '🎻 Esta tarde hay fiesta en la plaza: se oye música y reparten bebida.' }; return null; };
const QUIRKS = [
  { id: 'selftalk', p: .02, say: ['*habla sola*', '*murmura para sí*'] }, { id: 'hum', p: .025, say: ['*tararea una melodía*', '*silba bajito*'] },
  { id: 'cry', p: .03, cond: b => b.mood < 38, say: ['*se seca una lágrima a escondidas*', '*suspira hondo*'] }, { id: 'nostalgia', p: .03, cond: b => b.age > 55, say: ['En mis tiempos esto era distinto…', '*mira el camino, pensativo*'] },
  { id: 'give', p: .012, say: ['*reparte unas sobras a un crío*', '*deja un trozo de pan a un perro*'] }, { id: 'apple', p: .01, say: ['*toma una manzana del puesto “por costumbre”*', '*devuelve la manzana que cogió ayer*'] },
  { id: 'cough', p: .03, cond: b => b.age > 60 || b.need.pain > 60, say: ['*se frota la rodilla*', '*tose y se sienta un momento*'] }, { id: 'lock', p: .02, say: ['*revisa el cerrojo… otra vez*'] },
  { id: 'dream', p: .02, say: ['*se queda mirando a lo lejos*', '*sonríe sin motivo*'] }, { id: 'grumble', p: .03, cond: b => b.need.hunger > 78 || b.need.pain > 70, say: ['*gruñe*', '¡Qué día más largo!'] },
];
const LIFESPAN = { dwarf: 350, elf: 750, gnome: 450, halfling: 150, halforc: 75, dragonborn: 80, tiefling: 100, halfelf: 180, human: 80 };
const ageOf = npc => npc.app?.body?.age != null ? Math.round(npc.app.body.age * 80 / (LIFESPAN[npc.app.raceId] || 80)) : null ?? (/niñ[oa]/.test(npc.role || '') ? 8 : /anciano|anciana|ermita|abuel/.test(npc.role || '') ? 72 : 20 + Math.floor(Math.random() * 35));

/* ---------- vida privada: hechos que hacen a cada persona única ---------- */
const LIFE = {
  worry: ['la cosecha de este año', 'las deudas con el molinero', 'unos ruidos raros en el desván', 'la tos que no se le quita a mi madre', 'que mi hijo quiera irse a ser aventurero', 'que el invierno llegue pronto', 'un hermano del que no sé nada desde hace meses', 'que suban los impuestos'],
  hobby: ['tallar figuritas de madera', 'criar palomas', 'coleccionar piedras con forma curiosa', 'cantar en la taberna', 'jugar a los dados', 'recoger setas', 'dibujar mapas', 'pescar al amanecer'],
  dream: ['abrir un negocio propio algún día', 'ver el mar una vez en la vida', 'ahorrar para una casa más grande', 'viajar a la capital', 'aprender a leer bien', 'que este pueblo sea famoso por algo'],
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
export const iqTxt = q => q >= 85 ? 'previsor' : q >= 60 ? 'listo' : q >= 35 ? 'normal' : q >= 15 ? 'despistado' : 'muy simple';
// fracción de la lección que se olvida por día: inteligencia alta nunca olvida; media casi no; baja olvida y repite el error
const forgetRate = q => q >= 85 ? 0 : q >= 35 ? .04 : .9 - q * .025;
const dist2 = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const inDanger = (S, b, x, y) => b.lessons.some(l => l.loc === S.scene.locId && l.s > .3 && dist2(l, { x, y }) <= l.r);
function learnZone(S, b, x, y, s, r = 3) {
  const near = b.lessons.find(l => l.loc === S.scene.locId && dist2(l, { x, y }) <= 4);
  if (near) { near.s = Math.min(1, near.s + .4 + s * .3); near.times++; near.r = Math.min(6, near.r + 1); near.t = S.scene.clock; }
  else { b.lessons.push({ loc: S.scene.locId, x, y, r, s, times: 1, t: S.scene.clock }); if (b.lessons.length > 6) b.lessons.shift(); }
}
const dirWord = (l, map) => { const dx = l.x / map.w - .5, dy = l.y / map.h - .5, ns = dy < -.15 ? 'norte' : dy > .15 ? 'sur' : '', ew = dx < -.15 ? 'oeste' : dx > .15 ? 'este' : ''; return (ns + ew) || 'centro'; };
const SCHED = { smith: [7, 18], inn: [10, 24], priest: [6, 20], trader: [8, 19], guard: [6, 18], farm: [6, 16], other: [8, 17], child: [9, 15], trav: [0, 0], wild: [0, 0] };

export function ensureBrain(npc) {
  if (npc.brain) { const k = npc.brain; k.age ??= ageOf(npc); k.rel ??= {}; k.quirks ??= []; k.lessons ??= []; k.exp ??= { harm: 0, wins: 0 }; k.iq ??= 50; k.need.pain ??= 0; ensureEmo(k); return k; }
  const age = ageOf(npc), qs = QUIRKS.map(q => q.id).sort(() => Math.random() - .5).slice(0, 3);
  const t = { O: jit(50, 30), C: jit(50, 30), E: jit(50, 34), A: jit(52, 30), N: jit(45, 30) }, v = { greed: jit(40, 30), piety: jit(40, 30), courage: jit(50, 30), gossip: jit(55, 30) };
  const p = (npc.personality || '').toLowerCase(), rk = roleKey(npc.role); let eb = 0;
  for (const [rx, m] of TRAIT_RX) if (rx.test(p)) for (const k in m) { if (k === 'energyBias') eb += m[k]; else if (k in t) t[k] = clamp(t[k] + m[k], 3, 97); else v[k] = clamp(v[k] + m[k], 3, 97); }
  if (rk === 'guard') v.courage = clamp(v.courage + 25, 0, 100); if (rk === 'priest') v.piety = clamp(v.piety + 35, 0, 100); if (rk === 'trader') v.greed = clamp(v.greed + 25, 0, 100); if (rk === 'child') { v.courage -= 15; t.O += 15; }
  const sc = SCHED[rk] || SCHED.other; let [ws, we] = sc; if (rk === 'guard' && Math.random() < .5) { ws = 14; we = 22; }
  const old = age > 65, wake = rk === 'inn' ? 9 : (old ? 4.8 : 5.5) + Math.random() * 2, sleep = rk === 'inn' ? 25.2 : (old ? 20 : 21) + Math.random() * 2.2;
  let iq = jit(50, 28); if (/astut|sabio|meticul|observador|curios|serena/.test(p)) iq += 16; if (/distraíd|simple|torpe|despreocup|asustadiz|revoltos/.test(p)) iq -= 18; if (rk === 'priest' || rk === 'trader') iq += 6; if (rk === 'child') iq -= 8; iq = clamp(iq, 5, 100);
  npc.brain = { age, quirks: qs, rel: {}, iq, lessons: [], exp: { harm: 0, wins: 0 }, t, v, life: { worry: pick(LIFE.worry), hobby: pick(LIFE.hobby), dream: pick(LIFE.dream), grudge: pick(LIFE.grudge), tic: pick(LIFE.tic), fav: pick(LIFE.fav) }, rk,
    need: { energy: 70 + eb + rnd(25), hunger: 20 + rnd(40), social: 30 + rnd(40), pain: age > 60 ? 30 + rnd(30) : age > 45 ? 10 + rnd(20) : rnd(10) }, mood: jit(55, 20), scared: 0, ws, we, wake, sleep: sleep % 24, lastEat: -999,
    act: null, anch: null, mem: [], aff: {}, fam: {}, seen: {}, said: 0, gossiped: {} };
  ensureEmo(npc.brain); return npc.brain;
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
  const loc = S.world?.locations.find(l => l.id === S.scene.locId), wary = b.iq >= 80 && loc?.danger > 0;
  const asleep = inWin(h, b.sleep - (wary ? 1.5 : 0), b.wake), workWin = b.we > b.ws && inWin(h, b.ws, b.we) && an.work;
  if (b.scared > 0 && an.home) return { k: 'flee', target: an.home.front, inside: an.home, until: c + 30 };
  if (asleep) return an.home ? { k: 'sleep', target: an.home.front, inside: an.home, until: c + 45 } : { k: 'rest', until: c + 45 };
  if (wet(atm) && an.home && b.rk !== 'guard' && b.t.C < 75) cand.push([55 + b.t.N / 5 + ns(), { k: 'shelter', target: an.home.front, inside: an.home, until: c + 60 }]);
  const ev = eventOf(c), plz = () => pick(A.plaza?.length ? A.plaza : [{ x: 5 + rnd(20), y: 5 + rnd(8) }]);
  if (ev && b.rk !== 'guard' && !(ev.k === 'mercado' && b.rk === 'inn')) { const sp = plz(); cand.push([ev.k === 'fiesta' ? 85 : 72 + ns(), { k: 'leisure', target: { x: sp.x, y: sp.y }, until: c + 40 + rnd(30), where: ev.where }]); }
  if (b.need.pain > 72 && an.home && !workWin) cand.push([66 + ns(), { k: 'shelter', target: an.home.front, inside: an.home, until: c + 60 }]);
  if (b.age > 65 && h >= 14 && h < 16.5) cand.push([58 + ns(), { k: 'rest', until: c + 50 }]);
  if (workWin) cand.push([62 + b.t.C / 5 + ns(), { k: 'work', until: c + 40 + rnd(40) }]);
  if (b.need.hunger > (b.rk === 'child' ? 42 : 62) || (/^(7|8|13|19)$/.test(String(Math.floor(h))) && c - b.lastEat > 180)) { const tv = an.tav && b.rk !== 'inn' ? an.tav : null; cand.push([70 + ns(), tv && Math.random() < .5 ? { k: 'eat', target: tv.front, until: c + 30, where: 'en la posada' } : an.home ? { k: 'eat', target: an.home.front, inside: an.home, until: c + 30, where: 'en casa' } : { k: 'eat', until: c + 20 }]); }
  const others = S.scene.tokens.filter(t => t.kind === 'npc' && t.nid !== n.id && !t.inside).filter(t => { const r = (b.rel[t.nid] ??= rnd(60) - 15); return r > -15 || Math.random() < .3; });
  if (b.need.social > 55 && others.length) { const wts = others.map(t => 1 + Math.max(0, b.rel[t.nid]) / 15); let x = Math.random() * wts.reduce((s, v) => s + v, 0), pk = others[0]; for (let i = 0; i < others.length; i++) { x -= wts[i]; if (x <= 0) { pk = others[i]; break; } } cand.push([40 + b.t.E / 3 + (b.v.gossip - 50) / 5 + ns(), { k: 'social', until: c + 25, with: pk.nid }]); }
  if (inWin(h, 18, 22.5)) { const spot = (b.rk !== 'inn' && an.tav && Math.random() < .4 + b.t.E / 250) ? an.tav.front : pick(A.plaza?.length ? A.plaza : [{ x: 5 + rnd(20), y: 5 + rnd(8) }]); cand.push([46 + b.t.E / 6 + ns(), { k: 'leisure', target: { x: spot.x, y: spot.y }, until: c + 35 + rnd(30), where: an.tav && spot === an.tav.front ? 'en la posada' : 'en la plaza' }]); }
  cand.push([workWin ? 24 + ns() : 44 + ns(), { k: 'wander', until: c + (b.rk === 'child' ? 8 : 15) + rnd(20) }]);
  if ((b.emo.tristeza > .5 || b.emo.verguenza > .5 || b.emo.culpa > .6) && an.home) cand.push([62 + ns(), { k: 'shelter', target: an.home.front, inside: an.home, until: c + 70 }]);
  for (const x of cand) x[0] += tendency(b, x[1].k) * 35;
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
export const disposition = (S, n, pid, prof) => { const b = ensureBrain(n); return Math.round((prof?.appeal || 0) * 6 + (b.aff[pid] || 0) + rep(S, n.loc, pid) * .5 + (b.t.A - 50) / 3 + emoBias(b)); };
const stanceOf = d => d <= -35 ? 'hostil' : d <= -12 ? 'receloso' : d < 14 ? 'neutral' : d < 38 ? 'amistoso' : 'afectuoso';
export { stanceOf };

// Sucesos que presencian los vecinos: combate, victoria, ayuda…
export function witness(S, kind, pid) {
  const ns = S.scene.npcsHere || [], toks = S.scene.tokens, pcs = toks.filter(t => t.kind === 'pc'); if (!ns.length) return;
  for (const n of ns) { const b = ensureBrain(n), t = toks.find(x => x.nid === n.id); if (!t || b.act?.k === 'sleep') continue;
    const who = pcs.map(p => p.pid).filter(Boolean);
    if (kind === 'combat') { const foes = toks.filter(x => x.kind === 'monster' && !x.dead), cen = foes.length ? { x: Math.round(foes.reduce((s, f) => s + f.x, 0) / foes.length), y: Math.round(foes.reduce((s, f) => s + f.y, 0) / foes.length) } : { x: t.x, y: t.y }, d = dist2(t, cen);
      appraise(b, { goal: -.8, imp: .8, prob: .8, control: b.iq / 150, novel: .8, why: 'una pelea estalló cerca' }); if (b.iq >= 85) learnZone(S, b, cen.x, cen.y, 1, 4); else if (d <= 6) { learnZone(S, b, cen.x, cen.y, b.iq >= 35 ? 1 : .6, 3); b.exp.harm++; b.t.N = clamp(b.t.N + 4, 0, 100); b.v.courage = clamp(b.v.courage - 3, 0, 100); }
      if (b.iq >= 85 && b.rk !== 'guard') { b.mood = clamp(b.mood - 5, 0, 100); b.act = { k: 'shelter', target: b.anch?.home?.front || { x: t.x, y: t.y }, inside: b.anch?.home, until: S.scene.clock + 50, path: null }; say(t, pick(['Esto pinta mal: me refugio.', 'Lo vi venir. A cubierto.', '*se retira con calma*']), 4); continue; }
      if (b.iq < 35) { b.scared = 70; b.act = { k: 'flee', target: { x: clamp(t.x + rnd(9) - 4, 1, 28), y: clamp(t.y + rnd(7) - 3, 1, 16) }, until: S.scene.clock + 30, path: null }; say(t, pick(['¡Aaah! ¿Qué pasa?', '¡Corred!', '*corre sin rumbo*']), 4); continue; }
    }
    if (kind === 'combat') { const bold = b.v.courage + (b.rk === 'guard' ? 20 : 0); who.forEach(pid => remember(S, n, { k: 'violencia', pid, who: S.players[pid]?.char.name, v: -5 })); addRep(S, who[0], -2); if (bold < 55 || b.t.N > 70) { b.scared = 60; b.mood = clamp(b.mood - 25, 0, 100); b.act = null; say(t, pick(['¡Una pelea! ¡Al suelo!', '¡Auxilio!', '*se esconde*', '¡Ay, madre mía!']), 4); } else { b.mood = clamp(b.mood - 10, 0, 100); say(t, pick(['¡Eh, aquí no!', '*aprieta los puños*', '¡Basta ya!']), 4); } }
    if (kind === 'victory') { appraise(b, { goal: .7, imp: .7, agent: 'other', intent: true, wasThreat: true, norm: .6, why: 'los forasteros salvaron el pueblo' }); b.exp.wins++; b.v.courage = clamp(b.v.courage + 3, 0, 100); who.forEach(pid => remember(S, n, { k: 'ayudó', pid, who: S.players[pid]?.char.name, v: 8 })); b.scared = 0; b.mood = clamp(b.mood + 15, 0, 100); b.act = null; say(t, pick(['¡Gracias a los dioses!', '¡Habéis salvado el pueblo!', '*suspira aliviado*']), 4); if (n === ns[0]) addRep(S, who[0], 6); }
  }
}
function say(t, text, ticks = 3) { t.say = text; t.sayT = ticks; }

/* ---------- el latido: un tick de la vida del pueblo ---------- */
export function tick(S, canStep, occupied) {
  const map = S.scene.map; if (!map || S.combat?.active) return false; const toks = S.scene.tokens.filter(t => t.kind === 'npc'); if (!toks.length) return false;
  S.scene.clock = (S.scene.clock ?? BASE_H[S.scene.atm?.time || 'mañana'] * 60) + DT; const c = S.scene.clock, h = hourOf(c); if (S.scene.atm) S.scene.atm.time = timeName(h);
  const pcs = S.scene.tokens.filter(t => t.kind === 'pc' && t.pid); let changed = true;
  const evn = eventOf(c); if (evn && S.scene.evKey !== evn.key) { S.scene.evKey = evn.key; S.scene.news = evn.msg; }
  for (const t of toks) { t.sayT > 0 && !--t.sayT && delete t.say; }
  for (const t of toks) {
    const n = S.scene.npcsHere.find(o => o.id === t.nid); if (!n) continue; const b = ensureBrain(n), asleep = b.act?.k === 'sleep' && t.inside;
    // necesidades
    b.need.hunger = clamp(b.need.hunger + DT * .09, 0, 100); b.need.social = clamp(b.need.social + DT * (.022 + b.t.E / 5500) - (!t.inside && toks.some(x => x !== t && !x.inside && Math.abs(x.x - t.x) + Math.abs(x.y - t.y) <= 3) ? DT * .09 : 0), 0, 100); b.need.energy = clamp(b.need.energy + (asleep ? DT * .35 : -DT * .06), 0, 100); b.scared = Math.max(0, b.scared - DT);
    for (const l of b.lessons) l.s -= forgetRate(b.iq) * DT / 1440 / Math.max(1, l.times); b.lessons = b.lessons.filter(l => l.s > 0);
    b.need.pain = clamp(b.need.pain + (wet(S.scene.atm) ? DT * .06 : -DT * .02) + (b.age > 60 ? DT * .004 : 0), b.age > 60 ? 25 : 0, 100);
    for (const k in b.aff) if (Math.abs(b.aff[k]) <= 40) b.aff[k] *= 1 - .04 * DT / 1440;
    if (!t.inside && !asleep && !t.say) for (const qid of b.quirks) { const q = QUIRKS.find(x => x.id === qid); if (q && Math.random() < q.p * DT / 4 * .6 && (!q.cond || q.cond(b))) { say(t, pick(q.say), 3); break; } }
    emoTick(S, n, b, t, asleep, c);
    const af = affect(b); b.mood = clamp(b.mood + ((50 + 40 * af.V * Math.min(1, af.total * 1.6) - (b.need.pain > 70 ? 8 : 0) - (b.need.hunger > 80 ? 8 : 0) - (b.need.energy < 20 ? 10 : 0)) - b.mood) * .04, 0, 100);
    // percepción de forasteros
    if (!t.inside && !asleep) for (const p of pcs) { if (Math.max(Math.abs(p.x - t.x), Math.abs(p.y - t.y)) > 3) continue; const key = p.pid; if (c - (b.seen[key] || -999) < 90) continue; b.seen[key] = c; react(S, n, b, t, p); }
    // ¿actividad nueva?
    if (!b.act || c >= b.act.until || (b.act.k === 'sleep' && !inWin(h, b.sleep, b.wake) && c > b.act.until - 30)) {
      if (t.inside) { t.inside = false; if (b.act?.k === 'sleep' && Math.random() < .5) say(t, pick(['*bosteza*', 'Buenos días…', '*se estira*']), 3); }
      b.act = chooseAct(S, n, b, h); b.act.path = null;
      if (b.act.k === 'eat') b.need.hunger = Math.max(0, b.need.hunger - 0); if (b.act.k === 'social') b.act.chat = 0;
    }
    const a = b.act; if (t.inside) continue;
    const ok = inDanger(S, b, t.x, t.y) ? canStep : (x, y) => canStep(x, y) && !inDanger(S, b, x, y);
    if (a.k === 'sleep' || a.k === 'flee' || a.k === 'shelter' || (a.k === 'eat' && a.inside)) { if (a.inside && !a.path) a.path = bfs(map, t, a.target, ok); }
    if (!a.path && !a.stay) { let tg = resolveTarget(S, t, b, a); if (tg && inDanger(S, b, tg.x, tg.y)) { tg = null; a.until = c; } a.path = tg ? bfs(map, t, tg, ok) : null; a.goal = tg; if (!a.path) a.stay = true; }
    if (a.path?.length) { const nx = a.path[0]; if (ok(nx.x, nx.y) && !occupied(nx.x, nx.y, t.id)) { t.x = nx.x; t.y = nx.y; a.path.shift(); a.stuck = 0; } else if (++a.stuck > 3) { a.path = null; a.stuck = 0; } }
    else if (a.path && !a.path.length) arrive(S, n, b, t, a, c);
    else if (a.stay && a.k !== 'work') { if (Math.random() < .3) a.until = c; }
    // murmullos de oficio
    if (a.k === 'work' && !a.path?.length && Math.random() < .05) { const m = WORK_MURMUR[b.rk]; m && say(t, pick(m), 3); }
  }
  return changed;
}
function arrive(S, n, b, t, a, c) {
  if (a.inside) { t.inside = true; a.path = []; a.stay = true; if (a.k === 'eat') { b.need.hunger = 5; b.lastEat = c; } if (a.k === 'flee') say(t, '', 0); return; }
  if (a.k === 'eat') { b.need.hunger = 5; b.lastEat = c; appraise(b, { goal: .3, imp: .4, why: 'comió caliente' }); say(t, pick(['*come con ganas*', '*bebe un trago*']), 3); a.path = null; a.stay = true; return; }
  if (a.k === 'social') { converse(S, n, b, t, a); return; }
  if (a.k === 'work' && b.anch?.work?.patrol) { a.path = null; a.until = Math.min(a.until, c + 2); return; }
  a.path = []; a.stay = true; if (a.k === 'work') { b.need.social = Math.max(0, b.need.social - 0); }
}
function converse(S, n, b, t, a) {
  const o = S.scene.npcsHere.find(x => x.id === a.with), ot = S.scene.tokens.find(x => x.nid === a.with); a.chat = (a.chat || 0) + 1;
  if (!o || !ot || Math.abs(ot.x - t.x) + Math.abs(ot.y - t.y) > 2) { a.path = null; if (a.chat > 4) a.until = 0; return; }
  const ob = ensureBrain(o); b.rel[o.id] = clamp((b.rel[o.id] ?? 0) + 3, -60, 60); ob.rel[n.id] = clamp((ob.rel[n.id] ?? 0) + 3, -60, 60); b.need.social = Math.max(0, b.need.social - 25); ob.need.social = Math.max(0, ob.need.social - 25);
  const L = [`¿Has oído que ${b.life.worry ? 'lo de ' + b.life.worry : 'algo raro pasa'}?`, `Hoy ${weatherWord(S)}, ¿eh?`, `Ando pensando en ${b.life.dream}.`, `${o.name}, ¿y tu ${pick(['familia', 'trabajo', 'huerto'])}?`, `*cuchichea*`];
  { delete b.emo.soledad; delete ob.emo.soledad; const rl = b.rel[o.id] ?? 0; if (rl >= 0) { feel(b, 'alegria', .1, `charló con ${o.name}`); feel(ob, 'alegria', .1, `charló con ${n.name}`); } else { feel(b, 'irritacion', .15, `charló con ${o.name}, a quien no soporta`); } const da = dominant(b), db = dominant(ob); if (da && da.I > .3) feel(ob, da.name, da.I * .2, `se contagió del ánimo de ${n.name}`); if (db && db.I > .3) feel(b, db.name, db.I * .2, `se contagió del ánimo de ${o.name}`); }
  say(t, pick(L), 3); if (Math.random() < .5) say(ot, pick(['Ya ves…', '¡Ja! Qué me dices.', 'Mmm, no me extraña.', '*asiente*']), 3);
  // chisme: pasan lo que saben de los forasteros
  if (Math.random() < .35 + b.v.gossip / 250) { const gs = b.mem.filter(m => m.pid && !m.src && Math.abs(m.v) >= 4)[0]; if (gs && !ob.gossiped[n.id + gs.k + gs.pid]) { ob.gossiped[n.id + gs.k + gs.pid] = 1; remember(S, o, { k: gs.k, pid: gs.pid, who: gs.who, v: Math.round(gs.v * .6), src: `oído a ${n.name}` }); say(ot, pick(['¿En serio? Habrá que andarse con ojo.', '¿De verdad? Vaya.', 'Eso dicen también por la herrería.']), 3); } }
  const les = b.lessons.find(l => l.s > .6 && l.loc === S.scene.locId); if (les && b.iq >= 50 && ob.iq >= 35 && !ob.lessons.some(l => l.loc === les.loc && dist2(l, les) <= 3)) { learnZone(S, ob, les.x, les.y, .7, les.r); say(ot, pick(['Gracias por avisar, no iré por allí.', '¿Ahí? Tomo nota.']), 3); }
  if (a.chat >= 3) a.until = 0;
}
const weatherWord = S => ({ despejado: 'está despejado', soleado: 'hace un sol de justicia', nublado: 'está feo el cielo', llovizna: 'cae una llovizna', lluvia: 'llueve a cántaros', niebla: 'hay una niebla espesa', viento: 'sopla un viento de perros' }[S.scene.atm?.weather] || 'hace un día cualquiera');
// Vida emocional de cada tick: decaimiento, emociones por necesidades, regulación, estallidos y gestos visibles.
function emoTick(S, n, b, t, asleep, c) {
  decay(b, DT, asleep); if (asleep) return;
  const cd = (k, m) => { b.cd ||= {}; if (c - (b.cd[k] || -999) < m) return false; b.cd[k] = c; return true; };
  if (b.need.hunger > 82 && cd('h', 360)) feel(b, 'irritacion', .1, 'tiene hambre');
  if (b.need.energy < 20 && cd('e', 360)) feel(b, 'irritacion', .09, 'está agotado');
  if (b.need.pain > 70 && cd('p', 360)) feel(b, 'irritacion', .1, 'le duele el cuerpo');
  if (b.need.social > 92 && cd('s', 720)) feel(b, 'soledad', .22, 'se siente solo');
  if (b.act?.k === 'wander' && b.rk !== 'child' && cd('b', 300)) feel(b, 'aburrimiento', .16, 'no tiene nada que hacer');
  if (b.act?.k === 'work' && cd('w', 300)) appraise(b, { goal: .3, imp: .4, agent: 'self', norm: .5, why: 'hizo bien su trabajo' });
  const ev = eventOf(c); if (ev && cd('ev' + ev.k, 600)) appraise(b, { goal: ev.k === 'fiesta' ? .6 : .35, imp: .5, why: ev.k === 'fiesta' ? 'hay fiesta en el pueblo' : 'hay mercado hoy' });
  if (wet(S.scene.atm) && b.act?.k === 'work' && b.rk === 'farm' && cd('r', 400)) feel(b, 'irritacion', .1, 'la lluvia le arruina el trabajo');
  const d = dominant(b);
  // regulación (Gross): reevaluar baja la emoción; suprimir la oculta pero sube el estrés; distraerse la baja un rato
  if (d && NEG.has(d.name) && d.I > .35 && b.regCd <= 0) { const reg = (b.t.C + 100 - b.t.N) / 200; if (Math.random() < reg * (1 - d.I) * (b.need.energy < 30 ? .5 : 1) * .5) { if (reg > .55) { for (const k in b.emo) if (NEG.has(k)) b.emo[k] *= .65; b.th.unshift({ tag: d.name, why: 'se calmó a sí mismo', I: 0, t: 0 }); } else if (b.t.E < 45) { b.suppress = 60; b.stress = clamp(b.stress + .05, 0, 1); } else { b.emo[d.name] *= .8; } b.regCd = 60; } }
  if (b.suppress > 0) b.suppress -= DT;
  // ruptura emocional: poco autocontrol + emoción intensa o estrés alto
  const sc = selfControl(b);
  if (!b.brk && d && ((d.I > .65 && sc < .3) || b.stress > .88) && Math.random() < .2) outburst(S, n, b, t, d);
  // gestos visibles
  else if (d && d.I > .35 && !(b.suppress > 0) && !t.say && Math.random() < .035) say(t, pick(EMOTE[d.name] || ['*suspira*']), 3);
}
function outburst(S, n, b, t, d) {
  const nm = d.name; b.brk = 720; const others = S.scene.tokens.filter(x => x.kind === 'npc' && x.nid !== n.id && !x.inside && Math.abs(x.x - t.x) + Math.abs(x.y - t.y) <= 5);
  if (nm === 'enojo' || nm === 'irritacion') say(t, pick(['¡YA BASTA!', '¡Estoy harto de todo esto!', '¡Dejadme en paz!']), 5);
  else if (nm === 'tristeza' || nm === 'soledad' || nm === 'nostalgia') say(t, pick(['*rompe a llorar*', '*se echa a llorar sin consuelo*']), 5);
  else if (nm === 'miedo') { b.scared = 40; b.act = null; say(t, '¡Aaah! ¡No puedo más!', 5); }
  else if (nm === 'verguenza' || nm === 'culpa') { say(t, '*sale corriendo, rojo de vergüenza*', 5); b.act = null; }
  else say(t, pick(['¡Qué felicidad!', '*ríe a carcajadas*']), 5);
  b.th.unshift({ tag: nm, why: 'perdió los estribos', I: 1, t: 0 }); b.emo[nm] = (b.emo[nm] || 0) * .35; b.stress = clamp(b.stress - .5, 0, 1); // catarsis
  if (NEG.has(nm) && (b.t.A > 50 || b.t.C > 55)) feel(b, 'verguenza', .35 * Math.min(1, others.length), 'perdió los estribos ante los demás');
  for (const o of others) { const on = S.scene.npcsHere.find(x => x.id === o.nid); if (!on) continue; const ob = ensureBrain(on); feel(ob, 'sorpresa', .4, `vio a ${n.name} estallar`); if (nm === 'enojo') feel(ob, 'miedo', .15);  }
}
function react(S, n, b, t, p) {
  const pl = S.players[p.pid]; if (!pl) return; const pr = profile(pl.char, n), d = disposition(S, n, p.pid, pr), fear = pr.threat * 7 - b.v.courage / 2 + b.t.N / 4, first = !b.fam[p.pid]; remember(S, n, { k: 'vio', pid: p.pid, who: pl.char.name, v: 0 });
  const reason = pr.reason ? ` ${pr.reason}` : '';
  if (pr.threat >= 5) appraise(b, { goal: -.5, imp: .6, prob: .5, control: b.v.courage / 130, why: 'un forastero de aspecto temible' }); if (pr.appeal >= 3) feel(b, 'admiracion', .3, 'el aspecto del forastero le impresiona'); if (pr.appeal <= -3) feel(b, 'asco', .25, 'el aspecto del forastero le repele'); if (first) feel(b, 'sorpresa', .25, 'llegó un forastero');
  if (fear > 38 && d < 30) { b.mood = clamp(b.mood - 8, 0, 100); say(t, pick(['*retrocede*', 'No quiero problemas…', `*te mira nervioso${reason ? ', fijándose en' + reason : ''}*`]), 4); b.act = { k: 'react', until: S.scene.clock + 12, path: null }; }
  else if (d <= -12) say(t, pick([`*frunce el ceño${reason ? ' ante' + reason : ''}*`, '*se aparta con desconfianza*', 'Mmm. Forasteros…']), 4);
  else if (d >= 14 && (b.t.E > 40 || d >= 30)) say(t, first ? pick(['¡Buenas, forastero!', '¡Bienvenido!', `*sonríe${reason ? ' al ver' + reason : ''}*`]) : pick(['¡Otra vez por aquí!', '¡Ey, amigo!', `¡Hola de nuevo, ${pl.char.name.split(' ')[0]}!`]), 4);
  else if (b.t.O > 62 && first) say(t, pick(['*te mira con curiosidad*', '¿De dónde vienes?']), 3);
}

/* ---------- estado para la interfaz y para la IA ---------- */
export function activityText(S, n) { const b = n.brain; if (!b) return ''; const a = b.act; if (!a) return 'quieto'; if (a.k === 'work') return WORK_TXT[b.rk] || WORK_TXT.other; if (b.rk === 'child' && a.k === 'wander') return 'jugando'; if (a.k === 'rest' && b.age > 65) return 'echando una siesta'; return (ACT_TXT[a.k] || a.k) + (a.where ? ' ' + a.where : ''); }
export const moodEmoji = m => m < 20 ? '😠' : m < 40 ? '😟' : m < 62 ? '🙂' : m < 82 ? '😊' : '😄';
const needTxt = b => [b.need.energy < 25 && 'agotado', b.need.hunger > 75 && 'con hambre', b.need.social > 80 && 'con ganas de hablar'].filter(Boolean).join(', ');
export function stateForAI(S, n, pid) {
  const b = ensureBrain(n), pl = S.players[pid], pr = pl ? profile(pl.char, n) : null, d = pr ? disposition(S, n, pid, pr) : 0, h = hourOf(S.scene.clock ?? 600);
  const T = b.t, hi = (v, a, z) => v > 65 ? a : v < 35 ? z : null, tr = [hi(T.E, 'extrovertido', 'reservado'), hi(T.A, 'cordial', 'seco'), hi(T.O, 'curioso', 'tradicional'), hi(T.C, 'metódico', 'despreocupado'), hi(T.N, 'nervioso', 'sereno'), hi(b.v.courage, 'valiente', 'miedoso'), hi(b.v.greed, 'codicioso', null), hi(b.v.piety, 'devoto', null)].filter(Boolean).join(', ');
  const mem = b.mem.filter(m => m.pid === pid && m.k !== 'vio').slice(0, 4).map(m => `${m.k}${m.src ? ' (' + m.src + ')' : ''}`).join('; ');
  return `\nESTADO INTERNO (números → conducta; nunca los menciones):\n- Hora ${clockTxt(S.scene.clock ?? 600)} (${timeName(h)}), clima: ${S.scene.atm?.weather || 'despejado'}. Estás ${activityText(S, n)}. Inteligencia ${b.iq}/100 (${iqTxt(b.iq)}): ${b.iq >= 85 ? 'detectas el peligro antes de caer en él' : b.iq >= 35 ? 'aprendes de lo que te pasa y no repites el error' : 'se te olvidan las lecciones y puedes repetir errores'}${b.lessons.filter(l => l.s > .3).length ? '; has aprendido a evitar zonas peligrosas' : ''}. Ánimo ${Math.round(b.mood)}/100${needTxt(b) ? ', ' + needTxt(b) : ''}.\n- Carácter: ${tr || 'equilibrado'}. Preocupación: ${b.life.worry}. Afición: ${b.life.hobby}. Sueño: ${b.life.dream}. Rencor: ${b.life.grudge}. Tic: ${b.life.tic}.\n- Disposición hacia este forastero: ${d} (${stanceOf(d)}); lo conoces de ${b.fam[pid] || 0} encuentros${mem ? '. Recuerdas: ' + mem : ''}${pr?.threat > 5 ? '. Te intimida su aspecto' : ''}.\n- Emociones ahora: ${(() => { const L = labelOf(b), ex = Object.entries(b.emo).filter(([k, v]) => v > .2).sort((a, z) => z[1] - a[1]).slice(0, 3).map(([k, v]) => k + ' ' + v.toFixed(1)).join(', '); return `${L.text}${ex ? ' (' + ex + ')' : ''}; estrés ${b.stress.toFixed(2)}, autocontrol ${selfControl(b).toFixed(2)}`; })()}${b.th.length ? '. Motivos recientes: ' + b.th.slice(0, 3).map(t => t.why).join('; ') : ''}. Deja que la emoción tiña CÓMO hablas (tono, longitud, sarcasmo, titubeos) y que decida si ayudas, regateas o te cierras; con enojo o tristeza intensos responde más seco y corto; con alegría, más generoso y locuaz; con miedo, evasivo.\n- Sé humano e imperfecto: puedes desviarte del tema, dudar, interrumpirte, recordar algo a medias o estar distraído según tu ánimo. No seas siempre útil ni siempre amable.`;
}

/* ---------- habla sin IA ---------- */
const TONE = { rude: /idiota|est[uú]pid|imb[eé]cil|cállate|callate|largo|asco|maldit|basura|in[uú]til|c[aá]llate/, threat: /mato|matar[eé]|te voy a|mueres|pagar[aá]s|o si no|cuchillo|golpe[oa]r?/, kind: /gracias|por favor|amable|perd[oó]n|disculp|encantad|bonito|hermos|saludos/, ask: /\?|d[oó]nde|qu[eé]|qui[eé]n|c[oó]mo|cu[aá]ndo|cu[aá]nto/ };
const TOPICS = [['rumor', /rumor|noticia|cuent|novedad|que se dice|pasa por aqu/], ['quien', /qui[eé]n|gente|vecin|pueblo/], ['trabajo', /trabajo|oficio|a qu[eé] te dedic|negocio|tienda|vend|compr|precio|cuesta/], ['camino', /camino|d[oó]nde|llego|direcci|ruta|ciudad|aldea|cerca/], ['peligro', /peligr|monstruo|lobo|bandido|goblin|amenaza|miedo/], ['persona', /c[oó]mo est[aá]s|c[oó]mo te va|familia|vida|tu d[ií]a|qu[eé] tal/], ['secreto', /secreto|oculta|esconde|miente|verdad/], ['tiempo', /tiempo|lluvia|clima|calor|fr[ií]o|noche|hora/], ['nombre', /c[oó]mo te llamas|tu nombre|qui[eé]n eres/], ['adios', /adi[oó]s|me voy|hasta luego|nos vemos/], ['gracias', /gracias|agradezc|te lo agradezco/], ['hola', /hola|buenas|saludo|qu[eé] hubo/]];
const OPEN = { hostil: ['*te corta con la mirada*', 'No tengo nada que decirte.', '¿Qué quieres ahora?'], receloso: ['Mmm…', '*te mira de arriba abajo*', 'Habla, pero rápido.'], neutral: ['*asiente*', 'Dime.', 'Claro.', '*te escucha*'], amistoso: ['¡Claro, amigo!', '*sonríe*', 'Para ti, siempre hay un rato.', '¡Dime, dime!'], afectuoso: ['¡Qué alegría verte!', '*te sonríe como a un viejo conocido*', '¡Ay, mira quién viene!'] };
const nearestTown = (S, n) => { const w = S.world, loc = w?.locations.find(l => l.id === S.scene.locId); if (!w || !loc) return null; return w.locations.filter(l => ['aldea', 'ciudad'].includes(l.type) && l.id !== loc.id).sort((a, z) => Math.hypot(a.x - loc.x, a.y - loc.y) - Math.hypot(z.x - loc.x, z.y - loc.y))[0]; };
export function reply(S, n, pid, text, outcome) {
  const b = ensureBrain(n), pl = S.players[pid], t = (text || '').toLowerCase(), c = S.scene.clock ?? 600, h = hourOf(c), pr = pl ? profile(pl.char, n) : { appeal: 0, threat: 0 };
  const tone = TONE.threat.test(t) ? 'threat' : TONE.rude.test(t) ? 'rude' : TONE.kind.test(t) ? 'kind' : 'plain', who = pl?.char.name || '?';
  // consecuencias del tono sobre la relación
  if (tone === 'rude') remember(S, n, { k: 'grosero', pid, who, v: -6 }); else if (tone === 'threat') { remember(S, n, { k: 'amenazó', pid, who, v: -12 }); b.scared = Math.max(b.scared, b.v.courage < 55 ? 40 : 0); addRep(S, pid, -3); } else if (tone === 'kind') remember(S, n, { k: 'amable', pid, who, v: 3 }); else remember(S, n, { k: 'charló', pid, who, v: 1 });
  if (outcome) remember(S, n, { k: /tuvo/.test(outcome) ? 'convenció' : 'fracasó', pid, who, v: /tuvo/.test(outcome) ? 3 : -3 });
  const wit = S.scene.tokens.filter(x => x.kind === 'npc' && x.nid !== n.id && !x.inside).length > 2 ? 2 : 0, nb = ensureBrain(n);
  if (tone === 'rude') appraise(nb, { goal: -.5, imp: .6, agent: 'other', intent: true, norm: -.6, witnesses: wit, control: nb.v.courage / 120, why: `${who} le insultó` });
  else if (tone === 'threat') { appraise(nb, { goal: -.8, imp: .8, prob: .7, agent: 'other', intent: true, control: nb.v.courage / 110, why: `${who} le amenazó` }); if (nb.v.courage > 60) feel(nb, 'enojo', .45, `${who} le amenazó`); }
  else if (tone === 'kind') appraise(nb, { goal: .4, imp: .5, agent: 'other', intent: true, norm: .5, why: `${who} fue amable con él` });
  if (outcome) /tuvo/.test(outcome) ? feel(nb, 'alegria', .12, 'le convencieron con buenas razones') : feel(nb, 'irritacion', .2, 'intentaron engañarle o presionarle');
  const d = disposition(S, n, pid, pr), stance = stanceOf(d), tic = Math.random() < .35 ? ` *${b.life.tic}.*` : '', mood = b.mood;
  const asleep = b.act?.k === 'sleep' && inWin(h, b.sleep, b.wake);
  if (asleep) return pick(['*entreabre un ojo, somnoliento* ¿Sabes qué hora es? Vuelve mañana…', '*gruñe desde la cama* Zzz… ¿eh? Déjame dormir.']);
  if (b.scared > 0 && tone !== 'kind') return pick(['¡No me hagas daño! ¡Por favor!', '*tiembla* Yo no quiero problemas… déjame ir.', '*mira a todos lados* No es buen momento, ¿sí?']);
  if (tone === 'threat') return b.v.courage > 60 ? pick([`*se yergue* No me amenaces. Aquí hay quien te hará pagar por eso.`, '*aprieta la mandíbula* Repítelo y llamo a la guardia.']) : pick(['*retrocede, pálido* ¡Vale, vale! No hace falta…', `*traga saliva* Por favor… no quiero líos.`]);
  if (tone === 'rude') return stance === 'hostil' || b.t.A < 45 ? pick(['*escupe al suelo* Con esos modales, no cuentes conmigo.', 'Lárgate antes de que me enfade.']) : pick(['*alza una ceja* Qué manera tan fea de hablar.', 'Ni así te voy a ayudar, forastero.']);
  const topic = (TOPICS.find(([, rx]) => rx.test(t)) || [])[0] || (TONE.ask.test(t) ? 'otro' : 'charla'), busy = b.act?.k === 'work' && b.t.C > 55 && Math.random() < .4, tired = b.need.energy < 22, hungry = b.need.hunger > 78;
  const loc = S.world?.locations.find(l => l.id === S.scene.locId), nt = nearestTown(S, n), others = S.scene.npcsHere.filter(o => o.id !== n.id);
  const dm = dominant(nb), trust = d + (b.fam[pid] || 0) * 3, hostile = tone === 'plain' && !outcome && Math.random() < hostileP(nb, trust);
  if (hostile) { feel(nb, 'irritacion', .22, 'malinterpretó un gesto como una provocación'); remember(S, n, { k: 'provocó', pid, who, v: -3 }); return pick(['*entrecierra los ojos* ¿Me estás provocando?', '¿Y eso qué quiere decir? No me gusta tu tono.', '*se pone a la defensiva* Cuidado con lo que insinúas.']); }
  let open = pick(OPEN[stance]); if (dm && dm.I > .3 && !outcome && Math.random() < .75) open = pick(EOPEN[dm.name] || [open]); if (outcome) open = /tuvo/.test(outcome) ? pick(['Está bien, me has convencido.', 'Hmm… tienes algo. Te escucho.', 'No sé por qué, pero te creo.']) : pick(['No me tomes por tonto.', 'Eso no cuela conmigo.', '*niega con la cabeza*']);
  let body = '';
  switch (topic) {
    case 'gracias': body = stance === 'hostil' || stance === 'receloso' ? 'Mmm. Las palabras bonitas son baratas.' : pick(['¡De nada, para eso estamos!', 'No hay de qué, amigo.', 'Bah, no es nada.']); break;
    case 'hola': body = `Soy ${n.name}, ${n.role}. ${busy ? 'Perdona, ando ocupado ' + activityText(S, n) + '.' : ''}`; break;
    case 'nombre': body = `${n.name}, ${n.role}${stance === 'hostil' ? '. ¿Por qué lo preguntas?' : '. Para servirte.'}`; break;
    case 'adios': body = pick(['Que el camino te sea leve.', 'Hasta la vista.', 'Cuídate por ahí.']) + (b.fam[pid] > 2 ? ' Y vuelve a verme.' : ''); break;
    case 'rumor': body = stance === 'hostil' || stance === 'receloso' && b.v.gossip < 50 ? 'No cuento chismes a desconocidos.' : `Mira, lo que yo sé es esto: ${n.knows}. ${b.v.gossip > 60 ? 'Y no es lo único, ¡mira, que yo oigo cosas!' : ''}`; break;
    case 'quien': const po = pick(others.length ? others : [n]); body = others.length ? `Aquí vive de todo. ${po.name}, ${po.role}, es de los que más conviene conocer. ${b.life.grudge ? 'En cambio, con ' + b.life.grudge + ', mejor no te metas.' : ''}` : 'Poca gente, por aquí. Nos conocemos todos.'; break;
    case 'trabajo': body = b.rk === 'smith' ? `Herraduras, hoces, espadas si hay metal. ${pr.threat > 3 ? 'Veo que sabes lo que es una buena hoja.' : 'Todo bien afilado.'}` : b.rk === 'inn' ? 'Cama caliente, estofado y cerveza. Y los chismes, de regalo.' : b.rk === 'trader' ? `Tengo de todo, y a buen precio${b.v.greed > 60 ? ' (para mí)' : ''}. ¿Qué buscas?` : b.rk === 'priest' ? 'Atiendo el santuario, bendigo cosechas y cuido a los enfermos.' : b.rk === 'guard' ? 'Mantener la paz. Y que ningún forastero cause problemas.' : b.rk === 'farm' ? 'La tierra no se trabaja sola, y este año va mal.' : `Me dedico a lo mío: ${n.role}. No da para ricos, pero vamos tirando.`; break;
    case 'camino': body = nt ? `${nt.name} queda ${Math.abs(nt.x - (loc?.x || 0)) > Math.abs(nt.y - (loc?.y || 0)) ? (nt.x > loc.x ? 'al este' : 'al oeste') : (nt.y > loc.y ? 'al sur' : 'al norte')}, siguiendo el camino. ${h > 19 || h < 6 ? 'Pero no viajes de noche.' : 'Sigue el sendero principal.'}` : 'Sigue el sendero principal y no te apartes.'; break;
    case 'peligro': { const les = b.lessons.find(l => l.s > .3 && l.loc === S.scene.locId); if (les) { body = b.iq >= 35 ? `Sí… desde lo del otro día no paso por el ${dirWord(les, S.scene.map)}. Yo en tu lugar tampoco.` : `¿Por el ${dirWord(les, S.scene.map)}? Hmm… creo que pasó algo ahí… no me acuerdo bien.`; break; } if (b.iq >= 85 && loc?.danger > 0) { body = 'Hay señales: huellas, silencios en el bosque, animales que huyen. Algo acecha cerca; yo evito salir de noche.'; break; } }
    body = loc?.danger > 0 ? `Sí, hay algo cerca. ${b.t.N > 55 ? '¡Y me tiene sin dormir!' : 'Ten cuidado.'}` : `Por aquí ${b.v.courage > 55 ? 'no pasa nada que no pueda manejarse' : 'se oyen cosas, pero nada confirmado'}.`; break;
    case 'persona': body = mood > 62 ? `Pues de maravilla, la verdad. ${b.life.hobby ? 'Me dedico a ' + b.life.hobby + ' cuando puedo.' : ''}` : mood < 38 ? `Regular… me tiene dando vueltas ${b.life.worry}.` : `Tirando. Ando pensando en ${b.life.dream}.`; break;
    case 'secreto': { const trust = d + (b.fam[pid] || 0) * 3 + (b.t.A - 50) / 4 - (b.v.courage < 35 ? 8 : 0); body = trust >= 50 ? `*baja la voz* …No se lo digas a nadie: ${n.secret}.` : trust >= 22 ? `*duda* Hay cosas… ${pick(['de dinero', 'de familia', 'que vi una noche'])}. Todavía no me fío lo bastante para contarlas.` : '*se pone tenso* No sé de qué hablas.'; break; }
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
  if (pr.appeal >= 2 && Math.random() < .15 && pr.reason) extra += ` *se fija en ${pr.reason}*`; else if (pr.appeal <= -2 && Math.random() < .15 && pr.reason) extra += ' *te mira de reojo*';
  if (dm && dm.I > .55 && ['enojo', 'tristeza', 'miedo', 'irritacion', 'verguenza'].includes(dm.name) && !outcome) { body = body.split(/(?<=[.!?])\s/)[0]; extra = ''; }
  if (b.age < 13) { open = pick(['¡Hola!', '¡Mira, mira!', '*te mira con ojos muy abiertos*']); extra += ' ' + pick(['¿Y eso qué es?', '¿Por qué?', '¿Me dejas tocar tu espada?', '¿Eres un héroe de verdad?']); }
  else if (b.age > 70 && Math.random() < .25) open = '*acerca la oreja* ¿Cómo dices? ' + open;
  if (b.age > 65 && Math.random() < .12) extra += ' …¿Qué te estaba contando?';
  return `${b.age < 13 ? '' : ''}${open} ${body}${extra}${b.age < 13 ? '' : tic}`.replace(/\s+/g, ' ').trim();
}

// Coloca a cada vecino donde "estaría" a esta hora (durmiendo en casa, trabajando en su puesto…).
export function settle(S) {
  const h = hourOf(S.scene.clock ?? 600), c = S.scene.clock ?? 600;
  for (const t of S.scene.tokens.filter(x => x.kind === 'npc')) { const n = S.scene.npcsHere.find(o => o.id === t.nid); if (!n) continue; const b = ensureBrain(n), an = b.anch || {};
    if (an.home && inWin(h, b.sleep, b.wake)) { t.x = t.ox = an.home.front.x; t.y = t.oy = an.home.front.y; t.inside = true; b.act = { k: 'sleep', target: an.home.front, inside: an.home, until: c + 30, path: [], stay: true }; }
    else if (an.work && !an.work.patrol && b.we > b.ws && inWin(h, b.ws, b.we) && Math.random() < .75) { const w = an.work; t.x = t.ox = w.front?.x ?? w.x; t.y = t.oy = w.front?.y ?? w.y; }
  }
}
