import { ABILITIES, SKILLS, RACES, CLASSES, SPELLS, MONSTERS, WEAPONS, ARMOR, SRD_CREDIT } from './data.js';
import { mod, fmt, rnd, pick, rollDice, buildCharacter, bodyStats, skillBonus, saveBonus, obstacleCheck, pointCost, pointsSpent, randomBody, weaponAttack, spellStats, dist, clamp } from './rules.js';
import { PROVIDERS, ROLES, loadConfig, saveConfig, roleOn, callLLM } from './ai.js';
import { Game, MAP_W, MAP_H } from './game.js';
import { Net, LocalNet } from './net.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const md = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>');
const A = { view: 'home', net: null, game: null, state: null, pid: null, chars: [], charIdx: 0, cfg: loadConfig(), tab: 'log', sel: null, serverOk: false, info: null, presence: [], cr: null, lastHtml: {}, logN: 0, err: '' };
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set: (k, v) => localStorage.setItem(k, JSON.stringify(v)) };
A.chars = store.get('dndmesa.chars', []); A.charIdx = Math.min(store.get('dndmesa.charIdx', 0), Math.max(0, A.chars.length - 1));
const myChar = () => A.chars[A.charIdx];
const isHost = () => A.state && A.state.hostPid === A.pid;
const toast = t => { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; $('#toasts').append(d); setTimeout(() => d.remove(), 4200); };
const act = d => { if (!A.net) return; if (A.net.isHost) A.game.handle(A.pid, d); else A.net.send('host', d); };

/* ================= arranque ================= */
(async function init() {
  try { const r = await fetch('/api/info', { cache: 'no-store' }); if (r.ok) { A.info = await r.json(); A.serverOk = true; } } catch {}
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
  render();
})();

function api() {
  return {
    getAI: () => A.cfg,
    broadcast: s => { A.state = s; if (A.net?.ws) A.net.send('all', { a: 'state', s }); store.set('dndmesa.save', s); if (A.view === 'table') renderTable(); },
    toPlayer: (pid, d) => { if (pid === A.pid) clientMsg(d); else A.net.send(pid, d); } };
}
function clientMsg(d) { if (d.a === 'state') { A.state = d.s; if (A.view !== 'table') { A.view = 'table'; render(); } else renderTable(); } else if (d.a === 'toast') toast(d.text); }

async function start(mode, opts = {}) {
  const char = myChar(); if (!char) return toast('Primero crea o elige un personaje.');
  A.err = '';
  try {
    if (mode === 'solo') { A.net = new LocalNet(); A.pid = 'solo'; }
    else {
      A.net = new Net(); await A.net.connect({ room: opts.room, name: char.name, create: mode === 'host' }); A.pid = A.net.pid;
      A.net.onMsg = (from, d) => { if (A.net.isHost) A.game.handle(from, d); else clientMsg(d); };
      A.net.onPresence = p => { A.presence = p.players; if (A.net.isHost && A.game) { for (const pl of Object.values(A.game.state.players)) A.game.setOnline(pl.pid, !!p.players.find(x => x.pid === pl.pid && x.online)); } if (A.view === 'table') renderTable(); };
      A.net.onStatus = s => { if (s === 'down') toast('Conexión perdida, reintentando…'); else if (A.net && !A.net.isHost && A.view === 'table') A.net.send('host', { a: 'join', name: char.name, char }); };
    }
    if (A.net.isHost) {
      A.game = new Game(api()); A.game.state.hostPid = A.pid;
      if (opts.resume) { const s = store.get('dndmesa.save'); if (s) { s.hostPid = A.pid; for (const k in s.players) { if (k !== A.pid) s.players[k].online = false; } A.game.state = s; const old = Object.keys(s.players)[0]; if (old && old !== A.pid) { s.players[A.pid] = { ...s.players[old], pid: A.pid }; delete s.players[old]; s.scene.tokens.forEach(t => { if (t.pid === old) t.pid = A.pid; }); } } }
      A.game.handle(A.pid, { a: 'join', name: char.name, char, host: true, replace: !opts.resume });
    } else A.net.send('host', { a: 'join', name: char.name, char });
    A.view = 'table'; A.lastHtml = {}; A.logN = 0; A.state = A.game ? A.game.state : null; render();
  } catch (e) { A.err = e.message; render(); }
}
function leave() { A.net?.close(); A.net = null; A.game = null; A.state = null; A.view = 'home'; A.lastHtml = {}; render(); }

/* ================= render raíz ================= */
function render() {
  const el = $('#app');
  if (A.view === 'home') el.innerHTML = homeHTML(), bindHome();
  else if (A.view === 'creator') el.innerHTML = creatorHTML(), bindCreator();
  else if (A.view === 'table') { tableShell(); renderTable(); }
}

