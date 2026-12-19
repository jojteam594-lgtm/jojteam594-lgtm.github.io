// Dibujo del terreno al aire libre (pixel art procedural): colinas, caminos, campos, casas, vallas, fogatas…
const hh = (x, y, s = 0) => { let h = (x * 374761393 + y * 668265263 + s * 2246822519) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const ROOFS = [[160, 66, 52], [116, 88, 62], [92, 96, 118], [166, 126, 62], [72, 106, 74], [124, 72, 116]];
const rgb = c => `rgb(${c[0]},${c[1]},${c[2]})`, sh = (c, k) => c.map(v => Math.max(0, Math.min(255, v + k)));
const isH = ch => ch === 'W' || ch === 'D';

export function drawExtra(g, ch, X, Y, cs, x, y, m, ctx) {
  const u = cs / 8, R = (a, b, w, h, c) => { g.fillStyle = typeof c === 'string' ? c : rgb(c); g.fillRect(Math.round(X + a * u), Math.round(Y + b * u), Math.max(1, Math.round(w * u)), Math.max(1, Math.round(h * u))); };
  const at = (dx, dy) => (m.rows[y + dy] || '')[x + dx] || '#', n = hh(x, y, 5);
  if (ch === 'f') { const cols = [[250, 236, 110], [240, 130, 170], [250, 250, 250], [170, 150, 245]]; for (let i = 0; i < 3; i++) { const a = hh(x, y, i + 30) * 6 + .5, b = hh(x, y, i + 40) * 6 + .5, c = cols[Math.floor(hh(x, y, i + 50) * 4)]; R(a, b + 1, .6, 1, [50, 110, 50]); R(a - .3, b, 1.2, 1.2, c); } return true; }
  if (ch === 'h') { g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(X + cs * .56, Y + cs * .62, cs * .58, cs * .42, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,200,.16)'; g.beginPath(); g.ellipse(X + cs * .46, Y + cs * .5, cs * .54, cs * .4, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,220,.12)'; g.beginPath(); g.ellipse(X + cs * .38, Y + cs * .38, cs * .22, cs * .14, 0, 0, 7); g.fill(); return true; }
  if (ch === 'R') { const c = [120 + n * 20, 120 + n * 20, 128 + n * 20]; g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(X + cs * .52, Y + cs * .84, cs * .4, cs * .1, 0, 0, 7); g.fill(); g.fillStyle = rgb(sh(c, -30)); g.beginPath(); g.moveTo(X + cs * .1, Y + cs * .82); g.lineTo(X + cs * .2, Y + cs * .36); g.lineTo(X + cs * .5, Y + cs * .18); g.lineTo(X + cs * .84, Y + cs * .4); g.lineTo(X + cs * .92, Y + cs * .82); g.closePath(); g.fill(); g.fillStyle = rgb(c); g.beginPath(); g.moveTo(X + cs * .2, Y + cs * .36); g.lineTo(X + cs * .5, Y + cs * .18); g.lineTo(X + cs * .62, Y + cs * .5); g.lineTo(X + cs * .3, Y + cs * .62); g.closePath(); g.fill(); g.fillStyle = rgb(sh(c, 36)); g.beginPath(); g.moveTo(X + cs * .5, Y + cs * .18); g.lineTo(X + cs * .62, Y + cs * .24); g.lineTo(X + cs * .4, Y + cs * .4); g.closePath(); g.fill(); return true; }
  if (ch === '=') {
    R(0, 0, 8, 8, [152 + n * 12, 122 + n * 10, 86 + n * 8]); for (let i = 0; i < 6; i++) R(hh(x, y, i + 60) * 7, hh(x, y, i + 70) * 7, 1, 1, sh([152, 122, 86], (hh(x, y, i + 80) - .5) * 50));
    const side = (dx, dy) => { const k = at(dx, dy); return !(k === '=' || k === 'b' || k === 'D' || k === 'w' || k === 'm' || k === 's'); };
    if (side(0, -1)) R(0, 0, 8, 1.2, [96, 112, 62]); if (side(0, 1)) R(0, 6.8, 8, 1.2, [110, 82, 56]); if (side(-1, 0)) R(0, 0, 1.2, 8, [100, 112, 64]); if (side(1, 0)) R(6.8, 0, 1.2, 8, [100, 112, 64]);
    return true;
  }
  if (ch === 'b') { R(0, 0, 8, 8, [40 + n * 10, 90 + n * 14, 130 + n * 18]); const hz = at(-1, 0) === '=' || at(1, 0) === '=' || at(-1, 0) === 'b' || at(1, 0) === 'b'; for (let i = 0; i < 4; i++) hz ? R(i * 2 + .2, 0, 1.6, 8, i % 2 ? [150, 108, 62] : [132, 94, 54]) : R(0, i * 2 + .2, 8, 1.6, i % 2 ? [150, 108, 62] : [132, 94, 54]); hz ? (R(0, 0, 8, .8, [86, 58, 32]), R(0, 7.2, 8, .8, [86, 58, 32])) : (R(0, 0, .8, 8, [86, 58, 32]), R(7.2, 0, .8, 8, [86, 58, 32])); return true; }
  if (ch === ':') { R(0, 0, 8, 8, [112, 80, 52]); const crop = [[96, 160, 70], [200, 180, 70], [150, 200, 90]][Math.floor(hh(Math.floor(x / 3), Math.floor(y / 3), 9) * 3)]; for (let r = 0; r < 4; r++) { R(0, r * 2 + 1.4, 8, .6, [84, 58, 38]); for (let k = 0; k < 4; k++) R(k * 2 + .6, r * 2 + .5, 1, 1.2, crop); } return true; }
  if (ch === 'w') { g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(X + cs * .5, Y + cs * .82, cs * .42, cs * .12, 0, 0, 7); g.fill(); g.fillStyle = 'rgb(130,128,136)'; g.beginPath(); g.ellipse(X + cs * .5, Y + cs * .62, cs * .38, cs * .26, 0, 0, 7); g.fill(); g.fillStyle = 'rgb(40,80,120)'; g.beginPath(); g.ellipse(X + cs * .5, Y + cs * .6, cs * .27, cs * .17, 0, 0, 7); g.fill(); R(1.2, 1.6, .9, 3.6, [104, 70, 40]); R(5.9, 1.6, .9, 3.6, [104, 70, 40]); R(1, 1, 6, 1.2, [150, 66, 52]); R(1.6, .6, 4.8, .8, [180, 90, 70]); return true; }
  if (ch === '+') { const L = at(-1, 0) === '+' || at(-1, 0) === 'g', Rr = at(1, 0) === '+' || at(1, 0) === 'g', U = at(0, -1) === '+', D = at(0, 1) === '+'; R(3, 1.6, 2, 5, [112, 80, 48]); R(3, 1.6, 1, 5, [138, 100, 62]); if (L || Rr || (!U && !D)) { R(L ? 0 : 3, 3, (L ? 4 : 0) + (Rr ? 4 : 0) + (L || Rr ? 0 : 2), .9, [126, 90, 54]); R(L ? 0 : 3, 5, (L ? 4 : 0) + (Rr ? 4 : 0) + (L || Rr ? 0 : 2), .9, [126, 90, 54]); } if (U || D) { R(3.6, U ? 0 : 3, .9, (U ? 4 : 0) + (D ? 4 : 0), [126, 90, 54]); R(3.6, U ? 0 : 3, .9, 8, [126, 90, 54]); } return true; }
  if (ch === 'm') { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(X + cs * .08, Y + cs * .84, cs * .84, cs * .08); R(.8, 4.2, 6.4, 2.6, [120, 84, 50]); R(.8, 4.2, 6.4, .8, [150, 108, 64]); for (let i = 0; i < 3; i++) R(1.4 + i * 2, 3.4, 1, 1.2, [[220, 60, 50], [240, 190, 60], [120, 190, 80]][i]); for (let i = 0; i < 6; i++) R(.6 + i * 1.1, 1, 1.1, 2.4, i % 2 ? [240, 236, 226] : [200, 50, 46]); R(.6, 3.2, 6.8, .5, [90, 40, 36]); R(.6, .6, .8, 6.2, [96, 66, 40]); R(6.6, .6, .8, 6.2, [96, 66, 40]); return true; }
  if (ch === 'k') { const t = ctx.t || 0; g.fillStyle = 'rgba(255,170,60,.18)'; g.beginPath(); g.arc(X + cs * .5, Y + cs * .6, cs * 1.1, 0, 7); g.fill(); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; R(3.4 + Math.cos(a) * 2.6, 5 + Math.sin(a) * 1.5, 1.3, 1, [110, 108, 114]); } R(2.2, 5, 3.6, 1, [92, 60, 34]); R(2.6, 4.4, 3, .9, [120, 80, 44]); g.fillStyle = 'rgb(240,120,30)'; g.beginPath(); g.moveTo(X + cs * .3, Y + cs * .64); g.lineTo(X + cs * .5, Y + cs * .1); g.lineTo(X + cs * .72, Y + cs * .64); g.closePath(); g.fill(); g.fillStyle = 'rgb(255,214,70)'; g.beginPath(); g.moveTo(X + cs * .4, Y + cs * .64); g.lineTo(X + cs * .5, Y + cs * .32); g.lineTo(X + cs * .62, Y + cs * .64); g.closePath(); g.fill(); return true; }
  if (ch === 's') { R(3.4, 1.6, 1.2, 6, [104, 72, 42]); R(.6, 1, 6.8, 2.6, [150, 110, 64]); R(.6, 1, 6.8, .6, [184, 140, 84]); R(1.4, 2, 2.2, .6, [70, 44, 26]); R(4.2, 2, 2.2, .6, [70, 44, 26]); return true; }
  if (isH(ch)) {
    const v = m.vals[x + ',' + y] || 0, south = v & 1, roof = ROOFS[(v >> 1) % 6], wallRow = south ? !isH(at(0, -1)) : !isH(at(0, 1));
    if (wallRow) {
      R(0, 0, 8, 8, [214, 198, 164]); R(0, south ? 0 : 7, 8, 1, [150, 130, 100]); for (let i = 0; i < 4; i++) R(i * 2 + .4, 1.4, .5, 5.4, [188, 170, 138]);
      if (ch === 'D') { R(1.6, 1.4, 4.8, 6.6, [92, 62, 38]); R(2, 1.8, 4, 6.2, [126, 86, 52]); R(2, 1.8, 4, .8, [150, 104, 64]); R(4, 1.8, .4, 6.2, [92, 62, 38]); R(5.2, 4.6, .8, .8, [240, 200, 80]); R(1.2, 7.4, 5.6, .6, [140, 128, 118]); }
      else if (hh(x, y, 3) > .35) { R(2.4, 2.4, 3.2, 3.2, [60, 56, 70]); R(2.6, 2.6, 2.8, 2.8, [150, 190, 220]); R(3.8, 2.6, .4, 2.8, [60, 56, 70]); R(2.6, 3.8, 2.8, .4, [60, 56, 70]); R(2.2, 5.6, 3.6, .6, [120, 84, 52]); }
      R(0, south ? 7.4 : 0, 8, .6, sh(roof, -28)); R(0, south ? 0 : 7.4, 8, .6, [92, 78, 58]);
      if (!isH(at(-1, 0))) R(0, 0, .6, 8, [150, 130, 100]); if (!isH(at(1, 0))) R(7.4, 0, .6, 8, [150, 130, 100]);
    } else {
      R(0, 0, 8, 8, roof); for (let r = 0; r < 4; r++) { R(0, r * 2 + 1.5, 8, .5, sh(roof, -34)); for (let k = 0; k < 4; k++) R(((k * 2 + r) % 4) * 2 + (r % 2) + .2, r * 2 + .2, .5, 1.5, sh(roof, -22)); }
      R(0, 0, 8, .8, sh(roof, 28)); if (!isH(at(0, south ? 1 : -1))) { /* alero */ } if (!isH(at(-1, 0))) R(0, 0, .8, 8, sh(roof, -46)); if (!isH(at(1, 0))) R(7.2, 0, .8, 8, sh(roof, -46));
      if (!isH(at(0, -1))) R(0, 0, 8, .8, sh(roof, 40)); if (hh(x, y, 11) > .8) { R(5.4, 1, 1.6, 3, [150, 146, 150]); R(5.2, .6, 2, .8, [100, 96, 102]); }
    }
    return true;
  }
  return false;
}

