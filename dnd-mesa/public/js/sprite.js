// Renderizador de pixel art procedural: cuerpo, rostro, cabello, ropa, armadura y arma por capas.
// Todo se dibuja por código (sin imágenes externas) con sombreado de 4 tonos y contorno selectivo.
import { RACES } from './data.js';
import { bodyStats, clamp } from './rules.js';
import { ensureLook } from './looks.js';

export const SW = 96, SH = 144, GROUND = 139;
const hexRGB = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const ramp = hex => { const c = typeof hex === 'string' ? hexRGB(hex) : hex; return [mix(c, [255, 248, 230], .3), c, mix(c, [60, 44, 92], .3), mix(c, [32, 22, 50], .56)]; };
const skinRamp = hex => { const c = hexRGB(hex); return [mix(c, [255, 238, 215], .3), c, mix(c, [165, 80, 100], .24), mix(c, [100, 46, 76], .46)]; };
const METAL = [[236, 242, 250], [170, 180, 194], [106, 118, 134], [58, 66, 82]];
const GOLD = [[255, 236, 160], [214, 168, 60], [150, 108, 36], [92, 60, 24]];
const WOOD = ramp('#8a5a30'), LEATHER = ramp('#7a4f2a'), BONE = ramp('#d8cdb0'), BOOT = ramp('#4a3020');
const LX = -.49, LY = -.54, LZ = .66;
const tone = l => l > .78 ? 0 : l > .3 ? 1 : l > -.12 ? 2 : 3;
const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

class Buf {
  constructor() { this.d = new Uint8ClampedArray(SW * SH * 4); }
  set(x, y, c, a = 255) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= SW || y >= SH) return; const i = (y * SW + x) * 4; this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; this.d[i + 3] = a; }
  get(x, y) { if (x < 0 || y < 0 || x >= SW || y >= SH) return null; const i = (y * SW + x) * 4; return this.d[i + 3] ? [this.d[i], this.d[i + 1], this.d[i + 2]] : null; }
}

function ell(B, cx, cy, rx, ry, rp) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
    const nx = (x + .5 - cx) / rx, ny = (y + .5 - cy) / ry, d = nx * nx + ny * ny; if (d > 1) continue;
    B.set(x, y, rp[tone(nx * LX + ny * LY + Math.sqrt(1 - d) * LZ)]);
  }
}
function cap(B, x1, y1, x2, y2, r1, r2, rp) {
  const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy || 1, m = Math.max(r1, r2) + 1;
  for (let y = Math.floor(Math.min(y1, y2) - m); y <= Math.ceil(Math.max(y1, y2) + m); y++) for (let x = Math.floor(Math.min(x1, x2) - m); x <= Math.ceil(Math.max(x1, x2) + m); x++) {
    const px = x + .5, py = y + .5, t = clamp(((px - x1) * dx + (py - y1) * dy) / l2, 0, 1), qx = x1 + dx * t, qy = y1 + dy * t, r = r1 + (r2 - r1) * t, ex = px - qx, ey = py - qy, d = Math.hypot(ex, ey);
    if (d > r) continue; const nx = ex / r, ny = ey / r; B.set(x, y, rp[tone(nx * LX + ny * LY + Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)) * LZ)]);
  }
}
// relleno por filas con medio-ancho hw(y): sombreado cilíndrico
function rows(B, y0, y1, cx, hw, rp, o = {}) {
  for (let y = Math.round(y0); y <= Math.round(y1); y++) {
    const h = hw(y); if (h <= 0) continue; const off = o.off ? o.off(y) : 0;
    for (let x = Math.round(cx + off - h); x < Math.round(cx + off + h); x++) {
      const nx = clamp((x + .5 - cx - off) / h, -1, 1), l = nx * LX + Math.sqrt(1 - nx * nx) * LZ + (o.ny ? o.ny(y) * LY : 0);
      B.set(x, y, o.fn ? o.fn(x, y, tone(l), rp) : rp[tone(l)]);
    }
  }
}
function interp(pts, y) { if (y <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (y <= pts[i][0]) { const [y0, v0] = pts[i - 1], [y1, v1] = pts[i], t = (y - y0) / (y1 - y0), s = t * t * (3 - 2 * t); return v0 + (v1 - v0) * s; } return pts[pts.length - 1][1]; }
function line(B, x1, y1, x2, y2, c) { const n = Math.ceil(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1))) || 1; for (let i = 0; i <= n; i++) B.set(Math.round(x1 + (x2 - x1) * i / n), Math.round(y1 + (y2 - y1) * i / n), c); }
const px = (B, x, y, c) => B.set(x, y, c);

/* ---------- ojos (patrón interior→exterior) ---------- */
const EYE = {
  normal: { p: ['LLLLL', 'shpis', 'siiis'], lift: [0, 0, 0, 0, 0] }, big: { p: ['LLLLL', 'shpis', 'siiis', '.sss.'], lift: [0, 0, 0, 0, 0] },
  narrow: { p: ['LLLLL', 'sipis'], lift: [0, 0, 0, 0, 0] }, up: { p: ['LLLLL', 'shpis', 'siiis'], lift: [0, 0, 0, -1, -1] },
  down: { p: ['LLLLL', 'shpis', 'siiis'], lift: [0, 0, 0, 1, 1] }, sleepy: { p: ['kkkkk', 'LLLLL', 'siiis'], lift: [0, 0, 0, 0, 0] } };

