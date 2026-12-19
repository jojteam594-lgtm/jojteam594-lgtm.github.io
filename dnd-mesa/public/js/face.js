// Rostro anime: base, orejas, ojos (iris con degradado, pestañas, brillos), cejas, nariz, boca y marcas.
import { Mask, rows, ell, cap, mix, lighten, darken, ramp, hash, clamp, hexRGB } from './gfx.js';

const EYES = {
  normal: { w: 1, h: 1, tilt: 0, lid: 0, ir: .62 }, big: { w: 1.12, h: 1.3, tilt: 0, lid: 0, ir: .74 }, round: { w: 1, h: 1.38, tilt: 0, lid: 0, ir: .78 },
  almond: { w: 1.16, h: .9, tilt: .55, lid: .08, ir: .58 }, narrow: { w: 1.1, h: .64, tilt: .25, lid: .18, ir: .56 }, up: { w: 1.1, h: .96, tilt: 1.15, lid: .04, ir: .6 },
  down: { w: 1.1, h: 1.06, tilt: -1.0, lid: .08, ir: .64 }, sleepy: { w: 1.05, h: .82, tilt: -.3, lid: .42, ir: .6 }, starry: { w: 1.12, h: 1.38, tilt: .2, lid: 0, ir: .78, star: 1 },
  droopy: { w: 1.1, h: 1.0, tilt: -1.6, lid: .2, ir: .62 }, wide: { w: 1.25, h: 1.15, tilt: 0, lid: 0, ir: .6 }, sharp: { w: 1.15, h: .75, tilt: .9, lid: .2, ir: .55 }, doe: { w: 1.05, h: 1.45, tilt: -.2, lid: 0, ir: .82 },
  hooded: { w: 1.1, h: .85, tilt: -.2, lid: .5, ir: .6 }, sharpcat: { w: 1.2, h: .9, tilt: 1.8, lid: .1, ir: .58 }, oval: { w: .95, h: 1.2, tilt: 0, lid: .05, ir: .7 }, glare: { w: 1.1, h: .8, tilt: .7, lid: .32, ir: .6 },
  gentle: { w: 1.05, h: 1.1, tilt: -.5, lid: .05, ir: .72 }, tired: { w: 1.0, h: .78, tilt: -.7, lid: .38, ir: .58 }, wink: { w: 1, h: 1, tilt: 0, lid: 0, ir: .68, wink: 1 }, dreamy: { w: 1.1, h: 1.25, tilt: -.3, lid: .22, ir: .8, star: 1 },
  small: { w: .8, h: .78, tilt: 0, lid: 0, ir: .6 }, happy: { w: 1, h: 1, tilt: 0, lid: 0, ir: .6, closed: 1 } };
const BROWS = { straight: { i: 0, o: 0, th: 1.3, ar: 0 }, arched: { i: .3, o: 1.2, th: 1.2, ar: 1.6 }, angled: { i: 1.8, o: -.8, th: 1.7, ar: 0 }, thick: { i: 0, o: 0, th: 2.4, ar: .4 }, thin: { i: 0, o: .4, th: 1, ar: .6 }, soft: { i: -.6, o: 1.4, th: 1.2, ar: .6 }, short: { i: 0, o: 0, th: 1.6, ar: .4, len: .65 }, bushy: { i: .6, o: 0, th: 3, ar: .5 } };
const EXPR = { neutral: { i: 0, o: 0, l: 0 }, happy: { i: -.4, o: -.4, l: .8 }, serious: { i: 1.2, o: .2, l: 0 }, angry: { i: 2.2, o: -1.2, l: 0 }, sad: { i: -2, o: 1, l: 0 }, shy: { i: -1.2, o: .6, l: .3, blush: 1 }, smug: { i: .8, o: -.4, l: 0, asym: 1 }, surprised: { i: -.4, o: -.4, l: 2.2 } };
export const FACE_KEYS = { EYES: Object.keys(EYES), BROWS: Object.keys(BROWS), EXPR: Object.keys(EXPR) };

