// Motor de partida (corre en el dispositivo del anfitrión; los demás envían acciones y reciben el estado).
import { MONSTERS, SPELLS, WEAPONS, SKILLS, CLASSES, RACES, ARMOR } from './data.js';
import { rnd, pick, uid, mod, rollDice, d20, d20str, dist, fmt, skillBonus, saveBonus, obstacleCheck, bodyStats, weaponAttack, spellStats, clamp } from './rules.js';
import { callLLM, roleOn, dmSystem, npcSystem, worldPrompt, extractJSON, normalizeWorld, offlineWorld, parseDirectives, offlineDM, offlineOutcome, offlineNPC, offlineAmbient } from './ai.js';
import { buildName } from './rules.js';
import { normalizeBible, BIBLE_JSON_SHAPE } from './bible.js';
import { describeLook, socialBonus, impression } from './looks.js';
import { ensureNpcLooks, populate } from './folk.js';
import { portraitSetOf, expressionFor } from './portraits.js';
import { ensureBrain, assignAnchors, settle, tick as brainTick, witness, reply as brainReply, stateForAI, activityText, timeName, BASE_H } from './brain.js';
import { genMap, BLOCKS, rollAtmosphere, sceneText } from './world.js';

export const MAP_W = 20, MAP_H = 13;
const OBST = { g: 'gap', l: 'low', e: 'ledge', d: 'door', '~': 'water' };
const BLOCK = BLOCKS;

