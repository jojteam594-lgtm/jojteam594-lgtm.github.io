// Fichas del tablero: jugadores chibi (con los colores del personaje) y monstruos simples pero reconocibles.
import { Buf, ramp, mix, hexRGB, hash, clamp, ell, cap, rows, outline, toCanvas, lighten } from './gfx.js';
import { ensureLook } from './looks.js';

const TW = 32, TH = 40, GY = 38; // lienzo y suelo
export const MON_SCALE = { rat: .62, kobold: .75, bandit: 1, goblin: .8, skeleton: 1, zombie: 1, wolf: .95, gnoll: 1.12, orc: 1.15, spider: 1.2, bugbear: 1.28, bear: 1.35, ogre: 1.75, owlbear: 1.95 };
const METAL = [[238, 244, 252], [172, 182, 198], [108, 120, 140], [56, 64, 84]], WOOD = ramp('#8a5a30'), BONE = ramp('#e6dcc0'), EYEY = [255, 224, 70], RED = [230, 60, 50], WHITE = [250, 248, 244], BLACK = [22, 14, 26];
const px = (B, x, y, c) => B.set(x, y, c);
const eyes = (B, x, y, gap, c = BLACK, sz = 1) => { for (const s of [-1, 1]) for (let i = 0; i < sz; i++) for (let j = 0; j < sz; j++) px(B, x + s * gap / 2 - (s > 0 ? 0 : sz - 1) + i * 1, y + j, c); };
const blade = (B, x, y, len, c = METAL, w = 1) => { for (let i = 0; i < len; i++) for (let k = 0; k < w; k++) px(B, x + k, y - i, c[k ? 2 : 1]); px(B, x, y - len, c[0]); };
const stick = (B, x, y1, y2, rp = WOOD) => { for (let y = y2; y <= y1; y++) { px(B, x, y, rp[1]); px(B, x + 1, y, rp[2]); } };
const legs = (B, cx, y0, y1, w, rp, gap = 3) => { for (const s of [-1, 1]) cap(B, cx + s * gap, y0, cx + s * gap, y1, w, w * .9, rp); };
const arms = (B, cx, y0, sp, len, w, rp, hand) => { for (const s of [-1, 1]) { cap(B, cx + s * sp, y0, cx + s * (sp + 1), y0 + len, w, w * .85, rp); if (hand) ell(B, cx + s * (sp + 1), y0 + len + 1, w * .9, w * .9, hand); } };