export function drawEars(G, pass) {
  const { B, cx, top, hh, rx, L, skin } = G, ey = top + hh * .56, type = G.earType; if (type === 'none' || type === 'beast') return;
  for (const s of [-1, 1]) {
    const ex = cx + s * (rx * .96);
    if (pass === 1) { ell(B, ex + s * 1.6, ey, 2.4, type === 'small' ? 2.4 : 3.6, skin); B.set(ex + s * 1.5, ey, skin[2]); B.set(ex + s * 1.5, ey + 1, skin[2]); continue; }
    if (type === 'pointed') { cap(B, ex + s * 1, ey + 1.5, ex + s * 6.5, ey - 4.5, 2.5, .7, skin); B.set(ex + s * 3, ey - 1, skin[2]); }
    else if (type === 'long') { cap(B, ex + s * 1, ey + 1.5, ex + s * 10, ey - 3, 2.6, .7, skin); B.set(ex + s * 4, ey - .5, skin[2]); B.set(ex + s * 5, ey - 1, skin[2]); }
    else if (type === 'fin') { cap(B, ex + s * 1, ey + 3, ex + s * 7, ey - 2, 2.2, .8, skin); B.set(ex + s * 4, ey, skin[3]); }
  }
}
export function drawFaceBase(G) {
  const { B, cx, top, hh, fw, skin, chin } = G;
  rows(B, top, chin, cx, fw, skin, { fn: (x, y, t, rp) => { const nx = (x + .5 - cx) / Math.max(1, fw(y)); let k = 1; if (nx > .72) k = 2; if (y > chin - hh * .07) k = 2; return rp[k]; } });
}

function eye(G, side) {
  const { B, L, cx, rx, eyeY } = G, st0 = EYES[L.eyes] || EYES.normal, st = { ...st0, tilt: st0.tilt + (L.eyeTilt - 2) * .45 }, ew = G.ew, eh = G.eh, ex = cx + side * G.eyeDX, ey = eyeY;
  const lashC = mix(hexRGB(G.hairC), [14, 8, 24], .72), lashLen = { none: 0, light: 1, normal: 2, long: 3 }[L.lash || 'normal'] ?? 2, th = (L.lash === 'long' ? 1.8 : 1.4) / (eh / 2);
  const ic = hexRGB(side < 0 && L.eyeColor2 ? L.eyeColor2 : L.eyeColor), shadow = L.eyeshadow ? hexRGB(L.eyeshadow) : null;
  const tiltY = u => -st.tilt * .5 * u, inner = new Set();
  const xs = [Math.floor(ex - ew / 2 - 3), Math.ceil(ex + ew / 2 + 3)], ys = [Math.floor(ey - eh / 2 - 4), Math.ceil(ey + eh / 2 + 3)];
  if (st.closed || (st.wink && side > 0)) { // ojos felices ^ ^
    for (let i = -Math.round(ew / 2); i <= Math.round(ew / 2); i++) { const u = i / (ew / 2), y = ey + 1 - Math.round((1 - u * u) * (eh * .38)); B.set(ex + i * 1, y, lashC); B.set(ex + i, y + 1, lashC); }
    for (let k = 1; k <= lashLen; k++) B.set(ex + side * (ew / 2 + k), ey + 1 - k * .5, lashC); return;
  }
  const icx = ex, icy = ey + eh * .06, irx = Math.max(2, ew * st.ir / 2), iry = irx * 1.3;
  for (let py = ys[0]; py <= ys[1]; py++) for (let px = xs[0]; px <= xs[1]; px++) {
    const u = ((px + .5 - ex) * side) / (ew / 2), v = (py + .5 - ey) / (eh / 2), au = Math.abs(u);
    if (au <= 1.0) {
      const s = Math.sqrt(1 - u * u), vt = -Math.pow(s, .8) * (1 - st.lid) + tiltY(u), vb = Math.pow(s, .9) * .82 + tiltY(u) * .85;
      if (v >= vt - .06 && v <= vb) {
        if (v < vt + th) { B.set(px, py, lashC); continue; }
        // esclerótica
        let c = v < vt + th + .42 ? [206, 200, 224] : [248, 244, 250]; if (u < -.78) c = mix(c, [240, 170, 176], .55);
        const dx = (px + .5 - icx) / irx, dy = (py + .5 - icy) / iry, r = Math.sqrt(dx * dx + dy * dy);
        if (r <= 1) {
          const tt = clamp((py + .5 - (icy - iry)) / (2 * iry), 0, 1);
          c = tt < .5 ? mix(mix(ic, [10, 6, 24], .6), ic, tt / .5) : mix(ic, mix(ic, [255, 255, 235], .55), (tt - .5) / .5);
          if (r > .8) c = mix(c, [10, 6, 24], .5);
          const pr = Math.sqrt(dx * dx + (dy + .12) * (dy + .12)), pup = L.pupil || 'round';
          if (pup === 'slit' ? Math.abs(px + .5 - icx) < .8 : pup === 'hidden' ? false : pr < .4) c = [16, 10, 28];
          if (st.star && r < .6 && hash(px, py, 2) > .72) c = [255, 255, 255];
        } else if (v > vb - .24 && v <= vb) c = mix(c, lashC, .42);
        B.set(px, py, c); inner.add(px + ',' + py);
        continue;
      }
    }
    // sombreado de párpado / pliegue
    if (shadow && au <= 1.15 && au > .1 && v < tiltY(u) - Math.pow(Math.max(0, 1 - u * u), .4) * .55 && v > tiltY(u) - 1.55) B.blend(px, py, shadow, .5);
  }
  // brillos
  const hx = Math.round(icx - irx * .42 - .5), hy = Math.round(icy - iry * .52);
  for (const [a, b] of eh >= 7 ? [[0, 0], [1, 0], [0, 1], [1, 1]] : [[0, 0], [0, 1]]) if (inner.has((hx + a) + ',' + (hy + b))) B.set(hx + a, hy + b, [255, 255, 255]);
  const h2x = Math.round(icx + irx * .5), h2y = Math.round(icy + iry * .55); if (inner.has(h2x + ',' + h2y)) B.set(h2x, h2y, [224, 238, 255]);
  if (st.star) { const sx = Math.round(icx + irx * .3), sy = Math.round(icy - iry * .1); if (inner.has(sx + ',' + sy)) B.set(sx, sy, [255, 255, 255]); }
  // pestaña exterior (ala) e interior
  const ox = ex + side * (ew / 2), oy = ey + tiltY(1) * (eh / 2) - .3;
  for (let k = 1; k <= lashLen; k++) B.set(ox + side * (k - .3 + .5), oy - k * .55 - (st.tilt > 0 ? .3 : 0), lashC);
  if (L.lash === 'long') { B.set(ox + side * .5, oy + 1, lashC); }
  B.set(ex - side * (ew / 2), ey + tiltY(-1) * (eh / 2), mix(lashC, G.skin[2], .4));
  if (L.crease) { for (let i = -Math.floor(ew / 2) + 1; i <= Math.floor(ew / 2); i++) { const u = (i * 1) / (ew / 2), yy = ey - (eh / 2) * (Math.pow(Math.max(0, 1 - u * u), .5)) - 2.6 + tiltY(u * side) * (eh / 2); B.blend(ex + side * i, yy, G.skin[3], .55); } }
}

