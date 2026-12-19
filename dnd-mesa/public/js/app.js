import { ABILITIES, SKILLS, RACES, CLASSES, SPELLS, MONSTERS, WEAPONS, ARMOR, SRD_CREDIT } from './data.js';
import { mod, fmt, rnd, pick, rollDice, buildCharacter, bodyStats, skillBonus, saveBonus, obstacleCheck, pointCost, pointsSpent, randomBody, weaponAttack, spellStats, dist, clamp } from './rules.js';
import { PROVIDERS, ROLES, loadConfig, saveConfig, roleOn, callLLM } from './ai.js';
import { Game } from './game.js';
import { labelOf, dayName, iqTxt, activityText, moodEmoji, disposition, stanceOf, profile, clockTxt, ensureBrain } from './brain.js';
import { drawExtra, drawLabels, drawAtmosphere } from './maprender.js';
import { Net, LocalNet } from './net.js';
import { OPT, SKIN_TONES, HAIR_COLORS, EYE_COLORS, CLOTH_COLORS, LIP_COLORS, BOOT_COLORS, PRESETS, defaultLook, randomLook, describeLook, impression, socialBonus, ensureLook, npcChar } from './looks.js';
import { publicBible } from './bible.js';
import { spriteFor, drawPortrait, SW, SH } from './sprite.js';
import { tokenCanvas, drawToken, pcScale, monScale } from './tokens.js';
import { portraitUrl } from './portraits.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const md = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>');
const A = { view: 'home', net: null, game: null, state: null, pid: null, chars: [], charIdx: 0, cfg: loadConfig(), tab: 'log', sel: null, serverOk: false, info: null, presence: [], cr: null, lastHtml: {}, logN: 0, err: '' };
const mem = {};
const store = { get: (k, d) => { try { const v = localStorage.getItem(k); if (v != null) return JSON.parse(v); } catch { /* sin almacenamiento */ } return k in mem ? mem[k] : d; }, set: (k, v) => { mem[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin almacenamiento: queda en memoria */ } } };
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
    broadcast: s => { A.state = s; if (A.net?.ws) A.net.send('all', { a: 'state', s: stripState(s) }); store.set('dndmesa.save', s); if (A.view === 'table') renderTable(); },
    toPlayer: (pid, d) => { if (pid === A.pid) clientMsg(d); else A.net.send(pid, d); } };
}
// Los jugadores no reciben secretos del DM (verdad oculta, antagonista, notas, secretos de NPC).
function stripState(s) { if (!s.world) return s; const hide = ({ secret, knows, ...r }) => r; return { ...s, world: { ...s.world, bible: publicBible(s.world.bible), npcs: s.world.npcs.map(hide) }, scene: { ...s.scene, npcsHere: (s.scene.npcsHere || []).map(hide) }, npcMem: {} }; }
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
    if (A.net.isHost && !A.wanderT) A.wanderT = setInterval(() => { if (A.game && A.view === 'table' && !document.hidden) A.game.wander(); }, 2500);
    A.view = 'table'; A.lastHtml = {}; A.logN = 0; A.state = A.game ? A.game.state : null; render();
  } catch (e) { A.err = e.message; render(); }
}
function leave() { A.vnN = null; clearInterval(A.wanderT); A.wanderT = null; A.net?.close(); A.net = null; A.game = null; A.state = null; A.view = 'home'; A.lastHtml = {}; render(); }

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
    ${A.chars.length ? A.chars.map((ch, i) => `<div class="pb" style="cursor:pointer;${i === A.charIdx ? 'outline:2px solid var(--gold)' : ''}" data-pick="${i}"><span class="char"><canvas class="mini" data-cs="${i}" width="44" height="44"></canvas><span><b>${esc(ch.name)}</b><br><span class="muted small">${RACES[ch.raceId].name} ${CLASSES[ch.classId].name} · ${ch.body.h} cm, ${ch.body.w} kg</span></span></span><button class="sm danger" data-del="${i}">✕</button></div>`).join('') : '<p class="muted">Aún no tienes personajes.</p>'}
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
  document.querySelectorAll('[data-cs]').forEach(cv => { const ch = A.chars[+cv.dataset.cs]; try { drawPortrait(cv.getContext('2d'), spriteFor(ch), 22, 22, 22); } catch {} });
  $('#newchar').onclick = () => { A.cr = newCr(); A.crTab = 'body'; A.crZoom = false; A.view = 'creator'; render(); };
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
function recommended(cid) { const arr = [15, 14, 13, 12, 10, 8], b = {}; CLASSES[cid].prio.forEach((k, i) => b[k] = arr[i]); return b; }
function newCr() { const cr = { name: '', raceId: 'human', classId: 'fighter', skills: [], bgSkills: [], bg: 'Aventurero', spells: [], cantrips: [], look: defaultLook('human', 'm'), backstory: '', free: false, armor: '', weapon: '', shield: null }; cr.look.beard = 'stubble'; cr.look.muscle = 2; cr.base = recommended(cr.classId); cr.body = randomBody(cr.raceId); crDefaults(cr); return cr; }
function crDefaults(cr) { const C = CLASSES[cr.classId]; cr.skills = C.skills.slice(0, C.pick); cr.cantrips = C.caster ? C.caster.cantripList.slice(0, C.caster.cantrips) : []; cr.spells = C.caster ? C.caster.list.slice(0, C.caster.known) : []; cr.bgSkills = ['insight', 'persuasion'].filter(s => !cr.skills.includes(s)).slice(0, 2); cr.armor = ''; cr.weapon = ''; cr.shield = null; cr.look.outfit = ['wizard', 'sorcerer', 'warlock', 'cleric', 'druid'].includes(cr.classId) ? 'robe' : cr.look.outfit === 'robe' ? 'tunic' : cr.look.outfit; }
const lim = (cr, n) => cr.free ? 99 : n;
function chips(name, items, sel, limit) { return `<div class="chips">${items.map(([k, l]) => `<span class="chip ${sel.includes(k) ? 'on' : ''}" data-chip="${name}" data-k="${k}" data-lim="${limit}">${esc(l)}</span>`).join('')}</div><div class="muted small">${sel.length}/${limit > 50 ? '∞' : limit} elegidos</div>`; }
const optRow = (label, key, arr) => `<label>${label}</label><div class="chips" data-row="${key}">${arr.map(([v, l]) => `<span class="chip ${String(A.cr.look[key]) === String(v) ? 'on' : ''}" data-opt="${key}" data-v="${v}">${l}</span>`).join('')}</div>`;
const swRow = (label, key, colors) => `<label>${label}</label><div class="sw" data-row="${key}">${colors.map(c => `<span class="swc ${A.cr.look[key] === c ? 'on' : ''}" data-sw="${key}" data-c="${c || ''}" style="background:${c || 'repeating-linear-gradient(45deg,#555,#555 3px,#333 3px,#333 6px)'}" title="${c || 'natural'}"></span>`).join('')}<input type="color" data-swc="${key}" value="${A.cr.look[key] || '#888888'}"></div>`;
const CATS = [['body', '🧍 Cuerpo'], ['face', '🙂 Rostro'], ['eyes', '👁 Ojos'], ['hair', '💇 Cabello'], ['traits', '✨ Rasgos'], ['clothes', '👗 Ropa'], ['acc', '🎩 Accesorios']];
const CAT_KEYS = { body: ['muscle', 'bust', 'hips', 'waist', 'shoulders', 'skin'], face: ['face', 'expr', 'nose', 'mouth', 'lips', 'blush', 'freckles', 'mole'], eyes: ['eyes', 'eyeSize', 'eyeTilt', 'eyeGap', 'eyeColor', 'pupil', 'lash', 'brows', 'crease'], hair: ['hair', 'bangs', 'hairColor', 'hairMode', 'ahoge', 'hairAcc', 'accColor'], traits: ['marks', 'scar', 'faceAcc', 'tattoo'], clothes: ['outfit', 'pattern', 'cloth1', 'cloth2', 'cloth3', 'legwear', 'boots', 'gloves'], acc: ['hat', 'belt', 'neck', 'bracers'] };
const COLOR_SETS = { skin: SKIN_TONES, eyeColor: EYE_COLORS, hairColor: HAIR_COLORS, accColor: CLOTH_COLORS, cloth1: CLOTH_COLORS, cloth2: CLOTH_COLORS, cloth3: CLOTH_COLORS, lips: LIP_COLORS };
const NUM_KEYS = ['muscle', 'bust', 'attire', 'groom', 'hips', 'waist', 'shoulders', 'blush', 'eyeSize', 'eyeTilt', 'eyeGap'];
const withAuto = arr => ['', ...arr];
function randomizeCat(cr, cat) { const L = cr.look; for (const k of CAT_KEYS[cat]) { if (COLOR_SETS[k]) L[k] = pick(k === 'skin' ? SKIN_TONES.slice(0, 9) : COLOR_SETS[k]); else if (OPT[k]) { if (k === 'bust' && L.sex !== 'f') continue; L[k] = pick(OPT[k])[0]; } } if (cat === 'hair' && L.sex === 'f') L.beard = 'none'; }
function catPanel(cat, R) {
  const cr = A.cr, Lk = cr.look, o = (l, k) => optRow(l, k, OPT[k]), c = (l, k, arr) => swRow(l, k, arr);
  if (cat === 'body') return `${o('Complexión base', 'sex')}${o('Musculatura', 'muscle')}${o('Busto', 'bust')}${o('Caderas', 'hips')}${o('Cintura', 'waist')}${o('Hombros', 'shoulders')}
    <label>Altura: <b id="hv">${cr.body.h}</b> cm</label><input type="range" id="bh" min="${Math.round(R.h[0] * .85)}" max="${Math.round(R.h[1] * 1.15)}" value="${cr.body.h}">
    <label>Peso: <b id="wv">${cr.body.w}</b> kg</label><input type="range" id="bw" min="${Math.round(R.w[0] * .7)}" max="${Math.round(R.w[1] * 1.5)}" value="${cr.body.w}">
    <label>Edad: <b id="av">${cr.body.age}</b> años</label><input type="range" id="ba" min="${R.age[0]}" max="${Math.min(R.age[1], R.age[0] + 150)}" value="${cr.body.age}">${c('Color de piel', 'skin', SKIN_TONES)}`;
  if (cat === 'face') return `${o('Forma de cara', 'face')}${o('Expresión', 'expr')}${o('Nariz', 'nose')}${o('Boca', 'mouth')}${c('Labios (maquillaje)', 'lips', LIP_COLORS)}${o('Rubor', 'blush')}${o('Pecas', 'freckles')}${o('Lunar', 'mole')}${o('Orejas', 'ears')}${o('Pendientes', 'earring')}`;
  if (cat === 'eyes') return `${o('Forma de ojos', 'eyes')}${o('Tamaño de ojos', 'eyeSize')}${o('Inclinación', 'eyeTilt')}${o('Separación', 'eyeGap')}${c('Color de ojos', 'eyeColor', EYE_COLORS)}${c('Heterocromía (ojo izquierdo)', 'eyeColor2', withAuto(EYE_COLORS))}${o('Pupila', 'pupil')}${o('Pestañas', 'lash')}${o('Pliegue del párpado', 'crease')}${c('Sombra de ojos', 'eyeshadow', withAuto(CLOTH_COLORS))}${o('Cejas', 'brows')}${c('Color de cejas', 'browColor', withAuto(HAIR_COLORS))}`;
  if (cat === 'hair') return `${o('Peinado', 'hair')}${o('Flequillo', 'bangs')}${c('Color de cabello', 'hairColor', HAIR_COLORS)}${o('Tinte', 'hairMode')}${Lk.hairMode !== 'solid' ? c(Lk.hairMode === 'streaks' ? 'Color de las mechas' : 'Color de las puntas', Lk.hairMode === 'streaks' ? 'hairStreak' : 'hairTip', HAIR_COLORS) : ''}${o('Mechón rebelde (ahoge)', 'ahoge')}${o('Barba / bigote', 'beard')}${Lk.beard !== 'none' ? c('Color de la barba', 'beardColor', withAuto(HAIR_COLORS)) : ''}${o('Adorno del cabello', 'hairAcc')}${Lk.hairAcc !== 'none' ? c('Color del adorno', 'accColor', CLOTH_COLORS) : ''}`;
  if (cat === 'traits') return `${o('Marcas / pintura facial', 'marks')}${Lk.marks !== 'none' ? c('Color de la marca', 'markColor', ['#b82838', '#2a5a8a', '#f0f0f0', '#2a2a2a', '#e8d070', '#3a8a5a']) : ''}${o('Cicatriz', 'scar')}${o('Tatuajes', 'tattoo')}${o('Accesorio facial', 'faceAcc')}${o('Orejas de bestia', 'beastEars')}${o('Cuernos', 'horns')}${c('Color de cuernos', 'hornColor', withAuto(['#4a3036', '#d8d0b8', '#2a2a2a', '#c8932f']))}${o('Cola', 'tail')}`;
  if (cat === 'clothes') return `${o('Atuendo (bajo la armadura)', 'outfit')}${o('Estampado', 'pattern')}${c('Color principal', 'cloth1', CLOTH_COLORS)}${c('Color secundario / pantalón', 'cloth2', CLOTH_COLORS)}${c('Color de acento (ribetes, faja)', 'cloth3', CLOTH_COLORS)}${o('Mangas', 'sleeves')}${o('Piernas', 'legwear')}${o('Calzado', 'boots')}${c('Color del calzado', 'bootColor', BOOT_COLORS)}${o('Guantes', 'gloves')}${c('Color de guantes', 'gloveColor', withAuto(CLOTH_COLORS))}`;
  return `${o('Sombrero', 'hat')}${o('Cinturón', 'belt')}${o('Cuello', 'neck')}${o('Brazales', 'bracers')}${o('Bufanda', 'scarf')}${Lk.scarf ? c('Color de la bufanda', 'scarfColor', withAuto(CLOTH_COLORS)) : ''}${o('Capa', 'cape')}${Lk.cape ? c('Color de la capa', 'capeColor', withAuto(CLOTH_COLORS)) : ''}${o('Casco', 'helm')}${c('Color del escudo', 'shieldColor', withAuto(CLOTH_COLORS))}${o('Estado de la ropa', 'attire')}${o('Aseo personal', 'groom')}`;
}
function creatorHTML() {
  if (!A.crTab) A.crTab = 'body';
  const cr = A.cr, R = RACES[cr.raceId], C = CLASSES[cr.classId], spent = pointsSpent(cr.base), left = 27 - spent, Lk = cr.look;
  return `<div class="wrap"><div class="row"><button id="back">← Volver</button><h2 class="grow" style="margin:0">Crear personaje</h2><button id="rand">🎲 Todo aleatorio</button><button id="randlook">🎨 Aspecto aleatorio</button></div>
  <div class="cgrid" style="margin-top:10px"><div>
  <div class="card"><h3>Identidad</h3><label>Nombre</label><input id="cname" value="${esc(cr.name)}" placeholder="Nombre del héroe">
    <label>Raza</label><select id="race">${Object.entries(RACES).map(([k, r]) => `<option value="${k}" ${k === cr.raceId ? 'selected' : ''}>${r.name}</option>`).join('')}</select><div class="muted small">${R.note} Velocidad ${R.speed} pies.</div>
    <label>Clase</label><select id="cls">${Object.entries(CLASSES).map(([k, c]) => `<option value="${k}" ${k === cr.classId ? 'selected' : ''}>${c.name}</option>`).join('')}</select><div class="muted small">${C.desc} Dado de golpe d${C.hit}.</div>
    <label><input type="checkbox" id="free" ${cr.free ? 'checked' : ''}> Modo libre (sin límite de puntos ni elecciones)</label></div>
  <div class="card"><h3>Atributos <span class="tag">${cr.free ? 'libre' : left + ' pts'}</span></h3>
    ${ABILITIES.map(([k, n]) => `<div class="pb"><span>${n}</span><span class="row" style="gap:4px"><button class="sm" data-ab="${k}" data-d="-1">−</button><b>${cr.base[k]}</b><button class="sm" data-ab="${k}" data-d="1">+</button><span class="muted small" style="min-width:8ch">${R.bonus[k] ? '+' + R.bonus[k] + ' raza = ' : ''}${cr.base[k] + (R.bonus[k] || 0)} (${fmt(mod(cr.base[k] + (R.bonus[k] || 0)))})</span></span></div>`).join('')}
    <div class="row" style="margin-top:6px"><button class="sm" id="abrec">Recomendado</button><button class="sm" id="ab4d6">Tirar 4d6</button></div></div>
  <div class="card"><h3>Habilidades de clase</h3>${chips('skills', C.skills.map(s => [s, SKILLS[s][0]]), cr.skills, lim(cr, C.pick))}
    <label>Trasfondo</label><input id="bg" value="${esc(cr.bg)}"><label>2 habilidades del trasfondo</label>${chips('bgSkills', Object.entries(SKILLS).map(([k, v]) => [k, v[0]]), cr.bgSkills, lim(cr, 2))}</div>
  ${C.caster ? `<div class="card"><h3>Magia</h3><label>Trucos</label>${chips('cantrips', (cr.free ? Object.keys(SPELLS).filter(k => !SPELLS[k].lvl) : C.caster.cantripList).map(s => [s, SPELLS[s].name]), cr.cantrips, lim(cr, C.caster.cantrips))}<label>Conjuros (1 espacio: ${C.caster.slots})</label>${chips('spells', (cr.free ? Object.keys(SPELLS).filter(k => SPELLS[k].lvl) : C.caster.list).map(s => [s, SPELLS[s].name]), cr.spells, lim(cr, Math.min(C.caster.known, C.caster.list.length)))}</div>` : ''}
  <div class="card"><h3>Equipo (se ve en el personaje)</h3><label>Armadura</label><select id="armor">${Object.entries(ARMOR).map(([k, a]) => `<option value="${k}" ${(cr.armor || C.armor) === k ? 'selected' : ''}>${a.name} (CA ${a.base}${a.dex === 'full' ? '+DES' : a.dex ? '+DES máx 2' : ''})</option>`).join('')}</select>
    <label>Arma</label><select id="weapon">${Object.entries(WEAPONS).map(([k, w]) => `<option value="${k}" ${(cr.weapon || C.weapon) === k ? 'selected' : ''}>${w.name} (${w.dmg})</option>`).join('')}</select>
    <label><input type="checkbox" id="shield" ${(cr.shield ?? !!C.shield) ? 'checked' : ''}> Escudo (+2 CA)</label></div>
  </div><div>
  <div class="card"><h3>Aspecto</h3><div class="row" style="gap:4px;flex-wrap:wrap"><label style="margin:0">Plantillas:</label>${PRESETS.map((p, i) => `<button class="sm" data-preset="${i}">${esc(p.n)}</button>`).join('')}</div>
    <div class="tabs ctabs" style="margin:8px 0">${CATS.map(([k, l]) => `<button class="${A.crTab === k ? 'on' : ''}" data-ct="${k}">${l}</button>`).join('')}<button class="sm" data-rc="${A.crTab}" title="Aleatorio solo en esta categoría">🎲 Esta pestaña</button></div>
    ${catPanel(A.crTab, R)}</div>
  <div class="card"><h3>Notas e historia</h3><label>Notas de aspecto</label><input id="lnotes" value="${esc(Lk.notes)}"><label>Historia</label><textarea id="story" rows="3">${esc(cr.backstory)}</textarea></div>
  </div><div class="cprev"><div class="card"><canvas id="spr" class="spr"></canvas><div class="row" style="justify-content:center;gap:6px;margin:6px 0"><button class="sm" id="zoomf">🔍 ${A.crZoom ? 'Cuerpo completo' : 'Zoom al rostro'}</button></div><div id="preview"></div></div><button class="pri big" id="save" style="text-align:center">✔ Guardar personaje</button></div></div><div class="onlyM"><button class="pri big" id="save2" style="text-align:center">✔ Guardar personaje</button></div></div>`;
}
const PREV_NPC = [
  { name: 'Guardia', personality: 'cansado y desconfiado', taste: { musculo: 1, elegancia: -1, rudeza: 0, figura: 0, exotico: -1, juventud: 0, madurez: 1 } },
  { name: 'Mercader', personality: 'astuto y encantador', taste: { musculo: 0, elegancia: 1, rudeza: -1, figura: 1, exotico: 0, juventud: 1, madurez: 0 } },
  { name: 'Sacerdotisa', personality: 'serena y enigmática', taste: { musculo: 0, elegancia: 0, rudeza: -1, figura: -1, exotico: -1, juventud: 0, madurez: 1 } },
  { name: 'Bardo', personality: 'bromista y dramático', taste: { musculo: 0, elegancia: 1, rudeza: 1, figura: 1, exotico: 1, juventud: 0, madurez: 0 } }];