/* ---------- función principal ---------- */
export function renderSprite(c) {
  const L = ensureLook(c), race = RACES[c.raceId], bs = bodyStats(c), B = new Buf();
  const s = L.sex === 'f' ? 1 : L.sex === 'n' ? .5 : 0, mus = L.muscle, fat = clamp((bs.bmi - 22) / 9, -.5, 1.3), bust = L.bust;
  const ageRel = clamp((c.body.age - race.age[0]) / Math.max(1, race.age[1] - race.age[0]), 0, 1), old = ageRel > .5;
  const dragon = c.raceId === 'dragonborn', tiefling = c.raceId === 'tiefling', orc = c.raceId === 'halforc';
  const H = Math.round(70 + (c.body.h - 80) * .48), top = GROUND - H, headH = Math.round(H * .2), headW = Math.round(headH * (L.face === 'round' ? .88 : L.face === 'square' ? .86 : .8));
  const rx = headW / 2, ry = headH / 2, cx = 48, hcy = top + ry, chinY = top + headH, shY = chinY + Math.round(H * .035);
  const shHW = headW * (.92 + .24 * (1 - s)) + mus * .9 + fat * 2, waistHW = headW * (.62 + .14 * (1 - s)) + fat * 2.8 + mus * .3, hipHW = headW * (.74 + .2 * s) + fat * 3.2, chestHW = shHW * .93;
  const chestY = shY + H * .09, waistY = shY + H * .19, hipY = shY + H * .265, crotch = top + H * .53, kneeY = top + H * .75, ankleY = top + H * .955;
  const bustF = bust * .85 * (.35 + .65 * s), bustY = shY + H * .1;
  const hw = y => interp([[shY - 2, shHW * .45], [shY + H * .03, shHW * .93], [shY + H * .055, shHW], [chestY, chestHW], [waistY, waistHW], [hipY, hipHW], [crotch, hipHW * .96]], y) + bustF * Math.exp(-(((y - bustY) / (H * .045)) ** 2));
  const skin = skinRamp(L.skin), cloth1 = ramp(L.cloth1), cloth2 = ramp(L.cloth2), dark = skin[3];
  const hairBase = hexRGB(L.hairColor), hairC = old ? mix(hairBase, [200, 200, 205], clamp((ageRel - .5) * 2.4, 0, .9)) : hairBase, hair = ramp(hairC);
  const armor = c.armor || 'none', heavy = ['chainmail', 'splint', 'plate'].includes(armor), plate = ['breastplate', 'splint', 'plate'].includes(armor), chain = ['chainshirt', 'chainmail'].includes(armor), leather = ['padded', 'leather', 'studded', 'hide'].includes(armor);
  const outfit = L.outfit, robe = armor === 'none' && (outfit === 'robe'), dress = armor === 'none' && outfit === 'dress';
  const ragged = L.attire === 0, groomNo = L.groom === 0;
  const torsoRamp = plate ? METAL : chain ? ramp('#8a909a') : leather ? LEATHER : (outfit === 'vest' ? ramp('#e8e0d0') : cloth1);
  const pantsRamp = plate && armor === 'plate' ? METAL : cloth2;
  const ear = L.ears !== 'auto' ? L.ears : (['elf', 'halfelf', 'tiefling', 'gnome'].includes(c.raceId) ? 'pointed' : orc ? 'pointed' : 'round');
  const horns = L.horns !== 'auto' ? L.horns : tiefling ? 'curved' : dragon ? 'short' : 'none';
  const tail = L.tail !== 'auto' ? L.tail : tiefling ? 'yes' : 'none';
  const sleeveR = Math.round(headW * .15 + mus * .5 + fat * .6 + 1);

  /* ===== capa trasera ===== */
  if (tail === 'yes') { const sd = 1; cap(B, cx + hipHW * .5, hipY, cx + hipHW + 8, hipY + 18, 2.6, 2, skin); cap(B, cx + hipHW + 8, hipY + 18, cx + hipHW + 16, ankleY - 4, 2, 1.2, skin); ell(B, cx + hipHW + 17, ankleY - 5, 2.6, 2.6, ramp('#6a2a3a')); }
  if (L.cape) { const lining = cloth2; rows(B, shY, GROUND - 14, cx, y => interp([[shY, shHW * .8], [GROUND - 14, shHW + 7]], y), cloth1, { fn: (x, y, t, rp) => (y > GROUND - 18 ? cloth2[t] : rp[t]) }); }
  if (!dragon) backHair(B, L.hair, { cx, hcy, rx, ry, top, shY, shHW, H, hair, hairC });

  /* ===== piernas ===== */
  const lx = [cx - hipHW * .46, cx + hipHW * .46], tR = headW * .27 + mus * .35 + fat * 1.1;
  const skirt = robe || dress;
  for (const x of lx) {
    const kx = x + (x < cx ? -.5 : .5);
    cap(B, x, crotch - 3, kx, kneeY, tR, tR * .78, pantsRamp);
    cap(B, kx, kneeY, x + (x < cx ? .6 : -.6), ankleY - 4, tR * .78, tR * .52, plate && armor === 'plate' ? METAL : (armor === 'chainmail' || skirt ? skin : pantsRamp));
    // botas
    cap(B, x + (x < cx ? .6 : -.6), ankleY - 9, x + (x < cx ? -.4 : .4), GROUND - 2, tR * .6, tR * .62, plate ? METAL : BOOT);
    ell(B, x + (x < cx ? -1.2 : 1.2), GROUND - 2, tR * .85, 3, plate ? METAL : BOOT);
  }
  if (armor === 'plate' || armor === 'splint') for (const x of lx) ell(B, x, kneeY, tR * .75, 3, METAL);
  if (skirt) { const flare = dress ? 1.45 : 1.25; rows(B, waistY, ankleY - 2, cx, y => interp([[waistY, waistHW * 1.02], [hipY, hipHW * 1.12], [ankleY - 2, hipHW * flare + 2]], y), outfit === 'dress' ? cloth2 : cloth1, { fn: (x, y, t, rp) => (y >= ankleY - 5 ? cloth2[Math.min(3, t + (L.attire === 3 ? 0 : 1))] : (Math.abs(x - cx) % 9 === 4 && y > hipY ? rp[Math.min(3, t + 1)] : rp[t])) }); if (ragged) for (let x = cx - hipHW * 1.4; x < cx + hipHW * 1.4; x += 3) px(B, x, ankleY - 2, [0, 0, 0, 0]); }
  else if (outfit !== 'vest' || armor !== 'none') { /* túnica corta se dibuja con el torso */ }

  /* ===== cuello y torso ===== */
  cap(B, cx, chinY - 3, cx, shY + 3, headW * .17 + mus * .25, headW * .2 + mus * .3, skin);
  rows(B, shY, crotch - 1, cx, hw, torsoRamp, { fn: (x, y, t, rp) => {
    if (chain) return rp[Math.min(3, t + ((x + y) % 2 ? 1 : 0))];
    if (plate && Math.abs(x + .5 - cx) < .6) return rp[Math.min(3, t + 1)];
    if (leather && ((x - y) % 7 === 0) && y > chestY) return rp[Math.min(3, t + 1)];
    if (!plate && !chain && !leather && ragged && hash(x, y) < .08) return skin[t];
    return rp[t]; } });
  // túnica / vestido: faldón sobre el pantalón
  if (!skirt && (armor === 'none' || leather || chain)) { const tunicRamp = armor === 'none' ? cloth1 : (chain ? ramp('#8a909a') : LEATHER); rows(B, hipY - 2, hipY + H * .075, cx, y => interp([[hipY - 2, hipHW * .98], [hipY + H * .075, hipHW * 1.12]], y), tunicRamp, { fn: (x, y, t, rp) => (chain ? rp[Math.min(3, t + ((x + y) % 2))] : rp[t]) }); }
  // cinturón / faja
  const beltY = Math.round(waistY + H * .015);
  if (!plate) { for (let y = beltY; y < beltY + 3; y++) for (let x = Math.round(cx - waistHW - 1); x < Math.round(cx + waistHW + 1); x++) B.set(x, y, (robe || dress ? cloth2 : LEATHER)[y === beltY ? 1 : 2]); ell(B, cx, beltY + 1, 2.4, 2, GOLD); }
  else { for (let y = beltY; y < beltY + 2; y++) for (let x = Math.round(cx - waistHW - 1); x < Math.round(cx + waistHW + 1); x++) B.set(x, y, METAL[2]); }
  // escote
  const neck = Math.round(headW * .17 + 2);
  if (!plate && !chain) for (let y = shY; y < shY + H * .075; y++) { const w = Math.max(0, neck - (y - shY) * (dress ? .5 : .75)); for (let x = Math.round(cx - w); x < Math.round(cx + w); x++) B.set(x, y, skin[(y - shY) > H * .05 ? 2 : 1]); }
  if (plate || chain) for (let y = shY; y < shY + 3; y++) for (let x = Math.round(cx - neck + 1); x < Math.round(cx + neck - 1); x++) B.set(x, y, skin[2]);
  if (bust >= 2 && s > .2 && !plate) { // sombra bajo el busto (cae sobre la tela)
    for (const sd of [-1, 1]) { const bx = cx + sd * (chestHW * .38), by = bustY + H * .035; for (let x = -4; x <= 4; x++) { const yy = Math.round(by + 3 - Math.abs(x) * .5); if (Math.abs(bx + x - cx) > 1.5) { const base = B.get(Math.round(bx + x), yy); if (base) B.set(Math.round(bx + x), yy, mix(base, [30, 20, 40], .3)); } } } }
  if (plate) { // detalles de placas: pectoral y bandas
    const mid = Math.round(chestY + 2); for (let x = Math.round(cx - chestHW + 3); x < Math.round(cx + chestHW - 3); x++) px(B, x, mid + (bust > 1 ? 4 : 0), METAL[2]);
    if (armor !== 'breastplate') for (let y = Math.round(waistY); y < crotch; y += 4) for (let x = Math.round(cx - hw(y) + 1); x < Math.round(cx + hw(y) - 1); x++) px(B, x, y, METAL[2]);
    for (const sd of [-1, 1]) ell(B, cx + sd * (shHW - 2), shY + 4, 5.2 + mus * .3, 4.2, METAL); }
  if (leather || armor === 'none' && outfit === 'vest') for (const sd of [-1, 1]) line(B, cx + sd * 3, shY + 3, cx + sd * 7, chestY + 6, (leather ? LEATHER : cloth2)[3]);

  /* ===== brazos ===== */
  const arm = (sd) => {
    const sx = cx + sd * (shHW - 3), ex = cx + sd * (shHW + 1.5 + mus * .25), wx = cx + sd * (shHW + 2.5 + fat * .3), sy = shY + 5, ey = shY + H * .19, wy = shY + H * .335, hy = shY + H * .37;
    const longSleeve = robe || outfit === 'vest' && armor === 'none' || armor === 'chainmail' || plate || leather && armor !== 'hide' && false;
    cap(B, sx, sy, ex, ey, sleeveR, sleeveR * .94, skin); cap(B, ex, ey, wx, wy, sleeveR * .9, sleeveR * .68, skin); ell(B, wx + sd * .3, hy, headW * .12, headW * .13, plate && armor === 'plate' ? METAL : skin);
    if (L.tattoo === 'arm') { for (let t = 0; t < 5; t++) { const yy = ey + t * 3; px(B, Math.round(ex + sd * (-1 + (t % 2) * 2)), Math.round(yy), ramp('#3a5a8a')[2]); px(B, Math.round(ex), Math.round(yy + 1), ramp('#3a5a8a')[2]); } }
    const sl = armor === 'none' ? (outfit === 'vest' ? ramp('#e8e0d0') : cloth1) : plate ? METAL : chain ? ramp('#8a909a') : leather && armor !== 'hide' ? (outfit === 'vest' ? ramp('#e8e0d0') : cloth1) : LEATHER;
    const longS = robe || armor === 'chainmail' || plate || outfit === 'vest' && armor === 'none' || outfit === 'tunic' && armor === 'none' && false;
    if (!(dress && armor === 'none')) { const sr = plate ? -.2 : chain ? .3 : 1; cap(B, sx, sy, ex, ey, sleeveR + sr, sleeveR + sr * .4, sl); if (longS || armor === 'leather' && false) cap(B, ex, ey, wx, wy - 3, sleeveR + .6, sleeveR - .2, sl); }
    if (leather || (!plate && armor !== 'none')) cap(B, wx - sd * .3, wy - 5, wx, wy, sleeveR * .72 + .4, sleeveR * .7 + .4, LEATHER); // brazalete
    if (plate) { cap(B, ex, ey, wx, wy, sleeveR * .8, sleeveR * .62, METAL); ell(B, ex, ey, sleeveR * .9, sleeveR * .9, METAL); }
    return { wx, hy };
  };
  const armL = arm(-1);
  // arma en la mano izquierda de la pantalla (derecha del personaje)
  drawWeapon(B, c.weapon, armL.wx, armL.hy, { H, top, headW, cls: c.classId, mus });
  const armR = arm(1);
  if (c.shield) { const sx = armR.wx + 5, sy = shY + H * .27, sr = headW * .68; ell(B, sx, sy, sr, sr * 1.08, METAL); ell(B, sx, sy, sr * .72, sr * .78, cloth1); ell(B, sx, sy, 2.2, 2.2, GOLD); ell(B, armR.wx + 1, armR.hy, headW * .12, headW * .13, plate ? METAL : skin); }

  /* ===== cabeza ===== */
  const pLow = L.face === 'square' ? 3 : L.face === 'heart' ? 1.5 : L.face === 'round' ? 2.3 : 1.85, hrx = rx * (L.face === 'heart' ? 1.02 : 1);
  const headHW = y => { const t = (y - hcy) / ry; if (Math.abs(t) >= 1) return 0; const p = t < 0 ? 2.15 : pLow; return hrx * Math.pow(1 - Math.pow(Math.abs(t), p), 1 / p); };
  // orejas / cuernos
  if (horns !== 'none') for (const sd of [-1, 1]) { const bx = cx + sd * rx * .55, by = hcy - ry * .8; if (horns === 'short') cap(B, bx, by, bx + sd * 3, by - 7, 2.2, .8, BONE); else { cap(B, bx, by, bx + sd * 6, by - 8, 2.4, 1.6, BONE); cap(B, bx + sd * 6, by - 8, bx + sd * 4, by - 17, 1.6, .6, BONE); } }
  for (const sd of [-1, 1]) {
    const ex = cx + sd * (hrx - .5), ey = hcy + ry * .12;
    if (dragon) continue;
    if (ear === 'round') ell(B, ex + sd * 1, ey + 1, 2.4, 3.4, skin);
    else { const tipx = ex + sd * (ear === 'long' ? 11 : 6.5), tipy = ey - (ear === 'long' ? 3 : 7); rows(B, tipy, ey + 4, ex, y => Math.max(.5, 1 + (y - tipy) * .45), skin, { off: y => sd * (Math.max(0, tipx - ex) * (1 - (y - tipy) / (ey + 4 - tipy)) * 1) }); }
  }
  rows(B, top, chinY, cx, y => Math.max(0, headHW(y)), skin, { ny: y => (y - hcy) / ry * .6, fn: (x, y, t, rp) => {
    let tt = t; if (dragon && (x + y) % 5 === 0) tt = Math.min(3, t + 1); if (groomNo && hash(x, y) < .06) tt = Math.min(3, t + 1);
    return (orc || dragon) && false ? rp[tt] : rp[tt]; } });
  if (dragon) { const sn = ramp(mixHex(L.skin, '#ffffff', .18)); ell(B, cx, hcy + ry * .38, rx * .58, ry * .5, sn); for (let i = -2; i <= 2; i++) px(B, cx + i * 3, Math.round(top + 1 + Math.abs(i)), ramp(mixHex(L.skin, '#000000', .25))[1]); for (const sd of [-1, 1]) cap(B, cx + sd * rx * .7, hcy - ry * .45, cx + sd * rx * .2, hcy - ry * .3, 1.5, 1.2, ramp(mixHex(L.skin, '#000000', .3))); }
  // mejillas (rubor suave) y sombra bajo el pelo
  if (L.groom >= 2 && s > .2) for (const sd of [-1, 1]) { const b = B.get(Math.round(cx + sd * rx * .6), Math.round(hcy + ry * .38)); if (b) B.set(Math.round(cx + sd * rx * .6), Math.round(hcy + ry * .38), mix(b, [230, 120, 120], .25)); }
  /* ===== rostro ===== */
  const eyeY = Math.round(hcy + ry * .1), eyeDx = Math.round(rx * .5), E = EYE[L.eyes] || EYE.normal, iris = ramp(L.eyeColor)[1], irisHi = mix(hexRGB(L.eyeColor), [255, 255, 255], .5), lidDark = mix(hairC, [20, 14, 24], .5), sclera = [242, 238, 230];
  for (const sd of [-1, 1]) {
    const ew = 5; for (let r = 0; r < E.p.length; r++) for (let i = 0; i < ew; i++) {
      const ch = E.p[r][i]; if (ch === '.') continue; const colx = sd < 0 ? cx - eyeDx - 2 + (ew - 1 - i) + 1 : cx + eyeDx - 2 + i; // interior→exterior
      const inner = sd < 0 ? ew - 1 - i : i; const y = eyeY - 1 + r + (E.lift[inner] || 0); const xx = sd < 0 ? cx - eyeDx - ew + 2 + (ew - 1 - inner) + 0 : cx + eyeDx - 2 + inner;
      let col = ch === 'L' ? (dragon ? [60, 40, 20] : lidDark) : ch === 's' ? (r === E.p.length - 1 ? mix(sclera, hexRGB(L.skin), .35) : sclera) : ch === 'i' ? iris : ch === 'p' ? (dragon ? [20, 10, 10] : [18, 14, 20]) : ch === 'h' ? irisHi : ch === 'k' ? skin[2] : null; if (col) px(B, xx, y, col);
    }
    if (L.sex === 'f') px(B, sd < 0 ? cx - eyeDx - 5 + 2 : cx + eyeDx + 3, eyeY - 1 + (E.lift[4] || 0) - 1, lidDark); // pestaña
    if (old) { px(B, sd < 0 ? cx - eyeDx - 4 : cx + eyeDx + 3, eyeY + 2, skin[3]); }
    // cejas
    if (L.brows !== 'none') {
      const bc = mix(hairC, [20, 14, 24], .25), off = { straight: [0, 0, 0, 0, 0, 0], arched: [0, -1, -1, -1, 0, 1], angled: [1, 1, 0, 0, -1, -1], thick: [0, 0, 0, 0, 0, 0], thin: [0, 0, 0, 0, 0, 0] }[L.brows] || [0, 0, 0, 0, 0, 0], len = L.brows === 'thin' ? 5 : 6;
      for (let i = 0; i < len; i++) { const xx = sd < 0 ? cx - eyeDx - 3 + (5 - i) + 0 : cx + eyeDx - 3 + i; const yy = eyeY - 4 + (off[i] || 0) + ((L.eyes === 'big') ? -1 : 0); px(B, xx + (sd < 0 ? 0 : 0), yy, L.brows === 'thin' ? mix(bc, hexRGB(L.skin), .35) : bc); if (L.brows === 'thick') px(B, xx, yy - 1, bc); }
    }
  }
  // nariz
  const nY = Math.round(hcy + ry * .38); const nS = skin[2], nD = skin[3], nH = skin[0];
  if (L.nose === 'small') { px(B, cx, nY, nS); px(B, cx - 1, nY + 1, nD); px(B, cx + 1, nY + 1, nD); px(B, cx - 1, nY - 1, nH); }
  else if (L.nose === 'long') { for (let y = nY - 4; y <= nY; y++) px(B, cx + 1, y, nS); px(B, cx - 1, nY + 1, nD); px(B, cx, nY + 1, nD); px(B, cx + 1, nY + 1, nD); px(B, cx, nY - 3, nH); }
  else if (L.nose === 'wide') { px(B, cx - 2, nY + 1, nD); px(B, cx + 2, nY + 1, nD); px(B, cx - 1, nY + 1, nS); px(B, cx + 1, nY + 1, nS); px(B, cx, nY, nS); px(B, cx - 1, nY - 1, nH); }
  else { px(B, cx - 1, nY, nH); px(B, cx - 1, nY + 1, nD); px(B, cx + 1, nY + 1, nD); }
  if (dragon) { ell(B, cx, nY + 2, rx * .42, 3.2, ramp(mixHex(L.skin, '#ffffff', .15))); px(B, cx - 1, nY + 1, dark); px(B, cx + 1, nY + 1, dark); }
  // boca
  const mY = Math.round(hcy + ry * .64), lipC = L.lips ? hexRGB(L.lips) : mix(hexRGB(L.skin), [170, 70, 74], s > .2 ? .45 : .32), lipD = mix(lipC, [40, 10, 20], .35), lipH = mix(lipC, [255, 230, 230], .35);
  const M = L.mouth;
  if (M === 'neutral') { for (let i = -2; i <= 2; i++) px(B, cx + i, mY, lipD); if (s > .2) px(B, cx, mY + 1, lipC); }
  else if (M === 'smile') { [[-2, -1], [-1, 0], [0, 0], [1, 0], [2, -1]].forEach(([a, b]) => px(B, cx + a, mY + b, lipD)); px(B, cx, mY + 1, lipC); }
  else if (M === 'smirk') { [[-2, 0], [-1, 0], [0, 0], [1, -1], [2, -1]].forEach(([a, b]) => px(B, cx + a, mY + b, lipD)); px(B, cx - 1, mY + 1, lipC); }
  else if (M === 'frown') { [[-2, 1], [-1, 0], [0, 0], [1, 0], [2, 1]].forEach(([a, b]) => px(B, cx + a, mY + b, lipD)); }
  else if (M === 'open') { for (let i = -2; i <= 2; i++) { px(B, cx + i, mY - 1, i === -2 || i === 2 ? lipD : [240, 236, 228]); px(B, cx + i, mY, [46, 14, 24]); } for (let i = -1; i <= 1; i++) px(B, cx + i, mY + 1, mix(lipC, [200, 60, 80], .4)); px(B, cx - 2, mY + 1, lipD); px(B, cx + 2, mY + 1, lipD); }
  else if (M === 'full') { for (let i = -2; i <= 2; i++) { px(B, cx + i, mY, lipD); px(B, cx + i, mY + 1, i === 0 ? lipH : lipC); } px(B, cx - 1, mY - 1, lipC); px(B, cx + 1, mY - 1, lipC); px(B, cx, mY + 2, mix(lipC, hexRGB(L.skin), .5)); }
  if (orc) { px(B, cx - 3, mY - 1, BONE[0]); px(B, cx + 3, mY - 1, BONE[0]); px(B, cx - 3, mY - 2, BONE[1]); px(B, cx + 3, mY - 2, BONE[1]); }
  if (old) { for (let k = 0; k < 3; k++) px(B, cx - 3 + k * 3, Math.round(hcy - ry * .55), skin[2]); }
  // cicatriz / tatuaje facial
  const scarC = mix(hexRGB(L.skin), [235, 170, 160], .55);
  if (L.scar === 'eye') { line(B, cx + eyeDx + 2, eyeY - 6, cx + eyeDx - 2, eyeY + 4, scarC); px(B, cx + eyeDx, eyeY - 1, skin[3]); }
  else if (L.scar === 'cheek') line(B, cx + rx * .6, hcy + ry * .2, cx + rx * .25, hcy + ry * .62, scarC);
  else if (L.scar === 'mouth') line(B, cx - 3, mY - 3, cx - 3, mY + 2, scarC);
  if (L.tattoo === 'face') { const tc = ramp('#3a5a8a')[1]; for (const [a, b] of [[eyeDx + 3, 3], [eyeDx + 3, 5], [eyeDx + 2, 4], [eyeDx + 4, 4]]) px(B, cx + a, eyeY + b, tc); px(B, cx, Math.round(hcy - ry * .6), tc); px(B, cx, Math.round(hcy - ry * .6) - 1, tc); }
  if (L.tattoo === 'neck') { const tc = ramp('#3a5a8a')[1]; for (let k = 0; k < 6; k++) px(B, cx - 3 + (k % 2) * 6 - (k > 3 ? 2 : 0), chinY + (k >> 1), tc); }
  // vello facial
  const bT = L.beard; if (bT !== 'none' && !dragon) {
    const lowY = hcy + ry * (bT === 'stubble' ? .42 : .44);
    if (bT === 'stubble') { for (let y = Math.round(lowY); y <= chinY; y++) for (let x = cx - 9; x <= cx + 9; x++) { const h = headHW(y); if (Math.abs(x + .5 - cx) < h - .8 && hash(x, y) < .3 && !(y > mY - 2 && y < mY + 2 && Math.abs(x - cx) < 3)) px(B, x, y, mix(skin[1], hairC, .5)); } }
    if (bT === 'mustache' || bT === 'full' || bT === 'long' || bT === 'goatee') { for (let i = -4; i <= 4; i++) { const y = mY - 2 + (Math.abs(i) > 2 ? 1 : 0); px(B, cx + i, y, hair[Math.abs(i) > 2 ? 2 : 1]); if (Math.abs(i) < 3) px(B, cx + i, y - 1 + 1, hair[1]); } for (let i = -3; i <= 3; i++) px(B, cx + i, mY - 3 + 1, hair[2]); }
    if (bT === 'goatee') for (let y = mY + 1; y <= chinY - 1; y++) for (let x = cx - 2; x <= cx + 2; x++) if (Math.abs(x - cx) <= 2 - (y - mY > 3 ? 1 : 0)) px(B, x, y, hair[(x - cx) < 0 ? 1 : 2]);
    if (bT === 'full' || bT === 'long') { for (let y = Math.round(lowY); y <= chinY + 1; y++) { const h = headHW(y) + (y > mY ? 0 : .5); for (let x = Math.round(cx - h); x < Math.round(cx + h); x++) { if (y < mY + 1 && Math.abs(x + .5 - cx) < h - 3.2 && y < mY - 2) continue; const nx = (x + .5 - cx) / Math.max(1, h); px(B, x, y, hair[(nx < -.2 ? 0 : nx > .5 ? 2 : 1) + (hash(x, y) < .12 ? 1 : 0) > 3 ? 3 : (nx < -.2 ? 0 : nx > .5 ? 2 : 1) + (hash(x, y) < .12 ? 1 : 0)]); } }
      for (let i = -3; i <= 3; i++) px(B, cx + i, mY - 2, hair[1]); for (let i = -2; i <= 2; i++) px(B, cx + i, mY, i === 0 || Math.abs(i) === 2 ? lipD : [66, 28, 34]); px(B, cx - 1, mY - 1, hair[2]); px(B, cx + 1, mY - 1, hair[2]); }
    if (bT === 'long') { rows(B, chinY, chinY + H * .09, cx, y => interp([[chinY, rx * .9], [chinY + H * .09, 2.5]], y), hair, { fn: (x, y, t, rp) => rp[Math.min(3, t + (hash(x, y) < .15 ? 1 : 0))] }); }
  }
  /* ===== cabello frontal / casco ===== */
  if (!dragon) frontHair(B, L.hair, { cx, hcy, rx: hrx, ry, top, shY, shHW, H, hair, hairC, headHW, skin, c, eyeY, chinY, dragon });
  if (L.helm) { const m = METAL; rows(B, top - 2, hcy + ry * .05, cx, y => { const t = (y - hcy) / ry; return Math.max(0, hrx * 1.08 * Math.sqrt(Math.max(0, 1 - t * t))); }, m, { ny: y => (y - hcy) / ry }); for (let y = Math.round(hcy - ry * .15); y < hcy + ry * .5; y++) for (let x = cx - 1; x <= cx; x++) px(B, x, y, m[2]); for (let x = Math.round(cx - hrx - 1); x < cx + hrx + 1; x++) px(B, x, Math.round(hcy + ry * .02), m[2]); }
  if (old && L.hair !== 'bald') { /* canas ya aplicadas */ }

  /* ===== sombra en el suelo + contorno ===== */
  const out = new Buf(); out.d.set(B.d);
  for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) {
    if (B.get(x, y)) continue; const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => B.get(x + a, y + b)).filter(Boolean);
    if (nb.length) { const m = nb[0]; out.set(x, y, mix(m, [14, 8, 20], .78)); }
  }
  for (let y = GROUND - 1; y <= GROUND + 3; y++) for (let x = Math.round(cx - headW * 1.15); x <= Math.round(cx + headW * 1.15); x++) { const nx = (x - cx) / (headW * 1.15), ny = (y - GROUND - 1) / 3; if (nx * nx + ny * ny <= 1 && !out.get(x, y)) out.set(x, y, [10, 6, 14], 80); }
  const cv = document.createElement('canvas'); cv.width = SW; cv.height = SH; const g = cv.getContext('2d'); g.putImageData(new ImageData(out.d, SW, SH), 0, 0);
  cv.meta = { head: { x: cx, y: hcy, r: ry }, top, H, headW };
  return cv;
}
function mixHex(a, b, t) { const m = mix(hexRGB(a), hexRGB(b), t); return '#' + m.map(v => v.toString(16).padStart(2, '0')).join(''); }

