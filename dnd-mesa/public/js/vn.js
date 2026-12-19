// Ilustración estática de personaje (estilo novela visual, pixel art). Dibujada con contornos curvos, no con cápsulas.
import { Buf, Mask, mix, clamp, interp, hexRGB, ramp, skinRamp, hash } from './gfx.js';
export const VW = 120, VH = 210;

// Sombreado por profundidad direccional: luz arriba-izquierda; mide cuántos px hasta el borde en esa dirección
function depthShade(M, rp, opt = {}) {
  const d = (x, y, dx, dy) => { for (let k = 1; k <= 5; k++) if (!M.has(x + dx * k, y + dy * k)) return k; return 6; };
  return (x, y) => {
    const r = d(x, y, .8, .6), l = d(x, y, -.8, -.6), u = d(x, y, 0, -1), dn = d(x, y, 0, 1);
    let t = 1;
    if (r <= 2 || dn <= 1) t = 2; if (r <= 1 && dn <= 2) t = 3;
    if (t === 1 && (l <= 2 || u <= 1)) t = 0;
    if (opt.soft && t === 3) t = 2;
    return t;
  };
}
function fill(B, M, rp, opt) { const sh = depthShade(M, rp, opt); for (let y = M.y0; y <= M.y1; y++) for (let x = M.x0; x <= M.x1; x++) if (M.a[y * M.w + x]) { const t = sh(x, y); B.set(x, y, opt && opt.fn ? opt.fn(x, y, t, rp) : rp[t]); }; }
const sm = (pts, n = 6) => { // Catmull-Rom cerrado
  const out = [], N = pts.length;
  for (let i = 0; i < N; i++) { const p0 = pts[(i - 1 + N) % N], p1 = pts[i], p2 = pts[(i + 1) % N], p3 = pts[(i + 2) % N];
    for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; out.push([.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3), .5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)]); } }
  return out;
};
const poly = (pts, n) => new Mask(VW, VH).poly(sm(pts, n));
const prof = (M, y0, y1, cxf, wf) => { for (let y = y0; y <= y1; y++) { const c = cxf(y), w = wf(y); for (let x = Math.round(c - w); x < Math.round(c + w); x++) M.add(x, y); } return M; };
const P = (a, y) => interp(a, y);

