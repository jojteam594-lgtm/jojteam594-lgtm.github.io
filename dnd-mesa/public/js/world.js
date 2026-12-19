// Terreno del mundo: mapas al aire libre (bosques, colinas, caminos, arroyos, aldeas), mazmorras, clima y descripción de la escena.
export const OW = 30, OH = 18, IW = 20, IH = 13;
export const OUT_TYPES = ['aldea', 'ciudad', 'bosque', 'camino', 'pantano', 'montaña'];
export const BLOCKS = new Set(['#', 'T', 'R', 'W', 'w', '+', 'm', 'k', 's']);

function seeded(str) { let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h += 0x6D2B79F5; let t = Math.imul(h ^ h >>> 15, 1 | h); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function mkNoise(R) { const sd = Math.floor(R() * 1e9), lat = (x, y) => { let h = (x * 374761393 + y * 668265263 + sd) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  return (x, y) => { const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), a = lat(x0, y0), b = lat(x0 + 1, y0), c = lat(x0, y0 + 1), d = lat(x0 + 1, y0 + 1); return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy; }; }

const HOUSE_KINDS = ['Posada', 'Herrería', 'Santuario', 'Granero', 'Casa', 'Casa', 'Panadería', 'Casa', 'Molino', 'Botica', 'Casa', 'Establo'];
const CITY_KINDS = ['Gran posada', 'Gremio', 'Templo', 'Herrería', 'Mercado cubierto', 'Cuartel', 'Biblioteca', 'Casa', 'Casa', 'Botica', 'Casa', 'Taller'];

export function genMap(loc, world) {
  const R = seeded(loc.id + loc.name), ri = (a, b) => a + Math.floor(R() * (b - a + 1)), pick = a => a[Math.floor(R() * a.length)];
  const indoor = !OUT_TYPES.includes(loc.type);
  const W = indoor ? IW : OW, H = indoor ? IH : OH, g = Array.from({ length: H }, () => Array(W).fill('.')), vals = {}, labels = [], spots = [];
  const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H, set = (x, y, k) => { if (inb(x, y)) g[y][x] = k; };
  const setO = (x, y, k) => { set(x, y, k); vals[x + ',' + y] = k === 'g' ? ri(34, 54) : k === 'l' ? ri(120, 170) : k === 'e' ? ri(150, 260) : k === 'd' ? ri(60, 140) : 0; };
  const info = { type: loc.type, indoor };
  if (indoor) {
    const border = () => { for (let x = 0; x < W; x++) g[0][x] = g[H - 1][x] = '#'; for (let y = 0; y < H; y++) g[y][0] = g[y][W - 1] = '#'; };
    border();
    [7, 13].forEach(wx => { for (let y = 1; y < H - 1; y++) g[y][wx] = '#'; const open = [ri(2, 4), ri(6, 8), ri(10, 11)]; open.forEach((y, i) => { if (i === 0) g[y][wx] = '.'; else setO(wx, y, pick(['g', 'l', 'e', 'd', 'g'])); }); });
    for (let i = 0; i < 6; i++) { const x = ri(2, W - 3), y = ri(2, H - 3); if (g[y][x] === '.' && x !== 7 && x !== 13) g[y][x] = '#'; }
  } else {
    const n1 = mkNoise(R), n2 = mkNoise(R), n3 = mkNoise(R), t = loc.type, town = t === 'aldea' || t === 'ciudad';
    const treeD = { bosque: .4, camino: .2, aldea: .16, ciudad: .08, pantano: .28, 'montaña': .1 }[t] ?? .25, hillT = t === 'montaña' ? .42 : t === 'bosque' ? .7 : .62;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const tn = n1(x / 3.2, y / 3.2) * .72 + n2(x / 1.4, y / 1.4) * .28, hn = n3(x / 5.2, y / 5.2);
      if (tn > 1 - treeD) g[y][x] = 'T'; else if (hn > hillT) g[y][x] = 'h'; else if (R() < .07) g[y][x] = 'f';
      if (t === 'montaña' && n2(x / 2.2, y / 2.2) > .7 && g[y][x] !== 'T') g[y][x] = 'R';
    }
    for (let i = 0, n = ri(2, t === 'montaña' ? 14 : 6); i < n; i++) { const x = ri(0, W - 1), y = ri(0, H - 1); if (g[y][x] === '.' || g[y][x] === 'h') g[y][x] = 'R'; }
    // arroyo
    if (t === 'pantano') { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (n2(x / 3, y / 3) > .6 && g[y][x] !== 'T') g[y][x] = '~'; }
    else if (R() < .72) { let sx = ri(6, W - 7); const sw = ri(1, 2); for (let y = 0; y < H; y++) { sx = Math.max(4, Math.min(W - 5, sx + ri(-1, 1))); for (let k = 0; k < sw; k++) set(sx + k, y, '~'); } }
    if (t === 'bosque' && R() < .6) { const px = ri(12, 22), py = ri(4, 13); for (let y = -2; y <= 2; y++) for (let x = -3; x <= 3; x++) if ((x / 3) ** 2 + (y / 2) ** 2 <= 1) set(px + x, py + y, '~'); }
    // camino
    const rw = t === 'bosque' ? 1 : 2, y0 = ri(5, H - 6), y1 = ri(4, H - 5), pts = [[0, y0], [ri(7, 11), Math.max(3, Math.min(H - 4, y0 + ri(-4, 4)))], [ri(17, 22), Math.max(3, Math.min(H - 4, y1 + ri(-4, 4)))], [W - 1, y1]], roadY = [];
    const catmull = x => { let i = 0; while (i < pts.length - 2 && x > pts[i + 1][0]) i++; const [xa, ya] = pts[i], [xb, yb] = pts[i + 1], u = (x - xa) / (xb - xa || 1), s = u * u * (3 - 2 * u); return ya + (yb - ya) * s; };
    let py = null; for (let x = 0; x < W; x++) { const y = Math.round(catmull(x) + Math.sin(x * .6) * .6); roadY.push(y); const a = py === null ? y : Math.min(py, y), b = py === null ? y : Math.max(py, y); for (let yb = a; yb <= b; yb++) for (let k = 0; k < rw; k++) { const yy = yb + k; if (!inb(x, yy)) continue; g[yy][x] = g[yy][x] === '~' ? 'b' : '='; } py = y; }
    for (let x = 0; x < W; x++) for (let dy = -1; dy <= rw; dy++) { const yy = roadY[x] + dy; if (inb(x, yy) && g[yy][x] === 'T' && dy < 0 && R() < .4) g[yy][x] = '.'; }
    info.roadY = roadY;
    // zona de aparición despejada
    for (let y = 0; y < H; y++) for (let x = 0; x < 4; x++) if ('TRh'.includes(g[y][x]) && Math.abs(y - y0) <= 3) g[y][x] = '.';
    if (town) {
      const cityF = t === 'ciudad', ry = Math.max(6, Math.min(H - 8, ri(7, 9))); // calle principal recta
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (g[y][x] !== '~' && g[y][x] !== 'b') g[y][x] = (R() < .06 ? 'f' : (y < 1 || y > H - 2 || x > W - 3) && n1(x / 2, y / 2) > .5 ? 'T' : '.');
      for (let x = 0; x < W; x++) for (let k = 0; k < 2; k++) { g[ry + k][x] = g[ry + k][x] === '~' ? 'b' : '='; }
      info.roadY = Array(W).fill(ry);
      const cx = Math.floor(W / 2), kinds = cityF ? CITY_KINDS : HOUSE_KINDS; let kindIdx = 0, hid = 0;
      for (let y = ry - 4; y <= ry + 5; y++) for (let x = cx - 4; x <= cx + 4; x++) if (inb(x, y) && g[y][x] !== '=' && g[y][x] !== 'b') g[y][x] = '.';
      for (let y = ry - 1; y <= ry + 2; y++) for (let x = cx - 3; x <= cx + 3; x++) set(x, y, '=');
      set(cx, ry - 2 + 1, 'w'); g[ry - 2 + 1][cx] = 'w'; set(cx - 3, ry + 3, 'm'); set(cx + 3, ry + 3, 'm'); set(cx + 3, ry - 2, 'm'); labels.push({ x: cx, y: ry - 1, text: 'Pozo', small: 1 });
      for (let y = ry - 1; y <= ry + 2; y++) for (let x = cx - 3; x <= cx + 3; x++) if (g[y][x] === '=') spots.push({ x, y, k: 'plaza' });
      const house = (bx, by, bw, bh, south) => {
        for (let y = by; y < by + bh; y++) for (let x = bx; x < bx + bw; x++) { g[y][x] = 'W'; vals[x + ',' + y] = (hid % 6) * 2 + (south ? 1 : 0); }
        const dx = bx + Math.floor(bw / 2), dy = south ? by : by + bh - 1; g[dy][dx] = 'D'; vals[dx + ',' + dy] = (hid % 6) * 2 + (south ? 1 : 0);
        const fy = south ? dy - 1 : dy + 1; if (inb(dx, fy)) { if (g[fy][dx] !== '=') g[fy][dx] = '='; spots.push({ x: dx, y: fy, k: 'door' }); }
        const kind = kinds[kindIdx % kinds.length]; kindIdx++; hid++; labels.push({ x: bx + (bw - 1) / 2, y: south ? by + bh - 1 : by, text: kind, house: 1 }); return kind;
      };
      for (const south of [false, true]) { let x = 2 + ri(0, 1); while (x < W - 5) { if (x + 5 > cx - 5 && x < cx + 5) { x = cx + 5; continue; } const bw = ri(4, cityF ? 7 : 6), bh = ri(3, 4); if (x + bw >= W - 1) break; const by = south ? ry + 4 : ry - 1 - bh; if (by >= 1 && by + bh < H - 1) { let free = true; for (let y = by - 1; y < by + bh + 1 && free; y++) for (let xx = x - 1; xx < x + bw + 1; xx++) if (!inb(xx, y) || g[y][xx] === '~' || g[y][xx] === '=' && y !== (south ? by - 1 : by + bh)) { free = false; break; } if (free) house(x, by, bw, bh, south); } x += bw + ri(1, 2); } }
      if (!cityF) for (let tries = 0, made = 0; tries < 30 && made < 2; tries++) { const fx = ri(2, W - 9), fy = R() < .5 ? ri(1, ry - 6) : ri(ry + 5, H - 5), fw = ri(5, 7), fh = ri(3, 4); let ok = fy >= 1 && fy + fh < H - 1 && fx + fw < W - 1; for (let y = fy - 1; ok && y <= fy + fh; y++) for (let x = fx - 1; x <= fx + fw; x++) if (!inb(x, y) || 'WD=~bwm:+'.includes(g[y][x])) { ok = false; break; }
        if (ok) { made++; for (let y = fy - 1; y <= fy + fh; y++) for (let x = fx - 1; x <= fx + fw; x++) g[y][x] = (y === fy - 1 || y === fy + fh || x === fx - 1 || x === fx + fw) ? '+' : ':'; setO(fx + Math.floor(fw / 2), fy + fh, 'g'); for (let x = fx; x < fx + fw; x += 2) spots.push({ x, y: fy + 1, k: 'field' }); } }
      if (R() < .6) { const wx = ri(2, W - 3), wy = ry - 1; if (g[wy][wx] === '=' && wx !== cx) { /* cartel */ } }
      set(1, ry + 1, 's'); labels.push({ x: 1, y: ry + 1, text: loc.name, sign: 1 });
    } else {
      // claros, fogatas y cartel
      const cl = (cx0, cy0, r) => { for (let y = -r; y <= r; y++) for (let x = -r - 1; x <= r + 1; x++) if ((x / (r + 1)) ** 2 + (y / r) ** 2 <= 1 && inb(cx0 + x, cy0 + y) && g[cy0 + y][cx0 + x] !== '~' && g[cy0 + y][cx0 + x] !== '=' && g[cy0 + y][cx0 + x] !== 'b') g[cy0 + y][cx0 + x] = R() < .12 ? 'f' : '.'; };
      const cx0 = ri(10, 22), cy0 = Math.max(3, Math.min(H - 4, roadY[cx0] + (R() < .5 ? -4 : 5)));
      cl(cx0, cy0, ri(2, 3)); if (t !== 'montaña' && R() < .6) { set(cx0, cy0, 'k'); for (const [dx, dy] of [[-2, 0], [2, 0], [0, 2], [0, -2], [-1, 1]]) if (inb(cx0 + dx, cy0 + dy) && g[cy0 + dy][cx0 + dx] === '.') spots.push({ x: cx0 + dx, y: cy0 + dy, k: 'camp' }); info.camp = { x: cx0, y: cy0 }; }
      set(4, roadY[4] - 1, 's'); labels.push({ x: 4, y: roadY[4] - 1, text: info.next || (world ? nearestTown(world, loc) : ''), sign: 1 });
      for (let i = 0; i < 30; i++) { const x = ri(5, W - 3), y = ri(1, H - 2); if (g[y][x] === '.') spots.push({ x, y, k: 'wild' }); }
      for (let x = 6; x < W - 2; x += 3) { const y = roadY[x] + 2 + ri(0, 1); if (inb(x, y) && g[y][x] === '.') spots.push({ x, y, k: 'road' }); }
    }
    info.town = town;
  }
  // zona de entrada despejada
  for (let y = 4; y < 9; y++) for (let x = 0; x < 3; x++) if (g[y][x] !== '=' && g[y][x] !== '~' && g[y][x] !== 'b') { g[y][x] = '.'; delete vals[x + ',' + y]; }
  return { w: W, h: H, rows: g.map(r => r.join('')), vals, labels, spots: spots.filter(s => g[s.y][s.x] !== undefined && !BLOCKS.has(g[s.y][s.x])), info };
}
function nearestTown(world, loc) { const t = world.locations.filter(l => ['aldea', 'ciudad'].includes(l.type) && l.id !== loc.id); if (!t.length) return 'Camino'; t.sort((a, b) => Math.hypot(a.x - loc.x, a.y - loc.y) - Math.hypot(b.x - loc.x, b.y - loc.y)); return '→ ' + t[0].name; }