function brows(G) {
  const { B, L, eyeY, cx, rx } = G, base = BROWS[L.brows]; if (!base) return;
  const ex = EXPR[L.expr] || EXPR.neutral, ew = G.ew, eh = G.eh;
  const col = mix(hexRGB(G.browC), [20, 12, 24], .12);
  for (const side of [-1, 1]) {
    const x0 = cx + side * G.eyeDX, asym = ex.asym && side > 0 ? -1.6 : 0;
    const len = ew * (base.len || 1) * .78, xi = x0 - side * len * .5, xo = x0 + side * len * .62, yBase = eyeY - eh * .5 - 3.2 - ex.l + asym;
    const N = Math.max(4, Math.round(Math.abs(xo - xi) * 1.2));
    for (let n = 0; n <= N; n++) {
      const t = n / N, x = xi + (xo - xi) * t, y = yBase + (base.i + ex.i) * (1 - t) * .8 + (base.o + ex.o) * t * .8 - base.ar * Math.sin(t * Math.PI) * .9, th = base.th * (1 - t * (L.brows === 'thin' || L.brows === 'arched' ? .5 : .25));
      const yy = Math.round(y); B.set(Math.round(x), yy, col); if (th > 1.6) B.set(Math.round(x), yy + 1, col); if (th > 2.4) B.set(Math.round(x), yy - 1, col);
    }
  }
}