/* ---------- cabello ---------- */
function backHair(B, style, o) {
  const { cx, hcy, rx, ry, shY, shHW, H, hair } = o; const fn = (x, y, t, rp) => rp[Math.min(3, t + (hash(x, y) < .1 ? 1 : 0))];
  if (style === 'long') rows(B, hcy - ry * .6, shY + H * .26, cx, y => interp([[hcy - ry * .6, rx + 2.5], [hcy + ry * .4, rx + 4], [shY, shHW * .88], [shY + H * .26, shHW * .8]], y), hair, { fn });
  else if (style === 'bob') rows(B, hcy - ry * .5, hcy + ry * 1.05, cx, y => interp([[hcy - ry * .5, rx + 2], [hcy + ry * .2, rx + 4], [hcy + ry * 1.05, rx + 2]], y), hair, { fn });
  else if (style === 'curly') ell(B, cx, hcy - ry * .2, rx * 1.5, ry * 1.3, hair);
  else if (style === 'pony') { cap(B, cx + rx * .7, hcy - ry * .4, cx + rx + 7, hcy + ry * 1.2, 4, 3, hair); cap(B, cx + rx + 7, hcy + ry * 1.2, cx + rx + 4, hcy + ry * 2.7, 3, 1.2, hair); }
  else if (style === 'braid') ell(B, cx, hcy + ry * .1, rx + 2.5, ry * 1.05, hair);
}
function frontHair(B, style, o) {
  const { cx, hcy, rx, ry, top, shY, shHW, H, hair, hairC, headHW, skin } = o; if (style === 'bald') return;
  const strand = (x, y, t, rp) => rp[Math.min(3, t + (hash(x, y) < .12 ? 1 : 0))];
  const cap_ = (hl, side = true, pad = 1.2) => { // casquete sobre la cabeza hasta la línea hl(x)
    for (let y = Math.floor(top - 3); y <= Math.ceil(hcy + ry * .5); y++) for (let x = Math.floor(cx - rx - 3); x <= Math.ceil(cx + rx + 3); x++) {
      const dx = x + .5 - cx, dy = y + .5 - hcy, e = (dx * dx) / ((rx + pad) ** 2) + (dy * dy) / ((ry + pad + .8) ** 2); if (e > 1) continue;
      const inHead = Math.abs(dx) < headHW(y) + pad && y >= top - 2; const lineY = hl(dx), sideburn = side && Math.abs(dx) > rx - 2.2 && y < hcy + ry * .18;
      if (y < lineY || sideburn) { const nx = dx / (rx + pad), ny = dy / (ry + pad); B.set(x, y, hair[tone(nx * LX + ny * LY + Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)) * LZ + (hash(x, y) < .1 ? .3 : 0))]); }
    } };
  const fringeY = hcy - ry * .3;
  switch (style) {
    case 'short': cap_(dx => fringeY + Math.sin(dx * .9) * 1.2 + Math.abs(dx) * .15); break;
    case 'buzz': for (let y = Math.floor(top - 1); y <= hcy - ry * .35; y++) for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) { const dx = x + .5 - cx; if (Math.abs(dx) < headHW(y) + .5 && hash(x, y) < .7) B.set(x, y, mix(skin[1], hairC, .55)); } break;
    case 'long': cap_(dx => fringeY - 1 + Math.abs(dx) * .22 + (Math.abs(dx) < 1 ? 1 : 0), false);
      for (const sd of [-1, 1]) rows(B, hcy - ry * .1, shY + H * .17, cx + sd * (rx + 1), y => interp([[hcy - ry * .1, 2.6], [hcy + ry * .8, 3.3], [shY + H * .17, 2.4]], y), hair, { fn: strand }); break;
    case 'pony': cap_(dx => fringeY + Math.sin(dx * .8) + Math.abs(dx) * .12); ell(B, cx + rx + 1, hcy - ry * .35, 1.6, 1.6, ramp(o.c.look.cloth1)); break;
    case 'bun': cap_(dx => fringeY + Math.abs(dx) * .15); ell(B, cx, top - 3, rx * .5, 4.2, hair); ell(B, cx, top + 1, 1.4, 1.2, ramp(o.c.look.cloth1)); break;
    case 'braid': cap_(dx => fringeY - .5 + Math.abs(dx) * .18, false); for (let i = 0; i < 9; i++) ell(B, cx - rx - 1.5 + Math.sin(i * .6), hcy + ry * .5 + i * 3.6, 2.6 - i * .08, 2.1, i % 2 ? hair : ramp(mixHex(o.c.look.hairColor, '#000000', .15))); ell(B, cx - rx - 1.5, hcy + ry * .5 + 9 * 3.6, 1.8, 1.8, ramp(o.c.look.cloth1)); break;
    case 'mohawk': for (let y = Math.floor(top - 7); y <= hcy - ry * .1; y++) for (let x = cx - 2; x <= cx + 2; x++) { const edge = Math.abs(x - cx) === 2; B.set(x, y, hair[edge ? 2 : (x < cx ? 0 : 1)]); } for (let y = top; y < hcy - ry * .3; y++) for (const sd of [-1, 1]) if (hash(cx + sd * 4, y) < .5) B.set(cx + sd * (rx - 2), y, mix(skin[1], hairC, .5)); break;
    case 'curly': cap_(dx => fringeY + Math.sin(dx * 1.8) * 1.8 + 1, true, 2); for (let i = -2; i <= 2; i++) ell(B, cx + i * 3.4, fringeY + 1 + (i % 2 ? 1 : 0), 2.2, 2, hair); break;
    case 'bob': cap_(dx => fringeY + 2.2 - Math.abs(dx) * .08, false);
      for (const sd of [-1, 1]) rows(B, hcy - ry * .1, hcy + ry * .85, cx + sd * (rx + .5), y => 3.2, hair, { fn: strand }); break;
    case 'wild': cap_(dx => fringeY - .5 + Math.sin(dx * 1.3) * 1.6); for (let i = -4; i <= 4; i++) { const tx = cx + i * 2.6, base = top + 1 + Math.abs(i) * .6, len = 5 + (i % 2 ? 2 : 0) - Math.abs(i) * .4; cap(B, tx, base, tx + i * .5, base - len, 1.8, .4, hair); } break;
  }
}