export function renderGirl(o = {}) {
  const B = new Buf(VW, VH), skin = skinRamp(o.skin || '#f8dccb');
  const hairR = ramp(o.hair || '#4a2f55'), jackR = ramp(o.jacket || '#3e2c42'), topR = ramp(o.top || '#eceaf4'), shortR = ramp(o.shorts || '#2a2a42'), bootR = ramp(o.boots || '#5a3a2c'), beltR = ramp('#8a5a34');
  const eyeC = hexRGB(o.eye || '#7a8ab8');
  const outlineC = (c) => mix(c, [48, 22, 44], .62);
  const layers = [];
  const add = (M, rp, opt) => { fill(B, M, rp, opt); };

  // ---- pelo trasero ----
  add(poly([[60, 4], [75, 8], [80, 22], [79, 40], [84, 52], [80, 60], [72, 54], [64, 46], [56, 46], [48, 54], [40, 60], [36, 52], [41, 40], [40, 22], [45, 8]], 5), hairR);

  // ---- piernas (peso sobre la pierna del espectador-izq) ----
  const leg = (hx, kx, ax, bend) => { const M = new Mask(VW, VH); const cxf = y => y < 142 ? hx + (kx - hx) * ((y - 94) / 48) : kx + (ax - kx) * ((y - 142) / 50);
    const wf = y => P([[94, 8.2], [112, 7.2], [130, 6.2], [141, 5.0], [146, 5.1], [156, 5.5], [168, 4.2], [190, 3.0]], y);
    return prof(M, 94, 192, cxf, wf); };
  const legA = leg(52.5, 51.5, 51, 0), legB = leg(68, 70, 72, 1);
  for (const [L, rp] of [[legA, skin], [legB, skin]]) add(L, rp);
  // rodillas: rubor y luz
  for (const [kx, ky] of [[51.5, 143], [70, 143]]) { B.set(kx - 1, ky, skin[0]); B.set(kx, ky, skin[0]); B.set(kx - 1, ky + 1, skin[2]); B.set(kx + 1, ky + 2, [228, 150, 150]); B.set(kx, ky + 2, [236, 170, 168]); }
  // ---- botas altas ----
  const boot = (cx0, dir) => { const M = new Mask(VW, VH); prof(M, 158, 200, y => cx0 + (y - 158) * (dir * .03), y => P([[158, 6.6], [170, 6.1], [186, 5.4], [196, 5.2]], y)); M.ell(cx0 + dir * 3.6 + (200 - 158) * dir * .03, 199.5, 8, 3.8); M.rect(Math.round(cx0 - 6), 197, 13, 4); return M; };
  const bA = boot(51, -1), bB = boot(72, 1);
  for (const M of [bA, bB]) add(M, bootR);
  for (const [cx0, d] of [[51, -1], [72, 1]]) { for (let x = -6; x <= 6; x++) B.set(Math.round(cx0 + x + (160 - 158) * d * .03), 158, bootR[0]); for (let x = -5; x <= 5; x += 1) if ((x + 6) % 2) B.set(cx0 + x, 176, bootR[2]); for (let x = -7; x <= 8; x++) B.set(cx0 + x + d * 3, 204, [236, 232, 240]); }

  // ---- shorts ----
  const sh = new Mask(VW, VH);
  sh.rows(84, 94, y => [60 - P([[84, 10.5], [94, 14]], y), 60 + P([[84, 10.5], [94, 14]], y)]);
  for (const [cx0, w] of [[52, 9.6], [68, 9.6]]) prof(sh, 94, 114, y => cx0 + (y - 94) * (cx0 < 60 ? -.05 : .08), y => P([[94, w], [114, w + 1.2]], y));
  add(sh, shortR); for (let y = 96; y < 113; y += 4) { B.set(50, y, shortR[2]); B.set(70, y + 1, shortR[2]); }
  // pliegue central del short
  for (let y = 95; y < 112; y++) B.set(60, y, shortR[3]);

  // ---- torso (piel) ----
  const torso = poly([[56, 42], [64, 42], [66, 46], [75, 48], [76, 56], [72, 66], [70, 78], [72, 90], [75, 100], [60, 103], [45, 100], [48, 90], [50, 78], [48, 66], [44, 56], [45, 48], [54, 46]], 5);
  add(torso, skin);
  // clavículas
  for (let i = 0; i < 7; i++) { B.set(56 - i, 49 + Math.round(i * .25), skin[2]); B.set(64 + i, 49 + Math.round(i * .25), skin[2]); }
  B.set(59, 50, skin[3]); B.set(61, 50, skin[3]); B.set(60, 51, skin[2]);
  // ombligo
  B.set(59, 79, skin[3]); B.set(60, 80, skin[3]);
  // costillas leves / cintura
  for (let y = 70; y < 84; y++) { B.blend(51 + Math.round((y - 70) * .12), y, skin[3], .35); B.blend(69 - Math.round((y - 70) * .12), y, skin[3], .35); }
  // ---- top corto ----
  const top = poly([[48, 56], [58, 52], [62, 52], [72, 56], [72, 64], [70, 70], [60, 72], [50, 70], [48, 64]], 5);
  add(top, topR); for (let x = 50; x <= 70; x += 2) B.set(x, 70, topR[2]); B.set(60, 58, topR[3]); B.set(60, 59, topR[3]);
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) B.set(60 + s * (3 + i * 1.4), 66 + (i % 2), topR[2]);
  // ---- cinturón ----
  const belt = new Mask(VW, VH).rows(84, 88, y => [60 - 10.6 - (y - 84) * .6, 60 + 10.6 + (y - 84) * .6]); add(belt, beltR);
  for (let y = 84; y <= 88; y++) for (let x = 57; x <= 62; x++) B.set(x, y, (x === 57 || x === 62 || y === 84 || y === 88) ? [150, 104, 40] : [236, 196, 90]);
  B.set(59, 86, [150, 104, 40]); B.set(60, 86, [150, 104, 40]);

  // ---- chaqueta abierta: paneles + mangas ----
  const panel = (s) => { const x = s < 0; const pts = x ? [[47, 47], [54, 46], [53, 60], [52, 76], [50, 90], [44, 92], [43, 72], [43, 56]] : [[73, 47], [66, 46], [67, 60], [68, 76], [70, 90], [76, 92], [77, 72], [77, 56]]; return poly(pts, 5); };
  add(panel(-1), jackR); add(panel(1), jackR);
  const sleeve = (s) => { const M = new Mask(VW, VH);
    const sx = 60 + s * 15.5, ex = 60 + s * 21, wx = 60 + s * 22.5;
    prof(M, 48, 110, y => y < 80 ? sx + (ex - sx) * ((y - 48) / 32) : ex + (wx - ex) * ((y - 80) / 30), y => P([[48, 6.4], [62, 6.8], [80, 8.6], [96, 9.8], [104, 8], [111, 6.8]], y)); return M; };
  for (const s of [-1, 1]) { const M = sleeve(s); add(M, jackR, { fn: (x, y, t, rp) => rp[t] });
    // puño
    for (let y = 106; y <= 111; y++) for (let x = Math.round(60 + s * 22.5 - 7); x < 60 + s * 22.5 + 7; x++) if (M.has(x, y)) B.set(x, y, jackR[y === 106 ? 0 : y > 109 ? 3 : 2]);
    // pliegues de la manga
    for (let k = 0; k < 4; k++) { const yy = 70 + k * 8; for (let i = 0; i < 5; i++) { const xx = Math.round(60 + s * (18 + k * .8 + i * .5)); if (M.has(xx, yy + i)) B.set(xx, yy + i, jackR[3]); } }
    // brillo de la manga
    for (let y = 52; y < 66; y++) { const xx = Math.round(60 + s * (14 + (y - 52) * .35) - s * 2); if (M.has(xx, y)) B.set(xx, y, jackR[0]); }
    // manos
    const hx = 60 + s * 22.9; const hm = new Mask(VW, VH); hm.ell(hx, 117, 3.6, 5.6); add(hm, skin); for (let i = 0; i < 3; i++) B.set(Math.round(hx + s * (1 + i * .4)), 120 + i, skin[3]);
  }
  // cuello de capucha
  const hoodM = poly([[46, 40], [54, 42], [66, 42], [74, 40], [76, 50], [68, 49], [60, 52], [52, 49], [44, 50]], 4); add(hoodM, jackR);
  // cuello
  const neck = new Mask(VW, VH).rows(36, 46, y => [60 - 4.4, 60 + 4.4]); add(neck, skin); for (let x = 56; x < 65; x++) { B.set(x, 40, skin[3]); B.set(x, 41, skin[2]); }

  // ---- cabeza ----
  const head = poly([[60, 7], [70, 10], [74, 20], [73, 28], [69, 35], [64, 39], [60, 40], [56, 39], [51, 35], [47, 28], [46, 20], [50, 10]], 5);
  add(head, skin, { soft: true });
  // orejas ocultas por el pelo; rubor
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { B.set(60 + s * 8 + i * s, 31, [240, 150, 160]); B.set(60 + s * 8 + i * s, 32, [244, 170, 176]); }
  // ojos grandes
  for (const s of [-1, 1]) { const ex = 60 + s * 7.5, ey = 25;
    for (let y = -4; y <= 5; y++) for (let x = -3; x <= 3; x++) { const dd = (x / 3.4) ** 2 + (y / 4.9) ** 2; if (dd <= 1) { let c = y < 0 ? mix(eyeC, [40, 36, 70], .5) : y > 2 ? mix(eyeC, [190, 210, 240], .45) : eyeC; if (dd > .8 && y > -4) c = mix(c, [30, 22, 50], .3); B.set(Math.round(ex + x), ey + y, c); } }
    for (let x = -4; x <= 4; x++) { B.set(Math.round(ex + x), ey - 5, [44, 28, 52]); if (Math.abs(x) < 4) B.set(Math.round(ex + x), ey - 4, [60, 40, 70]); }
    B.set(Math.round(ex + s * 4), ey - 4, [44, 28, 52]); B.set(Math.round(ex + s * 4), ey - 3, [44, 28, 52]);
    B.set(Math.round(ex - 1), ey - 2, [255, 255, 255]); B.set(Math.round(ex), ey - 2, [255, 255, 255]); B.set(Math.round(ex - 1), ey - 1, [255, 255, 255]); B.set(Math.round(ex + 1.5), ey + 2, [236, 246, 255]);
    for (let x = -3; x <= 3; x++) B.set(Math.round(ex + x * s), ey - 7 + Math.abs(x) * .3 * (s > 0 ? 1 : 1), mix(hairR[3], [20, 10, 24], .2)); }
  B.set(60, 31, skin[3]); B.set(59, 32, skin[2]); // nariz
  for (const x of [58, 59, 60, 61]) B.set(x, 35, [196, 98, 110]); B.set(59, 36, [214, 126, 134]); B.set(60, 36, [214, 126, 134]);

  // ---- flequillo y mechones ----
  const bang = poly([[46, 14], [50, 6], [60, 3], [72, 6], [76, 16], [74, 30], [72, 22], [66, 15], [60, 20], [55, 14], [49, 25], [48, 32]], 5);
  add(bang, hairR, { fn: (x, y, t, rp) => (hash(x, Math.floor(y / 2), 1) > .86 && t < 3 ? rp[Math.max(0, t - 1)] : rp[t]) });
  for (const [x0, y0, x1, y1] of [[54, 8, 50, 22], [62, 6, 64, 18], [68, 8, 72, 24], [58, 5, 56, 14]]) { for (let k = 0; k <= 12; k++) { const x = x0 + (x1 - x0) * k / 12, y = y0 + (y1 - y0) * k / 12; B.set(Math.round(x), Math.round(y), hairR[0]); if (k % 3 === 0) B.set(Math.round(x) + 1, Math.round(y), hairR[1]); } }
  // mechones largos laterales
  for (const s of [-1, 1]) { const M = new Mask(VW, VH); prof(M, 20, 52, y => 60 + s * (14.5 + (y - 20) * .12), y => P([[20, 2.6], [36, 3.6], [52, 2]], y)); add(M, hairR); }

  // ---- contorno de color ----
  const out = new Buf(VW, VH); out.d.set(B.d);
  for (let y = 0; y < VH; y++) for (let x = 0; x < VW; x++) { if (B.get(x, y)) continue; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = B.get(x + a, y + b); if (n) { out.set(x, y, outlineC(n)); break; } } }
  return out;
}