/* ---------- hora y clima ---------- */
export const TIMES = ['amanecer', 'mañana', 'mediodía', 'tarde', 'atardecer', 'noche'];
export const WEATHER = ['despejado', 'despejado', 'soleado', 'nublado', 'nublado', 'llovizna', 'lluvia', 'niebla', 'viento'];
export function rollAtmosphere(R = Math.random) { return { time: TIMES[Math.floor(R() * 4.6)], weather: WEATHER[Math.floor(R() * WEATHER.length)] }; }

/* ---------- descripción del paisaje ---------- */
const DIRS = (cx, cy, w, h) => { const dx = cx / w - .5, dy = cy / h - .5; const ns = dy < -.18 ? 'norte' : dy > .18 ? 'sur' : '', ew = dx < -.18 ? 'oeste' : dx > .18 ? 'este' : ''; return (ns + (ns && ew ? '' : '') + ew) || 'centro'; };
export function sceneText(map, loc, atm, world) {
  const rows = map.rows, cnt = {}, cen = {}; rows.forEach((r, y) => [...r].forEach((ch, x) => { cnt[ch] = (cnt[ch] || 0) + 1; (cen[ch] ||= [0, 0, 0]); cen[ch][0] += x; cen[ch][1] += y; cen[ch][2]++; }));
  const dir = ch => cen[ch] ? DIRS(cen[ch][0] / cen[ch][2], cen[ch][1] / cen[ch][2], map.w, map.h) : '';
  const tm = { amanecer: 'Amanece y la luz dorada se filtra entre la bruma', 'mañana': 'Es media mañana', 'mediodía': 'El sol está en lo alto', tarde: 'La tarde avanza tranquila', atardecer: 'El sol se hunde y todo se tiñe de naranja', noche: 'Cae la noche; una luna pálida ilumina el lugar' }[atm.time];
  const wx = { despejado: 'el cielo está despejado', soleado: 'brilla un sol cálido', nublado: 'las nubes cubren el cielo', llovizna: 'cae una llovizna fina', lluvia: 'llueve y el suelo está embarrado', niebla: 'una niebla baja lo difumina todo', viento: 'sopla un viento que agita las ramas' }[atm.weather];
  const parts = [];
  if (map.info.indoor) return `${tm}, pero aquí dentro no se nota. Los pasillos huelen a humedad y piedra vieja.`;
  const tr = cnt.T || 0; parts.push(tr > 150 ? 'Los árboles se cierran densos a vuestro alrededor' : tr > 60 ? 'Bosquecillos y claros se alternan' : tr > 20 ? 'Algunos árboles salpican la hierba' : 'El terreno es abierto, con apenas algún árbol');
  if ((cnt.h || 0) > 18) parts.push(`suaves colinas se elevan hacia el ${dir('h')}`);
  if (cnt['~']) parts.push(cnt['~'] > 40 && map.info.type !== 'pantano' ? `un lago o estanque brilla al ${dir('~')}` : map.info.type === 'pantano' ? 'el agua estancada y el fango lo cubren casi todo' : `un arroyo serpentea por el ${dir('~')}`);
  if (cnt.b) parts.push('un puentecillo de madera salva el agua');
  if (cnt['=']) parts.push(map.info.town ? 'una calle de tierra atraviesa el lugar de oeste a este' : 'un camino de tierra pisada va de oeste a este');
  if (map.info.camp) parts.push(`una fogata humea al ${DIRS(map.info.camp.x, map.info.camp.y, map.w, map.h)}`);
  if (cnt.R > 8) parts.push('peñascos grises asoman entre la hierba');
  let t = `${tm}; ${wx}. ${parts[0]}${parts.length > 1 ? ', ' + parts.slice(1, -1).join(', ') + (parts.length > 2 ? ' y ' : ' y ') + parts[parts.length - 1] : ''}.`;
  if (map.info.town) { const houses = new Set(map.labels.filter(l => l.house).map(l => l.text)); t += ` Hay ${map.labels.filter(l => l.house).length} edificios: ${[...houses].filter(h => h !== 'Casa').join(', ') || 'casas de piedra y madera'} y casas de vecinos. Un pozo marca la plaza.`; if (cnt[':']) t += ' Campos de cultivo rodean el pueblo.'; }
  else if (world) { const tw = world.locations.filter(l => ['aldea', 'ciudad'].includes(l.type) && l.id !== loc.id).sort((a, b) => Math.hypot(a.x - loc.x, a.y - loc.y) - Math.hypot(b.x - loc.x, b.y - loc.y))[0]; if (tw) { const ang = Math.atan2(tw.y - loc.y, tw.x - loc.x), d = ['este', 'sureste', 'sur', 'suroeste', 'oeste', 'noroeste', 'norte', 'noreste'][Math.round(((ang + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8]; t += ` Un cartel de madera indica el camino hacia ${tw.name}, al ${d}.`; } }
  return t;
}