/* ---------- armas ---------- */
function drawWeapon(B, w, hx, hy, o) {
  const { H } = o, len = H * .36;
  const blade = (l, wd) => { cap(B, hx, hy - 3, hx - 1.5, hy - 3 - l, wd, wd * .55, METAL); cap(B, hx - 4.5, hy - 3, hx + 3.5, hy - 3, 1.2, 1.2, GOLD); ell(B, hx, hy + 3, 1.6, 1.6, GOLD); cap(B, hx, hy - 2, hx, hy + 2, 1.3, 1.3, LEATHER); };
  if (['dagger'].includes(w)) blade(len * .4, 1.5);
  else if (['shortsword', 'scimitar', 'rapier'].includes(w)) blade(len * .75, w === 'rapier' ? 1 : 1.6);
  else if (['longsword'].includes(w)) blade(len * 1.0, 1.8);
  else if (['greatsword'].includes(w)) blade(len * 1.35, 2.6);
  else if (['handaxe', 'greataxe'].includes(w)) { const l = w === 'greataxe' ? H * .55 : H * .38; cap(B, hx, hy + 6, hx - 1, hy - l, 1.4, 1.4, WOOD); const g = w === 'greataxe' ? 8 : 5; ell(B, hx - 5, hy - l + 4, g * .8, g, METAL); ell(B, hx + 3, hy - l + 4, 2, 3, METAL); }
  else if (['mace', 'warhammer', 'club'].includes(w)) { cap(B, hx, hy + 5, hx - 1, hy - H * .3, 1.5, 1.5, WOOD); if (w === 'club') ell(B, hx - 1, hy - H * .3, 3.2, 5, WOOD); else if (w === 'mace') ell(B, hx - 1, hy - H * .32, 4, 4, METAL); else { ell(B, hx - 1, hy - H * .32, 6, 3.6, METAL); } }
  else if (['spear', 'javelin'].includes(w)) { cap(B, hx, hy + 12, hx - 1.5, hy - H * .62, 1.3, 1.3, WOOD); cap(B, hx - 1.5, hy - H * .62, hx - 2, hy - H * .62 - 8, 2.3, .4, METAL); }
  else if (w === 'quarterstaff') { cap(B, hx, hy + 14, hx - 1, hy - H * .72, 1.7, 1.7, WOOD); if (['wizard', 'sorcerer', 'warlock', 'druid', 'cleric'].includes(o.cls)) { ell(B, hx - 1, hy - H * .76, 3.6, 3.6, ramp('#4aa3ff')); ell(B, hx - 2, hy - H * .78, 1, 1, [255, 255, 255]); } }
  else if (['shortbow', 'longbow'].includes(w)) { const l = w === 'longbow' ? H * .42 : H * .3; for (let t = -l; t <= l; t += .6) { const x = hx - 5 + Math.cos(t / l * 1.4) * 5 - 3 * (1 - Math.abs(t) / l) * -1; B.set(Math.round(hx - 7 + 6 * (1 - (t / l) ** 2)), Math.round(hy + t * .9), WOOD[t % 2 ? 1 : 2]); } line(B, hx - 7, hy - l * .9, hx - 7, hy + l * .9, [220, 214, 196]); }
  else if (w === 'lightxbow') { cap(B, hx - 3, hy - 2, hx + 5, hy - 2, 1.2, 1.2, WOOD); cap(B, hx + 1, hy - 5, hx + 1, hy + 1, 1, 1, METAL); }
  else if (w === 'sling') { line(B, hx, hy, hx - 6, hy - 10, LEATHER[1]); ell(B, hx - 6, hy - 10, 1.6, 1.6, METAL); }
}

const cache = new Map();
export function spriteFor(c) {
  const L = c.look || {}; const key = JSON.stringify([c.raceId, c.classId, c.armor, c.shield, c.weapon, c.body, L, c.hp <= 0]);
  let cv = cache.get(key); if (!cv) { cv = renderSprite(c); if (cache.size > 80) cache.clear(); cache.set(key, cv); } return cv;
}
export function drawPortrait(g, cv, cx, cy, r) {
  const m = cv.meta, size = m.headW * 2.1; g.save(); g.beginPath(); g.arc(cx, cy, r, 0, 7); g.clip(); g.imageSmoothingEnabled = false;
  g.fillStyle = '#2a2018'; g.fillRect(cx - r, cy - r, r * 2, r * 2);
  g.drawImage(cv, m.head.x - size / 2, m.head.y - size * .48, size, size, cx - r, cy - r, r * 2, r * 2); g.restore();
}