function drawSpr(cv, ch, scale = 3, face = false) {
  const s = spriteFor(ch), m = s.meta; let sx = 20, sy = 12, sw = 120, sh = 224;
  if (face) { sw = sh = Math.round(m.hh * 2.5); sx = Math.round(m.head.x - sw / 2); sy = Math.round(m.head.y - sh * .46); scale = Math.max(2, Math.round(300 / sw)); }
  cv.width = sw * scale; cv.height = sh * scale; const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
  const gr = g.createRadialGradient(cv.width / 2, cv.height * .8, 10, cv.width / 2, cv.height * .8, cv.width * .8); gr.addColorStop(0, '#5a4a3c'); gr.addColorStop(1, '#241912'); g.fillStyle = gr; g.fillRect(0, 0, cv.width, cv.height);
  if (!face) { g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(cv.width / 2, (GROUND_Y - sy) * scale, 30 * scale, 4 * scale, 0, 0, 7); g.fill(); }
  g.drawImage(s, sx, sy, sw, sh, 0, 0, cv.width, cv.height);
}
const GROUND_Y = 233;
function previewHTML(c) {
  const b = bodyStats(c), ws = weaponAttack(c);
  const imp = PREV_NPC.map(n => { const i = impression(c, n); return `<div class="pb"><span>${n.name}</span><span><span class="tag ${i.score > 0 ? 'on' : ''}">${i.label}</span> <span class="small muted">${i.reasons.map(r => r.text).join('; ')}</span></span></div>`; }).join('');
  return `<div class="grid3" style="margin:8px 0"><div class="ability">PG<b>${c.maxHp}</b></div><div class="ability">CA<b>${c.ac}</b></div><div class="ability">Vel.<b>${c.speed + b.speedMod}</b></div></div>
  <div class="small"><b>${esc(c.name || 'Sin nombre')}</b> · ${RACES[c.raceId].name} ${CLASSES[c.classId].name}<br><span class="muted">${esc(describeLook(c))}</span></div>
  <ul class="tight small"><li>Ataque: ${ws.w.name} ${fmt(ws.bonus)} / ${ws.w.dmg}${fmt(ws.dmgBonus)}</li><li>Hombros ${b.shoulder} cm: cabes por aperturas ≥ <b>${b.shoulder + 4} cm</b></li><li>Techos: erguido bajo ≥ <b>${c.body.h + 5} cm</b> · alcance ${b.reach} cm</li><li>Carga ${b.load}/${b.carry} kg</li></ul>
  <div class="hideM"><h3 style="font-size:.95em">Cómo te ven los NPC</h3>${imp}</div>`;
}
function bindCreator() {
  const cr = A.cr, Lk = cr.look, keep = () => { const y = window.scrollY; render(); window.scrollTo(0, y); };
  const redraw = () => { let c; try { c = buildCharacter(cr); } catch (e) { $('#preview').innerHTML = '<p class="err">' + esc(e.message) + '</p>'; return; } drawSpr($('#spr'), c, 3, !!A.crZoom); $('#preview').innerHTML = previewHTML(c); };
  redraw(); const on = (id, fn, ev = 'input') => { const e = $(id); if (e) e.addEventListener(ev, fn); };
  $('#back').onclick = () => { A.view = 'home'; render(); };
  $('#rand').onclick = () => { cr.raceId = pick(Object.keys(RACES)); cr.classId = pick(Object.keys(CLASSES)); cr.name = pick(NAMES); cr.base = recommended(cr.classId); cr.body = randomBody(cr.raceId); cr.look = randomLook(cr.raceId); crDefaults(cr); keep(); };
  $('#randlook').onclick = () => { const keepSex = cr.look; cr.look = randomLook(cr.raceId); crDefaults(cr); keep(); };
  on('#cname', e => { cr.name = e.target.value; redraw(); }); on('#bg', e => cr.bg = e.target.value); on('#free', e => { cr.free = e.target.checked; keep(); }, 'change');
  on('#race', e => { cr.raceId = e.target.value; cr.body = randomBody(cr.raceId); const d = defaultLook(cr.raceId, Lk.sex); cr.look.skin = d.skin; cr.look.ears = 'auto'; cr.look.horns = 'auto'; cr.look.tail = 'auto'; keep(); }, 'change');
  on('#cls', e => { cr.classId = e.target.value; cr.base = recommended(cr.classId); crDefaults(cr); keep(); }, 'change');
  on('#armor', e => { cr.armor = e.target.value; redraw(); }, 'change'); on('#weapon', e => { cr.weapon = e.target.value; redraw(); }, 'change'); on('#shield', e => { cr.shield = e.target.checked; redraw(); }, 'change');
  on('#bh', e => { cr.body.h = +e.target.value; $('#hv').textContent = cr.body.h; redraw(); }); on('#bw', e => { cr.body.w = +e.target.value; $('#wv').textContent = cr.body.w; redraw(); }); on('#ba', e => { cr.body.age = +e.target.value; $('#av').textContent = cr.body.age; redraw(); });
  on('#lnotes', e => Lk.notes = e.target.value); on('#story', e => cr.backstory = e.target.value); on('#cape', e => { Lk.cape = e.target.checked; redraw(); }, 'change'); on('#helm', e => { Lk.helm = e.target.checked; redraw(); }, 'change');
  document.querySelectorAll('[data-ct]').forEach(b => b.onclick = () => { A.crTab = b.dataset.ct; keep(); });
  document.querySelectorAll('[data-rc]').forEach(b => b.onclick = () => { randomizeCat(cr, b.dataset.rc); keep(); });
  document.querySelectorAll('[data-preset]').forEach(b => b.onclick = () => { const p = { ...PRESETS[+b.dataset.preset] }; delete p.n; const keepSkin = Lk.skin; cr.look = { ...defaultLook(cr.raceId, p.sex), ...p, skin: keepSkin }; keep(); });
  on('#zoomf', () => { A.crZoom = !A.crZoom; keep(); }, 'click');
  document.querySelectorAll('[data-opt]').forEach(ch => ch.onclick = () => { const k = ch.dataset.opt, v = ch.dataset.v; Lk[k] = NUM_KEYS.includes(k) ? +v : (typeof OPT[k][0][0] === 'boolean' ? v === 'true' : v); if (k === 'sex') { if (v === 'f') { Lk.beard = 'none'; if (!Lk.bust) Lk.bust = 2; } else if (v === 'm') Lk.bust = 0; redraw(); return keep(); } ch.parentElement.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === ch)); redraw(); });
  document.querySelectorAll('[data-sw]').forEach(sw => sw.onclick = () => { Lk[sw.dataset.sw] = sw.dataset.c; sw.parentElement.querySelectorAll('.swc').forEach(x => x.classList.toggle('on', x === sw)); redraw(); });
  document.querySelectorAll('[data-swc]').forEach(inp => inp.oninput = () => { Lk[inp.dataset.swc] = inp.value; inp.parentElement.querySelectorAll('.swc').forEach(x => x.classList.remove('on')); redraw(); });
  document.querySelectorAll('[data-ab]').forEach(b => b.onclick = () => { const k = b.dataset.ab, d = +b.dataset.d, v = cr.base[k] + d; if (v < (cr.free ? 1 : 8) || v > (cr.free ? 20 : 15)) return; const t = { ...cr.base, [k]: v }; if (!cr.free && pointsSpent(t) > 27) return toast('Sin puntos suficientes.'); cr.base = t; keep(); });
  $('#abrec').onclick = () => { cr.base = recommended(cr.classId); keep(); };
  $('#ab4d6').onclick = () => { const vals = Array.from({ length: 6 }, () => { const r = [rnd(6), rnd(6), rnd(6), rnd(6)].sort((a, b) => a - b); return r[1] + r[2] + r[3]; }).sort((a, b) => b - a); CLASSES[cr.classId].prio.forEach((k, i) => cr.base[k] = clamp(vals[i], 8, cr.free ? 20 : 15)); toast('Tiradas: ' + vals.join(', ') + (cr.free ? '' : ' (limitadas a 8–15)')); keep(); };
  document.querySelectorAll('[data-chip]').forEach(ch => ch.onclick = () => { const arr = cr[ch.dataset.chip], k = ch.dataset.k, i = arr.indexOf(k); if (i >= 0) arr.splice(i, 1); else if (arr.length < +ch.dataset.lim) arr.push(k); else return toast('Límite alcanzado.'); keep(); });
  const save = () => { if (!cr.name.trim()) return toast('Ponle un nombre.'); const c = buildCharacter(cr); A.chars.push(c); A.charIdx = A.chars.length - 1; store.set('dndmesa.chars', A.chars); store.set('dndmesa.charIdx', A.charIdx); A.view = 'home'; render(); };
  $('#save').onclick = save; $('#save2').onclick = save;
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
const TABS = [['log', '📜 Diario'], ['char', '🧝 Ficha'], ['npc', '💬 NPC'], ['world', '🌍 Mundo'], ['bible', '📖 Biblia'], ['dice', '🎲 Dados']];
function renderTable() {
  const S = A.state; if (!S || !$('#tabs')) return;
  vnCheck(S);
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
  if (A.tab === 'npc') { setHTML('npc', body, npcHTML(), bindNPC); return updNpcStat(); }
  if (A.tab === 'world') return setHTML('world', body, worldHTML(), bindWorld);
  if (A.tab === 'bible') return setHTML('bible', body, bibleHTML(), bindBible);
  if (A.tab === 'dice') return setHTML('dice', body, `<div class="card"><h3>Dados</h3><div class="grid3">${[4, 6, 8, 10, 12, 20, 100].map(d => `<button data-d="${d}">d${d}</button>`).join('')}</div><label>Fórmula (ej. 2d6+3)</label><div class="row"><input id="dx" class="grow" placeholder="1d20+5"><button id="dgo">Tirar</button></div><p class="muted small">Las tiradas se muestran a toda la mesa en el diario.</p></div>`, () => { document.querySelectorAll('[data-d]').forEach(b => b.onclick = () => act({ a: 'roll', expr: '1d' + b.dataset.d })); $('#dgo').onclick = () => { const v = $('#dx').value.trim(); if (v) act({ a: 'roll', expr: v }); }; });
}
/* ---- Cuadro de diálogo tipo novela visual ---- */
function vnCheck(S) {
  if (A.vnN == null || S.log.length < A.vnN) { A.vnN = S.log.length; return; }
  const fresh = S.log.slice(A.vnN); A.vnN = S.log.length;
  const l = [...fresh].reverse().find(x => x.kind === 'npc' && x.m && x.m.set); if (l) vnShow(l);
}
function vnShow(l) {
  let box = $('#vn'); if (!box) { box = document.createElement('div'); box.id = 'vn'; document.body.append(box); }
  clearInterval(A.vnT); clearTimeout(A.vnH);
  const url = portraitUrl(l.m.set, l.m.ex), full = String(l.text).replace(/\*/g, '');
  box.innerHTML = `<img class="vp" src="${url}" alt=""><div class="vt"><div class="vn-name">${esc(l.who)}</div><div class="vn-txt"></div><div class="vn-hint">toca para cerrar</div></div>`;
  box.className = 'show'; const t = box.querySelector('.vn-txt'); let i = 0;
  const end = () => { clearInterval(A.vnT); t.innerHTML = md(l.text); A.vnH = setTimeout(vnHide, 9000 + full.length * 45); };
  A.vnT = setInterval(() => { i += 2; t.textContent = full.slice(0, i); if (i >= full.length) end(); }, 22);
  box.onclick = () => { if (i < full.length) { i = full.length; end(); } else vnHide(); };
}
function vnHide() { clearInterval(A.vnT); clearTimeout(A.vnH); const b = $('#vn'); if (b) b.className = ''; }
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
  return `<div class="card"><div class="char"><canvas class="port" data-spr="me"></canvas><div><b>${esc(c.name)}</b><br><span class="muted small">${RACES[c.raceId].name} ${CLASSES[c.classId].name} · ${esc(c.bg)} · PX ${c.xp}</span></div></div>
  <div class="grid3" style="margin:8px 0"><div class="ability">PG<b>${c.hp}/${c.maxHp}</b></div><div class="ability">CA<b>${c.ac}</b></div><div class="ability">Vel.<b>${c.speed + b.speedMod}</b></div></div>
  <div class="grid3">${ABILITIES.map(([k, n]) => `<div class="ability">${n.slice(0, 3).toUpperCase()}<b>${c.abilities[k]}</b>${fmt(mod(c.abilities[k]))}</div>`).join('')}</div>
  <p class="small">Ataque: ${W.w.name} ${fmt(W.bonus)}, ${W.w.dmg}${fmt(W.dmgBonus)}${ss ? ` · Conjuros: ataque ${fmt(ss.atk)}, CD ${ss.dc}, espacios ${c.slots}/${c.slotsMax}` : ''}</p></div>
  <div class="card"><h3>Cuerpo y entorno</h3><ul class="tight small"><li>${c.body.h} cm, ${c.body.w} kg, ${c.body.age} años — <b>${b.build}</b></li><li>Hombros ${b.shoulder} cm · alcance ${b.reach} cm</li><li>Carga ${b.load}/${b.carry} kg ${b.overloaded ? '<b class="err">(sobrecargado)</b>' : b.encumbered ? '(cargado)' : ''}</li><li>Mods físicos: ${Object.entries(b.mods).filter(([, v]) => v).map(([k, v]) => SKILLS[k][0] + ' ' + fmt(v)).join(', ') || '—'}</li></ul>
  <p class="muted small">${esc(describeLook(c))}${c.look.notes ? ' · ' + esc(c.look.notes) : ''}</p></div>
  <div class="card"><h3>Habilidades <span class="muted small">(toca para probar)</span></h3><div class="chips">${Object.entries(SKILLS).map(([k, [n]]) => `<span class="chip ${c.skills.includes(k) ? 'on' : ''}" data-skill="${k}">${n} ${fmt(skillBonus(c, k))}</span>`).join('')}</div>
  <p class="muted small">Salvaciones: ${ABILITIES.map(([k, n]) => `${n.slice(0, 3)} ${fmt(saveBonus(c, k))}${c.saves.includes(k) ? '★' : ''}`).join(' · ')}</p></div>
  ${c.cantrips.length || c.spells.length ? `<div class="card"><h3>Conjuros</h3><div class="chips">${[...c.cantrips, ...c.spells].map(s => `<span class="chip">${SPELLS[s].name}${SPELLS[s].lvl ? ' (1)' : ''}</span>`).join('')}</div></div>` : ''}
  <div class="card"><h3>Equipo · ${c.gold} po</h3><ul class="tight small">${c.inventory.map(i => `<li>${esc(i.name)} ×${i.qty} <span class="muted">(${i.kg} kg)</span></li>`).join('')}</ul></div>
  ${c.backstory ? `<div class="card small"><h3>Historia</h3>${esc(c.backstory)}</div>` : ''}`;
}
function bindChar() { const me = A.state.players[A.pid]; const cv = $('[data-spr=me]'); if (cv && me) drawSpr(cv, me.char, 3); document.querySelectorAll('[data-skill]').forEach(e => e.onclick = () => act({ a: 'check', skill: e.dataset.skill, dc: 0 })); }
function npcHTML() {
  const S = A.state, ns = S.scene.npcsHere || [], me = S.players[A.pid]; if (!S.world) return '<div class="card muted">Aún no hay mundo.</div>';
  return `<div class="card"><h3>NPC presentes <span id="clk" class="tag"></span> ${roleOn(A.cfg, 'npc') ? '<span class="tag on">IA</span>' : '<span class="tag off">automático</span>'}</h3>${ns.length ? ns.map(n => { const im = me ? impression(me.char, n) : null; return `<div class="pre" style="margin:8px 0"><div class="char"><canvas class="port" data-nspr="${n.id}" style="width:64px;height:96px"></canvas><div><b>${esc(n.name)}</b> — ${esc(n.role)}<br><span class="muted small">${esc(n.personality)}</span><div class="small" data-nstat="${n.id}"></div>${im ? `<br><span class="tag ${im.score > 0 ? 'on' : ''}">Primera impresión: ${im.label}</span><div class="muted small">${im.reasons.length ? im.reasons.map(r => (r.like ? '👍 ' : '👎 ') + esc(r.text)).join('<br>') : 'Tu aspecto le es indiferente.'}</div>` : ''}</div></div>
    <div class="row" style="margin-top:6px"><input class="grow" data-npcin="${n.id}" placeholder="Háblale a ${esc(n.name)}…"><button class="sm" data-npcgo="${n.id}">Decir</button></div>
    <div class="row" style="margin-top:4px"><button class="sm" data-soc="persuasion" data-n="${n.id}">🤝 Persuadir</button><button class="sm" data-soc="deception" data-n="${n.id}">🎭 Engañar</button><button class="sm" data-soc="intimidation" data-n="${n.id}">😠 Intimidar</button><button class="sm" data-soc="performance" data-n="${n.id}">🎵 Actuar</button></div></div>`; }).join('') : '<p class="muted">No hay NPC en este lugar.</p>'}
  <button id="amb" ${ns.length ? '' : 'disabled'}>⏳ Pasar un rato (los NPC viven)</button><p class="muted small">Tu aspecto (musculatura, figura, ropa, cicatrices, raza…) influye en cómo te tratan y en las tiradas sociales. Las respuestas aparecen en el Diario.</p></div>`;
}
function updNpcStat() {
  const S = A.state, me = S.players[A.pid]; $('#clk') && ($('#clk').textContent = '🕒 ' + dayName(S.scene.clock ?? 600) + ' ' + clockTxt(S.scene.clock ?? 600) + ' · ' + (S.scene.atm?.time || '') + ' · ' + (S.scene.atm?.weather || ''));
  document.querySelectorAll('[data-nstat]').forEach(el => { const n = S.scene.npcsHere.find(x => x.id === el.dataset.nstat); if (!n) return; const b = n.brain; if (!b) { el.textContent = ''; return; }
    const pr = me ? profile(me.char, n) : null, d = pr ? disposition(S, n, A.pid, pr) : 0, mem = b.mem.filter(m => m.pid === A.pid && m.k !== 'vio').slice(0, 3);
    const em = labelOf(b); el.innerHTML = `${em.emoji} <b>${esc(em.text)}</b> · ${esc(activityText(S, n))} · <span class="muted">IQ ${b.iq} (${iqTxt(b.iq)})${b.lessons.filter(l => l.s > .3).length ? ' · 📚 ' + b.lessons.filter(l => l.s > .3).length + ' lección(es)' : ''}</span>${b.scared > 0 ? ' · 😨' : ''}${b.th?.length ? '<br><span class="muted">Por qué: ' + b.th.slice(0, 2).map(t => esc(t.why)).join('; ') + '</span>' : ''}<br><span class="muted">Afinidad contigo: <b>${d > 0 ? '+' : ''}${d}</b> (${stanceOf(d)}) · te vio ${b.fam[A.pid] || 0}×${mem.length ? '<br>Recuerda: ' + mem.map(m => esc(m.k) + (m.src ? ' <i>(rumor)</i>' : '')).join(', ') : ''}</span>`; });
}
function bindNPC() {
  const S = A.state; document.querySelectorAll('[data-nspr]').forEach(cv => { const n = S.scene.npcsHere.find(x => x.id === cv.dataset.nspr); if (n?.app) drawSpr(cv, npcChar(n), 2); });
  const toLog = () => { A.tab = 'log'; A.lastHtml = {}; A.logBuilt = false; renderTable(); };
  document.querySelectorAll('[data-npcgo]').forEach(b => b.onclick = () => { const i = $(`[data-npcin="${b.dataset.npcgo}"]`); if (i.value.trim()) { act({ a: 'talk', npc: b.dataset.npcgo, text: i.value }); i.value = ''; toLog(); } });
  document.querySelectorAll('[data-soc]').forEach(b => b.onclick = () => { act({ a: 'social', npc: b.dataset.n, skill: b.dataset.soc }); toLog(); });
  const a = $('#amb'); if (a) a.onclick = () => { act({ a: 'ambient' }); toLog(); };
}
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
const hh = (x, y, s = 0) => { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const OUTDOOR = ['aldea', 'ciudad', 'bosque', 'camino', 'pantano', 'montaña'];
function drawMap() {
  const S = A.state, cv = $('#map'), m = S.scene.map; if (!cv) return; const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(cv.parentElement.clientWidth, 560); cv.style.minWidth = '560px'; const W = Math.round(w * dpr), H = Math.round(W * (m ? m.h / m.w : .6)); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const g = cv.getContext('2d'), cs = W / (m ? m.w : 20); g.clearRect(0, 0, W, H); g.imageSmoothingEnabled = false;
  if (!m) { g.fillStyle = '#1b1410'; g.fillRect(0, 0, W, H); g.fillStyle = '#b9a687'; g.font = `${cs * .6}px Georgia`; g.textAlign = 'center'; g.fillText('Crea un mundo para comenzar', W / 2, H / 2); return; }
  const loc = S.world?.locations.find(l => l.id === S.scene.locId), out = OUTDOOR.includes(loc?.type), swamp = loc?.type === 'pantano', town = ['aldea', 'ciudad'].includes(loc?.type), dung = !out;
  const floorA = out ? (swamp ? [52, 66, 40] : town ? [92, 84, 62] : [58, 92, 50]) : [74, 66, 58], seed = (loc?.id || 'x').length * 31;
  g.textBaseline = 'middle'; g.textAlign = 'center';
  const rect = (x, y, w2, h2, col) => { g.fillStyle = `rgb(${col[0]},${col[1]},${col[2]})`; g.fillRect(x, y, w2, h2); };
  const tint = (c, k) => c.map(v => clamp(Math.round(v + k), 0, 255));
  const p = cs / 8; // "píxel" de textura
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    const ch = m.rows[y][x], X = x * cs, Y = y * cs, n = hh(x, y, seed);
    // suelo con textura
    rect(X, Y, cs, cs, tint(floorA, (n - .5) * 16 + ((x + y) % 2 ? 4 : 0)));
    for (let i = 0; i < 5; i++) { const px_ = hh(x, y, i + 3), py_ = hh(x, y, i + 9); rect(X + Math.floor(px_ * 8) * p, Y + Math.floor(py_ * 8) * p, p, p, tint(floorA, (hh(x, y, i + 20) - .5) * 44)); }
    if (dung && n > .9) { g.strokeStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.moveTo(X + cs * .2, Y + cs * .3); g.lineTo(X + cs * .5, Y + cs * .5); g.lineTo(X + cs * .8, Y + cs * .45); g.stroke(); }
    if (out && !swamp && !town && n > .8) { rect(X + cs * .3, Y + cs * .3, p, p * 2, [90, 130, 70]); rect(X + cs * .6, Y + cs * .6, p, p * 2, [100, 140, 80]); }
    if (out && drawExtra(g, ch, X, Y, cs, x, y, m, { t: 0 })) continue;
    if (ch === '#') {
      const base = town ? [112, 84, 62] : [104, 94, 84]; rect(X, Y, cs, cs, base); rect(X, Y, cs, cs * .14, tint(base, 28)); rect(X, Y + cs * .86, cs, cs * .14, tint(base, -34));
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1; for (let r = 0; r < 3; r++) { const yy = Y + cs * (.14 + r * .24); g.beginPath(); g.moveTo(X, yy); g.lineTo(X + cs, yy); g.stroke(); const off = (r % 2) * cs * .25; for (let k = 0; k < 2; k++) { g.beginPath(); g.moveTo(X + off + k * cs * .5, yy); g.lineTo(X + off + k * cs * .5, yy + cs * .24); g.stroke(); } }
    } else if (ch === 'T' && n > .55) {
      g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(X + cs * .5, Y + cs * .88, cs * .3, cs * .09, 0, 0, 7); g.fill(); rect(X + cs * .45, Y + cs * .7, cs * .1, cs * .2, [86, 60, 38]);
      [[.1, .74, 18], [.2, .54, 28], [.3, .36, 38]].forEach(([wd, y0, k]) => { g.fillStyle = `rgb(${24 + k * .4},${70 + k},${44 + k * .5})`; g.beginPath(); g.moveTo(X + cs * (.5 - .36 + wd * 0), Y + cs * (y0 + .16)); g.lineTo(X + cs * .5, Y + cs * (y0 - .3)); g.lineTo(X + cs * (.5 + .36), Y + cs * (y0 + .16)); g.closePath(); g.fill(); });
    } else if (ch === 'T') {
      g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(X + cs * .5, Y + cs * .85, cs * .36, cs * .12, 0, 0, 7); g.fill(); rect(X + cs * .43, Y + cs * .55, cs * .14, cs * .32, [92, 64, 40]);
      [[.5, .42, .36, [38, 84, 40]], [.38, .36, .26, [52, 110, 50]], [.58, .34, .22, [64, 128, 58]]].forEach(([a, b, r, col]) => { g.fillStyle = `rgb(${col})`; g.beginPath(); g.arc(X + cs * a, Y + cs * b, cs * r, 0, 7); g.fill(); }); g.fillStyle = 'rgba(190,240,150,.35)'; g.beginPath(); g.arc(X + cs * .4, Y + cs * .3, cs * .1, 0, 7); g.fill();
    } else if (ch === '~') {
      rect(X, Y, cs, cs, [30 + n * 10, 78 + n * 14, 122 + n * 18]); g.strokeStyle = 'rgba(180,220,255,.45)'; g.lineWidth = 1.5; for (let r = 0; r < 2; r++) { const yy = Y + cs * (.3 + r * .4); g.beginPath(); g.moveTo(X + cs * .1, yy); g.quadraticCurveTo(X + cs * .3, yy - cs * .1, X + cs * .5, yy); g.quadraticCurveTo(X + cs * .7, yy + cs * .1, X + cs * .9, yy); g.stroke(); }
    } else if ('gled'.includes(ch)) {
      const v = m.vals[x + ',' + y], col = { g: [150, 96, 38], l: [112, 84, 130], e: [136, 136, 62], d: [128, 72, 40] }[ch];
      if (ch === 'g') { rect(X + cs * .15, Y + cs * .05, cs * .7, cs * .9, [20, 14, 12]); rect(X + cs * .1, Y, cs * .12, cs, tint(col, 10)); rect(X + cs * .78, Y, cs * .12, cs, tint(col, -10)); }
      else if (ch === 'd') { rect(X + cs * .12, Y + cs * .06, cs * .76, cs * .88, tint(col, -10)); for (let k = 1; k < 4; k++) rect(X + cs * .12, Y + cs * (.06 + k * .22), cs * .76, 1, tint(col, -40)); rect(X + cs * .68, Y + cs * .5, cs * .1, cs * .1, [220, 180, 70]); }
      else if (ch === 'l') { rect(X, Y, cs, cs * .3, tint(col, -30)); for (let k = 0; k < 4; k++) rect(X + cs * (.05 + k * .24), Y + cs * .3, cs * .12, cs * .12, tint(col, 20)); }
      else { rect(X + cs * .05, Y + cs * .35, cs * .9, cs * .6, tint(col, -20)); rect(X + cs * .05, Y + cs * .3, cs * .9, cs * .12, tint(col, 30)); }
      if (town) continue; g.fillStyle = '#fff'; g.font = `bold ${cs * .27}px Georgia`; g.strokeStyle = '#000'; g.lineWidth = 3; const lab = ch === 'd' ? v + 'kg' : v + 'cm'; g.strokeText(lab, X + cs / 2, Y + cs * .5); g.fillText(lab, X + cs / 2, Y + cs * .5);
    }
  }
  if (out) drawLabels(g, m, cs);
  // viñeta
  const vg = g.createRadialGradient(W / 2, H / 2, H * .35, W / 2, H / 2, H * .85); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
  const turn = S.combat.active ? S.combat.turn?.tokenId : null; g.font = `${cs * .34}px Georgia`;
  const toks = S.scene.tokens.filter(t => !(t.dead && t.kind === 'monster') && !t.inside).sort((a, b) => a.y - b.y);
  for (const t of toks) {
    const npc = t.kind === 'npc' ? S.scene.npcsHere?.find(o => o.id === t.nid) : null, pl = t.pid && S.players[t.pid], down = pl && t.hp <= 0, sc = pl ? pcScale(pl.char) : npc ? (npc.app?.scale || 1) * .92 : monScale(t.mid), w = cs * 1.32 * sc, cx = t.x * cs + cs / 2, base = t.y * cs + cs * .93, fr = Math.max(.34, Math.min(.62, .3 * sc + .1));
    g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.ellipse(cx, base - cs * .02, cs * fr, cs * .12 + sc * 1.5, 0, 0, 7); g.fill();
    if (t.id === turn) { g.strokeStyle = '#e0a93b'; g.lineWidth = 3; g.beginPath(); g.ellipse(cx, base - cs * .02, cs * fr + 4, cs * .17 + sc * 2, 0, 0, 7); g.stroke(); }
    if (t.id === A.sel) { g.strokeStyle = '#ff5544'; g.setLineDash([4, 3]); g.lineWidth = 2; g.beginPath(); g.ellipse(cx, base - cs * .02, cs * fr + 7, cs * .2 + sc * 2, 0, 0, 7); g.stroke(); g.setLineDash([]); }
    if (pl) { g.strokeStyle = t.pid === A.pid ? '#fff' : (pl.char.look.color || '#888'); g.lineWidth = 2; g.beginPath(); g.ellipse(cx, base - cs * .02, cs * fr, cs * .12 + sc * 1.5, 0, 0, 7); g.stroke(); }
    g.globalAlpha = down ? .5 : 1;
    try { drawToken(g, npc ? tokenCanvas('pc', npcChar(npc)) : tokenCanvas(pl ? 'pc' : 'm', pl ? pl.char : t.mid), cx, base, w); } catch { g.fillStyle = t.color || '#888'; g.beginPath(); g.arc(cx, base - cs * .4, cs * .35, 0, 7); g.fill(); }
    if (down) { g.font = `${cs * .45}px sans-serif`; g.fillText('💤', cx, base - cs * .6); } g.globalAlpha = 1;
    const bw = cs * .84 * Math.max(1, sc * .75), by = base + 2; if (t.kind !== 'npc') { g.fillStyle = '#000'; g.fillRect(cx - bw / 2, by, bw, 5); g.fillStyle = t.hp / t.maxHp > .5 ? '#5fa05a' : t.hp / t.maxHp > .25 ? '#e0a93b' : '#c0392b'; g.fillRect(cx - bw / 2 + 1, by + 1, (bw - 2) * Math.max(0, t.hp) / t.maxHp, 3); } g.font = `${cs * .34}px Georgia`;
    if (t.say) { g.font = `${cs * .3}px Georgia`; const tx = t.say.length > 34 ? t.say.slice(0, 33) + '…' : t.say, tw = g.measureText(tx).width + cs * .3, bx = Math.max(2, Math.min(W - tw - 2, cx - tw / 2)), byy = base - w * 1.12 - cs * .3; g.fillStyle = 'rgba(255,250,235,.95)'; g.beginPath(); g.roundRect(bx, byy - cs * .22, tw, cs * .44, cs * .12); g.fill(); g.beginPath(); g.moveTo(cx - 4, byy + cs * .21); g.lineTo(cx, byy + cs * .36); g.lineTo(cx + 4, byy + cs * .21); g.fill(); g.fillStyle = '#2a2018'; g.fillText(tx, bx + tw / 2, byy); }
    if (t.kind === 'npc') { g.font = `bold ${cs * .3}px Georgia`; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.85)'; g.strokeText(t.name.split(' ')[0], cx, base + cs * .12); g.fillStyle = '#ffe9a8'; g.fillText(t.name.split(' ')[0], cx, base + cs * .12); g.font = `${cs * .34}px Georgia`; }
    if (t.raging) { g.fillStyle = '#f55'; g.fillText('🔥', cx + cs * .4, base - w * 1.05); }
  }
  drawAtmosphere(g, W, H, S.scene.atm, out, cs);
}
function tileFromEvent(e) { const cv = $('#map'), r = cv.getBoundingClientRect(), m = A.state.scene.map; return { x: Math.floor((e.clientX - r.left) / r.width * m.w), y: Math.floor((e.clientY - r.top) / r.height * m.h) }; }
function mapClick(e) {
  const S = A.state; if (!S.scene.map) return; const { x, y } = tileFromEvent(e);
  const t = S.scene.tokens.find(o => !o.dead && !o.inside && o.x === x && o.y === y);
  if (t && t.kind === 'npc') { const n = S.scene.npcsHere?.find(o => o.id === t.nid); if (n) { A.npcFocus = n.id; $('#hint').textContent = `${n.name} — ${n.role}. ${n.personality || ''}`; const tb = document.querySelector('[data-tab="npc"],[data-tab="npcs"]'); tb?.click(); return; } }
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

/* ================= biblia del mundo ================= */
function bibleHTML() {
  const S = A.state, w = S.world, b = w?.bible, host = isHost(); if (!b) return '<div class="card muted">Aún no hay mundo. Créalo desde el Diario.</div>';
  const T = t => `<span class="tag">${esc(t)}</span>`;
  let h = `<div class="card"><h3>📖 ${esc(w.name)}</h3><p class="small muted">Origen · edad ${esc(b.cosmos.age)}</p><p>${esc(b.cosmos.origin)}</p><p class="small"><b>Tema:</b> ${esc(b.theme.conflict)} <i>${esc(b.theme.question)}</i></p></div>
  <div class="card"><h3>Panteón</h3><div class="chips">${b.cosmos.pantheon.map(g => `<span class="chip" title="${esc(g.epithet)}"><b>${esc(g.domain)}</b>: ${esc(g.name)}</span>`).join('')}</div></div>
  <div class="card"><h3>Arco de la campaña</h3>${b.arc.map(a => `<div class="pb"><span><b>${esc(a.label)}</b> <span class="muted small">${esc(a.range)}</span></span></div><div class="small muted" style="margin:-1px 0 6px 8px">${esc(a.desc)}</div>`).join('')}</div>
  <div class="card"><h3>Continentes</h3>${b.continents.map(c => `<p class="small"><b>${esc(c.name)}</b> — ${esc(c.identity)}<br><span class="muted">Cómo llegar: ${esc(c.access)}</span></p>`).join('')}</div>
  <div class="card"><h3>Pueblos y criaturas</h3>${b.peoples.map(p => `<div class="pb"><span><b>${esc(p.name)}</b> <span class="muted small">${esc(p.note)}</span></span><span>${String(p.traits).split(',').map(t => T(t.trim())).join(' ')}</span></div>`).join('')}<p class="muted small">B buenos · N neutrales · M malignos · Sr razonan · Nr no razonan · Ag agresivos · P pacíficos · L lenguaje común · SinL sin lenguaje · R rencorosos · Ah amigables con humanos</p></div>
  <div class="card"><h3>Sitios especiales</h3>${b.sites.map(s => `<p class="small"><b>${esc(s.name)}</b>: ${s.kinds.map(k => `${esc(k.type)} ${k.pct}% (${esc(k.desc)})`).join(' · ')}<br>✔ Puede: ${s.can.map(esc).join('; ')}<br>✘ No puede: ${s.cannot.map(esc).join('; ')}</p>`).join('')}</div>
  <div class="card"><h3>Economía y gremio</h3>${b.economy.map(e => `<div class="pb"><span><b>${esc(e.coin)}</b> (${esc(e.value)})</span><span class="small muted">${esc(e.use)}</span></div>`).join('')}<p class="small">Rangos: ${b.ranks.tiers.map(t => `<b>${esc(t.rank)}</b> ${esc(t.level)}`).join(' · ')}</p><p class="muted small">${esc(b.ranks.rules)}</p></div>`;
  if (host) h += `<div class="card"><h3>🔒 Secretos del DM</h3><details><summary class="muted">Mostrar (¡spoilers!)</summary>${b.truth ? `<p class="small"><b>Creen:</b> ${esc(b.truth.surface)}<br><b>Verdad:</b> ${esc(b.truth.real)}<br><b>Lo saben:</b> ${esc(b.truth.whoKnows)}</p>` : ''}${b.cosmos.sealed ? `<p class="small"><b>Entidad sellada:</b> ${esc(b.cosmos.sealed.name)} (${esc(b.cosmos.sealed.domain)}). ${esc(b.cosmos.sealed.note)}</p>` : ''}${b.antagonist ? `<p class="small"><b>Antagonista:</b> ${esc(b.antagonist.name)}, ${esc(b.antagonist.role)}<br>Motivo: ${esc(b.antagonist.motive)}<br>Sabe: ${esc(b.antagonist.knows)}<br>Oculta: ${esc(b.antagonist.hides)}<br>Habla: ${esc(b.antagonist.speech)}</p>` : ''}</details><p class="muted small">Los jugadores conectados por LAN no reciben esta información.</p></div>
  <div class="card"><h3>✍ Tu propia biblia</h3><p class="muted small">Pega o sube un texto (.txt/.md) con tu lore. El DM (IA o automático) lo tendrá presente. ${roleOn(A.cfg, 'world') ? 'Marca «Estructurar» para que la IA lo ordene en secciones.' : 'Con una IA de mundos activada puedes estructurarlo en secciones.'} Es solo narrativa: las reglas siguen siendo las de D&amp;D 5e.</p>
    <textarea id="lore" rows="6" placeholder="Pega aquí tu texto de worldbuilding…">${esc(b.lore)}</textarea>
    <div class="row" style="margin-top:6px"><input type="file" id="lorefile" accept=".txt,.md,text/plain" class="grow"><label style="margin:0"><input type="checkbox" id="lorestruct" ${roleOn(A.cfg, 'world') ? 'checked' : ''}> Estructurar con IA</label><button class="pri" id="loresave">Guardar / importar</button></div>
    <label>Notas privadas del DM</label><textarea id="dmnotes" rows="3">${esc(b.dmNotes)}</textarea><button class="sm" id="notesave" style="margin-top:6px">Guardar notas</button></div>`;
  return h;
}
function bindBible() {
  const g = (id, fn) => { const e = $(id); if (e) e.onclick = fn; };
  const f = $('#lorefile'); if (f) f.onchange = async () => { $('#lore').value = await f.files[0].text(); };
  g('#loresave', () => act({ a: 'importlore', text: $('#lore').value, structure: $('#lorestruct').checked })); g('#notesave', () => act({ a: 'setbible', field: 'dmNotes', text: $('#dmnotes').value }));
}