/* ================= inicio ================= */
function homeHTML() {
  const c = myChar(), ips = A.info?.ips || [], hasSave = !!store.get('dndmesa.save');
  const ai = Object.keys(ROLES).map(r => `<span class="tag ${roleOn(A.cfg, r) ? 'on' : 'off'}">${ROLES[r]}: ${roleOn(A.cfg, r) ? PROVIDERS[A.cfg[r].provider].label : 'automático'}</span>`).join(' ');
  return `<div class="wrap"><div class="hero"><h1>⚔ Mesa D&amp;D</h1><p>Mesa virtual de rol con reglas de D&amp;D 5e. Juega solo o con amigos en la misma red WiFi, desde PC, Android o iPhone. Una IA puede ser tu Dungeon Master, crear el mundo y dar vida a los NPC… o juega sin IA.</p></div>
  <div class="card"><h3>Tu personaje</h3>
    ${A.chars.length ? A.chars.map((ch, i) => `<div class="pb" style="cursor:pointer;${i === A.charIdx ? 'outline:2px solid var(--gold)' : ''}" data-pick="${i}"><span class="char"><span style="font-size:1.6em">${esc(ch.look.emoji)}</span><span><b>${esc(ch.name)}</b><br><span class="muted small">${RACES[ch.raceId].name} ${CLASSES[ch.classId].name} · ${ch.body.h} cm, ${ch.body.w} kg</span></span></span><button class="sm danger" data-del="${i}">✕</button></div>`).join('') : '<p class="muted">Aún no tienes personajes.</p>'}
    <button class="pri" id="newchar">+ Crear personaje</button></div>
  <div class="card"><h3>Jugar</h3>
    <button class="big pri" id="solo" ${c ? '' : 'disabled'}>🧙 Jugar solo<small>Sin servidor ni internet (la IA opcional sí necesita acceso a su proveedor)</small></button>
    ${hasSave ? `<button class="big" id="resume" ${c ? '' : 'disabled'}>↩ Continuar última partida guardada</button>` : ''}
    <button class="big" id="host" ${c && A.serverOk ? '' : 'disabled'}>🏠 Crear mesa para amigos (LAN)<small>${A.serverOk ? 'Tú eres el anfitrión: tu dispositivo ejecuta la partida y la IA.' : 'Requiere abrir esta app desde el servidor (node server.js). Ver instrucciones abajo.'}</small></button>
    <div class="grid2" style="margin-top:6px"><div><label>Código de mesa</label><input id="room" maxlength="4" placeholder="ABCD" style="text-transform:uppercase;letter-spacing:.3em;text-align:center"></div><div style="align-self:end"><button class="big" id="join" ${c && A.serverOk ? '' : 'disabled'} style="margin:0">🚪 Unirme</button></div></div>
    ${A.err ? `<p class="err">${esc(A.err)}</p>` : ''}</div>
  <div class="card"><h3>Inteligencia artificial</h3><div class="row">${ai}</div><p class="muted small">Tres roles independientes: Dungeon Master, creador de mundos y vida de los NPC. Cada uno puede usar un proveedor distinto, uno local gratuito (Ollama) o ninguno.</p><button id="aiset">⚙ Configurar IA</button></div>
  <div class="card"><h3>Cómo jugar con amigos (LAN)</h3>
    ${A.serverOk ? `<p>Tus amigos deben abrir en su navegador una de estas direcciones (misma red WiFi) e introducir el código de mesa cuando crees la partida:</p><ul class="tight">${ips.map(ip => `<li><b>http://${ip}:${A.info.port}</b></li>`).join('') || '<li class="muted">No se detectó red local.</li>'}</ul>` : `<p>Para jugar en red local, en la computadora del anfitrión ejecuta <code>node server.js</code> (en la carpeta <code>dnd-mesa</code>) y abre la dirección que aparece. Los demás dispositivos entran a esa misma dirección desde el navegador. <b>Modo solo</b> funciona aquí mismo.</p>`}
    <p class="muted small">iPhone/iPad: en Safari, Compartir → «Añadir a pantalla de inicio». Android: menú ⋮ → «Instalar app».</p></div>
  <p class="muted small" style="text-align:center">${esc(SRD_CREDIT)}</p></div>`;
}
function bindHome() {
  $('#newchar').onclick = () => { A.cr = newCr(); A.view = 'creator'; render(); };
  document.querySelectorAll('[data-pick]').forEach(e => e.onclick = ev => { if (ev.target.dataset.del) return; A.charIdx = +e.dataset.pick; store.set('dndmesa.charIdx', A.charIdx); render(); });
  document.querySelectorAll('[data-del]').forEach(e => e.onclick = () => { if (confirm('¿Borrar este personaje?')) { A.chars.splice(+e.dataset.del, 1); A.charIdx = 0; store.set('dndmesa.chars', A.chars); render(); } });
  $('#solo').onclick = () => start('solo');
  const rs = $('#resume'); if (rs) rs.onclick = () => start('solo', { resume: true });
  $('#host').onclick = () => start('host');
  $('#join').onclick = () => { const r = $('#room').value.trim(); if (r.length < 3) return toast('Escribe el código de 4 letras.'); start('join', { room: r }); };
  $('#aiset').onclick = openAISettings;
}