function seeded(str) { let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h += 0x6D2B79F5; let t = Math.imul(h ^ h >>> 15, 1 | h); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const tileAt = (m, x, y) => (x < 0 || y < 0 || x >= m.w || y >= m.h) ? '#' : m.rows[y][x];
function setTile(m, x, y, ch) { const r = m.rows[y].split(''); r[x] = ch; m.rows[y] = r.join(''); }
function line(a, b) { const out = []; let { x, y } = a; const dx = Math.abs(b.x - x), dy = Math.abs(b.y - y), sx = x < b.x ? 1 : -1, sy = y < b.y ? 1 : -1; let e = dx - dy;
  while (x !== b.x || y !== b.y) { const e2 = 2 * e; if (e2 > -dy) { e -= dy; x += sx; } if (e2 < dx) { e += dx; y += sy; } out.push({ x, y }); } return out; }

export class Game {
  constructor(api) { this.api = api; this.state = Game.blank(); this.queue = Promise.resolve(); this.pend = []; this.pendT = null; this.emitT = null; }
  static blank() { return { v: 1, world: null, scene: { locId: null, map: null, tokens: [], npcsHere: [] }, players: {}, log: [], combat: { active: false, order: [], idx: 0, round: 0, turn: null }, npcMem: {}, thinking: false, hostPid: null }; }
  get cfg() { return this.api.getAI(); }
  load(s) { this.state = s; this.emit(); }
  emit() { clearTimeout(this.emitT); this.emitT = setTimeout(() => { this.sync(); this.api.broadcast(this.state); }, 15); }
  sync() { for (const t of this.state.scene.tokens) if (t.pid) { const p = this.state.players[t.pid]; if (p) { t.hp = p.char.hp; t.maxHp = p.char.maxHp; t.ac = p.char.ac; t.name = p.char.name; t.emoji = p.char.look.emoji; t.color = p.char.look.color; t.dead = p.char.dead; } } }
  log(who, text, kind = 'sys', meta) { const l = this.state.log; l.push({ id: uid(), who, text, kind, ts: Date.now(), ...(meta ? { m: meta } : {}) }); if (l.length > 250) l.splice(0, l.length - 250); this.emit(); }
  toast(pid, text) { this.api.toPlayer(pid, { a: 'toast', text }); }
  pc(pid) { return this.state.players[pid]; }
  tokOf(pid) { return this.state.scene.tokens.find(t => t.pid === pid); }
  tok(id) { return this.state.scene.tokens.find(t => t.id === id); }
  hpOf(t) { return t.pid ? this.state.players[t.pid].char.hp : t.hp; }
  setHp(t, v) { v = clamp(v, 0, t.maxHp); if (t.pid) { const c = this.state.players[t.pid].char; c.hp = v; if (v === 0) { t.ds = t.ds || { s: 0, f: 0 }; } else { t.ds = null; c.dead = false; } } else { t.hp = v; if (v === 0) t.dead = true; } }
  alive(t) { return !t.dead && this.hpOf(t) > 0; }
  isHost(pid) { return pid === this.state.hostPid; }

  /* ---------- mensajes ---------- */
  handle(from, m) {
    const S = this.state;
    switch (m.a) {
      case 'hello': this.emit(); break;
      case 'join': this.join(from, m); break;
      case 'say': this.say(from, String(m.text || '').slice(0, 600)); break;
      case 'roll': this.rollFree(from, m); break;
      case 'check': this.manualCheck(from, m.skill, +m.dc || 0); break;
      case 'move': this.move(from, m.x, m.y); break;
      case 'attack': this.attack(from, m.target); break;
      case 'cast': this.cast(from, m.spell, m.target); break;
      case 'feature': this.feature(from, m.f, m.target); break;
      case 'potion': this.potion(from); break;
      case 'endturn': this.endTurn(from); break;
      case 'talk': this.talk(from, m.npc, String(m.text || '').slice(0, 400)); break;
      case 'social': this.social(from, m.npc, m.skill); break;
      case 'rest': this.rest(from); break;
      case 'ambient': this.ambient(); break;
      case 'travel': if (this.isHost(from)) this.travel(m.loc); break;
      case 'spawn': if (this.isHost(from)) this.spawn(m.id, +m.n || 1, true); break;
      case 'startcombat': if (this.isHost(from)) this.startCombat(); break;
      case 'endcombat': if (this.isHost(from)) this.endCombat('El anfitrión da por terminado el combate.'); break;
      case 'setbible': if (this.isHost(from) && this.state.world?.bible && ['lore', 'dmNotes'].includes(m.field)) { this.state.world.bible[m.field] = String(m.text || '').slice(0, 30000); this.toast(from, 'Guardado.'); this.emit(); } break;
      case 'importlore': if (this.isHost(from)) this.importLore(String(m.text || '').slice(0, 40000), !!m.structure); break;
      case 'genworld': if (this.isHost(from)) this.genWorld(m.idea || ''); break;
    }
  }
  join(pid, m) {
    const S = this.state; if (!S.hostPid) S.hostPid = m.host ? pid : S.hostPid;
    const prev = S.players[pid]; const char = m.char;
    S.players[pid] = { pid, name: m.name || char.name, char: prev && !m.replace ? prev.char : char, online: true };
    if (!this.tokOf(pid)) { const spot = this.freeNear(1, 6); S.scene.tokens.push({ id: 't' + uid(), kind: 'pc', pid, x: spot.x, y: spot.y, speed: char.speed, name: char.name }); }
    this.log('Sistema', `${char.name} (${RACES[char.raceId].name} ${CLASSES[char.classId].name}) se une a la mesa.`);
  }
  setOnline(pid, on) { const p = this.state.players[pid]; if (p) { p.online = on; this.emit(); } }
  freeNear(x, y) { const S = this.state; for (let r = 0; r < 8; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const c = { x: x + dx, y: y + dy }; if (this.walkable(c.x, c.y) && !this.occupied(c.x, c.y)) return c; } return { x: 1, y: 1 }; }
  walkable(x, y) { const m = this.state.scene.map; if (!m) return x >= 0 && y >= 0 && x < MAP_W && y < MAP_H; const t = tileAt(m, x, y); return !BLOCK.has(t) && !OBST[t]; }
  occupied(x, y, ig) { return this.state.scene.tokens.some(t => t.id !== ig && !t.dead && t.x === x && t.y === y); }

  /* ---------- dados y pruebas ---------- */
  rollFree(pid, m) { const p = this.pc(pid); const r = rollDice(m.expr || '1d20'); this.log(p?.name || '?', `🎲 ${m.expr}: [${r.rolls.join(', ')}] = ${r.total}`, 'roll'); }
  runCheck(char, skill, dc, extra = {}) {
    const b = skillBonus(char, skill) + (extra.bonus || 0);
    const r = d20(b, { adv: !!extra.adv, dis: !!extra.dis });
    const ok = dc ? r.total >= dc : true;
    return { r, ok, text: `${SKILLS[skill]?.[0] || skill}: ${d20str(r)}${dc ? ` vs CD ${dc} → ${ok ? '✔ éxito' : '✘ fallo'}` : ''}`, skill };
  }
  manualCheck(pid, skill, dc) { const p = this.pc(pid); if (!p || !SKILLS[skill]) return; const res = this.runCheck(p.char, skill, dc); this.log(p.name, '🎲 ' + res.text, 'roll'); if (!this.state.combat.active) this.queueDM(() => this.afterChecks(p, [{ who: p.name, text: res.text, ok: res.ok, skill }], `${p.name} intenta una prueba de ${SKILLS[skill][0]}`)); }

  /* ---------- DM ---------- */
  say(pid, text) {
    const p = this.pc(pid); if (!p || !text.trim()) return;
    const rm = text.match(/^\/(?:r|tirar)\s+(.+)/i); if (rm) return this.rollFree(pid, { expr: rm[1] });
    this.log(p.name, text, 'player');
    if (this.state.combat.active && !roleOn(this.cfg, 'dm')) return;
    this.queueDM(() => this.dmRespond(p, text));
  }
  queueDM(fn) { this.queue = this.queue.then(async () => { this.state.thinking = true; this.emit(); try { await fn(); } catch (e) { this.log('Sistema', 'Error del DM: ' + e.message); } this.state.thinking = false; this.emit(); }); }
  transcript() { return this.state.log.slice(-16).map(l => (l.kind === 'dm' ? 'DM' : l.who) + ': ' + l.text).join('\n'); }
  partyInfo() { return Object.values(this.state.players).map(p => ({ name: p.char.name, race: RACES[p.char.raceId].name, cls: CLASSES[p.char.classId].name, hp: p.char.hp, maxHp: p.char.maxHp, body: `${p.char.body.h} cm, ${p.char.body.w} kg (${bodyStats(p.char).build}), ${p.char.body.age} años; aspecto: ${describeLook(p.char)}` })); }
  async dmRespond(p, text) {
    let r;
    if (roleOn(this.cfg, 'dm')) {
      try { const raw = await callLLM(this.cfg, 'dm', dmSystem(this.state, this.partyInfo()), [{ role: 'user', content: `Historial reciente:\n${this.transcript()}\n\nAcción de ${p.char.name}: ${text}\n\nResponde como DM.` }]); r = parseDirectives(raw); }
      catch (e) { this.log('Sistema', `La IA del DM falló (${e.message}); sigo en modo automático.`); r = offlineDM(this.state, p, text); }
    } else r = offlineDM(this.state, p, text);
    if (r.text) this.log('Dungeon Master', r.text, 'dm');
    await this.applyDirectives(r, p);
  }
  async applyDirectives(r, speaker) {
    if (r.goto && this.state.world?.locations.some(l => l.id === r.goto)) this.travel(r.goto, true);
    for (const s of r.spawns) if (MONSTERS[s.id]) this.spawn(s.id, s.n, true);
    if (r.checks.length) {
      const res = [];
      for (const c of r.checks) {
        const pl = Object.values(this.state.players).find(x => x.char.name.toLowerCase() === (c.who || '').toLowerCase()) || speaker; if (!SKILLS[c.skill]) continue;
        const rr = this.runCheck(pl.char, c.skill, c.dc); this.log(pl.char.name, '🎲 ' + rr.text, 'roll'); res.push({ who: pl.char.name, text: rr.text, ok: rr.ok, skill: c.skill });
      }
      await this.afterChecks(speaker, res, '');
    }
  }
  async afterChecks(p, res, ctx) {
    if (!res.length) return;
    if (roleOn(this.cfg, 'dm')) {
      try { const raw = await callLLM(this.cfg, 'dm', dmSystem(this.state, this.partyInfo()), [{ role: 'user', content: `Historial:\n${this.transcript()}\n\nResultados de pruebas (ya resueltos, no los cambies):\n${res.map(x => `${x.who}: ${x.text}`).join('\n')}\n\nNarra las consecuencias.` }]); const r = parseDirectives(raw); if (r.text) this.log('Dungeon Master', r.text, 'dm'); r.checks = []; await this.applyDirectives(r, p); return; } catch (e) { /* cae al modo automático */ }
    }
    this.log('Dungeon Master', res.map(x => offlineOutcome(x.skill, x.ok)).join(' '), 'dm');
  }
  flavor(line) { this.pend.push(line); clearTimeout(this.pendT); if (!roleOn(this.cfg, 'dm')) { this.pend = []; return; }
    this.pendT = setTimeout(() => { const ev = this.pend.splice(0).join('\n'); this.queueDM(async () => { const raw = await callLLM(this.cfg, 'dm', dmSystem(this.state, this.partyInfo()), [{ role: 'user', content: `Resultados mecánicos del combate (ya resueltos, no cambies cifras):\n${ev}\n\nNarra esto en 1-2 frases vívidas, sin directivas.` }], { maxTokens: 220 }); this.log('Dungeon Master', parseDirectives(raw).text, 'dm'); }); }, 1600); }

  /* ---------- mundo ---------- */
  async genWorld(idea) {
    this.queueDM(async () => {
      let w; this.log('Sistema', 'Creando mundo…');
      if (roleOn(this.cfg, 'world')) { try { const raw = await callLLM(this.cfg, 'world', 'Eres un diseñador de mundos de fantasía para D&D 5e. Respondes solo JSON válido.', [{ role: 'user', content: worldPrompt(idea) }], { maxTokens: 5000, temperature: 1, json: true }); w = normalizeWorld(extractJSON(raw)); }
        catch (e) { this.log('Sistema', `La IA creadora de mundos falló (${e.message}); uso el generador automático.`); } }
      if (!w) w = normalizeWorld(offlineWorld(idea));
      ensureNpcLooks(w); this.state.world = w; this.state.npcMem = {};
      this.log('Dungeon Master', `🌍 **${w.name}** — ${w.summary}\nGancho: ${w.hook}`, 'dm');
      this.travel(w.locations[0].id, false);
    });
  }
  importLore(text, structure) {
    const W = this.state.world; if (!W) return this.log('Sistema', 'Primero crea un mundo y luego importa tu biblia.');
    if (!text.trim()) return;
    this.queueDM(async () => {
      W.bible.lore = text;
      if (structure && roleOn(this.cfg, 'world')) {
        try {
          this.log('Sistema', 'Estructurando tu biblia con la IA…');
          const prompt = 'Texto del autor:\n<<<\n' + text.slice(0, 24000) + '\n>>>\n\nConviértelo en este JSON conservando fielmente los nombres, cifras y hechos del autor (no inventes nada que contradiga el texto; si falta algo déjalo vacío): {' + BIBLE_JSON_SHAPE + '}\nNo cambies las reglas base de D&D 5e: lo que sea mecánica ajena al SRD déjalo solo como narrativa en "note"/"desc".';
          const raw = await callLLM(this.cfg, 'world', 'Conviertes documentos de worldbuilding en JSON estructurado para D&D 5e. Respondes solo JSON válido.', [{ role: 'user', content: prompt }], { maxTokens: 5000, temperature: .2, json: true });
          const j = extractJSON(raw); W.bible = normalizeBible(j.bible || j, W.bible); W.bible.lore = text; this.log('Sistema', '✅ Biblia estructurada. Revisa la pestaña 📖 Biblia.');
        } catch (e) { this.log('Sistema', 'No pude estructurarla (' + e.message + '). La guardé como notas de lore: el DM la usará igualmente.'); }
      } else this.log('Sistema', '📖 Biblia guardada como notas de lore (el DM las tendrá en cuenta).');
    });
  }
  travel(locId, quiet) {
    const S = this.state, loc = S.world?.locations.find(l => l.id === locId); if (!loc) return;
    const first = !S.scene.locId; S.scene.locId = locId; S.scene.map = genMap(loc, S.world); S.combat = { active: false, order: [], idx: 0, round: 0, turn: null };
    S.scene.atm = rollAtmosphere(); populate(S.world, loc); ensureNpcLooks(S.world); S.scene.npcsHere = S.world.npcs.filter(n => n.loc === locId);
    S.scene.tokens = S.scene.tokens.filter(t => t.kind === 'pc');
    const m = S.scene.map, y0 = m.info.roadY ? m.info.roadY[0] : 6;
    S.scene.tokens.forEach((t, i) => { const c = this.freeNear(1, Math.max(1, Math.min(m.h - 2, y0 + (i % 3) - 1 + (i > 2 ? 1 : 0)))); t.x = c.x; t.y = c.y; t.raging = false; });
    S.scene.clock = S.scene.clock ?? BASE_H[S.scene.atm.time] * 60; S.scene.atm.time = timeName((S.scene.clock / 60) % 24);
    this.placeFolk(); assignAnchors(S); settle(S);
    const npcs = S.scene.npcsHere.length ? ` Se ve a ${S.scene.npcsHere.length > 6 ? S.scene.npcsHere.length + ' vecinos, entre ellos ' : ''}${S.scene.npcsHere.slice(0, 6).map(n => `${n.name} (${n.role})`).join(', ')}.` : '';
    this.log('Dungeon Master', `📍 **${loc.name}** (${loc.type}). ${loc.desc} ${sceneText(m, loc, S.scene.atm, S.world)}${npcs}`, 'dm');
    if (first && ['bosque','camino','aldea','ciudad','pantano','montaña'].includes(loc.type)) this.log('Dungeon Master', `🧭 Vuestra historia empieza aquí, a cielo abierto. El mundo está a vuestro alrededor: explorad, hablad con la gente y seguid el camino.`, 'dm');
    if (!quiet && loc.danger > 0 && loc.monsters?.length && rnd(100) <= 25 * loc.danger) { const id = pick(loc.monsters); this.log('Dungeon Master', '¡Algo se mueve cerca…!', 'dm'); this.spawn(id, Math.max(1, rnd(2) + loc.danger - 1), true); }
    this.emit();
  }
  placeFolk() {
    const S = this.state, m = S.scene.map; if (!m) return; S.scene.tokens = S.scene.tokens.filter(t => t.kind !== 'npc');
    const spots = [...(m.spots || [])].sort(() => Math.random() - .5), npcs = S.scene.npcsHere.filter(n => !n.away);
    for (const n of npcs) { let c = null; while (spots.length && !c) { const sp = spots.pop(); if (!this.occupied(sp.x, sp.y) && sp.x > 3) c = sp; } if (!c) c = this.freeNear(8 + rnd(18), 2 + rnd(12)); if (!c) continue;
      S.scene.tokens.push({ id: 't' + uid(), kind: 'npc', nid: n.id, name: n.name, x: c.x, y: c.y, ox: c.x, oy: c.y, hp: 1, maxHp: 1, ac: 10, speed: 30 }); }
  }
  wander() { const S = this.state; if (!S.scene.map || S.combat.active) return; if (S.scene.news) { this.log('Dungeon Master', S.scene.news, 'dm'); S.scene.news = null; } if (brainTick(S, (x, y) => this.walkable(x, y), (x, y, id) => this.occupied(x, y, id))) this.emit(); }
  spawn(id, n, autoCombat) {
    const S = this.state, M = MONSTERS[id]; if (!M || !S.scene.map) return;
    const existing = S.scene.tokens.filter(t => t.mid === id).length;
    for (let i = 0; i < n; i++) { const c = this.freeNear((S.scene.map?.w || MAP_W) - 4 - (i % 3), 3 + (i * 2) % 7); S.scene.tokens.push({ id: 't' + uid(), kind: 'monster', mid: id, name: n + existing > 1 ? `${M.name} ${existing + i + 1}` : M.name, x: c.x, y: c.y, hp: M.hp, maxHp: M.hp, ac: M.ac, speed: M.speed, emoji: M.emoji, color: M.color }); }
    this.log('Sistema', `Aparece${n > 1 ? 'n' : ''}: ${n}× ${M.name}.`);
    if (autoCombat && !S.combat.active) this.startCombat();
    this.emit();
  }

  /* ---------- NPC ---------- */
  attitudeNote(char, npc, im, outcome) { return `\nASPECTO DEL JUGADOR: ${describeLook(char)}.\nTU ACTITUD INICIAL HACIA SU ASPECTO: ${im.label} (${im.reasons.map(r => r.text).join('; ') || 'sin opinión especial'}). Deja que esto matice tu trato (tono, cortesía, desconfianza) sin mencionar números ni reglas.${outcome ? '\nRESULTADO DE SU INTENTO SOCIAL (ya resuelto): ' + outcome + '. Reacciona en consecuencia.' : ''}`; }
  social(pid, npcId, skill) {
    const p = this.pc(pid), npc = this.state.world?.npcs.find(n => n.id === npcId); if (!p || !npc || !['persuasion', 'deception', 'intimidation', 'performance'].includes(skill)) return;
    const sb = socialBonus(p.char, npc, skill), dc = skill === 'intimidation' ? 12 : clamp(13 - sb.im.score, 7, 19);
    const res = this.runCheck(p.char, skill, dc, { bonus: sb.mod });
    this.log(p.name, `🎭 ${p.char.name} intenta ${SKILLS[skill][0].toLowerCase()} con ${npc.name} (actitud: ${sb.im.label}).\n🎲 ${res.text}${sb.mod ? ` [aspecto ${fmt(sb.mod)}: ${sb.reasons.join('; ') || '—'}]` : ''}`, 'roll');
    const verb = { persuasion: 'persuadirte', deception: 'engañarte', intimidation: 'intimidarte', performance: 'impresionarte con una actuación' }[skill];
    this.talk(pid, npcId, `(intenta ${verb})`, `${res.ok ? 'tuvo éxito' : 'fracasó'} al intentar ${verb}`, true);
  }
  async talk(pid, npcId, text, outcome, silent) {
    const p = this.pc(pid), S = this.state, npc = S.world?.npcs.find(n => n.id === npcId); if (!p || !npc || !text.trim()) return;
    if (!silent) this.log(p.name, `(a ${npc.name}) ${text}`, 'player');
    const mem = S.npcMem[npcId] = S.npcMem[npcId] || [];
    this.queueDM(async () => {
      let line;
      const im = impression(p.char, npc), auto = brainReply(S, npc, pid, text, outcome);
      if (roleOn(this.cfg, 'npc')) {
        try { mem.push({ role: 'user', content: `${p.char.name} (${describeLook(p.char)}) te dice: ${text}` }); line = await callLLM(this.cfg, 'npc', npcSystem(S.world, npc, this.attitudeNote(p.char, npc, im, outcome) + stateForAI(S, npc, pid)), mem.slice(-12), { maxTokens: 260 }); mem.push({ role: 'assistant', content: line }); }
        catch (e) { mem.pop(); this.log('Sistema', `La IA de NPC falló (${e.message}); respuesta automática.`); line = auto; }
      } else line = auto;
      ensureBrain(npc); const set = portraitSetOf(S.world, npc);
      this.log(npc.name, line, 'npc', set ? { set, ex: expressionFor(npc), npc: npc.id } : undefined);
    });
  }
  ambient() {
    const S = this.state, ns = S.scene.npcsHere; if (!ns.length) return this.log('Sistema', 'No hay NPC aquí.');
    this.queueDM(async () => {
      if (roleOn(this.cfg, 'npc')) {
        try { const raw = await callLLM(this.cfg, 'npc', 'Das vida a NPC de D&D. Para cada NPC escribe UNA línea con lo que hace o dice ahora mismo, coherente con su personalidad. Formato exacto, una por línea: Nombre: texto. En español.', [{ role: 'user', content: `Mundo ${S.world?.name}. Lugar: ${S.scene.locId}.\n` + ns.map(n => `${n.name} (${n.role}, ${n.personality})`).join('\n') + `\nContexto reciente:\n${this.transcript()}` }], { maxTokens: 400 });
          raw.split('\n').filter(l => l.includes(':')).forEach(l => { const i = l.indexOf(':'); this.log(l.slice(0, i).replace(/[*-]/g, '').trim(), l.slice(i + 1).trim(), 'npc'); }); return; } catch (e) { /* offline */ } }
      ns.slice(0, 6).forEach(n => { ensureBrain(n); this.log(n.name, `*${activityText(S, n)}.* ${n.brain.life.tic ? '*' + n.brain.life.tic + '.*' : ''}`, 'npc'); });
    });
  }

  /* ---------- movimiento con obstáculos físicos ---------- */
  move(pid, x, y) {
    const S = this.state, t = this.tokOf(pid), p = this.pc(pid), m = S.scene.map; if (!t || !m || this.hpOf(t) <= 0) return;
    if (x < 0 || y < 0 || x >= m.w || y >= m.h || (x === t.x && y === t.y)) return;
    const turn = S.combat.turn, inC = S.combat.active;
    if (inC && (!turn || turn.tokenId !== t.id)) return this.toast(pid, 'No es tu turno.');
    let budget = inC ? turn.moveLeft : 14, path = line(t, { x, y }), pos = { x: t.x, y: t.y };
    const logs = [];
    for (const c of path) {
      const ch = tileAt(m, c.x, c.y), kind = OBST[ch];
      if (BLOCK.has(ch)) { logs.push('El paso está bloqueado.'); break; }
      if (S.scene.tokens.some(o => o.kind === 'monster' && !o.dead && o.x === c.x && o.y === c.y)) { logs.push('Un enemigo bloquea el camino.'); break; }
      const cost = kind ? 2 : 1; if (budget < cost) { logs.push('Te quedas sin movimiento.'); break; }
      if (kind) {
        const o = obstacleCheck(p.char, { t: kind, v: m.vals[c.x + ',' + c.y] || 0 });
        if (!o.ok) { logs.push('🚧 ' + o.note); break; }
        if (!o.auto) {
          const res = this.runCheck(p.char, o.skill, o.dc, { bonus: o.bonus, dis: o.dis });
          this.log(p.name, `🧱 ${o.note}\n🎲 ${res.text}`, 'roll');
          if (!res.ok) { if (kind === 'water') { const dmg = 0; } break; }
          if (kind === 'door') setTile(m, c.x, c.y, '.');
        } else this.log(p.name, '🧱 ' + o.note, 'roll');
      }
      budget -= cost; pos = c;
    }
    if (this.occupied(pos.x, pos.y, t.id)) { const f = this.freeNear(pos.x, pos.y); pos = f; }
    t.x = pos.x; t.y = pos.y; if (inC) turn.moveLeft = budget;
    logs.forEach(l => this.toast(pid, l)); this.emit();
  }

  /* ---------- combate ---------- */
  startCombat(firstId) {
    const S = this.state, foes = S.scene.tokens.filter(t => t.kind === 'monster' && !t.dead); if (!foes.length) return this.log('Sistema', 'No hay enemigos en escena.');
    witness(S, 'combat');
    const rolls = S.scene.tokens.filter(t => t.kind !== 'npc' && !t.dead && this.hpOf(t) > 0).map(t => { const dex = t.pid ? mod(S.players[t.pid].char.abilities.dex) : mod(MONSTERS[t.mid].dex); const r = d20(dex); return { id: t.id, v: r.total + dex / 100, r }; });
    rolls.sort((a, b) => b.v - a.v); if (firstId) { const i = rolls.findIndex(r => r.id === firstId); if (i > 0) rolls.unshift(...rolls.splice(i, 1)); }
    S.combat = { active: true, order: rolls.map(r => r.id), idx: -1, round: 1, turn: null };
    this.log('⚔ Combate', 'Iniciativa: ' + rolls.map(r => `${this.tok(r.id).name} ${r.r.total}`).join(' · '), 'combat');
    this.nextTurn();
  }
  nextTurn() {
    const S = this.state, C = S.combat; if (!C.active) return;
    if (this.checkEnd()) return;
    for (let i = 0; i < C.order.length + 1; i++) {
      C.idx++; if (C.idx >= C.order.length) { C.idx = 0; C.round++; }
      const t = this.tok(C.order[C.idx]); if (!t || t.dead) continue;
      if (t.pid && this.hpOf(t) <= 0) { if (this.deathSave(t)) { if (this.checkEnd()) return; continue; } continue; }
      C.turn = { tokenId: t.id, action: true, bonus: true, moveLeft: Math.floor(Math.max(5, t.speed + (t.pid ? bodyStats(S.players[t.pid].char).speedMod : 0)) / 5) };
      if (t.pid && bodyStats(S.players[t.pid].char).overloaded) C.turn.moveLeft = Math.max(1, C.turn.moveLeft - 2);
      if (t.kind === 'monster') { setTimeout(() => { this.monsterTurn(t); }, 700); }
      else this.log('Turno', `Turno de ${t.name} (ronda ${C.round}).`, 'combat');
      this.emit(); return;
    }
  }
  deathSave(t) {
    const c = this.state.players[t.pid].char; const r = rnd(20); t.ds = t.ds || { s: 0, f: 0 };
    if (r === 20) { this.setHp(t, 1); this.log(c.name, `🎲 Salvación de muerte: 20 natural → ¡recupera 1 PG!`, 'combat'); return false; }
    if (r >= 10) t.ds.s++; else t.ds.f += r === 1 ? 2 : 1;
    this.log(c.name, `🎲 Salvación de muerte [${r}] — éxitos ${t.ds.s}/3, fallos ${t.ds.f}/3`, 'combat');
    if (t.ds.f >= 3) { c.dead = true; t.dead = true; this.log('⚔ Combate', `💀 ${c.name} ha muerto.`, 'combat'); return true; }
    if (t.ds.s >= 3) { this.setHp(t, 1); this.log(c.name, 'Se estabiliza y recobra 1 PG.', 'combat'); return false; }
    return true;
  }
  checkEnd() {
    const S = this.state, C = S.combat; const foes = S.scene.tokens.filter(t => t.kind === 'monster' && !t.dead), pcs = S.scene.tokens.filter(t => t.pid && !t.dead && this.hpOf(t) > 0);
    if (!foes.length) { const xp = S.scene.tokens.filter(t => t.kind === 'monster').reduce((a, t) => a + (MONSTERS[t.mid]?.xp || 0), 0); const live = Object.values(S.players); live.forEach(p => p.char.xp += Math.floor(xp / Math.max(1, live.length)));
      S.scene.tokens = S.scene.tokens.filter(t => t.kind !== 'monster'); witness(S, 'victory'); this.endCombat(`🏆 ¡Victoria! Cada héroe gana ${Math.floor(xp / Math.max(1, live.length))} PX.`); return true; }
    if (!pcs.length) { this.endCombat('☠ El grupo ha caído…'); return true; }
    return false;
  }
  endCombat(msg) { const S = this.state; S.combat = { active: false, order: [], idx: 0, round: 0, turn: null }; S.scene.tokens.forEach(t => { t.raging = false; t.sneakArmed = false; if (t.pid) { const c = S.players[t.pid].char; if (c.feats.sneak !== undefined) c.feats.sneak = 1; } }); this.log('⚔ Combate', msg, 'combat'); if (S.scene.tokens.some(t => t.kind === 'monster' && !t.dead)) { /* quedan */ } this.flavor(msg); this.emit(); }
  endTurn(pid) { const C = this.state.combat; if (!C.active) return; const t = this.tok(C.turn?.tokenId); if (!t || (t.pid !== pid && !this.isHost(pid))) return; this.nextTurn(); }
  canAct(pid, bonus) { const C = this.state.combat, t = this.tokOf(pid); if (!t) return false; if (this.hpOf(t) <= 0) { this.toast(pid, 'Estás inconsciente.'); return false; } if (!C.active) return true;
    if (C.turn?.tokenId !== t.id) { this.toast(pid, 'No es tu turno.'); return false; } if (bonus ? !C.turn.bonus : !C.turn.action) { this.toast(pid, 'Ya usaste ' + (bonus ? 'tu acción adicional.' : 'tu acción.')); return false; } return true; }
  spend(pid, bonus) { const C = this.state.combat; if (C.active) C.turn[bonus ? 'bonus' : 'action'] = false; }
  damage(t, n, type) {
    if (t.raging && ['cortante', 'contundente', 'perforante', 'físico'].includes(type)) n = Math.floor(n / 2);
    const before = this.hpOf(t); this.setHp(t, before - n);
    if (this.hpOf(t) <= 0) { if (t.kind === 'monster') this.log('⚔ Combate', `☠ ${t.name} cae derrotado.`, 'combat'); else this.log('⚔ Combate', `${t.name} cae inconsciente.`, 'combat'); }
    return n;
  }
  attack(pid, targetId) {
    const S = this.state, p = this.pc(pid), a = this.tokOf(pid), tg = this.tok(targetId); if (!p || !a || !tg || tg.dead || tg.pid === pid) return;
    if (tg.kind === 'monster' && !S.combat.active) { this.startCombat(a.id); if (!S.combat.active) return; }
    if (!this.canAct(pid)) return;
    const W = weaponAttack(p.char), d = dist(a, tg), ranged = W.w.type === 'ranged';
    if (d * 5 > (ranged ? W.range : 5)) return this.toast(pid, 'Fuera de alcance.');
    const adj = S.scene.tokens.some(o => o.kind === 'monster' && !o.dead && o.id !== tg.id && dist(o, a) <= 1);
    const r = d20(W.bonus, { dis: ranged && adj }); const hit = r.crit || (!r.fumble && r.total >= tg.ac);
    let txt = `⚔ ${p.char.name} ataca a ${tg.name} con ${W.w.name}: ${d20str(r)} vs CA ${tg.ac} → `;
    if (hit) {
      let dmg = rollDice(W.w.dmg, { crit: r.crit }).total + W.dmgBonus; let extra = '';
      if (a.raging && !ranged) { dmg += 2; extra += ' +2 furia'; }
      if (a.sneakArmed && p.char.feats.sneak > 0) { const s = rollDice('1d6', { crit: r.crit }).total; dmg += s; p.char.feats.sneak = 0; a.sneakArmed = false; extra += ` +${s} furtivo`; }
      dmg = Math.max(1, dmg); this.damage(tg, dmg, 'físico'); txt += `${r.crit ? '¡CRÍTICO! ' : 'impacta, '}${dmg} de daño${extra} (${tg.name}: ${Math.max(0, this.hpOf(tg))}/${tg.maxHp} PG)`;
    } else txt += r.fumble ? 'pifia.' : 'falla.';
    this.log('⚔ Combate', txt, 'combat'); this.flavor(txt); this.spend(pid); this.afterAction(); 
  }
  cast(pid, spellId, targetId) {
    const S = this.state, p = this.pc(pid), a = this.tokOf(pid), sp = SPELLS[spellId], tg = this.tok(targetId); if (!p || !a || !sp) return;
    if (!(p.char.cantrips.includes(spellId) || p.char.spells.includes(spellId))) return this.toast(pid, 'No conoces ese conjuro.');
    if (sp.lvl > 0 && p.char.slots < 1) return this.toast(pid, 'Sin espacios de conjuro.');
    if (sp.kind !== 'util' && !tg) return this.toast(pid, 'Elige un objetivo.');
    if (tg && tg.kind === 'monster' && sp.kind !== 'heal' && !S.combat.active) { this.startCombat(a.id); if (!S.combat.active) return; }
    const bonus = spellId === 'healing-word'; if (!this.canAct(pid, bonus)) return;
    if (tg && dist(a, tg) * 5 > sp.range + (sp.range <= 5 ? 0 : 0)) return this.toast(pid, 'Fuera de alcance.');
    const ss = spellStats(p.char); if (sp.lvl > 0) p.char.slots--;
    let txt = `✨ ${p.char.name} lanza ${sp.name}`;
    if (sp.kind === 'util') txt += `: ${sp.text}`;
    else if (sp.kind === 'heal') { const h = rollDice(sp.heal).total + ss.mod; this.setHp(tg, this.hpOf(tg) + h); txt += ` sobre ${tg.name}: cura ${h} PG (${this.hpOf(tg)}/${tg.maxHp}).`; }
    else if (sp.kind === 'auto') { let tot = 0; for (let i = 0; i < sp.darts; i++) tot += rollDice(sp.dmg).total; this.damage(tg, tot, sp.type); txt += ` contra ${tg.name}: ${sp.darts} dardos, ${tot} de daño ${sp.type}.`; }
    else if (sp.kind === 'attack') { const r = d20(ss.atk); const hit = r.crit || (!r.fumble && r.total >= tg.ac); txt += ` contra ${tg.name}: ${d20str(r)} vs CA ${tg.ac} → `; if (hit) { const dmg = rollDice(sp.dmg, { crit: r.crit }).total; this.damage(tg, dmg, sp.type); txt += `${dmg} de daño ${sp.type}${r.crit ? ' (¡crítico!)' : ''}.`; } else txt += 'falla.'; }
    else if (sp.kind === 'save') {
      const area = sp.range <= 15 && sp.lvl > 0; const targets = area ? S.scene.tokens.filter(t => t.kind === 'monster' && !t.dead && dist(t, tg) <= 1 && dist(a, t) * 5 <= sp.range) : [tg];
      txt += ` (CD ${ss.dc}, salvación de ${sp.save.toUpperCase()}):`;
      for (const t of targets) { const sb = t.pid ? saveBonus(S.players[t.pid].char, sp.save) : (sp.save === 'dex' ? mod(MONSTERS[t.mid].dex) : 0); const sr = d20(sb); const ok = sr.total >= ss.dc; let dmg = rollDice(sp.dmg).total; if (ok) dmg = sp.half ? Math.floor(dmg / 2) : 0; if (dmg) this.damage(t, dmg, sp.type); txt += ` ${t.name} ${ok ? 'supera' : 'falla'} (${sr.total}) → ${dmg} daño;`; }
    }
    this.log('⚔ Combate', txt, 'combat'); this.flavor(txt); this.spend(pid, bonus); this.afterAction();
  }
  feature(pid, f, targetId) {
    const p = this.pc(pid), t = this.tokOf(pid); if (!p || !t) return; const c = p.char;
    if (f === 'rage' && c.feats.rage > 0) { if (!this.canAct(pid, true)) return; c.feats.rage = 0; t.raging = true; this.spend(pid, true); this.log('⚔ Combate', `🔥 ${c.name} entra en Furia: +2 al daño y resistencia al daño físico.`, 'combat'); }
    else if (f === 'secondwind' && c.feats.secondwind > 0) { if (!this.canAct(pid, true)) return; const h = rollDice('1d10').total + 1; c.feats.secondwind = 0; this.setHp(t, c.hp + h); this.spend(pid, true); this.log('⚔ Combate', `💨 ${c.name} toma aliento y recupera ${h} PG.`, 'combat'); }
    else if (f === 'sneak' && c.feats.sneak > 0) { t.sneakArmed = true; this.log('⚔ Combate', `🗡 ${c.name} busca el momento perfecto (ataque furtivo preparado).`, 'combat'); }
    else if (f === 'layonhands' && c.feats.layonhands > 0) { const tg = this.tok(targetId) || t; if (dist(t, tg) > 1) return this.toast(pid, 'Debes estar adyacente.'); if (!this.canAct(pid)) return; const miss = tg.maxHp - this.hpOf(tg); const h = Math.min(c.feats.layonhands, miss); if (h <= 0) return this.toast(pid, 'No necesita curación.'); c.feats.layonhands -= h; this.setHp(tg, this.hpOf(tg) + h); this.spend(pid); this.log('⚔ Combate', `🙏 ${c.name} impone las manos sobre ${tg.name}: +${h} PG (reserva ${c.feats.layonhands}).`, 'combat'); }
    else return this.toast(pid, 'Habilidad no disponible.');
    this.emit();
  }
  potion(pid) { const p = this.pc(pid), t = this.tokOf(pid); if (!p || !t) return; const it = p.char.inventory.find(i => i.kind === 'potion' && i.qty > 0); if (!it) return this.toast(pid, 'No tienes pociones.'); if (!this.canAct(pid, true)) return;
    it.qty--; const h = rollDice('2d4+2').total; this.setHp(t, p.char.hp + h); this.spend(pid, true); this.log(p.char.name, `🧪 bebe una poción y recupera ${h} PG (${p.char.hp}/${p.char.maxHp}).`, 'combat'); this.emit(); }
  rest(pid) { const S = this.state; if (S.combat.active) return this.toast(pid, 'No durante un combate.');
    Object.values(S.players).forEach(p => { const c = p.char; c.hp = c.maxHp; c.dead = false; c.slots = c.slotsMax; const cl = CLASSES[c.classId]; if (cl.feature) c.feats[cl.feature] = cl.feature === 'layonhands' ? 5 : 1; });
    S.scene.tokens.forEach(t => { t.ds = null; t.dead = t.kind === 'monster' ? t.dead : false; });
    this.log('Sistema', '🏕 El grupo hace un descanso largo: PG, conjuros y habilidades restaurados.'); this.flavor('El grupo descansa y se recupera por completo.'); this.emit(); }
  afterAction() {
    const C = this.state.combat; if (!C.active) return this.emit(); if (this.checkEnd()) return;
    this.emit();
  }

  /* ---------- turno de monstruos ---------- */
  monsterTurn(t) {
    const S = this.state, C = S.combat; if (!C.active || C.turn?.tokenId !== t.id || t.dead) return;
    const M = MONSTERS[t.mid]; const targets = S.scene.tokens.filter(o => o.pid && !o.dead && this.hpOf(o) > 0);
    if (!targets.length) return this.checkEnd();
    targets.sort((a, b) => dist(t, a) - dist(t, b)); const tg = targets[0];
    let steps = Math.floor(t.speed / 5);
    while (dist(t, tg) > 1 && steps-- > 0) {
      let best = null, bd = 99; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const nx = t.x + dx, ny = t.y + dy; if (!this.walkable(nx, ny) || this.occupied(nx, ny, t.id)) continue; const dd = dist({ x: nx, y: ny }, tg); if (dd < bd) { bd = dd; best = { x: nx, y: ny }; } }
      if (!best || bd >= dist(t, tg) && steps < Math.floor(t.speed / 5) - 1 && bd > dist(t, tg)) break; t.x = best.x; t.y = best.y; }
    let txt;
    if (dist(t, tg) <= 1) {
      const [an, ab, ad] = M.atk; const r = d20(ab); const hit = r.crit || (!r.fumble && r.total >= tg.ac);
      txt = `🗡 ${t.name} ataca a ${tg.name} con ${an}: ${d20str(r)} vs CA ${tg.ac} → `;
      if (hit) { let dmg = rollDice(ad, { crit: r.crit }).total; const real = this.damage(tg, dmg, 'físico'); txt += `${r.crit ? '¡CRÍTICO! ' : ''}${real} de daño${tg.raging ? ' (reducido por furia)' : ''} (${tg.name}: ${this.hpOf(tg)}/${tg.maxHp} PG)`; } else txt += 'falla.';
    } else txt = `${t.name} se acerca a ${tg.name}.`;
    this.log('⚔ Combate', txt, 'combat'); this.flavor(txt);
    setTimeout(() => { if (this.state.combat.active) this.nextTurn(); }, 600); this.emit();
  }
}