function nose(G) {
  const { B, L, cx, noseY, skin } = G, t = L.nose;
  if (t === 'small') { B.set(cx, noseY, skin[2]); B.set(cx + 1, noseY, skin[3]); }
  else if (t === 'long') { B.set(cx + 1, noseY - 3, skin[2]); B.set(cx + 1, noseY - 2, skin[2]); B.set(cx, noseY - 1, skin[2]); B.set(cx, noseY, skin[3]); B.set(cx + 1, noseY, skin[3]); B.set(cx - 1, noseY, skin[2]); }
  else if (t === 'wide') { for (let i = -2; i <= 2; i++) B.set(cx + i, noseY, i === 0 ? skin[2] : skin[3]); B.set(cx - 2, noseY - 1, skin[2]); B.set(cx + 2, noseY - 1, skin[2]); }
  else if (t === 'button') { B.set(cx, noseY - 1, lighten(skin[1], .3)); B.set(cx, noseY, skin[2]); B.set(cx + 1, noseY, skin[3]); }
  else if (t === 'hooked') { B.set(cx + 1, noseY - 3, skin[2]); B.set(cx + 1, noseY - 2, skin[2]); B.set(cx + 1, noseY - 1, skin[3]); B.set(cx, noseY, skin[3]); B.set(cx - 1, noseY, skin[2]); }
  else if (t === 'flat') { B.set(cx - 1, noseY, skin[3]); B.set(cx + 1, noseY, skin[3]); }
}