/* ================= creador de personaje ================= */
const NAMES = ['Aldric', 'Brienne', 'Caelum', 'Dara', 'Eldon', 'Fenna', 'Garrick', 'Hilda', 'Ilyra', 'Jorund', 'Kaelen', 'Lira', 'Morwen', 'Nyx', 'Orin', 'Pella', 'Quill', 'Rowan', 'Sera', 'Thorin', 'Ulric', 'Vesna', 'Wren', 'Zara'];
const EMOJIS = ['🧙', '🧝', '🧛', '🧚', '🦸', '🥷', '🧑‍🌾', '👸', '🤴', '🧔', '👩‍🦰', '🐲', '😈', '🦊', '🐺'];
function recommended(cid) { const arr = [15, 14, 13, 12, 10, 8], b = {}; CLASSES[cid].prio.forEach((k, i) => b[k] = arr[i]); return b; }
function newCr() { const cr = { name: '', raceId: 'human', classId: 'fighter', skills: [], bgSkills: [], bg: 'Aventurero', spells: [], cantrips: [], look: { hair: '', eyes: '', skin: '', notes: '', emoji: '🧙', color: '#c0392b' }, backstory: '' }; cr.base = recommended(cr.classId); cr.body = randomBody(cr.raceId); crDefaults(cr); return cr; }
function crDefaults(cr) { const C = CLASSES[cr.classId]; cr.skills = C.skills.slice(0, C.pick); cr.cantrips = C.caster ? C.caster.cantripList.slice(0, C.caster.cantrips) : []; cr.spells = C.caster ? C.caster.list.slice(0, C.caster.known) : []; cr.bgSkills = ['insight', 'persuasion'].filter(s => !cr.skills.includes(s)).slice(0, 2); }
function chips(name, items, sel, limit) { return `<div class="chips">${items.map(([k, l]) => `<span class="chip ${sel.includes(k) ? 'on' : ''}" data-chip="${name}" data-k="${k}" data-lim="${limit}">${esc(l)}</span>`).join('')}</div><div class="muted small">${sel.length}/${limit} elegidos</div>`; }
function creatorHTML() {
  const cr = A.cr, R = RACES[cr.raceId], C = CLASSES[cr.classId], spent = pointsSpent(cr.base), left = 27 - spent;
  return `<div class="wrap"><div class="row"><button id="back">← Volver</button><h2 class="grow" style="margin:0">Crear personaje</h2><button id="rand">🎲 Aleatorio</button></div>
  <div class="grid2" style="margin-top:10px"><div>
  <div class="card"><h3>Identidad</h3><label>Nombre</label><input id="cname" value="${esc(cr.name)}" placeholder="Nombre del héroe">
    <label>Raza</label><select id="race">${Object.entries(RACES).map(([k, r]) => `<option value="${k}" ${k === cr.raceId ? 'selected' : ''}>${r.name}</option>`).join('')}</select><div class="muted small">${R.note} Tamaño ${R.size === 'S' ? 'Pequeño' : 'Mediano'}, velocidad ${R.speed} pies.</div>
    <label>Clase</label><select id="cls">${Object.entries(CLASSES).map(([k, c]) => `<option value="${k}" ${k === cr.classId ? 'selected' : ''}>${c.name}</option>`).join('')}</select><div class="muted small">${C.desc} Dado de golpe d${C.hit}.</div></div>
  <div class="card"><h3>Atributos <span class="tag">${left} pts</span></h3>
    ${ABILITIES.map(([k, n]) => `<div class="pb"><span>${n}</span><span class="row" style="gap:4px"><button class="sm" data-ab="${k}" data-d="-1">−</button><b>${cr.base[k]}</b><button class="sm" data-ab="${k}" data-d="1">+</button><span class="muted small" style="min-width:7ch">${R.bonus[k] ? '+' + R.bonus[k] + ' raza = ' : ''}${cr.base[k] + (R.bonus[k] || 0)} (${fmt(mod(cr.base[k] + (R.bonus[k] || 0)))})</span></span></div>`).join('')}
    <div class="row" style="margin-top:6px"><button class="sm" id="abrec">Recomendado</button><button class="sm" id="ab4d6">Tirar 4d6</button></div></div>
  <div class="card"><h3>Habilidades de clase</h3>${chips('skills', C.skills.map(s => [s, SKILLS[s][0]]), cr.skills, C.pick)}
    <label>Trasfondo</label><input id="bg" value="${esc(cr.bg)}"><label>2 habilidades del trasfondo</label>${chips('bgSkills', Object.entries(SKILLS).map(([k, v]) => [k, v[0]]), cr.bgSkills, 2)}</div>
  ${C.caster ? `<div class="card"><h3>Magia</h3><label>Trucos</label>${chips('cantrips', C.caster.cantripList.map(s => [s, SPELLS[s].name]), cr.cantrips, C.caster.cantrips)}<label>Conjuros (1 espacio: ${C.caster.slots})</label>${chips('spells', C.caster.list.map(s => [s, SPELLS[s].name]), cr.spells, Math.min(C.caster.known, C.caster.list.length))}</div>` : ''}
  </div><div>
  <div class="card"><h3>Cuerpo y apariencia</h3><p class="muted small">Tu cuerpo importa: determina por dónde cabes, qué alcanzas, cuánto cargas y cómo te perciben.</p>
    <label>Altura: <b id="hv">${cr.body.h}</b> cm</label><input type="range" id="bh" min="${Math.round(R.h[0] * .85)}" max="${Math.round(R.h[1] * 1.15)}" value="${cr.body.h}">
    <label>Peso: <b id="wv">${cr.body.w}</b> kg</label><input type="range" id="bw" min="${Math.round(R.w[0] * .7)}" max="${Math.round(R.w[1] * 1.5)}" value="${cr.body.w}">
    <label>Edad: <b id="av">${cr.body.age}</b> años</label><input type="range" id="ba" min="${R.age[0]}" max="${Math.min(R.age[1], R.age[0] + 150)}" value="${cr.body.age}">
    <div class="grid2"><div><label>Cabello</label><input id="hair" value="${esc(cr.look.hair)}"></div><div><label>Ojos</label><input id="eyes" value="${esc(cr.look.eyes)}"></div><div><label>Piel</label><input id="skin" value="${esc(cr.look.skin)}"></div><div><label>Color de ficha</label><input type="color" id="color" value="${cr.look.color}"></div></div>
    <label>Rasgos / cicatrices / notas</label><input id="lnotes" value="${esc(cr.look.notes)}"><label>Ficha</label><div class="row">${EMOJIS.map(e => `<button class="emo" data-emo="${e}" style="${cr.look.emoji === e ? 'border-color:var(--gold)' : ''}">${e}</button>`).join('')}</div>
    <label>Historia</label><textarea id="story" rows="3">${esc(cr.backstory)}</textarea></div>
  <div class="card"><h3>Vista previa</h3><div id="preview"></div></div>
  <button class="pri big" id="save" style="text-align:center">✔ Guardar personaje</button></div></div></div>`;
}
function previewHTML() {
  let c; try { c = buildCharacter(A.cr); } catch (e) { return '<p class="err">' + esc(e.message) + '</p>'; } const b = bodyStats(c), ws = weaponAttack(c);
  const mods = Object.entries(b.mods).filter(([, v]) => v).map(([k, v]) => `${SKILLS[k][0]} ${fmt(v)}`).join(', ') || 'ninguno';
  return `<div class="row"><span style="font-size:2.4em">${esc(c.look.emoji)}</span><div><b>${esc(c.name || 'Sin nombre')}</b><br><span class="muted small">${RACES[c.raceId].name} ${CLASSES[c.classId].name}</span></div></div>
  <div class="grid3" style="margin:8px 0"><div class="ability">PG<b>${c.maxHp}</b></div><div class="ability">CA<b>${c.ac}</b></div><div class="ability">Vel.<b>${c.speed + b.speedMod}</b></div></div>
  <ul class="tight small"><li>Ataque: ${ws.w.name} ${fmt(ws.bonus)} / ${ws.w.dmg}${fmt(ws.dmgBonus)}</li><li>Complexión: <b>${b.build}</b> (hombros ${b.shoulder} cm)</li><li>Pasos estrechos: cabes sin tirada por aperturas ≥ <b>${b.shoulder + 4} cm</b></li><li>Techos: pasas erguido bajo ≥ <b>${c.body.h + 5} cm</b></li><li>Alcance en vertical: <b>${b.reach} cm</b></li><li>Capacidad de carga: <b>${b.carry} kg</b> (llevas ${b.load})</li><li>Modificadores físicos: ${mods}</li>${b.speedMod ? `<li>Velocidad ${b.speedMod}</li>` : ''}</ul>`;
}
function bindCreator() {
  const cr = A.cr, re = () => render(), up = () => { $('#preview').innerHTML = previewHTML(); };
  up(); const on = (id, fn, ev = 'input') => { const e = $(id); if (e) e.addEventListener(ev, fn); };
  $('#back').onclick = () => { A.view = 'home'; render(); };
  $('#rand').onclick = () => { cr.raceId = pick(Object.keys(RACES)); cr.classId = pick(Object.keys(CLASSES)); cr.name = pick(NAMES); cr.base = recommended(cr.classId); cr.body = randomBody(cr.raceId); cr.look.emoji = pick(EMOJIS); cr.look.color = '#' + [0, 0, 0].map(() => (80 + rnd(150)).toString(16)).join(''); crDefaults(cr); re(); };
  on('#cname', e => cr.name = e.target.value); on('#bg', e => cr.bg = e.target.value);
  on('#race', e => { cr.raceId = e.target.value; cr.body = randomBody(cr.raceId); re(); }, 'change'); on('#cls', e => { cr.classId = e.target.value; cr.base = recommended(cr.classId); crDefaults(cr); re(); }, 'change');
  on('#bh', e => { cr.body.h = +e.target.value; $('#hv').textContent = cr.body.h; up(); }); on('#bw', e => { cr.body.w = +e.target.value; $('#wv').textContent = cr.body.w; up(); }); on('#ba', e => { cr.body.age = +e.target.value; $('#av').textContent = cr.body.age; up(); });
  on('#hair', e => cr.look.hair = e.target.value); on('#eyes', e => cr.look.eyes = e.target.value); on('#skin', e => cr.look.skin = e.target.value); on('#lnotes', e => cr.look.notes = e.target.value); on('#story', e => cr.backstory = e.target.value); on('#color', e => cr.look.color = e.target.value);
  document.querySelectorAll('[data-emo]').forEach(b => b.onclick = () => { cr.look.emoji = b.dataset.emo; re(); });
  document.querySelectorAll('[data-ab]').forEach(b => b.onclick = () => { const k = b.dataset.ab, d = +b.dataset.d, v = cr.base[k] + d; if (v < 8 || v > 15) return; const t = { ...cr.base, [k]: v }; if (pointsSpent(t) > 27) return toast('Sin puntos suficientes.'); cr.base = t; re(); });
  $('#abrec').onclick = () => { cr.base = recommended(cr.classId); re(); };
  $('#ab4d6').onclick = () => { const vals = Array.from({ length: 6 }, () => { const r = [rnd(6), rnd(6), rnd(6), rnd(6)].sort((a, b) => a - b); return r[1] + r[2] + r[3]; }).sort((a, b) => b - a); CLASSES[cr.classId].prio.forEach((k, i) => cr.base[k] = clamp(vals[i], 8, 15)); toast('Tiradas: ' + vals.join(', ') + ' (limitadas a 8–15 para equilibrar)'); re(); };
  document.querySelectorAll('[data-chip]').forEach(ch => ch.onclick = () => { const arr = cr[ch.dataset.chip], k = ch.dataset.k, i = arr.indexOf(k); if (i >= 0) arr.splice(i, 1); else if (arr.length < +ch.dataset.lim) arr.push(k); else return toast('Límite alcanzado.'); re(); });
  $('#save').onclick = () => { if (!cr.name.trim()) return toast('Ponle un nombre.'); const c = buildCharacter(cr); A.chars.push(c); A.charIdx = A.chars.length - 1; store.set('dndmesa.chars', A.chars); store.set('dndmesa.charIdx', A.charIdx); A.view = 'home'; render(); };
}