/* ---------- monstruos ---------- */
const MON = {
  rat(B) { const f = ramp('#8a7560'), pk = ramp('#e8a0a8'); cap(B, 22, 30, 29, 27, 1, .6, ramp('#d8a0a0')); cap(B, 29, 27, 30, 22, .6, .5, ramp('#d8a0a0')); ell(B, 17, 31, 8.5, 5.2, f); ell(B, 8, 31.5, 4.6, 3.6, f); ell(B, 4, 33, 2, 1.6, f); px(B, 2, 33, BLACK); px(B, 7, 29, RED); px(B, 8, 29, RED); ell(B, 9, 27, 2.4, 2.6, f); ell(B, 9, 27, 1.2, 1.5, pk); ell(B, 13, 27.5, 2.4, 2.6, f); ell(B, 13, 27.5, 1.2, 1.5, pk); for (const x of [8, 11, 20, 23]) cap(B, x, 34, x - 1, 37, 1, 1, f); px(B, 1, 31, [250, 250, 250]); px(B, 1, 32, [250, 250, 250]); },
  kobold(B) { const s = ramp('#c06a2a'), b = ramp('#8a4a20'); cap(B, 19, 29, 28, 33, 1.8, .8, s); legs(B, 16, 28, 36, 2, s, 3); ell(B, 13, 37.5, 3, 1.6, b); ell(B, 19, 37.5, 3, 1.6, b); ell(B, 16, 24, 5.6, 5.6, ramp('#6a3a2a')); arms(B, 16, 21, 6, 5, 1.6, s, s); ell(B, 16, 12, 6.6, 5.6, s); ell(B, 16, 15, 4.4, 3.2, ramp('#d88a4a')); px(B, 14, 15, BLACK); px(B, 18, 15, BLACK); cap(B, 10, 9, 8, 3, 1.6, .5, b); cap(B, 22, 9, 24, 3, 1.6, .5, b); eyes(B, 16, 11, 7, EYEY, 2); px(B, 11, 12, BLACK); px(B, 20, 12, BLACK); px(B, 15, 17, WHITE); px(B, 18, 17, WHITE); blade(B, 25, 26, 7); px(B, 25, 27, WOOD[1]); },
  bandit(B) { const sk = ramp('#e0b090'), cl = ramp('#5a4636'), dk = ramp('#2a2a34'); legs(B, 16, 28, 37, 2.4, dk, 3); ell(B, 13, 38, 3, 1.6, ramp('#2a1a10')); ell(B, 19, 38, 3, 1.6, ramp('#2a1a10')); rows(B, 17, 29, 16, y => 5.6 + (y - 17) * .1, cl); B.line(10, 25, 22, 25, ramp('#c8932f')[1]); arms(B, 16, 19, 6, 6, 1.8, cl, sk); ell(B, 16, 12, 6.6, 6, dk); ell(B, 16, 14.5, 5, 4.4, sk); for (let x = 11; x <= 21; x++) px(B, x, 14, [60, 40, 50]); ell(B, 16, 17, 5, 2.3, ramp('#403042')); px(B, 13, 14, WHITE); px(B, 19, 14, WHITE); px(B, 13, 15, BLACK); px(B, 19, 15, BLACK); cap(B, 25, 29, 28, 20, 1, 1, METAL); px(B, 28, 20, METAL[0]); },
  goblin(B) { const g = ramp('#6fae3c'), dk = ramp('#3a5a2a'); legs(B, 16, 29, 37, 2.2, ramp('#6a4a2a'), 3); ell(B, 13, 38, 3, 1.5, ramp('#3a2a1a')); ell(B, 19, 38, 3, 1.5, ramp('#3a2a1a')); rows(B, 20, 30, 16, y => 5, ramp('#8a5a30')); B.line(12, 26, 20, 26, [40, 24, 16]); arms(B, 16, 22, 6, 5, 1.6, g, g); ell(B, 16, 13, 7, 6, g); cap(B, 9, 12, 3, 8, 2.4, .6, g); cap(B, 23, 12, 29, 8, 2.4, .6, g); px(B, 5, 9, dk[1]); px(B, 27, 9, dk[1]); eyes(B, 16, 12, 7, EYEY, 2); eyes(B, 16, 13, 7, BLACK, 1); px(B, 16, 15, g[3]); for (let x = 14; x <= 18; x++) px(B, x, 17, BLACK); px(B, 14, 18, WHITE); px(B, 18, 18, WHITE); blade(B, 26, 27, 8, METAL, 2); px(B, 26, 28, WOOD[1]); px(B, 26, 29, WOOD[1]); },
  skeleton(B) { const b = BONE; for (const s of [-1, 1]) { cap(B, 16 + s * 3, 28, 16 + s * 3, 37, 1.3, 1, b); ell(B, 16 + s * 3.5, 38, 2.4, 1.2, b); } for (let y = 18; y < 28; y += 2) { for (let x = -4; x <= 4; x++) if (Math.abs(x) > 0) px(B, 16 + x, y, b[x < 0 ? 0 : 1]); } cap(B, 16, 18, 16, 29, 1, 1, b); ell(B, 16, 29, 4, 2, b); arms(B, 16, 19, 6, 8, 1.1, b, b); ell(B, 16, 11, 6, 5.6, b); ell(B, 16, 16.5, 3.8, 2.4, b); px(B, 13, 11, BLACK); px(B, 14, 11, BLACK); px(B, 13, 12, BLACK); px(B, 14, 12, BLACK); px(B, 18, 11, BLACK); px(B, 19, 11, BLACK); px(B, 18, 12, BLACK); px(B, 19, 12, BLACK); px(B, 16, 14, BLACK); px(B, 16, 15, BLACK); for (let x = 14; x <= 18; x += 2) px(B, x, 17, BLACK); px(B, 14, 12, RED); px(B, 19, 12, RED); blade(B, 26, 29, 9, [[200, 170, 130], [160, 120, 80], [120, 84, 54], [80, 54, 34]], 2); },
  zombie(B) { const s = ramp('#8fa874'), cl = ramp('#6a5a4a'), pn = ramp('#4a4a5a'); legs(B, 16, 28, 37, 2.4, pn, 3); ell(B, 13, 38, 3, 1.6, ramp('#3a2a20')); ell(B, 19, 38, 3, 1.6, ramp('#3a2a20')); rows(B, 17, 29, 16, y => 5.6, cl, { fn: (x, y, t, rp) => ((x * 7 + y * 3) % 9 === 0 ? null : rp[t]) }); for (const sd of [-1, 1]) { cap(B, 16 + sd * 6, 20, 16 + sd * 6, 25, 1.7, 1.6, cl); cap(B, 16 + sd * 6, 25, 16 + sd * 5, 30, 1.6, 1.3, s); ell(B, 16 + sd * 5, 31, 1.7, 1.7, s); } ell(B, 16, 12, 6.4, 6, s); px(B, 13, 12, RED); px(B, 19, 12, [230, 230, 120]); px(B, 13, 13, BLACK); px(B, 19, 13, BLACK); for (let x = 13; x <= 19; x++) px(B, x, 16, [60, 30, 40]); px(B, 15, 16, WHITE); px(B, 17, 16, WHITE); for (let x = 10; x <= 22; x++) if (hash(x, 3, 3) > .5) px(B, x, 7 + (x % 2), [70, 80, 60]); px(B, 11, 14, [120, 40, 50]); px(B, 12, 15, [120, 40, 50]); },
  wolf(B) { const f = ramp('#8a8a94'), lt = ramp('#c8c8d0'); cap(B, 24, 27, 30, 31, 2.2, 1.6, f); for (const x of [11, 14, 21, 24]) cap(B, x, 33, x, 38, 1.5, 1.2, f); ell(B, 18, 30, 8.5, 5, f); ell(B, 17, 33, 6, 2.4, lt); ell(B, 9, 26, 4.6, 4.2, f); cap(B, 5, 28, 2, 29, 2.2, 1.4, f); ell(B, 2, 29, 1.2, 1, BLACK); px(B, 6, 30, WHITE); px(B, 4, 31, WHITE); cap(B, 8, 23, 7, 19, 1.8, .4, f); cap(B, 12, 23, 13, 19, 1.8, .4, f); px(B, 8, 26, EYEY); px(B, 7, 26, BLACK); },
  gnoll(B) { const f = ramp('#c89a52'), dk = ramp('#7a4a22'); legs(B, 16, 28, 37, 2.4, ramp('#7a5a32'), 3); ell(B, 13, 38, 3, 1.6, f); ell(B, 19, 38, 3, 1.6, f); rows(B, 17, 29, 16, y => 5.6, ramp('#6a4a32')); arms(B, 16, 19, 6, 7, 1.8, f, f); ell(B, 16, 11, 6.4, 5.6, dk); cap(B, 10, 8, 8, 3, 1.8, .6, f); cap(B, 22, 8, 24, 3, 1.8, .6, f); ell(B, 16, 12, 5.4, 4.6, f); ell(B, 16, 16, 4, 2.8, ramp('#e0c080')); px(B, 15, 15, BLACK); px(B, 16, 15, BLACK); for (let x = 14; x <= 18; x++) px(B, x, 18, BLACK); px(B, 14, 19, WHITE); px(B, 18, 19, WHITE); eyes(B, 16, 11, 6, BLACK, 1); px(B, 12, 11, EYEY); px(B, 19, 11, EYEY); px(B, 11, 14, dk[2]); px(B, 21, 14, dk[2]); stick(B, 26, 37, 12, WOOD); blade(B, 26, 12, 3, METAL); },
  orc(B) { const g = ramp('#7a9a6a'), dk = ramp('#3a4a3a'); legs(B, 16, 29, 37, 2.8, ramp('#5a4a3a'), 3.4); ell(B, 12.5, 38, 3.4, 1.7, ramp('#2a1a10')); ell(B, 19.5, 38, 3.4, 1.7, ramp('#2a1a10')); rows(B, 17, 30, 16, y => 7 - (y - 17) * .12, ramp('#6a4a32')); arms(B, 16, 19, 8, 7, 2.4, g, g); ell(B, 16, 12.5, 6.6, 6, g); for (let x = 12; x <= 20; x++) { px(B, x, 6, BLACK); px(B, x, 7, [30, 20, 40]); } px(B, 14, 5, BLACK); px(B, 18, 5, BLACK); eyes(B, 16, 11, 7, RED, 1); for (let x = 12; x <= 20; x++) px(B, x, 10, dk[3]); px(B, 11, 11, dk[3]); px(B, 21, 11, dk[3]); px(B, 16, 14, g[3]); for (let x = 13; x <= 19; x++) px(B, x, 16, BLACK); px(B, 13, 15, WHITE); px(B, 19, 15, WHITE); px(B, 13, 14, WHITE); px(B, 19, 14, WHITE); stick(B, 27, 37, 14); for (let i = -2; i <= 2; i++) { for (let k = 0; k < 4 - Math.abs(i); k++) px(B, 28 + k, 14 + i, METAL[k === 0 ? 0 : 1]); } },
  spider(B) { const b = ramp('#3a2a3a'), l = ramp('#2a1a2a'); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const ay = 26 + i * 2.2, ex = 16 + s * (10 + (i === 1 || i === 2 ? 3 : 0)), ey = 22 + i * 4 - (i === 0 ? 3 : 0); cap(B, 16 + s * 4, ay, ex, ay - 4 - (i < 2 ? 2 : 0), 1, 1, l); cap(B, ex, ay - 4 - (i < 2 ? 2 : 0), ex + s * 1, Math.min(37, ey + 8), 1, .6, l); } ell(B, 16, 29, 7, 5.6, b); ell(B, 16, 22, 4.6, 4, b); for (const [x, y] of [[14, 21], [18, 21], [13, 22.6], [19, 22.6]]) px(B, x, y, RED); px(B, 15, 24, WHITE); px(B, 17, 24, WHITE); for (let i = 0; i < 4; i++) px(B, 14 + i, 29, [200, 60, 70]); px(B, 16, 32, [200, 60, 70]); },
  bugbear(B) { const f = ramp('#b8742a'), dk = ramp('#6a3a18'); legs(B, 16, 29, 37, 3, ramp('#5a3a22'), 3.6); ell(B, 12.5, 38, 3.5, 1.8, dk); ell(B, 19.5, 38, 3.5, 1.8, dk); rows(B, 17, 30, 16, y => 7.4, f, { fn: (x, y, t, rp) => (hash(x, y, 3) > .85 ? rp[Math.min(3, t + 1)] : rp[t]) }); arms(B, 16, 19, 8.4, 7, 2.6, f, f); ell(B, 16, 12.5, 7, 6.2, f); cap(B, 9, 10, 4, 5, 2.6, .8, f); cap(B, 23, 10, 28, 5, 2.6, .8, f); px(B, 5, 6, [230, 160, 140]); px(B, 27, 6, [230, 160, 140]); for (let x = 11; x <= 21; x++) px(B, x, 8 + (x % 3 === 0 ? 1 : 0), dk[2]); eyes(B, 16, 11, 7, EYEY, 1); px(B, 11, 11, BLACK); px(B, 21, 11, BLACK); ell(B, 16, 15, 3, 2, dk); px(B, 15, 14, BLACK); px(B, 17, 14, BLACK); for (let x = 13; x <= 19; x++) px(B, x, 17, BLACK); px(B, 13, 18, WHITE); px(B, 19, 18, WHITE); stick(B, 28, 37, 12, WOOD); ell(B, 28.5, 11, 3, 3, METAL); },
  bear(B) { const f = ramp('#7a4a2a'), lt = ramp('#a8744a'); for (const x of [8, 12, 23, 27]) { cap(B, x, 32, x, 37, 2.8, 2.4, f); ell(B, x, 38, 2.8, 1.4, ramp('#3a2418')); } ell(B, 19, 28, 10.5, 7, f); ell(B, 17, 22, 7, 4.5, lt); ell(B, 8, 26, 5.6, 5.2, f); ell(B, 4, 28, 2.6, 2.2, lt); px(B, 2, 27, BLACK); px(B, 3, 27, BLACK); ell(B, 6, 22, 1.8, 1.8, f); ell(B, 11, 22, 1.8, 1.8, f); px(B, 6, 26, BLACK); px(B, 10, 26, BLACK); px(B, 4, 30, WHITE); px(B, 6, 30, WHITE); },
  ogre(B) { const s = ramp('#c8a868'), dk = ramp('#8a6a3a'); legs(B, 16, 31, 38, 3.4, s, 4); ell(B, 11.5, 38.6, 4, 1.6, dk); ell(B, 20.5, 38.6, 4, 1.6, dk); ell(B, 16, 25, 9, 8, s); rows(B, 30, 34, 16, y => 8.4, ramp('#6a4a32')); for (let x = 9; x <= 23; x++) px(B, x, 31, [40, 26, 18]); arms(B, 16, 18, 10.6, 9, 3, s, s); ell(B, 16, 12, 5.8, 5.2, s); for (let x = 12; x <= 20; x++) px(B, x, 8, [40, 24, 18]); eyes(B, 16, 11, 6, BLACK, 1); px(B, 12, 10, [40, 24, 18]); px(B, 20, 10, [40, 24, 18]); ell(B, 16, 14, 2, 1.4, dk); for (let x = 13; x <= 19; x++) px(B, x, 16, BLACK); px(B, 13, 15, WHITE); px(B, 19, 15, WHITE); stick(B, 28, 37, 10); ell(B, 28.5, 9, 3.6, 5, WOOD); px(B, 27, 7, WOOD[0]); },
  owlbear(B) { const f = ramp('#6a4a38'), ft = ramp('#9a8a70'); for (const x of [9, 13, 22, 26]) { cap(B, x, 32, x, 37, 3, 2.6, f); for (let k = -1; k <= 1; k++) px(B, x + k, 38, [230, 220, 190]); } ell(B, 17, 27, 10.8, 8.2, f); ell(B, 17, 28, 6, 5, ft); ell(B, 14, 16, 8.4, 7.6, ft); cap(B, 8, 12, 6, 7, 1.8, .6, f); cap(B, 20, 12, 22, 7, 1.8, .6, f); ell(B, 10.5, 15.5, 3.4, 3.4, [WHITE, WHITE, WHITE, WHITE]); ell(B, 17.5, 15.5, 3.4, 3.4, [WHITE, WHITE, WHITE, WHITE]); ell(B, 10.5, 15.5, 2.2, 2.2, [EYEY, EYEY, EYEY, EYEY]); ell(B, 17.5, 15.5, 2.2, 2.2, [EYEY, EYEY, EYEY, EYEY]); px(B, 10, 15, BLACK); px(B, 11, 15, BLACK); px(B, 17, 15, BLACK); px(B, 18, 15, BLACK); for (let k = 0; k < 4; k++) { px(B, 13 + (k > 1 ? 1 : 0), 18 + k, [236, 160, 50]); px(B, 14 + (k > 1 ? 1 : 0), 18 + k, [200, 120, 36]); } for (let i = 0; i < 10; i++) px(B, 8 + i * 1.2, 10 + (i % 2), f[3]); }
};