function mouth(G) {
  const { B, L, cx, mouthY: y, skin, race } = G, lip = L.lips ? hexRGB(L.lips) : mix(skin[2], [190, 70, 84], .6), line = mix(lip, [64, 20, 44], .55), dark = [92, 28, 44], tongue = [226, 110, 128], T = [250, 246, 250];
  const m = L.mouth, S = (dx, dy, c) => B.set(cx + dx, y + dy, c);
  if (m === 'neutral') { for (let i = -2; i <= 1; i++) S(i, 0, line); S(-1, 1, mix(skin[1], lip, .45)); }
  else if (m === 'smile') { S(-3, -1, line); S(-2, 0, line); S(-1, 1, line); S(0, 1, line); S(1, 0, line); S(2, -1, line); S(-1, 2, mix(skin[1], lip, .4)); }
  else if (m === 'smirk') { S(-2, 1, line); S(-1, 1, line); S(0, 0, line); S(1, 0, line); S(2, -1, line); S(3, -2, line); }
  else if (m === 'frown') { S(-2, 1, line); S(-1, 0, line); S(0, 0, line); S(1, 0, line); S(2, 1, line); }
  else if (m === 'open') { for (let i = -2; i <= 2; i++) { S(i, 0, T); S(i, 1, dark); S(i, 2, i > -2 && i < 2 ? tongue : dark); } S(-3, -1, line); S(3, -1, line); for (let i = -2; i <= 2; i++) S(i, -1, line); S(-2, 3, line); S(2, 3, line); S(0, 3, line); S(-1, 3, line); S(1, 3, line); }
  else if (m === 'full') { for (let i = -2; i <= 2; i++) { S(i, 0, mix(lip, [40, 14, 30], .35)); S(i, 1, lip); } S(-1, 1, lighten(lip, .35)); for (let i = -1; i <= 1; i++) S(i, 2, mix(lip, [50, 14, 34], .25)); }
  else if (m === 'cat') { S(-3, 0, line); S(-2, 1, line); S(-1, 0, line); S(0, 0, line); S(1, 0, line); S(2, 1, line); S(3, 0, line); }
  else if (m === 'fang') { S(-3, -1, line); S(-2, 0, line); S(-1, 1, line); S(0, 1, line); S(1, 0, line); S(2, -1, line); S(-1, 0, T); S(-2, 1, T); }
  else if (m === 'grin') { for (let i = -3; i <= 3; i++) { S(i, 0, T); S(i, -1, line); S(i, 1, i % 2 ? mix(T, [180, 170, 190], .6) : T); } S(-4, -2, line); S(4, -2, line); for (let i = -3; i <= 3; i++) S(i, 2, line); }
  else if (m === 'pout') { S(-1, 0, lip); S(0, 0, lip); S(-1, 1, lip); S(0, 1, lip); S(-1, 2, line); S(0, 2, line); S(-2, 1, line); S(1, 1, line); }
  else if (m === 'shy') { S(-3, 0, line); S(-2, 1, line); S(-1, 0, line); S(0, 1, line); S(1, 0, line); S(2, 1, line); }
  else if (m === 'tongue') { for (let i = -2; i <= 2; i++) S(i, 0, line); S(-1, 1, tongue); S(0, 1, tongue); S(-1, 2, tongue); S(0, 2, mix(tongue, [90, 20, 40], .3)); S(3, -1, line); S(-3, -1, line); }
  else if (m === 'o') { S(-1, 0, line); S(0, 0, line); S(-1, 1, dark); S(0, 1, dark); S(-1, 2, line); S(0, 2, line); S(-2, 1, line); S(1, 1, line); }
  else if (m === 'wide') { for (let i = -4; i <= 3; i++) S(i, 0, line); S(-5, -1, line); S(4, -1, line); S(-1, 1, mix(skin[1], lip, .4)); S(0, 1, mix(skin[1], lip, .4)); }
  else if (m === 'halfL') { S(-3, -1, line); S(-2, 0, line); S(-1, 1, line); S(0, 1, line); S(1, 1, line); S(2, 1, line); }
  else if (m === 'smirkL') { S(2, 1, line); S(1, 1, line); S(0, 0, line); S(-1, 0, line); S(-2, -1, line); S(-3, -2, line); }
  else if (m === 'gritted') { for (let i = -3; i <= 3; i++) { S(i, 0, line); S(i, 1, T); S(i, 2, line); } for (let i = -3; i <= 3; i += 2) S(i, 1, mix(T, [170, 160, 180], .6)); S(-4, 1, line); S(4, 1, line); }
  else if (m === 'pursed') { S(-1, 0, lip); S(0, 0, lip); S(1, 0, lip); S(-2, 0, line); S(2, 0, line); S(-1, 1, line); S(0, 1, line); S(1, -1, line); }
  else if (m === 'laugh') { for (let i = -3; i <= 3; i++) { S(i, 0, T); S(i, 1, dark); } for (let i = -2; i <= 2; i++) S(i, 2, i === 0 ? tongue : dark); for (let i = -3; i <= 3; i++) S(i, -1, line); S(-4, -2, line); S(4, -2, line); S(-3, 3, line); S(3, 3, line); for (let i = -2; i <= 2; i++) S(i, 3, line); }
  else if (m === 'sad') { S(-3, 2, line); S(-2, 1, line); S(-1, 0, line); S(0, 0, line); S(1, 0, line); S(2, 1, line); S(3, 2, line); }
  else if (m === 'bite') { for (let i = -2; i <= 2; i++) S(i, 0, line); S(-1, 1, T); S(0, 1, T); S(-1, 2, lip); S(0, 2, lip); S(1, 1, lip); }
  else if (m === 'dimple') { S(-3, -1, line); S(-2, 0, line); S(-1, 1, line); S(0, 1, line); S(1, 0, line); S(2, -1, line); S(-4, -1, skin[3]); S(3, -1, skin[3]); S(-1, 2, mix(skin[1], lip, .4)); S(0, 2, mix(skin[1], lip, .4)); }
  else if (m === 'tiny') { S(-1, 0, line); S(0, 0, line); S(-2, -1, mix(line, skin[1], .5)); S(1, -1, mix(line, skin[1], .5)); }
  else if (m === 'wavy') { S(-3, 0, line); S(-2, 1, line); S(-1, 0, line); S(0, 1, line); S(1, 0, line); S(2, 1, line); S(3, 0, line); }
  else if (m === 'snaggle') { for (let i = -2; i <= 2; i++) S(i, 0, line); S(-2, 1, T); S(-2, 2, T); S(1, 1, lip); S(-3, -1, line); S(3, -1, line); }
  else if (m === 'toothy') { S(-3, -1, line); S(-2, 0, line); for (let i = -1; i <= 1; i++) { S(i, 0, line); S(i, 1, T); } S(0, 2, T); S(-1, 2, line); S(1, 2, line); S(2, 0, line); S(3, -1, line); }
  if (G.tusks) { S(-3, -1, T); S(3, -1, T); S(-3, -2, T); S(3, -2, T); }
}