/* ================= mesa ================= */
function tableShell() {
  $('#app').innerHTML = `<div class="top"><h2 id="tw">Mesa</h2><span class="tag" id="troom"></span><span id="tplayers" class="row" style="gap:4px"></span><span class="grow"></span><button class="sm" id="aiset2">⚙ IA</button><button class="sm danger" id="leave">Salir</button></div>
  <div class="table"><div><div id="mapbox"><canvas id="map"></canvas></div><div id="hint"></div><div class="actions" id="actions"></div></div>
  <div><div class="tabs" id="tabs"></div><div id="tabbody"></div></div></div>`;
  $('#leave').onclick = () => { if (confirm('¿Salir de la mesa?')) leave(); }; $('#aiset2').onclick = openAISettings;
  const cv = $('#map'); cv.onclick = mapClick; cv.onmousemove = mapHover;
  A.lastHtml = {}; A.logN = 0; A.logBuilt = false;
}
const TABS = [['log', '📜 Diario'], ['char', '🧝 Ficha'], ['npc', '💬 NPC'], ['world', '🌍 Mundo'], ['dice', '🎲 Dados']];
function renderTable() {
  const S = A.state; if (!S || !$('#tabs')) return;
  const me = S.players[A.pid], wr = S.world;
  $('#tw').textContent = wr ? `${wr.name} · ${S.world.locations.find(l => l.id === S.scene.locId)?.name || ''}` : 'Mesa D&D';
  $('#troom').textContent = A.net?.room && A.net.room !== 'SOLO' ? 'Sala ' + A.net.room : 'Solo';
  $('#tplayers').innerHTML = Object.values(S.players).map(p => `<span class="tag ${p.online ? 'on' : 'off'}" title="${esc(p.char.name)}">${esc(p.char.look.emoji)} ${esc(p.char.name)} ${p.char.hp}/${p.char.maxHp}</span>`).join('');
  $('#tabs').innerHTML = TABS.map(([k, l]) => `<button class="${A.tab === k ? 'on' : ''}" data-tab="${k}">${l}</button>`).join('');
  document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { A.tab = b.dataset.tab; A.lastHtml = {}; A.logBuilt = false; renderTable(); });
  drawMap(); renderActions(); renderTab();
}
function setHTML(key, el, html, bind) { if (A.lastHtml[key] === html) return; A.lastHtml[key] = html; el.innerHTML = html; if (bind) bind(); }
function renderTab() {
  const S = A.state, body = $('#tabbody'), me = S.players[A.pid];
  if (A.tab === 'log') return renderLog();
  if (A.tab === 'char') return setHTML('char', body, me ? charHTML(me.char) : '', bindChar);
  if (A.tab === 'npc') return setHTML('npc', body, npcHTML(), bindNPC);
  if (A.tab === 'world') return setHTML('world', body, worldHTML(), bindWorld);
  if (A.tab === 'dice') return setHTML('dice', body, `<div class="card"><h3>Dados</h3><div class="grid3">${[4, 6, 8, 10, 12, 20, 100].map(d => `<button data-d="${d}">d${d}</button>`).join('')}</div><label>Fórmula (ej. 2d6+3)</label><div class="row"><input id="dx" class="grow" placeholder="1d20+5"><button id="dgo">Tirar</button></div><p class="muted small">Las tiradas se muestran a toda la mesa en el diario.</p></div>`, () => { document.querySelectorAll('[data-d]').forEach(b => b.onclick = () => act({ a: 'roll', expr: '1d' + b.dataset.d })); $('#dgo').onclick = () => { const v = $('#dx').value.trim(); if (v) act({ a: 'roll', expr: v }); }; });
}
function renderLog() {
  const S = A.state, body = $('#tabbody');
  if (!A.logBuilt || !$('#log')) {
    body.innerHTML = `<div id="worldbanner"></div><div id="log"></div><div id="think"></div><div class="say"><input id="say" placeholder="Describe lo que haces o dices…  (/r 2d6 tira dados)" autocomplete="off"><button class="pri" id="send">Enviar</button></div>`;
    A.logBuilt = true; A.logN = 0; const send = () => { const i = $('#say'); const v = i.value.trim(); if (!v) return; act({ a: 'say', text: v }); i.value = ''; };
    $('#send').onclick = send; $('#say').onkeydown = e => { if (e.key === 'Enter') send(); };
  }
  const lg = $('#log'), near = lg.scrollHeight - lg.scrollTop - lg.clientHeight < 80;
  if (S.log.length < A.logN) { lg.innerHTML = ''; A.logN = 0; }
  S.log.slice(A.logN).forEach(l => { const d = document.createElement('div'); d.className = 'l ' + l.kind; d.innerHTML = `<span class="w">${esc(l.who)}:</span> ${md(l.text)}`; lg.append(d); }); A.logN = S.log.length;
  if (near) lg.scrollTop = lg.scrollHeight;
  $('#think').innerHTML = S.thinking ? '<div class="think">El Dungeon Master está pensando</div>' : '';
  const wb = $('#worldbanner'); const html = !S.world ? (isHost() ? `<div class="card"><h3>Crea el mundo</h3><p class="muted small">Describe una idea (o déjalo vacío para un mundo aleatorio). ${roleOn(A.cfg, 'world') ? 'La IA creadora de mundos lo diseñará.' : 'Sin IA: generador automático.'}</p><div class="row"><input id="idea" class="grow" placeholder="Ej: un reino bajo una montaña viviente"><button class="pri" id="mk">Crear mundo</button></div></div>` : '<div class="card muted">El anfitrión está preparando el mundo…</div>') : '';
  if (wb.dataset.h !== html) { wb.dataset.h = html; wb.innerHTML = html; const mk = $('#mk'); if (mk) mk.onclick = () => act({ a: 'genworld', idea: $('#idea').value }); }
}
function charHTML(c) {
  const b = bodyStats(c), W = weaponAttack(c), ss = spellStats(c);
  return `<div class="card"><div class="char"><span style="font-size:2.2em">${esc(c.look.emoji)}</span><div><b>${esc(c.name)}</b><br><span class="muted small">${RACES[c.raceId].name} ${CLASSES[c.classId].name} · ${esc(c.bg)} · PX ${c.xp}</span></div></div>
  <div class="grid3" style="margin:8px 0"><div class="ability">PG<b>${c.hp}/${c.maxHp}</b></div><div class="ability">CA<b>${c.ac}</b></div><div class="ability">Vel.<b>${c.speed + b.speedMod}</b></div></div>
  <div class="grid3">${ABILITIES.map(([k, n]) => `<div class="ability">${n.slice(0, 3).toUpperCase()}<b>${c.abilities[k]}</b>${fmt(mod(c.abilities[k]))}</div>`).join('')}</div>
  <p class="small">Ataque: ${W.w.name} ${fmt(W.bonus)}, ${W.w.dmg}${fmt(W.dmgBonus)}${ss ? ` · Conjuros: ataque ${fmt(ss.atk)}, CD ${ss.dc}, espacios ${c.slots}/${c.slotsMax}` : ''}</p></div>
  <div class="card"><h3>Cuerpo y entorno</h3><ul class="tight small"><li>${c.body.h} cm, ${c.body.w} kg, ${c.body.age} años — <b>${b.build}</b></li><li>Hombros ${b.shoulder} cm · alcance ${b.reach} cm</li><li>Carga ${b.load}/${b.carry} kg ${b.overloaded ? '<b class="err">(sobrecargado)</b>' : b.encumbered ? '(cargado)' : ''}</li><li>Mods físicos: ${Object.entries(b.mods).filter(([, v]) => v).map(([k, v]) => SKILLS[k][0] + ' ' + fmt(v)).join(', ') || '—'}</li></ul>
  <p class="muted small">${esc([c.look.hair, c.look.eyes, c.look.skin, c.look.notes].filter(Boolean).join(' · '))}</p></div>
  <div class="card"><h3>Habilidades <span class="muted small">(toca para probar)</span></h3><div class="chips">${Object.entries(SKILLS).map(([k, [n]]) => `<span class="chip ${c.skills.includes(k) ? 'on' : ''}" data-skill="${k}">${n} ${fmt(skillBonus(c, k))}</span>`).join('')}</div>
  <p class="muted small">Salvaciones: ${ABILITIES.map(([k, n]) => `${n.slice(0, 3)} ${fmt(saveBonus(c, k))}${c.saves.includes(k) ? '★' : ''}`).join(' · ')}</p></div>
  ${c.cantrips.length || c.spells.length ? `<div class="card"><h3>Conjuros</h3><div class="chips">${[...c.cantrips, ...c.spells].map(s => `<span class="chip">${SPELLS[s].name}${SPELLS[s].lvl ? ' (1)' : ''}</span>`).join('')}</div></div>` : ''}
  <div class="card"><h3>Equipo · ${c.gold} po</h3><ul class="tight small">${c.inventory.map(i => `<li>${esc(i.name)} ×${i.qty} <span class="muted">(${i.kg} kg)</span></li>`).join('')}</ul></div>
  ${c.backstory ? `<div class="card small"><h3>Historia</h3>${esc(c.backstory)}</div>` : ''}`;
}
function bindChar() { document.querySelectorAll('[data-skill]').forEach(e => e.onclick = () => act({ a: 'check', skill: e.dataset.skill, dc: 0 })); }
function npcHTML() {
  const S = A.state, ns = S.scene.npcsHere || []; if (!S.world) return '<div class="card muted">Aún no hay mundo.</div>';
  return `<div class="card"><h3>NPC presentes ${roleOn(A.cfg, 'npc') ? '<span class="tag on">IA</span>' : '<span class="tag off">automático</span>'}</h3>${ns.length ? ns.map(n => `<div class="pre" style="margin:6px 0"><b>${esc(n.name)}</b> — ${esc(n.role)}<br><span class="muted small">${esc(n.personality)}</span><div class="row" style="margin-top:6px"><input class="grow" data-npcin="${n.id}" placeholder="Háblale a ${esc(n.name)}…"><button class="sm" data-npcgo="${n.id}">Decir</button></div></div>`).join('') : '<p class="muted">No hay NPC en este lugar.</p>'}
  <button id="amb" ${ns.length ? '' : 'disabled'}>⏳ Pasar un rato (los NPC viven)</button><p class="muted small">Las respuestas aparecen en el Diario.</p></div>`;
}
function bindNPC() { document.querySelectorAll('[data-npcgo]').forEach(b => b.onclick = () => { const i = $(`[data-npcin="${b.dataset.npcgo}"]`); if (i.value.trim()) { act({ a: 'talk', npc: b.dataset.npcgo, text: i.value }); i.value = ''; A.tab = 'log'; A.lastHtml = {}; A.logBuilt = false; renderTable(); } }); const a = $('#amb'); if (a) a.onclick = () => { act({ a: 'ambient' }); A.tab = 'log'; A.logBuilt = false; renderTable(); }; }
function worldHTML() {
  const S = A.state, w = S.world, host = isHost();
  if (!w) return `<div class="card muted">Aún no hay mundo. ${host ? 'Créalo desde la pestaña Diario.' : ''}</div>`;
  const loc = id => w.locations.find(l => l.id === id);
  return `<div class="card"><h3>${esc(w.name)}</h3><p>${esc(w.summary)}</p><p class="small"><b>Gancho:</b> ${esc(w.hook)}</p><p class="muted small">${w.factions.map(f => `<b>${esc(f.name)}</b>: ${esc(f.desc)}`).join('<br>')}</p></div>
  <div class="card"><h3>Lugares ${host ? '' : '<span class="muted small">(el anfitrión viaja)</span>'}</h3><div class="locs">${w.locations.map(l => `<button class="loc ${l.id === S.scene.locId ? 'cur' : ''}" data-go="${l.id}" ${host ? '' : 'disabled'}><b>${esc(l.name)}</b><small>${esc(l.type)} · peligro ${'☠'.repeat(l.danger) || '—'}</small></button>`).join('')}</div></div>
  ${host ? `<div class="card"><h3>Controles del anfitrión</h3><div class="row"><select id="mid" class="grow">${Object.entries(MONSTERS).map(([k, m]) => `<option value="${k}">${m.name} (VD ${m.cr})</option>`).join('')}</select><input id="mn" type="number" min="1" max="6" value="1" style="width:70px"><button id="msp">Invocar</button></div>
  <div class="row" style="margin-top:6px"><button id="cstart">⚔ Iniciar combate</button><button id="cend" class="danger">Terminar combate</button><button id="rest">🏕 Descanso largo</button></div>
  <label>Nuevo mundo</label><div class="row"><input id="idea2" class="grow" placeholder="Idea (opcional)"><button id="mk2">Generar</button></div>
  <div class="row" style="margin-top:6px"><button class="sm" id="exp">⬇ Exportar partida</button><button class="sm" id="imp">⬆ Importar</button></div></div>` : `<div class="card"><button id="rest">🏕 Pedir descanso largo</button></div>`}`;
}
function bindWorld() {
  document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { act({ a: 'travel', loc: b.dataset.go }); A.tab = 'log'; A.logBuilt = false; renderTable(); });
  const g = (id, fn) => { const e = $(id); if (e) e.onclick = fn; };
  g('#msp', () => act({ a: 'spawn', id: $('#mid').value, n: +$('#mn').value })); g('#cstart', () => act({ a: 'startcombat' })); g('#cend', () => act({ a: 'endcombat' })); g('#rest', () => act({ a: 'rest' }));
  g('#mk2', () => { if (confirm('¿Crear un mundo nuevo? El actual se reemplaza.')) { act({ a: 'genworld', idea: $('#idea2').value }); A.tab = 'log'; A.logBuilt = false; renderTable(); } });
  g('#exp', () => { const blob = new Blob([JSON.stringify(A.state)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'partida-dnd.json'; a.click(); });
  g('#imp', () => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json'; i.onchange = async () => { try { const s = JSON.parse(await i.files[0].text()); s.hostPid = A.pid; A.game.load(s); toast('Partida importada (los jugadores deben reunirse de nuevo).'); } catch { toast('Archivo inválido.'); } }; i.click(); });
}

/* ---------- acciones ---------- */
function renderActions() {
  const S = A.state, me = S.players[A.pid], el = $('#actions'); if (!me) return el.innerHTML = '';
  const c = me.char, C = S.combat, myTok = S.scene.tokens.find(t => t.pid === A.pid), turnMine = C.active && C.turn?.tokenId === myTok?.id;
  const foes = S.scene.tokens.some(t => t.kind === 'monster' && !t.dead), feat = CLASSES[c.classId].feature;
  const fl = { rage: ['🔥 Furia', 'rage'], secondwind: ['💨 Tomar aliento', 'secondwind'], sneak: ['🗡 Ataque furtivo', 'sneak'], layonhands: ['🙏 Imponer manos', 'layonhands'] }[feat];
  const info = C.active ? `<div class="tag on" style="flex:1 0 100%">Ronda ${C.round} · ${esc(S.scene.tokens.find(t => t.id === C.turn?.tokenId)?.name || '')}${turnMine ? ` — <b>¡Tu turno!</b> Movimiento ${C.turn.moveLeft} casillas · ${C.turn.action ? 'acción ✔' : 'acción ✘'} · ${C.turn.bonus ? 'adicional ✔' : 'adicional ✘'}` : ''}</div>` : '';
  const html = info + `<button data-act="attack" ${foes ? '' : 'disabled'}>⚔ Atacar</button>${c.cantrips.length || c.spells.length ? '<button data-act="spell">✨ Conjuro</button>' : ''}${fl && c.feats[feat] > 0 ? `<button data-act="feat" data-f="${fl[1]}">${fl[0]}</button>` : ''}<button data-act="potion">🧪 Poción</button><button data-act="skill">🎲 Prueba</button>${C.active ? '<button class="pri" data-act="end">⏭ Fin de turno</button>' : ''}`;
  if (el.dataset.k !== html) { el.dataset.k = html; el.innerHTML = html; el.querySelectorAll('[data-act]').forEach(b => b.onclick = () => doAction(b.dataset.act, b.dataset.f)); }
  void (() => el.querySelectorAll('[data-act]').forEach(b => b.onclick = () => doAction(b.dataset.act, b.dataset.f)));
}
function candidates(kind) { const S = A.state, me = S.tokens?.find?.(() => 0); return S.scene.tokens.filter(t => (kind === 'enemy' ? t.kind === 'monster' : t.pid) && !t.dead && (kind === 'enemy' ? t.hp > 0 : true)); }
function pickTarget(kind, cb) {
  const S = A.state, my = S.scene.tokens.find(t => t.pid === A.pid); let list = candidates(kind).sort((a, b) => dist(my, a) - dist(my, b));
  if (A.sel) { const s = list.find(t => t.id === A.sel); if (s) return cb(s.id); } if (list.length === 1) return cb(list[0].id); if (!list.length) return toast('No hay objetivos.');
  dlg(`<h3>Elige objetivo</h3>${list.map(t => `<button class="big" data-t="${t.id}">${esc(t.emoji || '')} ${esc(t.name)} <small>PG ${t.hp}/${t.maxHp} · distancia ${dist(my, t) * 5} pies</small></button>`).join('')}<button id="dc">Cancelar</button>`, d => { d.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { d.close(); cb(b.dataset.t); }); $('#dc', d).onclick = () => d.close(); });
}
function doAction(a, f) {
  const S = A.state, c = S.players[A.pid].char;
  if (a === 'attack') pickTarget('enemy', id => act({ a: 'attack', target: id }));
  else if (a === 'potion') act({ a: 'potion' });
  else if (a === 'end') act({ a: 'endturn' });
  else if (a === 'feat') { if (f === 'layonhands') pickTarget('ally', id => act({ a: 'feature', f, target: id })); else act({ a: 'feature', f }); }
  else if (a === 'skill') dlg(`<h3>Prueba de habilidad</h3><div class="chips">${Object.entries(SKILLS).map(([k, [n]]) => `<span class="chip ${c.skills.includes(k) ? 'on' : ''}" data-s="${k}">${n} ${fmt(skillBonus(c, k))}</span>`).join('')}</div><button id="dc" style="margin-top:10px">Cerrar</button>`, d => { d.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { d.close(); act({ a: 'check', skill: b.dataset.s, dc: 0 }); }); $('#dc', d).onclick = () => d.close(); });
  else if (a === 'spell') dlg(`<h3>Conjuros</h3>${[...c.cantrips, ...c.spells].map(s => { const sp = SPELLS[s]; const dis = sp.lvl > 0 && c.slots < 1; return `<button class="big" data-sp="${s}" ${dis ? 'disabled' : ''}>${sp.name} <small>${sp.lvl ? 'nivel 1 (espacios ' + c.slots + ')' : 'truco'} · ${sp.kind === 'heal' ? 'cura ' + sp.heal : sp.dmg ? sp.dmg + ' ' + sp.type : 'utilidad'} · alcance ${sp.range} pies</small></button>`; }).join('')}<button id="dc">Cancelar</button>`, d => { d.querySelectorAll('[data-sp]').forEach(b => b.onclick = () => { d.close(); const sp = SPELLS[b.dataset.sp]; if (sp.kind === 'util') act({ a: 'cast', spell: b.dataset.sp }); else pickTarget(sp.kind === 'heal' ? 'ally' : 'enemy', id => act({ a: 'cast', spell: b.dataset.sp, target: id })); }); $('#dc', d).onclick = () => d.close(); });
}
function dlg(html, bind) { const d = $('#dlg'); d.innerHTML = html; d.showModal(); bind(d); }