/* ---------- jugador chibi ---------- */
function pcToken(c) {
  const L = ensureLook(c), B = new Buf(TW, TH), skin = ramp(L.skin), hair = ramp(L.hairColor), c1 = ramp(L.cloth1), c2 = ramp(L.cloth2), boot = ramp(L.bootColor);
  const armor = c.armor && c.armor !== 'none' ? c.armor : null, metal = ['plate', 'splint', 'breastplate'].includes(armor), mail = ['chainshirt', 'chainmail'].includes(armor);
  const torso = armor ? (metal ? METAL.map(v => v) : mail ? ramp('#8a909a') : armor === 'hide' ? ramp('#b99a6a') : armor === 'padded' ? ramp('#c9b88a') : ramp('#7a4f2a')) : c1;
  const long = ['long', 'wavy', 'verylong', 'hime', 'bobL', 'layered'].includes(L.hair), bob = L.hair === 'bob', robe = !armor && (L.outfit === 'robe' || L.outfit === 'dress' || L.outfit === 'coat');
  // capa
  if (L.cape) rows(B, 18, 36, 16, y => 7 + (y - 18) * .15, ramp(L.capeColor || L.cloth3), { fn: (x, y, t, rp) => rp[Math.max(1, t)] });
  if (long) rows(B, 8, 30, 16, y => 8.6 - (y > 24 ? (y - 24) * .3 : 0), hair, { fn: (x, y, t, rp) => rp[Math.min(3, t + 1)] });
  if (['twin'].includes(L.hair)) for (const s of [-1, 1]) cap(B, 16 + s * 8, 9, 16 + s * 10, 27, 2.6, 1.6, hair);
  if (['pony', 'sidepony', 'lowpony'].includes(L.hair)) cap(B, 21, 7, 27, 12, 2.2, 2, hair), cap(B, 27, 12, 26, 25, 2.6, 1, hair);
  if (L.hair === 'braid' || L.hair === 'twinbraid') cap(B, 9, 18, 9, 30, 1.8, 1.4, hair);
  // piernas / botas
  if (robe) { rows(B, 24, 36, 16, y => 5 + (y - 24) * .55, L.outfit === 'dress' ? c2 : c1, { fn: (x, y, t, rp) => rp[t] }); ell(B, 13, 37.4, 2.4, 1.4, boot); ell(B, 19, 37.4, 2.4, 1.4, boot); }
  else { legs(B, 16, 27, 36, 2.2, metal ? METAL : (armor ? ramp('#6a4a2a') : c2), 2.8); ell(B, 13.2, 37.4, 2.8, 1.6, boot); ell(B, 18.8, 37.4, 2.8, 1.6, boot); }
  // torso y brazos
  rows(B, 19, 28, 16, y => 4.2 + (y - 19) * .08, torso, { fn: (x, y, t, rp) => (mail ? rp[(x + y) % 2 ? t : Math.min(3, t + 1)] : rp[t]) });
  B.line(12, 26, 20, 26, ramp('#7a4f2a')[2]);
  arms(B, 16, 20, 5.6, 6, 1.5, armor ? torso : (L.outfit === 'jerkin' || L.outfit === 'furs' ? skin : c1), skin);
  // cabeza grande
  ell(B, 16, 12, 7.2, 6.7, skin);
  // ojos anime
  const ic = hexRGB(L.eyeColor);
  for (const s of [-1, 1]) { const ex = 16 + s * 3.2 - (s > 0 ? 0 : 0); const x0 = Math.round(ex - 1), y0 = 12; px(B, x0, y0 - 1, BLACK); px(B, x0 + 1, y0 - 1, BLACK); for (let j = 0; j < 3; j++) { px(B, x0, y0 + j, j === 0 ? mix(ic, [10, 6, 24], .5) : j === 1 ? ic : lighten(ic, .35)); px(B, x0 + 1, y0 + j, j === 0 ? mix(ic, [10, 6, 24], .5) : j === 1 ? ic : lighten(ic, .35)); } px(B, x0 + (s < 0 ? 0 : 1), y0, WHITE); }
  if (L.mouth === 'open' || L.mouth === 'grin') { px(B, 15, 16, [120, 30, 50]); px(B, 16, 16, [120, 30, 50]); } else { px(B, 15, 16, mix(skin[2], [190, 70, 84], .6)); px(B, 16, 16, mix(skin[2], [190, 70, 84], .6)); }
  if (L.blush > 0) { px(B, 11, 15, mix(skin[1], [236, 96, 116], .5)); px(B, 21, 15, mix(skin[1], [236, 96, 116], .5)); }
  // orejas puntiagudas
  if (['elf', 'halfelf', 'tiefling', 'gnome', 'halforc'].includes(c.raceId) && L.ears !== 'round') { cap(B, 9, 12, 4, 9, 1.6, .5, skin); cap(B, 23, 12, 28, 9, 1.6, .5, skin); }
  // pelo (casquete + flequillo)
  const bald = L.hair === 'bald';
  if (!bald) { ell(B, 16, 8.4, 7.8, 5.4, hair); const bang = { blunt: 9.6, center: 9, side: 9.4, wispy: 9.4, messy: 9.8, long: 10, swept: 8, none: 8 }[L.bangs === 'auto' ? 'center' : L.bangs] || 9; for (let x = 9; x <= 23; x++) { const d = bang + ((x * 5) % 3 === 0 ? 1 : 0) + (Math.abs(x - 16) > 5 ? 1.5 : 0); for (let y = 5; y < d; y++) px(B, x, y, hair[(x % 4 === 0 || y === 5) ? 0 : y > d - 2 ? 2 : 1]); }
    if (['spiky', 'wild', 'mohawk', 'afro', 'curly'].includes(L.hair)) { for (let k = 0; k < 5; k++) cap(B, 10 + k * 3, 6, 9 + k * 3.4, 1.5 - (k % 2), 1.8, .3, hair); }
    if (L.hair === 'bun') ell(B, 16, 2.6, 3, 3, hair); if (L.hair === 'twinbuns') { ell(B, 9, 4, 2.4, 2.4, hair); ell(B, 23, 4, 2.4, 2.4, hair); }
    if (long || bob) for (const s of [-1, 1]) cap(B, 16 + s * 8, 9, 16 + s * 8.2, bob ? 17 : 23, 1.8, 1.4, hair); }
  if (L.beard && L.beard !== 'none' && L.beard !== 'stubble') ell(B, 16, 17.6, 4.8, 2.6, ramp(L.beardColor || L.hairColor));
  if (L.helm) { ell(B, 16, 8, 8, 5.2, METAL); for (let x = 9; x <= 23; x++) px(B, x, 10, ramp('#c8932f')[1]); px(B, 15, 11, METAL[1]); px(B, 16, 11, METAL[1]); }
  if (L.hat === 'wizard') { ell(B, 16, 6.5, 10, 1.8, c1); cap(B, 16, 6, 19, -3, 6, .4, c1); } else if (L.hat === 'hood') ell(B, 16, 7.6, 8.8, 5.2, c1);
  if (L.horns === 'curved' || L.horns === 'short' || L.horns === 'long' || c.raceId === 'tiefling' && L.horns === 'auto') for (const s of [-1, 1]) cap(B, 16 + s * 5, 5, 16 + s * 7, 0, 1.4, .4, ramp('#4a3036'));
  if (L.beastEars && L.beastEars !== 'none') for (const s of [-1, 1]) cap(B, 16 + s * 4.6, 5, 16 + s * 5.6, -1, 2.4, .4, hair);
  if (L.hairAcc === 'ribbon') { ell(B, 22, 5, 2, 1.6, ramp(L.accColor)); ell(B, 25, 4, 1.6, 1.4, ramp(L.accColor)); }
  // escudo y arma
  if (c.shield) { ell(B, 24.4, 27, 4, 4.6, WOOD); ell(B, 24.4, 27, 3, 3.6, ramp(L.shieldColor || L.cloth1)); px(B, 24, 27, METAL[0]); }
  const w = c.weapon || '';
  if (/sword|rapier|scimitar|dagger/.test(w)) blade(B, 5, 27, w === 'greatsword' ? 15 : w === 'dagger' ? 5 : 10, METAL, w === 'greatsword' ? 2 : 1);
  else if (/bow/.test(w)) { for (let t = -7; t <= 7; t++) px(B, 5 - Math.round(2.4 * (1 - (t / 7) ** 2)) + 2, 24 + t, WOOD[1]); }
  else if (/staff|spear|javelin/.test(w)) { stick(B, 5, 36, 8); if (c.classId === 'wizard' || c.classId === 'sorcerer' || c.classId === 'warlock') ell(B, 5.5, 6.5, 2, 2, ramp(L.accColor || '#5ad8e8')); else if (/spear|javelin/.test(w)) blade(B, 5, 9, 3); }
  else if (/axe/.test(w)) { stick(B, 5, 34, 14); ell(B, 7, 14, 3.2, 3.6, METAL); }
  else if (/mace|hammer|club/.test(w)) { stick(B, 5, 33, 16); ell(B, 5.5, 15, 2.6, 2.6, w === 'club' ? WOOD : METAL); }
  return B;
}