function faceExtras(G) {
  const { B, L, cx, rx, eyeY, top, hh, chin, noseY, mouthY, skin, fw } = G, ex = EXPR[L.expr] || EXPR.neutral;
  // rubor
  const bl = L.blush ?? 0, b = Math.max(bl, ex.blush ? 1 : 0);
  if (b > 0) for (const s of [-1, 1]) { const bx = cx + s * G.eyeDX * 1.08, by = eyeY + G.eh * .78 + 2; for (let y = by - 2; y <= by + 2; y++) for (let x = bx - 3.6; x <= bx + 3.6; x++) { const d = ((x - bx) / 3.6) ** 2 + ((y - by) / 1.9) ** 2; if (d <= 1) B.blend(x, y, [236, 96, 116], b === 1 ? .22 : b === 2 ? .36 : .5); } if (b >= 3) for (let k = -1; k <= 1; k++) { B.set(bx + k * 2 - 1, by, [214, 70, 100]); B.set(bx + k * 2, by - 1, [214, 70, 100]); } }
  // pecas, lunares
  if (L.freckles) for (let i = 0; i < 16; i++) { const s = i % 2 ? 1 : -1, x = cx + s * (1.5 + hash(i, 1, 9) * rx * .7), y = noseY - 3 + hash(i, 2, 9) * 6; if (hash(i, 3, 9) > .35) B.blend(Math.round(x), Math.round(y), [150, 90, 60], .6); }
  if (L.mole) { const s = L.mole === 'left' ? -1 : 1; B.set(cx + s * (rx * .55), mouthY + 1, [50, 28, 28]); }
  const mk = L.marks || 'none', pc = L.markColor ? hexRGB(L.markColor) : [190, 40, 52];
  if (mk === 'whiskers') for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const y = noseY - 1 + k * 2 - (k === 1 ? 0 : 0); for (let i = 0; i < 4; i++) B.set(cx + s * (rx * .5 + i), y + (k - 1) * (i > 1 ? 1 : 0), pc); }
  if (mk === 'warpaint') for (let x = Math.round(cx - rx * .95); x <= cx + rx * .95; x++) { if (Math.abs(x - cx) < 2) continue; B.set(x, eyeY - 1, pc); B.set(x, eyeY, pc); B.blend(x, eyeY + 1, pc, .6); }
  if (mk === 'tears') for (const s of [-1, 1]) for (let k = 0; k < 5; k++) B.set(cx + s * (G.eyeDX * 1.02), eyeY + G.eh * .5 + 2 + k, k < 4 ? [90, 170, 235] : [60, 120, 200]);
  if (mk === 'star') B.set(cx + G.eyeDX * 1.1, eyeY + G.eh * .5 + 3, pc), B.set(cx + G.eyeDX * 1.1 - 1, eyeY + G.eh * .5 + 3, pc), B.set(cx + G.eyeDX * 1.1 + 1, eyeY + G.eh * .5 + 3, pc), B.set(cx + G.eyeDX * 1.1, eyeY + G.eh * .5 + 2, pc), B.set(cx + G.eyeDX * 1.1, eyeY + G.eh * .5 + 4, pc);
  if (mk === 'runes') { const y = top + hh * .26; B.set(cx, y, pc); B.set(cx, y + 1, pc); B.set(cx - 1, y + 2, pc); B.set(cx + 1, y + 2, pc); B.set(cx, y + 3, pc); B.set(cx - 2, y + 1, pc); B.set(cx + 2, y + 1, pc); }
  if (mk === 'stripes') for (const s of [-1, 1]) for (let k = 0; k < 3; k++) for (let i = 0; i < 3; i++) B.set(cx + s * (rx * .62 + k * 2), eyeY + G.eh * .5 + 3 + i, pc);
  if (mk === 'dots') for (const s of [-1, 1]) { B.set(cx + s * (G.eyeDX + G.ew / 2 + 2), eyeY, pc); B.set(cx + s * (G.eyeDX + G.ew / 2 + 3), eyeY + 2, pc); B.set(cx + s * (G.eyeDX + G.ew / 2 + 1), eyeY + 3, pc); }
  if (L.tattoo === 'face') { const y = top + hh * .3; for (let i = -3; i <= 3; i += 3) { B.set(cx + i, y, [60, 70, 140]); B.set(cx + i, y + 1, [60, 70, 140]); } }
  // cicatrices
  const sc = L.scar, scC = mix(skin[1], [200, 110, 120], .5);
  if (sc === 'eye') for (let k = -5; k <= 6; k++) B.set(cx - G.eyeDX + 1 + k * .6, eyeY - 5 + k, scC);
  else if (sc === 'cheek') for (let k = 0; k < 7; k++) B.set(cx + G.eyeDX * .8 + k * .5, noseY - 2 + k, scC);
  else if (sc === 'mouth') for (let k = 0; k < 5; k++) B.set(cx + 4 + (k > 2 ? 1 : 0), mouthY - 2 + k, scC);
  else if (sc === 'cross') { for (let k = -3; k <= 3; k++) { B.set(cx - G.eyeDX + k, eyeY + 6 + k, scC); B.set(cx - G.eyeDX + k, eyeY + 6 - k, scC); } }
}