/* ---------- mapa ---------- */
const COL = { '.': ['#3a2d22', '#342920'], '#': ['#7a6a58'] };
function drawMap() {
  const S = A.state, cv = $('#map'), m = S.scene.map; if (!cv) return; const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(cv.parentElement.clientWidth, 560); cv.style.minWidth = '560px'; const W = Math.round(w * dpr), H = Math.round(W * MAP_H / MAP_W); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const g = cv.getContext('2d'), cs = W / MAP_W; g.clearRect(0, 0, W, H);
  if (!m) { g.fillStyle = '#1b1410'; g.fillRect(0, 0, W, H); g.fillStyle = '#b9a687'; g.font = `${cs * .6}px Georgia`; g.textAlign = 'center'; g.fillText('Crea un mundo para comenzar', W / 2, H / 2); return; }
  g.font = `${cs * .34}px Georgia`; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    const ch = m.rows[y][x], px = x * cs, py = y * cs;
    g.fillStyle = (x + y) % 2 ? '#3a2d22' : '#342920'; g.fillRect(px, py, cs, cs);
    if (ch === '#') { g.fillStyle = '#6f6050'; g.fillRect(px, py, cs, cs); g.strokeStyle = '#4a3f33'; g.strokeRect(px + 1, py + 1, cs - 2, cs - 2); }
    else if (ch === 'T') { g.fillStyle = '#2f5a2c'; g.beginPath(); g.arc(px + cs / 2, py + cs / 2, cs * .38, 0, 7); g.fill(); g.fillStyle = '#3f7a3a'; g.beginPath(); g.arc(px + cs * .42, py + cs * .42, cs * .2, 0, 7); g.fill(); }
    else if (ch === '~') { g.fillStyle = '#25507a'; g.fillRect(px, py, cs, cs); g.strokeStyle = '#4f86c6'; g.beginPath(); g.moveTo(px + cs * .2, py + cs * .5); g.quadraticCurveTo(px + cs * .35, py + cs * .35, px + cs * .5, py + cs * .5); g.quadraticCurveTo(px + cs * .65, py + cs * .65, px + cs * .8, py + cs * .5); g.stroke(); }
    else if ('gled'.includes(ch)) { const col = { g: '#a8651f', l: '#7a5a8a', e: '#8a8a3a', d: '#8a4b2a' }[ch]; g.fillStyle = col; g.fillRect(px + 2, py + 2, cs - 4, cs - 4); g.fillStyle = '#fff'; const v = m.vals[x + ',' + y]; g.fillText({ g: '↔', l: '⌄', e: '▲', d: '▮' }[ch], px + cs / 2, py + cs * .34); g.font = `${cs * .27}px Georgia`; g.fillText(ch === 'd' ? v + 'kg' : v, px + cs / 2, py + cs * .7); g.font = `${cs * .34}px Georgia`; }
  }
  const turn = S.combat.active ? S.combat.turn?.tokenId : null;
  for (const t of S.scene.tokens) {
    if (t.dead && t.kind === 'monster') continue; const cx = t.x * cs + cs / 2, cy = t.y * cs + cs / 2, r = cs * .4, down = t.pid && t.hp <= 0;
    if (t.id === turn) { g.strokeStyle = '#e0a93b'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, r + 3, 0, 7); g.stroke(); }
    if (t.id === A.sel) { g.strokeStyle = '#ff5544'; g.setLineDash([4, 3]); g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, r + 5, 0, 7); g.stroke(); g.setLineDash([]); }
    g.globalAlpha = down ? .4 : 1; g.fillStyle = t.color || '#888'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.lineWidth = t.pid === A.pid ? 3 : 1.5; g.strokeStyle = t.pid === A.pid ? '#fff' : '#000'; g.stroke();
    g.font = `${cs * .5}px sans-serif`; g.fillStyle = '#fff'; g.fillText(down ? '💤' : (t.emoji || '?'), cx, cy + 1); g.globalAlpha = 1;
    g.fillStyle = '#000'; g.fillRect(cx - r, cy + r + 1, r * 2, 4); g.fillStyle = t.hp / t.maxHp > .5 ? '#5fa05a' : t.hp / t.maxHp > .25 ? '#e0a93b' : '#c0392b'; g.fillRect(cx - r, cy + r + 1, r * 2 * Math.max(0, t.hp) / t.maxHp, 4); g.font = `${cs * .34}px Georgia`;
    if (t.raging) { g.fillStyle = '#f55'; g.fillText('🔥', cx + r, cy - r); }
  }
}
function tileFromEvent(e) { const cv = $('#map'), r = cv.getBoundingClientRect(); return { x: Math.floor((e.clientX - r.left) / r.width * MAP_W), y: Math.floor((e.clientY - r.top) / r.height * MAP_H) }; }
function mapClick(e) {
  const S = A.state; if (!S.scene.map) return; const { x, y } = tileFromEvent(e);
  const t = S.scene.tokens.find(o => !o.dead && o.x === x && o.y === y);
  if (t && t.pid !== A.pid) { A.sel = A.sel === t.id ? null : t.id; drawMap(); $('#hint').textContent = `${t.name}: PG ${t.hp}/${t.maxHp}, CA ${t.ac}. ${A.sel ? 'Seleccionado como objetivo.' : ''}`; return; }
  act({ a: 'move', x, y });
}
function mapHover(e) {
  const S = A.state, m = S.scene.map, me = S.players[A.pid]; if (!m || !me) return; const { x, y } = tileFromEvent(e), ch = m.rows[y]?.[x], k = { g: 'gap', l: 'low', e: 'ledge', d: 'door', '~': 'water' }[ch];
  if (!k) { $('#hint').textContent = ch === '#' ? 'Muro.' : ch === 'T' ? 'Árbol (bloquea el paso).' : ''; return; }
  const o = obstacleCheck(me.char, { t: k, v: m.vals[x + ',' + y] || 0 }); $('#hint').innerHTML = `🧱 ${esc(o.note)} ${!o.ok ? '<b class="err">Imposible.</b>' : o.auto ? '<b>Sin tirada.</b>' : `Requiere ${SKILLS[o.skill][0]} CD ${o.dc}${o.dis ? ' con desventaja' : ''}.`}`;
}
window.addEventListener('resize', () => { if (A.view === 'table' && A.state) drawMap(); });