/* ---------- API ---------- */
const cache = new Map();
export function pcScale(c) { return clamp((c.body?.h || 170) / 175, .55, 1.25) * (c.size === 'S' ? 1 : 1); }
export function tokenCanvas(kind, ref) {
  const key = kind === 'pc' ? 'pc:' + JSON.stringify([ref.raceId, ref.armor, ref.shield, ref.weapon, ref.classId, ref.look, ref.hp <= 0]) : 'm:' + ref;
  let cv = cache.get(key); if (cv) return cv;
  const B = new Buf(TW, TH); let img;
  if (kind === 'pc') img = pcToken(ref); else { (MON[ref] || fallback)(B); img = B; }
  if (kind === 'pc') { /* ya está en img */ } cv = toCanvas(outline(img)); cache.set(key, cv); if (cache.size > 120) cache.clear(); return cv;
}
function fallback(B) { ell(B, 16, 26, 9, 10, ramp('#888888')); px(B, 13, 22, WHITE); px(B, 19, 22, WHITE); }
export function monScale(mid) { return MON_SCALE[mid] || 1; }
// dibuja una ficha: base en (cx, baseY) con ancho ~ w
export function drawToken(g, cv, cx, baseY, w) { const h = w * TH / TW; g.imageSmoothingEnabled = false; g.drawImage(cv, cx - w / 2, baseY - h * (GY + 1) / TH, w, h); }
export { TW, TH };