export function drawLabels(g, m, cs) {
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  for (const l of m.labels || []) { if (l.small || l.text === 'Casa' || !l.text) continue; const px = (l.x + .5) * cs, py = (l.y + (l.house ? .5 : -.35)) * cs, fs = Math.max(9, cs * (l.sign ? .3 : .34)); g.font = `bold ${fs}px Georgia`; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.8)'; g.strokeText(l.text, px, py); g.fillStyle = l.sign ? '#ffe9a8' : '#fff'; g.fillText(l.text, px, py); }
}

export function drawAtmosphere(g, W, H, atm, outdoor, cs) {
  if (!outdoor || !atm) return;
  const tint = { amanecer: [255, 170, 120, .14], 'mediodía': [255, 255, 230, .05], tarde: [255, 200, 120, .08], atardecer: [255, 110, 50, .2], noche: [20, 30, 90, .45] }[atm.time]; if (tint) { g.fillStyle = `rgba(${tint[0]},${tint[1]},${tint[2]},${tint[3]})`; g.fillRect(0, 0, W, H); }
  const w = atm.weather;
  if (w === 'nublado') { g.fillStyle = 'rgba(80,90,110,.12)'; g.fillRect(0, 0, W, H); }
  if (w === 'niebla') { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(220,225,230,.3)'); gr.addColorStop(1, 'rgba(220,225,230,.14)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
  if (w === 'lluvia' || w === 'llovizna') { g.fillStyle = 'rgba(60,70,90,.14)'; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(190,210,240,.45)'; g.lineWidth = Math.max(1, cs * .04); g.beginPath(); const n = w === 'lluvia' ? 170 : 70; for (let i = 0; i < n; i++) { const x = hh(i, 1, 90) * W, y = hh(i, 2, 90) * H; g.moveTo(x, y); g.lineTo(x - cs * .12, y + cs * .38); } g.stroke(); }
}
