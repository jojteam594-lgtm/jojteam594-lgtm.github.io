// Renderizador de personajes estilo anime en pixel art (160x240). Capas: fondo → cuerpo → ropa/armadura → cabeza → cabello → accesorios → arma.
import { RACES } from './data.js';
import { bodyStats } from './rules.js';
import { ensureLook } from './looks.js';
import { Buf, Mask, SW, SH, GROUND, clamp, hexRGB, mix, lighten, darken, ramp, skinRamp, hash, interp, ell, cap, rows, outline, toCanvas } from './gfx.js';
import { buildHair, paintHair, drawBeard } from './hair.js';
import { drawEars, drawFaceBase, drawFeatures } from './face.js';
export { SW, SH };

const METAL = [[238, 244, 252], [172, 182, 198], [108, 120, 140], [56, 64, 84]], GOLD = [[255, 240, 168], [222, 174, 62], [154, 108, 38], [94, 60, 26]];
const WOOD = ramp('#8a5a30'), LEATHER = ramp('#7a4f2a'), BONE = ramp('#d8cdb0'), FUR = ramp('#b99a6a');
const LEFT = -1, RIGHT = 1;

export function renderSprite(c) {
  const L = ensureLook(c), race = RACES[c.raceId] || RACES.human, bs = bodyStats(c), B = new Buf();
  const s = L.sex === 'f' ? 1 : L.sex === 'n' ? .5 : 0, mus = +L.muscle, fat = clamp((bs.bmi - 22) / 9, -.5, 1.3), bust = +L.bust, hips = +L.hips, waistK = +L.waist, shoulK = +L.shoulders;
  const ageRel = clamp((c.body.age - race.age[0]) / Math.max(1, race.age[1] - race.age[0]), 0, 1);
  const dragon = c.raceId === 'dragonborn', tiefling = c.raceId === 'tiefling', orc = c.raceId === 'halforc', small = race.size === 'S';
  const H = Math.round(clamp(112 + (c.body.h - 80) * .8, 100, 214)), top = GROUND - H, hh = Math.round(H * (small ? .25 : .228));
  const faceK = { oval: .385, round: .43, square: .41, heart: .385, long: .35, diamond: .385 }[L.face] || .385;
  const rx = Math.round(hh * faceK * (orc ? 1.06 : 1)), cx = 80, hcy = top + hh / 2, chin = top + hh, shY = chin + Math.round(H * .033);
  const J = { oval: [.9, .95], round: [1, 1.2], square: [1.06, 1.45], heart: [.76, .7], long: [.92, 1], diamond: [.85, .85] }[L.face] || [.9, .95], hwF = (orc ? 1 : 1);
  const fw = y => interp([[top - 1, 0], [top + .035 * hh, rx * .6], [top + .12 * hh, rx * .9], [top + .3 * hh, rx], [top + .55 * hh, rx * .97], [top + .72 * hh, rx * .82 * J[0]], [top + .88 * hh, rx * .5 * J[1]], [chin, rx * .14]], y);
  const skinC = hexRGB(L.skin), skin = skinRamp(L.skin), old = ageRel > .55;
  const hairBase = hexRGB(L.hairColor), hairC = old ? mix(hairBase, [205, 205, 212], clamp((ageRel - .55) * 2.2, 0, .9)) : hairBase;
  const G = { B, L, c, cx, top, H, hh, rx, hcy, chin, shY, fw, skin, hairC, hairTip: hexRGB(L.hairTip || L.hairColor), hairStreak: hexRGB(L.hairStreak || L.hairColor), browC: L.browColor ? hexRGB(L.browColor) : mix(hairC, [30, 20, 30], .25), ties: [], dragon,
    eyeY: top + hh * .585, eyeDX: rx * (.47 + (L.eyeGap - 2) * .045), noseY: Math.round(top + hh * .76), mouthY: Math.round(top + hh * .865), tusks: orc && L.mouth !== 'open' };
  const armor = c.armor || 'none', heavy = ['chainmail', 'splint', 'plate'].includes(armor), plate = armor === 'plate', splint = armor === 'splint', breast = armor === 'breastplate', chain = ['chainshirt', 'chainmail'].includes(armor), leather = ['leather', 'studded'].includes(armor), hide = armor === 'hide', padded = armor === 'padded';
  const worn = armor !== 'none';
  const ear = dragon ? 'none' : (L.ears !== 'auto' ? L.ears : (['elf', 'halfelf', 'tiefling', 'gnome'].includes(c.raceId) ? (c.raceId === 'elf' ? 'long' : 'pointed') : orc ? 'pointed' : 'round'));
  G.earType = L.beastEars !== 'none' ? 'beast' : ear; if (G.earType === 'beast') G.earType = 'round';
  const horns = L.horns !== 'auto' ? L.horns : tiefling ? 'curved' : 'none', tail = L.tail !== 'auto' ? L.tail : tiefling ? 'yes' : 'none';
  const c1 = ramp(L.cloth1), c2 = ramp(L.cloth2), c3 = ramp(L.cloth3), bootRp = ramp(L.bootColor), gloveRp = ramp(L.gloveColor || L.cloth3);
  const outfit = L.outfit, none = !worn;

  /* ---- proporciones del cuerpo ---- */
  const shHW = rx * (1.2 + .38 * (1 - s)) + mus * .9 + fat * 2 + (shoulK - 2) * 1.4, waistHW = rx * (.66 + .26 * (1 - s)) + fat * 2.6 + mus * .35 + (waistK - 2) * 1.2, hipHW = rx * (.82 + .3 * s) + fat * 3 + (hips - 2) * 1.5 + mus * .2, chestHW = shHW * .92;
  const chestY = top + H * .318, waistY = top + H * .395, hipY = top + H * .475, crotch = top + H * .53, kneeY = top + H * .745, ankleY = top + H * .945, bustF = bust * 1.0 * (.3 + .7 * s), bustY = chestY + 1;
  const nHW = rx * .27 + mus * .22 + fat * .3;
  const tHW = y => interp([[shY - 3, nHW], [shY, shHW * .62], [shY + H * .03, shHW * .96], [chestY, chestHW], [waistY, waistHW], [hipY, hipHW], [crotch, hipHW * .97]], y) + bustF * Math.exp(-(((y - bustY) / (H * .042)) ** 2));
  const armR = rx * .2 + mus * .45 + fat * .5 + 1.0, thR = rx * .3 + mus * .35 + fat * 1.1 + (hips - 2) * .3, lxs = [cx - hipHW * .45, cx + hipHW * .45];
  const ELB = .14 * H, FOR = .13 * H;
  const arm = side => { const sx = cx + side * (shHW - 3), sy = shY + 4 + (shoulK - 2) * .3, ex = cx + side * (shHW + 1.2), ey = sy + ELB, wx = cx + side * (shHW + 3.6), wy = ey + FOR; return { sx, sy, ex, ey, wx, wy }; };
  const A = { [LEFT]: arm(LEFT), [RIGHT]: arm(RIGHT) };
  const armPt = (a, t) => t <= 1 ? [a.sx + (a.ex - a.sx) * t, a.sy + (a.ey - a.sy) * t] : [a.ex + (a.wx - a.ex) * (t - 1), a.ey + (a.wy - a.ey) * (t - 1)];
  const sleeve = (side, to, rp, r0, r1, fnC) => { const a = A[side], n = Math.max(2, Math.round(to * 5)); for (let i = 0; i < n; i++) { const t0 = to * i / n, t1 = to * (i + 1) / n, p0 = armPt(a, t0), p1 = armPt(a, t1); cap(B, p0[0], p0[1], p1[0], p1[1], r0 + (r1 - r0) * (t0 / to), r0 + (r1 - r0) * (t1 / to), rp); } };
  const patC = (x, y, t, rp, acc) => { const p = L.pattern; if (p === 'stripes' && Math.floor(y / 3) % 2 === 0) return acc[t]; if (p === 'plaid' && (x % 7 === 0 || y % 7 === 0)) return acc[Math.min(3, t + 1)]; if (p === 'dots' && (x + y * 3) % 9 === 0) return acc[t]; if (p === 'chevron' && (Math.floor((Math.abs(x - cx) + y) / 3) % 4 === 0)) return acc[t]; return rp[t]; };
  const dressShade = (rp, acc, y0, hemY) => (x, y, t) => { const col = patC(x, y, t, rp, acc); return L.pattern === 'trim' && y >= hemY - 2 ? acc[t] : col; };

  /* ===== 1. capa trasera ===== */
  const H1 = buildHair(G);
  if (tail !== 'none') {
    const tp = tail === 'yes' ? skin : ramp(L.hairColor), x0 = cx + hipHW * .5, y0 = hipY - 2;
    if (tail === 'yes') { cap(B, x0, y0, cx + hipHW + 9, y0 + 18, 2.4, 1.8, tp); cap(B, cx + hipHW + 9, y0 + 18, cx + hipHW + 15, ankleY - 8, 1.8, 1.2, tp); cap(B, cx + hipHW + 15, ankleY - 8, cx + hipHW + 17, ankleY - 14, 1.2, 2.6, tp); ell(B, cx + hipHW + 17, ankleY - 15, 3, 2.6, ramp('#7a2a3a')); }
    else { const big = tail === 'fox' ? 1.7 : tail === 'wolf' ? 1.4 : 1; cap(B, x0, y0, cx + hipHW + 10, y0 + 14, 2.6, 3.5 * big, tp); cap(B, cx + hipHW + 10, y0 + 14, cx + hipHW + 16, ankleY - 14, 3.5 * big, 4 * big, tp); ell(B, cx + hipHW + 16, ankleY - 14, 3.8 * big, 4.2 * big, tail === 'fox' ? ramp('#f4ede0') : tp); }
  }
  if (L.cape) { const cpR = ramp(L.capeColor || L.cloth3); rows(B, shY - 1, ankleY + 2, cx, y => interp([[shY - 1, shHW * .8], [chestY, shHW * 1.08], [ankleY + 2, shHW * 1.5 + 5]], y), cpR, { fn: (x, y, t, rp) => { const w = Math.sin((x - cx) * .55) * 1.2; return rp[clamp(t + (y > ankleY - 4 ? 1 : 0) + (Math.abs(Math.sin((x - cx + w) * .5)) < .12 ? 1 : 0), 0, 3)]; } }); }
  if (L.hat === 'hood') { const hc = c1; rows(B, top - 2, shY + hh * .5, cx, y => interp([[top - 2, rx * .3], [top + hh * .3, rx + 4.5], [chin, rx + 5], [shY + hh * .5, shHW * .95]], y), hc, { fn: (x, y, t, rp) => rp[Math.max(t, 1)] }); }
  if (L.beastEars && L.beastEars !== 'none') beastEars(G, L.beastEars, ramp(L.hairColor), skin);
  paintHair(G, H1, 'back');

  /* ===== 2. piernas y pies ===== */
  const legMode = L.legwear !== 'auto' ? L.legwear : (outfit === 'furs' ? 'shorts' : 'pants'), skirtLong = none && (outfit === 'robe'), dressy = none && (outfit === 'dress'), coat = none && outfit === 'coat';
  const covered = skirtLong || (coat && false);
  for (const side of [LEFT, RIGHT]) {
    const x = cx + side * hipHW * .45, kx = x + side * .6, ax = x + side * .4;
    const pantsRp = plate ? METAL : (worn && !chain && !splint && !breast) ? (leather || padded ? ramp('#6a4a2a') : c2) : c2;
    cap(B, x, crotch - 3, kx, kneeY, thR, thR * .78, skin); cap(B, kx, kneeY, ax, ankleY - 3, thR * .78, thR * .5, skin);
    if (!covered) {
      const wide = outfit === 'gi' && none;
      if (legMode === 'pants' || legMode === 'leggings') { cap(B, x, crotch - 3, kx, kneeY, thR + .5, thR * .8 + (wide ? 1.4 : 0), legMode === 'leggings' ? c3 : pantsRp); cap(B, kx, kneeY, ax, ankleY - 3, thR * .8 + (wide ? 1.4 : .1), thR * .56 + (wide ? 2 : 0), legMode === 'leggings' ? c3 : pantsRp); }
      else if (legMode === 'shorts') cap(B, x, crotch - 3, kx, crotch + H * .1, thR + .5, thR * .95, pantsRp);
      else if (legMode === 'stockings') { cap(B, kx, kneeY - H * .12, kx, kneeY, thR * .84, thR * .8, c3); cap(B, kx, kneeY, ax, ankleY - 3, thR * .8, thR * .52, c3); cap(B, x, crotch - 3, kx, crotch + H * .08, thR + .5, thR * .95, pantsRp); }
    }
    // pies / botas
    const bm = L.boots, fy = GROUND - 2, bc = plate || splint ? METAL : bootRp;
    if (bm === 'none') { ell(B, ax + side * 1.2, fy, thR * .7, 2.4, skin); }
    else if (bm === 'sandals') { ell(B, ax + side * 1.2, fy, thR * .7, 2.4, skin); B.line(ax - 2, fy - 1, ax + 2, fy - 1, bc[2]); }
    else if (bm === 'shoes') { cap(B, ax, ankleY - 4, ax, fy - 1, thR * .52, thR * .52, skin); ell(B, ax + side * 1.4, fy, thR * .8, 2.8, bc); }
    else { const hgt = bm === 'tall' ? H * .24 : bm === 'boots' ? H * .1 : H * .06; cap(B, ax, ankleY - hgt, ax, fy - 1, thR * (bm === 'tall' ? .72 : .6), thR * .6, bc); ell(B, ax + side * 1.5, fy, thR * .85, 3, bc); B.line(ax - thR * .6, ankleY - hgt + 1, ax + thR * .6, ankleY - hgt + 1, mix(bc[0], [255, 255, 255], .1)); }
    if (plate || splint) cap(B, kx, kneeY - 2, ax, ankleY - 4, thR * .78, thR * .6, METAL), ell(B, kx, kneeY, thR * .85, 3, METAL);
    if (chain && armor === 'chainmail') rows(B, crotch, kneeY - 2, x, y => thR + .6, ramp('#8a909a'), { fn: (xx, yy, t, rp) => rp[(xx + yy) % 2 ? Math.max(t, 1) : Math.min(3, t + 1)] });
  }
  /* ===== 3. cuello y torso ===== */
  rows(B, chin - 4, shY + 3, cx, () => nHW, skin, { fn: (x, y, t, rp) => rp[y < chin + 3 ? 3 : y < chin + 5 ? 2 : Math.max(1, t)] });
  // base de piel en el torso (bajo la ropa)
  rows(B, shY - 2, crotch + 2, cx, tHW, skin);
  const skirtY1 = dressy ? kneeY + H * .04 : skirtLong ? ankleY + 1 : coat ? kneeY + H * .02 : null;
  const hem = none ? ({ tunic: hipY + H * .06, robe: ankleY + 1, dress: waistY, vest: hipY + H * .03, gi: hipY + H * .02, coat: kneeY, noble: hipY + H * .045, furs: waistY - 2, jerkin: hipY + H * .01 }[outfit] || hipY + H * .05) : (heavy || plate ? hipY + H * .05 : chain && armor === 'chainshirt' ? hipY + H * .04 : hipY + H * .035);
  const torsoRp = !none ? (plate || splint || breast ? METAL : chain ? ramp('#8a909a') : leather ? LEATHER : hide ? FUR : padded ? ramp('#c9b88a') : c1) : (outfit === 'vest' ? ramp('#ece4d2') : outfit === 'furs' ? skin : outfit === 'jerkin' ? LEATHER : c1);
  const accRp = c3;
  if (none && outfit === 'furs') { /* torso desnudo + manto */ }
  else rows(B, shY - 1, hem, cx, y => tHW(y) + (y > hipY ? (outfit === 'tunic' || outfit === 'coat' || outfit === 'noble' ? 1 : 0) : 0), torsoRp, { fn: (x, y, t, rp) => {
    if (!none) return chain ? rp[(x + y) % 2 ? Math.max(t, 1) : Math.min(3, t + 1)] : padded ? (((x + y) % 6 === 0 || (x - y + 60) % 6 === 0) ? rp[Math.min(3, t + 1)] : rp[t]) : splint ? (Math.floor((y - shY) / 4) % 2 ? rp[Math.min(3, t + 1)] : rp[t]) : rp[t];
    if (outfit === 'vest' && Math.abs(x + .5 - cx) > 4 + (y - shY) * .03) return c1[t];
    return dressShade(rp, accRp, shY, hem)(x, y, t);
  } });
  // plegues / costuras
  if (none && outfit !== 'furs' && outfit !== 'vest') { for (let y = Math.round(chestY + 3); y < hem - 2; y += 6) { B.blend(cx - 6 + hash(y, 1, 1) * 12, y, torsoRp[3], .45); B.blend(cx + 5 + hash(y, 2, 1) * 5, y + 1, torsoRp[3], .35); } }
  if (none) clothDetails();
  function clothDetails() {
    const col = accRp, ctr = Math.round(cx);
    if (outfit === 'tunic' || outfit === 'coat' || outfit === 'noble') { for (let y = Math.round(shY + 1); y < chestY + 3; y++) { B.set(ctr - 1 + (y % 2), y, col[3]); } B.set(ctr, shY, skin[2]); B.set(ctr - 1, shY, skin[2]); B.set(ctr + 1, shY, skin[2]); B.set(ctr, shY + 1, skin[3]); }
    if (outfit === 'noble') { for (let y = Math.round(shY + 4); y < waistY; y += 4) { B.set(ctr - 2, y, GOLD[1]); B.set(ctr + 1, y, GOLD[1]); } for (let x = -Math.round(nHW + 3); x <= nHW + 3; x++) B.set(ctr + x, shY - 1, GOLD[1]); }
    if (outfit === 'gi') { for (let i = 0; i < 20; i++) { const y = Math.round(shY + 1 + i), x = ctr - 6 + Math.round(i * .45); B.set(x, y, c3[1]); B.set(x + 1, y, c3[2]); } for (let i = 0; i < 12; i++) { B.set(ctr + 5 - Math.round(i * .4), Math.round(shY + 1 + i), c3[2]); } }
    if (outfit === 'robe' || outfit === 'dress') { B.line(ctr - 1, shY + 1, ctr - 1, waistY, c1[3]); for (let x = -5; x <= 5; x++) B.set(ctr + x, Math.round(shY + 1 + Math.abs(x) * .4), skin[2]); }
    if (outfit === 'vest') { for (let y = Math.round(shY + 2); y < hem; y++) { B.set(ctr - 4 - Math.round((y - shY) * .03), y, c1[3]); B.set(ctr + 3 + Math.round((y - shY) * .03), y, c1[3]); } for (let y = Math.round(shY + 6); y < waistY; y += 4) B.set(ctr, y, GOLD[1]); }
    if (outfit === 'jerkin') { for (let y = Math.round(shY + 2); y < waistY + 4; y += 3) { B.set(ctr - 1, y, GOLD[2]); B.set(ctr + 1, y, GOLD[2]); B.set(ctr, y + 1, LEATHER[3]); } }
    if (L.pattern === 'emblem') { const ey = Math.round(chestY + 4); for (let i = -2; i <= 2; i++) { B.set(ctr + i, ey, accRp[1]); B.set(ctr, ey + i, accRp[1]); } B.set(ctr, ey, accRp[0]); }
    // escote (femenino)
    if (bust >= 3 && s > .4 && outfit !== 'jerkin') { B.set(ctr, Math.round(chestY + 2), torsoRp[3]); B.set(ctr, Math.round(chestY + 3), torsoRp[3]); }
  }
  // falda / bata / abrigo inferior
  if (none && (skirtY1 || outfit === 'tunic' || outfit === 'noble')) {
    const flare = dressy ? 1.45 : skirtLong ? 1.3 : coat ? 1.1 : 1.0, y0 = waistY, y1 = skirtY1 || hem, rpS = dressy ? c2 : c1;
    if (skirtY1) rows(B, y0, y1, cx, y => interp([[y0, waistHW * 1.02], [hipY, hipHW * 1.1], [y1, hipHW * flare + (dressy ? 5 : 3)]], y), rpS, { fn: (x, y, t, rp) => { let k = t; const f = Math.sin((x - cx) * (dressy ? .6 : .5)); if (f > .55) k = Math.min(3, k + 1); if (y > y1 - 2 && ((x + y) % 3 === 0)) return null; const base = patC(x, y, k, rp, accRp); return (L.pattern === 'trim' && y >= y1 - 3) ? accRp[k] : base; } });
    if (coat) for (let y = Math.round(waistY); y < y1; y++) B.set(cx, y, c1[3]);
  }
  if (none && outfit === 'furs') { // manto de pieles + taparrabos
    rows(B, shY - 2, chestY + 2, cx, y => interp([[shY - 2, shHW * .8], [shY + H * .04, shHW * 1.12], [chestY + 2, shHW * .9]], y), FUR, { fn: (x, y, t, rp) => (y > chestY - 1 && (x + y) % 3 === 0) ? null : rp[t] });
    rows(B, hipY - 2, hipY + H * .08, cx, y => hipHW * 1.02, FUR, { fn: (x, y, t, rp) => (y > hipY + H * .06 && (x % 3 === 0)) ? null : rp[t] });
  }
  // cinturón / faja
  const beltOn = L.belt !== 'none' && (none ? !['robe', 'dress', 'furs'].includes(outfit) || L.belt === 'sash' : true);
  if (beltOn || (none && (outfit === 'robe' || outfit === 'gi'))) {
    const isSash = L.belt === 'sash' || (none && (outfit === 'robe' || outfit === 'gi')) || !none && false, by = Math.round(waistY + 1);
    rows(B, by - 1, by + (isSash ? 3 : 1), cx, y => waistHW + (y - by) * .5 + 1, isSash ? c3 : LEATHER, { fn: (x, y, t, rp) => rp[Math.max(1, t)] });
    if (!isSash) { B.set(cx, by, GOLD[0]); B.set(cx + 1, by, GOLD[1]); B.set(cx, by + 1, GOLD[2]); B.set(cx + 1, by + 1, GOLD[2]); } else { B.set(cx - waistHW + 3, by + 2, c3[3]); B.line(cx - waistHW + 3, by + 3, cx - waistHW + 1, by + 7, c3[2]); B.line(cx - waistHW + 4, by + 3, cx - waistHW + 4, by + 8, c3[2]); }
    if (L.belt === 'pouch' && !isSash) { ell(B, cx + waistHW * .6, by + 4, 3.4, 3.8, LEATHER); B.set(cx + waistHW * .6, by + 2, GOLD[1]); }
  }
  if (L.belt === 'bandolier') { for (let i = 0; i < Math.round(chestY - shY + 12); i++) { const x = Math.round(cx - shHW * .75 + i * (shHW * 1.4 / (chestY - shY + 12))), y = Math.round(shY + 2 + i); if (Math.abs(x - cx) < tHW(y)) { B.set(x, y, LEATHER[1]); B.set(x + 1, y, LEATHER[2]); if (i % 5 === 2) B.set(x, y + 1, GOLD[1]); } } }
  /* armadura sobre el torso */
  if (worn) armorDetails();
  function armorDetails() {
    const ctr = Math.round(cx);
    if (plate || breast || splint) {
      for (let y = Math.round(shY + 2); y < waistY; y++) { const w = tHW(y); B.set(ctr, y, METAL[0]); B.set(ctr - 1, y, METAL[0]); if (plate || breast) { B.set(ctr + 1, y, METAL[2]); } }
      for (const sd of [-1, 1]) for (let i = 0; i < 6; i++) B.set(cx + sd * (tHW(chestY - 1) * .6) + i * sd * .2, chestY + 2 - i * .4 + 1, METAL[3]);
      rows(B, waistY + 1, hipY + H * .045, cx, y => waistHW * 1.02 + (y - waistY) * .5, GOLD, { fn: (x, y, t, rp) => (y === Math.round(waistY + 1) ? rp[1] : (Math.floor(x / 4) % 2 ? METAL[2] : METAL[1])) });
      if (plate) for (let x = -Math.round(nHW + 2); x <= nHW + 2; x++) B.set(ctr + x, shY, METAL[1]);
    }
    if (leather) { for (let y = Math.round(shY + 1); y < waistY; y += 1) { B.set(ctr, y, LEATHER[3]); } for (let y = Math.round(shY + 4); y < waistY; y += 3) { B.set(ctr - 1, y, GOLD[1]); B.set(ctr + 1, y, GOLD[1]); } if (armor === 'studded') for (let y = Math.round(shY + 3); y < hipY; y += 4) for (let x = -Math.round(tHW(y)) + 3; x < tHW(y) - 2; x += 5) B.set(cx + x, y, METAL[0]); }
    if (hide) { for (let x = -Math.round(shHW); x <= shHW; x++) { if (hash(x, 1, 2) > .4) { B.set(cx + x, shY - 1, FUR[1]); B.set(cx + x, shY - 2, FUR[0]); } } for (let y = Math.round(hem) - 2; y <= hem; y++) for (let x = -Math.round(hipHW); x < hipHW; x++) if ((x + y) % 2 === 0) B.set(cx + x, y, FUR[2]); }
    if (chain) { for (let x = -Math.round(nHW + 3); x <= nHW + 3; x++) B.set(Math.round(cx + x), Math.round(shY), [196, 202, 212]); }
  }
  /* ===== 4. brazos ===== */
  for (const side of [LEFT, RIGHT]) {
    const a = A[side];
    cap(B, a.sx, a.sy, a.ex, a.ey, armR, armR * .88, skin); cap(B, a.ex, a.ey, a.wx, a.wy, armR * .88, armR * .64, skin);
    if (mus >= 3) { B.set(a.sx + side * -1, a.sy + 4, skin[0]); B.set(a.ex - side, a.ey - 3, skin[2]); }
    // mangas
    let sl = 0, rpS = c1, w0 = armR + .9, w1 = armR + .9;
    if (none) { sl = { tunic: 2.0, robe: 2, dress: .45, vest: 2, gi: 1.6, coat: 2, noble: 2, furs: 0, jerkin: 0 }[outfit]; rpS = outfit === 'vest' ? ramp('#ece4d2') : outfit === 'jerkin' ? LEATHER : c1; if (outfit === 'robe' || outfit === 'gi') { w0 = armR + 1.4; w1 = armR + 4; } if (outfit === 'noble') { w0 = armR + 2.2; w1 = armR + .9; } }
    else { sl = plate || splint ? 2 : chain ? (armor === 'chainmail' ? 2 : .75) : breast ? .5 : leather ? .6 : hide ? .5 : .5; rpS = plate || splint || breast ? METAL : chain ? ramp('#8a909a') : leather ? LEATHER : hide ? FUR : ramp('#c9b88a'); if (chain) { w0 = armR + .3; w1 = armR + .1; } }
    if (L.sleeves === 'none') sl = 0; else if (L.sleeves === 'short') sl = Math.min(sl || .5, .6); else if (L.sleeves === 'long') sl = Math.max(sl, 2);
    if (sl > 0) { sleeve(side, sl, rpS, w0, w1); if (!none && (plate || splint)) { ell(B, a.sx, a.sy + 1, armR + 3.6, armR + 2.6, METAL); B.set(a.sx - 1, a.sy - 1, METAL[0]); } if (none && L.pattern === 'trim' && sl >= 2) { const p = armPt(a, sl); ell(B, p[0], p[1], w1 + .2, 1.4, c3); } if (none && outfit === 'noble') { ell(B, a.sx + side * .5, a.sy + 1, armR + 3.2, armR + 2.4, c1); B.set(a.sx - 1, a.sy - 1, c1[0]); } }
    if (none && outfit === 'furs') { ell(B, a.sx + side * 1, a.sy + 1, armR + 3.6, armR + 2.4, FUR); for (let i = 0; i < 4; i++) B.set(a.sx - 3 + i * 2, a.sy + armR + 3, FUR[2]); }
    if (L.bracers === 'bracers' || L.bracers === 'both') { const p0 = armPt(a, 1.35), p1 = armPt(a, 1.95); cap(B, p0[0], p0[1], p1[0], p1[1], armR * .9, armR * .8, plate ? METAL : LEATHER); }
    if (L.bracers === 'bangles' || L.bracers === 'both') { const p = armPt(a, 1.95); ell(B, p[0], p[1], armR * .8, 1.2, GOLD); }
    if (L.tattoo === 'arm') { for (let i = 0; i < 4; i++) { const p = armPt(a, .3 + i * .16); B.set(p[0] + (i % 2 ? 1 : -1), p[1], [50, 60, 120]); B.set(p[0], p[1] + 1, [50, 60, 120]); } }
    // manos / guantes
    const gl = L.gloves !== 'none' || plate || splint; ell(B, a.wx + side * .5, a.wy + 2.4, armR * .78, armR * .95 + .8, gl ? (plate || splint ? METAL : gloveRp) : skin);
    if (L.gloves === 'fingerless' && !plate) B.set(a.wx + side * .5, a.wy + 4, skin[1]);
  }
  /* ===== 5. cabeza ===== */
  if (dragon) { /* aletas laterales */ for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) cap(B, cx + sd * (rx * .95), top + hh * (.34 + k * .12), cx + sd * (rx * 1.05 + 6 - k * 1.2), top + hh * (.26 + k * .12), 1.7, .6, skin); }
  drawEars(G, 1); drawFaceBase(G);
  if (dragon) { ell(B, cx, G.noseY + 1, rx * .62, hh * .15, skin); B.set(cx - 2, G.noseY - 1, skin[3]); B.set(cx + 2, G.noseY - 1, skin[3]); for (let i = -rx * .55; i <= rx * .55; i += 2) B.set(cx + i, G.noseY - hh * .22, skin[2]); for (const sd of [-1, 1]) for (let k = 0; k < 4; k++) B.set(cx + sd * (rx * .6 - k), top + hh * .5 - k * .5, skin[2]); G.L.pupil = 'slit'; }
  if (dragon || orc) { /* escamas/piel curtida */ for (let i = 0; i < 40; i++) { const x = cx + (hash(i, 1, 6) - .5) * rx * 1.7, y = top + hh * (.3 + hash(i, 2, 6) * .6); if (Math.abs(x - cx) < fw(y) - 1 && (dragon || hash(i, 3, 6) > .7)) B.blend(Math.round(x), Math.round(y), skin[3], .3); } }
  drawFeatures(G);
  if (L.earring && L.earring !== 'none' && G.earType !== 'none') for (const sd of [-1, 1]) { const ex = cx + sd * (rx * .96 + 2.4), ey = top + hh * .56 + 3.6; if (L.earring === 'stud') B.set(ex, ey, GOLD[0]); else if (L.earring === 'hoop') { for (let a = 0; a < 12; a++) B.set(ex + Math.cos(a / 12 * 6.28) * 2, ey + 1 + Math.sin(a / 12 * 6.28) * 2.4, GOLD[1]); } else { B.set(ex, ey, GOLD[1]); B.line(ex, ey + 1, ex, ey + 3, GOLD[2]); ell(B, ex, ey + 4.5, 1.3, 1.6, ramp('#d83a5a')); } }
  if (L.hair !== 'bald' && !dragon) { paintHair(G, H1, 'A'); }
  drawEars(G, 2);
  if (L.hair !== 'bald' && !dragon) { paintHair(G, H1, 'B'); }
  for (const t of G.ties) ell(B, t[0], t[1], t[2], t[2] * .8, ramp(L.accColor || L.cloth3));
  if (!dragon) drawBeard(G); else { for (let k = 0; k < 7; k++) { const x = cx + (k - 3) * (rx * .26); cap(B, x, top + hh * .08, x + (k - 3) * .5, top - hh * (.12 + (3 - Math.abs(k - 3)) * .06), 2.2, .6, ramp(darkSkin(L.skin))); } }
  paintHair(G, H1, 'A2');
  if (horns !== 'none') { const hr = ramp(L.hornColor || '#4a3036'); for (const sd of [-1, 1]) { const x0 = cx + sd * rx * .6, y0 = top + hh * .1; if (horns === 'curved') { cap(B, x0, y0, cx + sd * rx * 1.1, top - hh * .22, 2.8, 2, hr); cap(B, cx + sd * rx * 1.1, top - hh * .22, cx + sd * rx * 1.05, top - hh * .52, 2, .5, hr); } else if (horns === 'long') { cap(B, x0, y0, cx + sd * rx * 1.3, top - hh * .3, 2.8, 2, hr); cap(B, cx + sd * rx * 1.3, top - hh * .3, cx + sd * rx * 2, top - hh * .6, 2, .5, hr); } else if (horns === 'ram') { for (let a = 0; a < 10; a++) { const t = a / 10; cap(B, cx + sd * (rx * .8 + Math.sin(t * 5) * rx * .7), top + hh * (.28 + (1 - Math.cos(t * 5)) * .1), cx + sd * (rx * .8 + Math.sin((t + .1) * 5) * rx * .7), top + hh * (.28 + (1 - Math.cos((t + .1) * 5)) * .1), 2.6 - t * 1.6, 2.6 - t * 1.6, hr); } } else cap(B, x0, y0, x0 + sd * 3, top - hh * .26, 2.4, .6, hr); } }
  headgear();
  function headgear() {
    const hat = L.hat, ar = ramp(L.accColor || L.cloth3);
    if (L.helm || hat === 'helm') { const h = METAL; ell(B, cx, top + hh * .34, rx + 2.4, hh * .4, h); rows(B, top + hh * .3, top + hh * .62, cx, y => rx + 2.4, h, { fn: (x, y, t, rp) => (Math.abs(x + .5 - cx) < fw(y) - 1.5 && y > top + hh * .32) ? null : rp[t] }); for (let x = -Math.round(rx + 2); x <= rx + 2; x++) B.set(cx + x, top + hh * .32, GOLD[1]); for (let y = top + hh * .3; y < top + hh * .66; y++) { B.set(cx - 1, y, h[1]); B.set(cx, y, h[1]); } B.set(cx - 2, top + hh * .1, h[0]); B.set(cx - 3, top + hh * .14, h[0]); }
    else if (hat === 'hood') { const hc = c1, rim = new Mask(); rim.ell(cx, top + hh * .45, rx + 4.5, hh * .62 + 3.4); const hole = new Mask(); hole.ell(cx, top + hh * .56, rx + .6, hh * .56); rim.subtract(hole); rim.clipBy((x, y) => y < chin + 2); for (let y = rim.y0; y <= rim.y1; y++) for (let x = rim.x0; x <= rim.x1; x++) if (rim.has(x, y)) { const nx = (x - cx) / (rx + 5); B.set(x, y, hc[clamp(nx > .6 ? 2 : nx < -.7 ? 0 : 1, 0, 3)]); } }
    else if (hat === 'wizard') { const hc = c1; ell(B, cx, top + hh * .2, rx + 9, 3.4, hc); rows(B, top - hh * 1.05, top + hh * .2, cx, y => interp([[top - hh * 1.05, .5], [top + hh * .2, rx + 1]], y), hc, { off: y => (1 - (y - (top - hh * 1.05)) / (hh * 1.25)) * 7 }); for (let x = -Math.round(rx + 1); x <= rx + 1; x++) { B.set(cx + x, top + hh * .1, ar[1]); B.set(cx + x, top + hh * .1 + 1, ar[2]); } B.set(cx + 4, top + hh * .1, GOLD[0]); }
    else if (hat === 'beret') { ell(B, cx - 2, top + hh * .06, rx + 3, hh * .2, c1); B.set(cx + 1, top - hh * .14, c1[3]); B.set(cx + 1, top - hh * .16, c1[2]); }
    else if (hat === 'cap') { ell(B, cx, top + hh * .22, rx + 2, hh * .28, c1); rows(B, top + hh * .2, top + hh * .3, cx, y => rx + 3.5, c1, { off: () => 0 }); B.line(cx - rx - 3, top + hh * .3, cx + rx + 3, top + hh * .3, c1[3]); }
    else if (hat === 'straw') { ell(B, cx, top + hh * .22, rx + 11, 3.8, ramp('#d8b860')); ell(B, cx, top + hh * .0, rx * .8, hh * .24, ramp('#e0c470')); for (let x = -Math.round(rx * .8); x <= rx * .8; x++) B.set(cx + x, top + hh * .14, ar[1]); }
    const ha = L.hairAcc, ac = ramp(L.accColor || L.cloth3);
    if (ha === 'ribbon') { const x = cx + rx * .72, y = top + hh * .12; for (const sd of [-1, 1]) cap(B, x, y, x + sd * 6, y - 3, 1, 3.4, ac), cap(B, x, y, x + sd * 5, y + 4, 1, 3, ac); ell(B, x, y, 1.8, 1.8, ac); B.set(x - 1, y - 1, ac[0]); }
    else if (ha === 'headband') { for (let i = -Math.round(rx); i <= rx; i++) { const u = i / rx, y = top + hh * (.22 + .22 * u ** 2.4); B.set(cx + i, y, ac[1]); B.set(cx + i, y + 1, ac[2]); B.set(cx + i, y - 1, ac[0]); } }
    else if (ha === 'clip') { for (let k = 0; k < 2; k++) { B.line(cx - rx * .6 + k * 3, top + hh * .18 + k * 2, cx - rx * .6 + k * 3 + 4, top + hh * .3 + k * 2, GOLD[1]); B.set(cx - rx * .6 + k * 3, top + hh * .18 + k * 2 - 1, ac[0]); } }
    else if (ha === 'flower') { const x = cx - rx * .75, y = top + hh * .32; for (let k = 0; k < 5; k++) { const an = k * 1.2566; ell(B, x + Math.cos(an) * 2.4, y + Math.sin(an) * 2.4, 1.8, 1.8, ac); } ell(B, x, y, 1.3, 1.3, GOLD); }
    else if (ha === 'circlet') { for (let i = -Math.round(rx * .95); i <= rx * .95; i++) { const u = i / rx, y = top + hh * (.25 + .2 * u ** 2.4); B.set(cx + i, y, GOLD[1]); B.set(cx + i, y - 1, GOLD[0]); } ell(B, cx, top + hh * .25, 2, 2.4, ramp('#5ad8e8')); B.set(cx - 1, top + hh * .25 - 1, [255, 255, 255]); }
    else if (ha === 'bandana') { for (let i = -Math.round(rx + 1); i <= rx + 1; i++) { const u = i / rx, y = top + hh * (.26 + .2 * u ** 2.4); for (let k = 0; k < 4; k++) B.set(cx + i, y + k, ac[k === 0 ? 0 : k === 3 ? 2 : 1]); } cap(B, cx + rx, top + hh * .4, cx + rx + 7, top + hh * .55, 2.4, 1.2, ac); cap(B, cx + rx, top + hh * .4, cx + rx + 6, top + hh * .25, 2.4, 1.2, ac); }
    else if (ha === 'tiara') { for (let i = -3; i <= 3; i++) { const y = top + hh * .14 - (3 - Math.abs(i)) * 1.1; B.set(cx + i * 2, y, GOLD[1]); B.set(cx + i * 2, y + 1, GOLD[2]); B.set(cx + i * 2, y - 1, i % 2 ? GOLD[0] : ramp('#e84a8a')[1]); } for (let i = -6; i <= 6; i++) B.set(cx + i, top + hh * .14 + 1, GOLD[2]); }
    else if (ha === 'feather') { cap(B, cx + rx * .8, top + hh * .1, cx + rx * 1.6, top - hh * .4, 1.8, .4, ac); B.line(cx + rx * .8, top + hh * .1, cx + rx * 1.6, top - hh * .4, ac[3]); }
  }
  /* ===== 6. adornos del cuello / capa / bufanda ===== */
  if (L.neck === 'choker') { for (let i = -Math.round(nHW); i < nHW; i++) B.set(cx + i, chin + 3, [30, 24, 34]); B.set(cx, chin + 4, GOLD[1]); }
  else if (L.neck === 'pendant' || L.neck === 'amulet') { for (let i = 0; i < 10; i++) { B.set(cx - 5 + i * .5 * 1, shY - 1 + Math.abs(i - 5) * -.1 + (5 - Math.abs(i - 5)) * .7, GOLD[1]); } ell(B, cx, shY + 7, L.neck === 'amulet' ? 2.4 : 1.6, L.neck === 'amulet' ? 2.8 : 2, ramp(L.neck === 'amulet' ? '#4ab0e8' : '#d83a5a')); }
  else if (L.neck === 'chain') { for (let i = 0; i < 12; i++) B.set(cx - 6 + i, shY + 1 + Math.round(4 - Math.abs(i - 6) * -.5 - 4 + (6 - Math.abs(i - 6)) * .5), GOLD[1]); }
  else if (L.neck === 'collar') { rows(B, chin + 1, chin + 5, cx, () => nHW + 1.2, c3, { fn: (x, y, t, rp) => rp[Math.max(1, t)] }); }
  if (L.scarf) { const sc = ramp(L.scarfColor || L.cloth3); rows(B, chin + 1, chin + 7, cx, y => nHW + 3.4 - (y - chin) * .1, sc, { fn: (x, y, t, rp) => rp[((x + y) % 4 === 0 ? Math.min(3, t + 1) : t)] }); cap(B, cx + 3, chin + 6, cx + 6, chin + 22, 2.6, 2.4, sc); B.set(cx + 6, chin + 23, sc[3]); }
  if (L.cape) { const cpR = ramp(L.capeColor || L.cloth3); for (const sd of [-1, 1]) ell(B, cx + sd * (shHW * .78), shY + 2, 4.2, 3.4, cpR); ell(B, cx, shY + 4, 2, 2, GOLD); B.set(cx - 1, shY + 3, GOLD[0]); }
  /* ===== 7. escudo y arma ===== */
  const aR = A[RIGHT], aL = A[LEFT];
  if (c.shield) { const sx = aR.wx + 5, sy = aR.wy - 6, r = H * .1, sh = ramp(L.shieldColor || L.cloth1), rim = plate || heavy ? METAL : GOLD; ell(B, sx, sy, r, r * 1.15, WOOD); ell(B, sx, sy, r - 1.5, r * 1.15 - 1.5, sh); for (let a = 0; a < 40; a++) { const an = a / 40 * 6.283; B.set(sx + Math.cos(an) * r, sy + Math.sin(an) * r * 1.15, rim[a % 4 ? 1 : 0]); } B.line(sx - r + 2, sy, sx + r - 2, sy, ramp(L.cloth3)[1]); B.line(sx, sy - r, sx, sy + r, ramp(L.cloth3)[1]); ell(B, sx, sy, 2.4, 2.4, rim); B.set(sx - 1, sy - 1, [255, 255, 255]); ell(B, aR.wx + 1.5, aR.wy + 2.4, armR * .8, armR * 1, skin); }
  weapon(c.weapon, aL.wx - 1, aL.wy + 3);
  function weapon(w, hx, hy) {
    const blade = (len, wd, rp = METAL) => { for (let y = 0; y < len; y++) { const t = y / len, ww = wd * (1 - Math.pow(t, 4) * .9) * .5; for (let x = -Math.ceil(ww); x <= Math.ceil(ww); x++) if (Math.abs(x + .5) <= ww + .2) B.set(hx + x, hy - 6 - y, rp[x < 0 ? 0 : x === 0 ? 1 : 2]); } };
    const hilt = (len = 6) => { cap(B, hx, hy + 3, hx, hy - 3, 1.4, 1.4, LEATHER); ell(B, hx, hy + 4, 1.8, 1.6, GOLD); B.line(hx - 4, hy - 5, hx + 4, hy - 5, GOLD[1]); B.line(hx - 4, hy - 4, hx + 4, hy - 4, GOLD[2]); };
    const len = H * .26;
    if (['longsword', 'shortsword', 'rapier', 'scimitar', 'dagger', 'greatsword'].includes(w)) { const l = w === 'dagger' ? H * .1 : w === 'shortsword' ? H * .18 : w === 'greatsword' ? H * .42 : w === 'rapier' ? H * .3 : H * .26; hilt(); blade(l, w === 'greatsword' ? 5 : w === 'rapier' ? 2 : w === 'scimitar' ? 4 : 3.4); if (w === 'scimitar') for (let i = 0; i < l * .5; i++) B.set(hx + 2 + Math.round(Math.pow(i / (l * .5), 2) * 3), hy - 6 - i - l * .5, METAL[1]); }
    else if (['handaxe', 'greataxe'].includes(w)) { const l = w === 'greataxe' ? H * .46 : H * .22; cap(B, hx, hy + 6, hx, hy - l, 1.3, 1.3, WOOD); const hd = w === 'greataxe' ? 9 : 5; for (let y = -hd; y <= hd; y++) { const ww = Math.round((hd * 1.1 - Math.abs(y)) * .9); for (let x = 0; x < ww; x++) B.set(hx + 1 + x, hy - l + 2 + y, METAL[x < 1 ? 0 : x < ww - 1 ? 1 : 2]); } if (w === 'greataxe') for (let y = -hd; y <= hd; y++) { const ww = Math.round((hd * 1.1 - Math.abs(y)) * .9); for (let x = 0; x < ww; x++) B.set(hx - 2 - x, hy - l + 2 + y, METAL[x < 1 ? 2 : x < ww - 1 ? 1 : 0]); } }
    else if (['club', 'mace', 'warhammer'].includes(w)) { const l = H * .2; cap(B, hx, hy + 5, hx, hy - l, 1.4, 1.4, WOOD); if (w === 'club') ell(B, hx, hy - l, 3.2, 5, WOOD); else if (w === 'mace') { ell(B, hx, hy - l - 1, 3.4, 3.4, METAL); for (let a = 0; a < 6; a++) B.set(hx + Math.cos(a) * 4.4, hy - l - 1 + Math.sin(a) * 4.4, METAL[2]); } else { rows(B, hy - l - 3, hy - l + 3, hx + 1, () => 5.2, METAL); } }
    else if (w === 'quarterstaff') { cap(B, hx, hy + 6, hx, hy - H * .5, 1.5, 1.5, WOOD); const orb = ['wizard', 'sorcerer', 'warlock', 'druid', 'cleric'].includes(c.classId); if (orb) { ell(B, hx, hy - H * .5 - 3, 3.4, 3.4, ramp(L.accColor || '#5ad8e8')); B.set(hx - 1, hy - H * .5 - 4, [255, 255, 255]); } }
    else if (['spear', 'javelin'].includes(w)) { cap(B, hx, hy + 8, hx, hy - H * .5, 1.2, 1.2, WOOD); for (let y = 0; y < 9; y++) { const ww = (9 - y) * .22; for (let x = -2; x <= 2; x++) if (Math.abs(x + .5) <= ww + .5) B.set(hx + x, hy - H * .5 - y, METAL[x < 0 ? 0 : 1]); } }
    else if (['shortbow', 'longbow'].includes(w)) { const l = w === 'longbow' ? H * .4 : H * .28; for (let t = -l; t <= l; t += .5) B.set(Math.round(hx - 3 + 6 * (1 - (t / l) ** 2)), Math.round(hy - 6 + t), WOOD[Math.abs(t) % 2 < 1 ? 1 : 2]); B.line(hx - 3, hy - 6 - l, hx - 3, hy - 6 + l, [226, 220, 204]); }
    else if (w === 'lightxbow') { cap(B, hx - 5, hy - 3, hx + 5, hy - 3, 1.3, 1.3, WOOD); cap(B, hx, hy - 7, hx, hy + 2, 1.2, 1.2, METAL); B.line(hx - 5, hy - 3, hx, hy - 7, [226, 220, 204]); B.line(hx + 5, hy - 3, hx, hy - 7, [226, 220, 204]); }
    else if (w === 'sling') { B.line(hx, hy, hx - 5, hy - 12, LEATHER[1]); ell(B, hx - 5, hy - 12, 1.7, 1.7, METAL); }
  }
  /* ===== 8. contorno y metadatos ===== */
  const out = outline(B), cv = toCanvas(out);
  if (c.hp <= 0) { const g = cv.getContext('2d'); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(60,60,70,.55)'; g.fillRect(0, 0, SW, SH); }
  cv.meta = { head: { x: cx, y: hcy, r: rx }, top, H, hh, headW: rx * 2, colors: { hair: L.hairColor, skin: L.skin, c1: L.cloth1, c2: L.cloth2, c3: L.cloth3, eye: L.eyeColor } };
  return cv;
}
function darkSkin(h) { return '#' + mix(hexRGB(h), [20, 40, 30], .3).map(v => v.toString(16).padStart(2, '0')).join(''); }
function beastEars(G, type, hairRp, skin) {
  const { B, cx, top, hh, rx } = G, inner = ramp('#e89aa8');
  for (const sd of [-1, 1]) {
    const bx = cx + sd * rx * .62, by = top + hh * .12;
    if (type === 'cat' || type === 'fox' || type === 'wolf') { const hgt = type === 'fox' ? hh * .5 : type === 'wolf' ? hh * .42 : hh * .36, wd = type === 'cat' ? 6.5 : 6; const M = new Mask(); M.poly([[bx - wd, by + 3], [bx + sd * 2, by - hgt], [bx + wd, by + 3]]); for (let y = M.y0; y <= M.y1; y++) for (let x = M.x0; x <= M.x1; x++) if (M.has(x, y)) B.set(x, y, hairRp[M.has(x + 1, y) && M.has(x, y + 1) ? 1 : 2]); const M2 = new Mask(); M2.poly([[bx - wd * .45, by + 2], [bx + sd * 1.6, by - hgt * .6], [bx + wd * .45, by + 2]]); for (let y = M2.y0; y <= M2.y1; y++) for (let x = M2.x0; x <= M2.x1; x++) if (M2.has(x, y)) B.set(x, y, inner[1]); }
    else if (type === 'bunny') { cap(B, bx, by + 2, bx + sd * 2, by - hh * .8, 3, 3.4, hairRp); cap(B, bx, by, bx + sd * 2, by - hh * .65, 1.4, 1.8, inner); }
    else if (type === 'dog') { cap(B, cx + sd * (rx * .8), top + hh * .12, cx + sd * (rx * 1.35), top + hh * .6, 3.4, 3, hairRp); }
  }
}
export const spriteCache = new Map();
export function spriteFor(c) {
  const L = c.look || {}, key = JSON.stringify([c.raceId, c.classId, c.armor, c.shield, c.weapon, c.body, L, c.hp <= 0]);
  let cv = spriteCache.get(key); if (!cv) { cv = renderSprite(c); if (spriteCache.size > 60) spriteCache.clear(); spriteCache.set(key, cv); } return cv;
}
export function drawPortrait(g, cv, cx, cy, r) {
  const m = cv.meta, size = m.hh * 1.9; g.save(); g.beginPath(); g.arc(cx, cy, r, 0, 7); g.clip(); g.imageSmoothingEnabled = false;
  g.fillStyle = '#2a2018'; g.fillRect(cx - r, cy - r, r * 2, r * 2);
  g.drawImage(cv, m.head.x - size / 2, m.head.y - size * .5, size, size, cx - r, cy - r, r * 2, r * 2); g.restore();
}