/* ================= ajustes de IA ================= */
function openAISettings() {
  const d = $('#dlg'), cfg = JSON.parse(JSON.stringify(A.cfg));
  const roleHTML = r => { const v = cfg[r], P = PROVIDERS[v.provider]; return `<div class="card"><h3>${ROLES[r]}</h3><select data-r="${r}" data-f="provider">${Object.entries(PROVIDERS).map(([k, p]) => `<option value="${k}" ${k === v.provider ? 'selected' : ''}>${p.label}</option>`).join('')}</select>${v.provider === 'off' ? '<p class="muted small">Se usará el modo automático (sin IA).</p>' : `<label>URL base</label><input data-r="${r}" data-f="base" value="${esc(v.base || P.base)}"><label>Modelo</label><input data-r="${r}" data-f="model" value="${esc(v.model || P.model)}">${P.needsKey || v.provider === 'custom' ? `<label>Clave API</label><input type="password" data-r="${r}" data-f="key" value="${esc(v.key)}" autocomplete="off">` : ''}<div class="row" style="margin-top:6px"><button class="sm" data-test="${r}">Probar</button><span class="small muted" id="t-${r}"></span></div>`}</div>`; };
  const draw = () => { d.innerHTML = `<h3>⚙ Inteligencia artificial</h3><p class="muted small">Las claves se guardan solo en este dispositivo (localStorage) y se envían únicamente al proveedor elegido. La IA corre en el dispositivo del anfitrión. Ollama / LM Studio funcionan gratis en tu propia computadora (el navegador del anfitrión debe poder alcanzar esa URL; para Ollama configura <code>OLLAMA_ORIGINS=*</code>).</p>${Object.keys(ROLES).map(roleHTML).join('')}<div class="row"><button id="same">Copiar el del DM a los otros roles</button><span class="grow"></span><button id="x">Cancelar</button><button class="pri" id="ok">Guardar</button></div>`; bind(); };
  const bind = () => {
    d.querySelectorAll('[data-r]').forEach(e => e.onchange = () => { const r = e.dataset.r, f = e.dataset.f; cfg[r][f] = e.value; if (f === 'provider') { cfg[r].base = ''; cfg[r].model = ''; draw(); } });
    d.querySelectorAll('[data-r]').forEach(e => e.oninput = () => { cfg[e.dataset.r][e.dataset.f] = e.value; });
    d.querySelectorAll('[data-test]').forEach(b => b.onclick = async () => { const r = b.dataset.test, out = $('#t-' + r, d); out.textContent = 'Probando…'; try { const t = await callLLM(cfg, r, 'Responde en español muy breve.', [{ role: 'user', content: 'Di "listo" y un saludo de aventurero.' }], { maxTokens: 40 }); out.textContent = '✔ ' + t.slice(0, 60); } catch (e) { out.textContent = '✘ ' + e.message; } });
    $('#same').onclick = () => { cfg.world = { ...cfg.dm }; cfg.npc = { ...cfg.dm }; draw(); };
    $('#x').onclick = () => d.close(); $('#ok').onclick = () => { A.cfg = cfg; saveConfig(cfg); d.close(); toast('Ajustes de IA guardados.'); if (A.view === 'home') render(); else { A.lastHtml = {}; if (A.state) renderTable(); } };
  };
  draw(); d.showModal();
}