function faceAcc(G) {
  const { B, L, cx, eyeY, eh, ew, rx } = G, t = L.faceAcc, f = [60, 50, 70], gl = [190, 220, 240];
  if (!t || t === 'none') return;
  const ring = (x, y, w, h, c) => { for (let a = 0; a < 40; a++) { const an = a / 40 * 6.283; B.set(x + Math.cos(an) * w, y + Math.sin(an) * h, c); } };
  if (t === 'glasses_round' || t === 'glasses_square') for (const s of [-1, 1]) { const x = cx + s * G.eyeDX, w = ew * .72, h = eh * .8; if (t === 'glasses_round') ring(x, eyeY, w, h, f); else for (let i = -w; i <= w; i++) { B.set(x + i, eyeY - h, f); B.set(x + i, eyeY + h, f); } if (t === 'glasses_square') for (let j = -h; j <= h; j++) { B.set(x - w, eyeY + j, f); B.set(x + w, eyeY + j, f); } B.blend(x - 1, eyeY - h + 1, [255, 255, 255], .5); B.blend(x, eyeY - h + 2, [255, 255, 255], .35); if (s === 1) for (let i = 0; i < G.eyeDX * 2 - 2 * w; i++) B.set(cx - G.eyeDX + w + i, eyeY - h * .55, f); if (s === 1) { /* patillas */ } }
  if (t === 'monocle') { const x = cx + G.eyeDX, w = ew * .78, h = eh * .85; ring(x, eyeY, w, h, [214, 170, 60]); for (let k = 0; k < 14; k++) B.set(x + w * .6 + k * .3, eyeY + h + k, [214, 170, 60]); }
  if (t === 'eyepatch') { const x = cx - G.eyeDX; for (let j = -eh * .7; j <= eh * .7; j++) for (let i = -ew * .7; i <= ew * .7; i++) if ((i / (ew * .7)) ** 2 + (j / (eh * .7)) ** 2 <= 1) B.set(x + i, eyeY + j, [30, 24, 34]); B.line(x - ew * .7, eyeY - eh * .6, cx + rx, eyeY - eh * 1.4, [30, 24, 34]); B.line(x + ew * .7, eyeY + eh * .4, cx - rx, eyeY + eh * 1.2, [30, 24, 34]); }
  if (t === 'domino') { const mc = L.cloth3 ? hexRGB(L.cloth3) : [40, 30, 50]; for (let y = eyeY - eh * .8; y <= eyeY + eh * .9; y++) for (let x = cx - rx * .98; x <= cx + rx * .98; x++) { const dx = Math.abs(x - cx); if (dx < 2.5) { if (y > eyeY - 1 && y < eyeY + 2) B.set(x, y, mc); continue; } const inEye = Math.abs(((x - cx) < 0 ? -1 : 1) * (dx - G.eyeDX)) < ew * .55 && Math.abs(y - eyeY) < eh * .55; if (!inEye && (y - eyeY) ** 2 / (eh * .9) ** 2 + 0 <= 1) B.set(x, y, mc); } }
  if (t === 'bandage') { for (let i = -3; i <= 3; i++) { B.set(cx + i, G.noseY - 3, [240, 232, 214]); B.set(cx + i, G.noseY - 2, [226, 214, 192]); } }
}

export function drawFeatures(G) {
  const { L } = G, st = EYES[L.eyes] || EYES.normal; const k = .82 + (L.eyeSize - 2) * .12; G.ew = Math.max(5, Math.round(G.rx * .64 * st.w * k)); G.eh = Math.max(4, Math.round(G.ew * .9 * st.h * (st.h > 1.2 ? 1 : 1))); if (!G.dragon) mouth(G); eye(G, -1); eye(G, 1); brows(G); faceExtras(G); faceAcc(G);
}
