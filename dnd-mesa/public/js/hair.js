// Cabello, vello facial y sombreador de mechones (estilo anime en pixel art).
import { Mask, paint, ramp, mix, hash, clamp, interp } from './gfx.js';

const sstep = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

/* ---------- sombreador de mechones ---------- */
function shader(G, o = {}) {
  const L = G.L, base = ramp(G.hairC), tip = ramp(G.hairTip), st = ramp(G.hairStreak), hm = L.hairMode || 'solid';
  const cx = G.cx, crownY = G.top + G.hh * .12, mode = o.mode || 'radial', lockW = o.lockW || 3.4, n = o.n || 17;
  return (x, y, e, M) => {
    let k;
    if (mode === 'radial') k = Math.atan2(y - crownY, x - cx) / (Math.PI / n);
    else k = (x - cx + Math.sin(y * (o.wf || .13) + (o.ph || 0)) * (o.wa || 1.1) + 200) / lockW;
    const si = Math.floor(k), fr = k - si, hv = hash(si, mode === 'radial' ? 5 : 9, 3);
    let t = 1;
    if (fr < .26) t = 2; else if (fr > .4 && fr < .62 && hv > .5) t = 0;
    if (o.ring) { const u = (x + .5 - cx) / G.rx, ry0 = G.top + G.hh * .2 + u * u * G.hh * .16, d = y - ry0; if (Math.abs(u) < .94) { if (d > -1.4 && d < 1.1) t = 0; else if (d >= 1.1 && d < 2.8) t = Math.max(t, 1); } }
    if (e === 3) t = 3; else if (e === 2) t = Math.max(t, 2);
    if (o.edge && !M.has(x, y + 1)) t = Math.max(t, o.edge);
    if (o.dark) t = Math.min(3, t + 1);
    let rp = base;
    if (hm === 'ombre') { const f = clamp((y - (G.top + G.hh * .7)) / (G.hh * 1.7), 0, 1); if (f > 0) rp = base.map((c, i) => mix(c, tip[i], f)); }
    else if (hm === 'tips') { if (M.y1 - M.y0 > G.hh * .75 && y > M.y1 - Math.max(5, G.hh * .38)) rp = tip; }
    else if (hm === 'streaks') { if (((si % 5) + 5) % 5 === 0 && fr > .08) rp = st; }
    else if (hm === 'inner') { if (o.dark || (mode === 'vert' && y > G.chin)) rp = tip; }
    return rp[t];
  };
}

/* ---------- formas ---------- */
function skull(G, vol, drop) {
  const { cx, top, hh, rx, fw } = G, M = new Mask();
  M.ell(cx, top + hh * .5, rx + vol, hh * .5 + vol * .9);
  M.clipBy((x, y) => { const u = Math.abs((x + .5 - cx) / rx), hl = top + hh * (.2 + .24 * Math.pow(Math.min(u, 1.1), 2.4)); if (y < hl) return true; return Math.abs(x + .5 - cx) > fw(y) - .4 && y < top + hh * drop; });
  return M;
}
const BANG = { blunt: u => .37, center: u => .2 + .27 * Math.pow(Math.abs(u), .85), side: u => .47 - .28 * sstep((u + 1) / 2 * 1.1), wispy: u => .34, messy: u => .31, long: u => .24 + .42 * sstep((.35 - u) / .7), swept: u => .15 + .08 * Math.abs(u) };
function bangsMask(G, type, vol) {
  const { cx, top, hh, rx } = G, M = new Mask(); if (type === 'none' || !BANG[type]) return M;
  const P = BANG[type], amp = { blunt: 1, center: 1.4, side: 1.4, wispy: 2.5, messy: 3.4, long: 1.2, swept: 1 }[type], tap = { blunt: 1.3, center: 2.4, side: 2.4, wispy: 3.6, messy: 3, long: 2.5, swept: 1.5 }[type], lw = type === 'wispy' ? 2.4 : 3.4;
  for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx); x++) {
    const u = (x + .5 - cx) / rx; if (Math.abs(u) > 1.03) continue;
    const k = (x + 200) / lw, si = Math.floor(k), fr = k - si, yb = top + hh * P(u) + (hash(si, 2, 8) - .5) * amp * 2 - (1 - Math.sin(fr * Math.PI)) * tap;
    for (let y = Math.floor(top - 3); y <= yb; y++) M.add(x, y);
  }
  M.clipBy((x, y) => { const nx = (x + .5 - cx) / (rx + vol + .5), ny = (y + .5 - (top + hh * .5)) / (hh * .5 + vol * .9 + .5); return nx * nx + ny * ny <= 1; });
  return M;
}
function sideLocks(G, len, w, flare, o = {}) {
  const { cx, top, hh, fw, chin } = G, M = new Mask(), y0 = top + hh * .34, y1 = top + hh * len;
  for (const s of [-1, 1]) for (let y = Math.round(y0); y <= y1; y++) {
    const fwc = fw(Math.min(y, chin - hh * .18)), t = (y - y0) / (y1 - y0), xi = fwc - 1.4, over = Math.max(0, y - chin) / hh;
    let xo = fwc + w + flare * over * 2; if (o.wave) xo += Math.sin(y * .2) * o.wave;
    if (!o.blunt) { const tt = clamp((t - .78) / .22, 0, 1); xo = xi + (xo - xi) * (1 - tt * tt * .95); }
    for (let x = Math.round(xi); x < xo; x++) M.add(s > 0 ? cx + x : cx - x - 1, y);
  }
  if (o.rag) M.clipBy((x, y) => y <= y1 - hash(Math.floor(x / 2), 1, 5) * 4);
  return M;
}
function backMask(G, len, extra, o = {}) {
  const { cx, top, hh, rx, chin } = G, M = new Mask(), y1 = top + hh * len;
  for (let y = Math.round(top + hh * .15); y <= y1; y++) {
    const t = clamp((y - chin) / Math.max(1, y1 - chin), 0, 1); let hw = rx + 1.8 + extra * sstep(t); if (o.wave) hw += Math.sin(y * .17) * o.wave;
    hw *= 1 - clamp((y - (y1 - 3)) / 3, 0, 1) * (o.blunt ? .05 : .22);
    for (let x = Math.round(cx - hw); x < Math.round(cx + hw); x++) M.add(x, y);
  }
  if (o.rag) M.clipBy((x, y) => y <= y1 - hash(Math.floor(x / 2), 1, 5) * 4);
  return M;
}
function curveM(M, pts, rf) {
  const P = []; for (let i = 0; i < pts.length - 1; i++) { const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)]; for (let j = 0; j < 9; j++) { const t = j / 9, t2 = t * t, t3 = t2 * t; P.push([.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3), .5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)]); } }
  P.push(pts[pts.length - 1]);
  for (let i = 1; i < P.length; i++) M.cap(P[i - 1][0], P[i - 1][1], P[i][0], P[i][1], rf((i - 1) / P.length), rf(i / P.length));
  return M;
}
function spikes(M, cx, cy, n, a0, a1, r0, len, jit, seed) {
  for (let i = 0; i < n; i++) {
    const a = a0 + (a1 - a0) * (n === 1 ? .5 : i / (n - 1)) + (hash(i, seed, 1) - .5) * jit, l = len * (.65 + hash(i, seed, 2) * .7), nx = Math.cos(a), ny = Math.sin(a), bw = Math.max(2.4, len * .2);
    M.poly([[cx + nx * r0 - ny * bw, cy + ny * r0 + nx * bw], [cx + nx * (r0 + l), cy + ny * (r0 + l)], [cx + nx * r0 + ny * bw, cy + ny * r0 - nx * bw]]);
  }
}
function braid(M, x0, y0, x1, y1, r, side) {
  const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / (r * 1.5));
  for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t + Math.sin(t * 5) * 1.2 * side, y = y0 + (y1 - y0) * t, rr = r * (1 - t * .45); M.ell(x + (i % 2 ? .9 : -.9), y, rr, r * .95); }
}
function ball(M, x, y, r) { M.ell(x, y, r, r); }

/* ---------- estilos ---------- */
const STY = {
  short: { vol: 1.8, drop: .6, bang: 'center', tufts: 1 }, crop: { vol: 1.2, drop: .5, bang: 'swept' }, buzz: { vol: .5, drop: .34, bang: 'none' },
  pixie: { vol: 1.7, drop: .7, bang: 'side', locks: [.8, 3, 0] }, bob: { vol: 2, drop: .78, bang: 'blunt', locks: [1.02, 4.6, .4], back: [1.05, 0] },
  bobL: { vol: 2, drop: .8, bang: 'center', locks: [1.65, 5, 1.8], back: [1.8, 3] }, long: { vol: 2, drop: .8, bang: 'center', locks: [3, 5, 1.2], back: [3.5, 7] },
  wavy: { vol: 2.4, drop: .8, bang: 'center', locks: [2.9, 5.5, 1.4, { wave: 1.8 }], back: [3.4, 8, { wave: 2 }], wave: 1 }, verylong: { vol: 2, drop: .8, bang: 'center', locks: [4.2, 5, 1], back: [4.7, 9] },
  hime: { vol: 1.8, drop: .8, bang: 'blunt', locks: [2.3, 5.5, 0, { blunt: 1 }], back: [3.3, 6, { blunt: 1 }] }, layered: { vol: 2.3, drop: .8, bang: 'wispy', locks: [1.7, 5.5, 3, { rag: 1 }], back: [1.9, 4, { rag: 1 }] },
  pony: { vol: 1.6, drop: .56, bang: 'center', locks: [.95, 2.6, 0] }, sidepony: { vol: 1.6, drop: .58, bang: 'side', locks: [1.0, 3, 0] }, lowpony: { vol: 1.7, drop: .62, bang: 'center', locks: [.95, 2.8, 0], back: [1.0, 0] },
  twin: { vol: 1.7, drop: .58, bang: 'blunt', locks: [1.1, 3, 0] }, braid: { vol: 1.8, drop: .7, bang: 'center', locks: [1.0, 3, 0], back: [1.8, 2] }, twinbraid: { vol: 1.8, drop: .7, bang: 'blunt', locks: [1.0, 3, 0], back: [1.3, 0] },
  bun: { vol: 1.5, drop: .55, bang: 'wispy', locks: [.95, 2.5, 0] }, twinbuns: { vol: 1.5, drop: .55, bang: 'blunt', locks: [.95, 2.5, 0] },
  spiky: { vol: 1.5, drop: .5, bang: 'wispy', spiky: 1 }, undercut: { vol: .8, drop: .3, bang: 'swept', top: 1 }, curly: { vol: 2.8, drop: .75, bang: 'messy', curls: 1, locks: [1.35, 5, 2.5, { wave: 1 }] },
  afro: { vol: 1.2, drop: .5, bang: 'none', afro: 1 }, mohawk: { vol: .3, drop: .3, bang: 'none', mohawk: 1 }, wild: { vol: 3, drop: .8, bang: 'messy', wild: 1, locks: [1.9, 5, 3.5, { rag: 1 }] },
  shag: { vol: 2.4, drop: .72, bang: 'wispy', locks: [1.2, 4.6, 2.2, { rag: 1 }] }, bobwavy: { vol: 2.4, drop: .78, bang: 'center', locks: [1.0, 5, .6, { wave: 1.4 }], back: [1.05, 0, { wave: 1.2 }] }, sidebob: { vol: 2, drop: .78, bang: 'side', locks: [1.1, 4.6, .2], back: [1.05, 0] },
  longpixie: { vol: 1.8, drop: .74, bang: 'long', locks: [.9, 3.2, 0] }, messybob: { vol: 2.4, drop: .78, bang: 'messy', locks: [1.0, 4.8, 1.2, { rag: 1 }], back: [1.05, 1, { rag: 1 }] }, longmessy: { vol: 2.6, drop: .8, bang: 'messy', locks: [2.8, 5, 1.6, { rag: 1 }], back: [3.3, 7, { rag: 1 }] },
  midwavy: { vol: 2.3, drop: .8, bang: 'center', locks: [1.7, 5.5, 1.8, { wave: 1.5 }], back: [1.9, 4, { wave: 1.8 }] }, curlylong: { vol: 2.8, drop: .8, bang: 'messy', curls: 1, locks: [2.4, 5.5, 2, { wave: 1.8 }], back: [2.6, 6, { wave: 2 }] },
  curlyshort: { vol: 2.6, drop: .75, bang: 'messy', curls: 1 }, sidelong: { vol: 2, drop: .8, bang: 'side', locks: [3, 5, 1.2], back: [3.5, 7] }, princess: { vol: 2, drop: .8, bang: 'blunt', locks: [2.9, 5, 1], back: [3.4, 7] },
  cropbangs: { vol: 1.4, drop: .56, bang: 'blunt' }, sidecrop: { vol: 1.3, drop: .5, bang: 'side' }, messycrop: { vol: 2, drop: .62, bang: 'messy', tufts: 1 }, slick: { vol: 1, drop: .5, bang: 'swept' }, quiff: { vol: .9, drop: .55, bang: 'swept', top: 1 },
  shortspiky: { vol: 1.2, drop: .5, bang: 'wispy', spiky: 1 }, longspiky: { vol: 1.5, drop: .6, bang: 'wispy', spiky: 1, locks: [1.4, 4, 1.5, { rag: 1 }] },
  ponylong: { alias: 'pony', vol: 1.6, drop: .56, bang: 'center', locks: [1.6, 3.5, 1] }, ponyshort: { alias: 'pony', vol: 1.5, drop: .5, bang: 'swept', locks: [.8, 2.2, 0] }, sidebraid: { alias: 'braid', vol: 1.8, drop: .7, bang: 'side', locks: [1.2, 4, 1], back: [1.9, 3] },
  halfbun: { alias: 'bun', vol: 2, drop: .8, bang: 'center', locks: [2.6, 5, 1], back: [3, 6] }, twinshort: { alias: 'twin', vol: 1.6, drop: .56, bang: 'blunt', locks: [.95, 2.6, 0] }, twinbunlong: { alias: 'twinbuns', vol: 1.8, drop: .75, bang: 'blunt', locks: [2.6, 5, 1], back: [3, 6] },
  bunlong: { alias: 'bun', vol: 1.5, drop: .55, bang: 'wispy', locks: [1.8, 3.5, 1] }, topknot: { alias: 'bun', vol: .8, drop: .35, bang: 'swept' }, mullet: { vol: 1.8, drop: .66, bang: 'wispy', locks: [1.4, 3.5, 1.2, { rag: 1 }], back: [1.5, 2, { rag: 1 }] },
  dreads: { vol: 2.4, drop: .78, bang: 'messy', locks: [2.2, 4.5, 2, { rag: 1 }], back: [2.6, 5, { rag: 1 }] }, bowl: { vol: 2.2, drop: .7, bang: 'blunt' }, balding: { vol: 1, drop: .5, bang: 'none', locks: [.9, 2.4, 0] }, bald: { bald: 1 } };
export const HAIR_STYLES = Object.keys(STY);

export function buildHair(G) {
  const { cx, top, hh, rx, fw, chin, L } = G, st = STY[L.hair] || STY.short, parts = []; // {M, layer, sh}
  const bangType = L.bangs && L.bangs !== 'auto' ? L.bangs : st.bang;
  const add = (M, layer, o) => parts.push({ M, layer, o });
  if (st.bald) return { parts, st, bangType };
  const vol = st.vol, helm = !!L.helm;
  let capM = null;
  if (!helm || st.locks) {
    capM = skull(G, vol, st.drop);
    if (st.afro) { capM = new Mask(); capM.ell(cx, top + hh * .36, rx * 1.62, hh * .74); capM.clipBy((x, y) => { const u = Math.abs((x + .5 - cx) / rx); return y < top + hh * (.2 + .24 * Math.pow(Math.min(u / 1.5, 1.1), 2.4)) || Math.abs(x + .5 - cx) > fw(y) + 1; }); }
    if (st.spiky) spikes(capM, cx, top + hh * .5, 11, -Math.PI * .86, -Math.PI * .14, hh * .38, hh * .46, .22, 3);
    if (st.wild) { spikes(capM, cx, top + hh * .5, 12, -Math.PI * 1.06, .06, hh * .46, hh * .5, .3, 8); }
    if (st.tufts) { spikes(capM, cx, top + hh * .5, 4, -Math.PI * .8, -Math.PI * .2, hh * .44, hh * .26, .2, 2); }
    if (st.top) { capM.ell(cx + 2, top - 1, rx * .92, hh * .26); capM.clipBy((x, y) => y < top + hh * .36 || Math.abs(x + .5 - cx) > fw(y)); capM.ell(cx + 2, top + hh * .02, rx * .88, hh * .2); }
    if (st.curls) { for (let i = 0; i < 12; i++) { const a = Math.PI * (1.0 + i / 11 * 1.0) + Math.PI * 0, rr = rx + 1.8; ball(capM, cx + Math.cos(a) * rr * 1.0, top + hh * .5 + Math.sin(a) * (hh * .5 + 1.5), 3.6); } }
    if (st.mohawk) { capM = new Mask(); capM.ell(cx, top + hh * .5, rx * .55, hh * .55); capM.clipBy((x, y) => y < top + hh * .3); spikes(capM, cx, top + hh * .44, 7, -Math.PI * .86, -Math.PI * .14, hh * .38, hh * .62, .16, 6); }
    const bang = bangsMask(G, st.mohawk || st.afro ? 'none' : bangType, vol);
    if (L.hair === 'buzz') { capM.clipBy((x, y) => y < top + hh * .46 || Math.abs(x + .5 - cx) > fw(y) + .2); }
    add(capM, 'A', { ring: !st.wild, edge: 2, mode: 'radial', n: st.spiky || st.wild || st.mohawk ? 11 : 17, buzz: L.hair === 'buzz' });
    if (bang.count()) { capM.union(bang); parts[parts.length - 1].o.edge = 3; }
  }
  if (st.locks) { const l = st.locks; add(sideLocks(G, l[0], l[1], l[2], l[3] || {}), 'B', { mode: 'vert', lockW: 3.1, wa: l[3] && l[3].wave ? 1.8 : .9, edge: 2 }); }
  if (st.back) { const b = st.back; add(backMask(G, b[0], b[1], b[2] || {}), 'back', { mode: 'vert', dark: 1, lockW: 3.3, wa: b[2] && b[2].wave ? 2 : 1 }); }
  const ty = top + hh * .2, tail = (M, pts, rf, o) => { curveM(M, pts, rf); };
  switch (st.alias || L.hair) {
    case 'pony': { const M = new Mask(); curveM(M, [[cx + rx * .35, top + hh * .08], [cx + rx * 1.1, top - hh * .1], [cx + rx * 1.55, top + hh * .5], [cx + rx * 1.5, top + hh * 1.6], [cx + rx * 1.2, top + hh * 2.5]], t => 3.6 + Math.sin(t * 3.1) * 2.2 - t * 3.2); add(M, 'back', { mode: 'vert', dark: 1, lockW: 2.8 }); G.ties.push([cx + rx * .5, top + hh * .04, 2.2]); break; }
    case 'sidepony': { const M = new Mask(); curveM(M, [[cx + rx * .95, top + hh * .26], [cx + rx * 1.55, top + hh * .55], [cx + rx * 1.7, top + hh * 1.3], [cx + rx * 1.35, top + hh * 2.2]], t => 3.4 + Math.sin(t * 3.1) * 2.3 - t * 3); add(M, 'back', { mode: 'vert', dark: 1, lockW: 2.8 }); G.ties.push([cx + rx * 1.0, top + hh * .3, 2.1]); break; }
    case 'lowpony': { const M = new Mask(); curveM(M, [[cx - rx * .5, chin - hh * .16], [cx - rx * .85, chin + hh * .4], [cx - rx * .9, chin + hh * 1.2], [cx - rx * .75, top + hh * 3.0]], t => 3.2 + Math.sin(t * 3.1) * 1.6 - t * 2.6); add(M, 'B', { mode: 'vert', lockW: 2.6, edge: 2 }); G.ties.push([cx - rx * .52, chin - hh * .12, 2]); break; }
    case 'twin': for (const s of [-1, 1]) { const M = new Mask(); curveM(M, [[cx + s * rx * .95, top + hh * .22], [cx + s * rx * 1.6, top + hh * .6], [cx + s * rx * 1.9, top + hh * 1.5], [cx + s * rx * 1.75, top + hh * 2.6]], t => 3.6 + Math.sin(t * 3.1) * 2.5 - t * 3.2); add(M, 'back', { mode: 'vert', dark: 1, lockW: 2.8 }); G.ties.push([cx + s * rx * 1.02, top + hh * .26, 2.3]); } break;
    case 'braid': { const M = new Mask(); braid(M, cx - rx * .7, chin - hh * .05, cx - rx * 1.05, top + hh * 3.1, 3.4, 1); add(M, 'B', { mode: 'vert', lockW: 2, edge: 3 }); G.ties.push([cx - rx * 1.05, top + hh * 3.1, 2.4]); break; }
    case 'twinbraid': for (const s of [-1, 1]) { const M = new Mask(); braid(M, cx + s * rx * .75, chin - hh * .1, cx + s * rx * 1.1, top + hh * 2.9, 3.3, s); add(M, 'B', { mode: 'vert', lockW: 2, edge: 3 }); G.ties.push([cx + s * rx * 1.1, top + hh * 2.9, 2.3]); } break;
    case 'bun': { const M = new Mask(); ball(M, cx, top - hh * .1, hh * .21); add(M, 'back', { mode: 'radial', n: 9, ring: false, edge: 2 }); G.ties.push([cx, top + hh * .1, rx * .5]); break; }
    case 'twinbuns': for (const s of [-1, 1]) { const M = new Mask(); ball(M, cx + s * rx * .85, top - hh * .02, hh * .17); add(M, 'back', { mode: 'radial', n: 9, edge: 2 }); G.ties.push([cx + s * rx * .75, top + hh * .1, 2.2]); } break;
  }
  if (L.ahoge) { const M = new Mask(); curveM(M, [[cx, top + 1], [cx + 1, top - hh * .22], [cx + 4, top - hh * .34], [cx + 2, top - hh * .42]], t => 1.7 - t * .9); add(M, 'A2', { mode: 'vert', lockW: 6, edge: 2 }); }
  return { parts, st, bangType };
}
export function paintHair(G, H, layer) {
  for (const p of H.parts) if (p.layer === layer) {
    const sh = shader(G, p.o);
    paint(G.B, p.M, (x, y, e, M) => {
      let c = sh(x, y, e, M);
      if (p.o.buzz) c = hash(x, y, 4) > .55 ? mix(c, G.skin[1], .35) : mix(c, G.skin[1], .15);
      return c;
    });
  }
}

/* ---------- vello facial ---------- */
export function drawBeard(G) {
  const { B, L, cx, top, hh, rx, fw, chin, mouthY, noseY } = G, type = L.beard; if (!type || type === 'none') return;
  const hc = L.beardColor || G.hairC, rp = ramp(hc);
  if (type === 'stubble') { for (let y = Math.round(top + hh * .62); y <= chin; y++) for (let x = Math.round(cx - fw(y)); x < cx + fw(y); x++) { if (y < mouthY - 4 && Math.abs(x + .5 - cx) < fw(y) - 4.5) continue; if (hash(x, y, 7) > .42) { const o = B.get(x, y); if (o) B.set(x, y, mix(o, rp[2], .5)); } } return; }
  const M = new Mask(), mw = () => M.rect(cx - 3, mouthY - 1, 6, 3, true);
  if (type === 'mustache' || type === 'goatee') { M.ell(cx - 2.8, noseY + 3.1, 3.6, 1.9); M.ell(cx + 2.8, noseY + 3.1, 3.6, 1.9); M.rect(cx - 2, noseY + 2, 4, 2); if (type === 'mustache') { M.cap(cx - 5, noseY + 3.5, cx - 7, noseY + 7, 1, .8); M.cap(cx + 5, noseY + 3.5, cx + 7, noseY + 7, 1, .8); } }
  if (type === 'goatee') { M.ell(cx, chin - 3.5, 3.4, 4); M.rect(cx - 1, mouthY + 2, 2, 3); }
  if (type === 'full' || type === 'long' || type === 'braided') {
    for (let y = Math.round(top + hh * .58); y <= chin + 1; y++) for (let x = Math.round(cx - fw(y) - .5); x < cx + fw(y) + .5; x++) { if (y < mouthY - 4 && Math.abs(x + .5 - cx) < fw(y) - 4.2) continue; if (y < noseY && Math.abs(x + .5 - cx) < fw(y) - 3) continue; M.add(x, y); }
    M.ell(cx - 2.8, noseY + 3.1, 3.6, 1.9); M.ell(cx + 2.8, noseY + 3.1, 3.6, 1.9);
    const ext = type === 'long' ? hh * .95 : type === 'braided' ? hh * .8 : hh * .22;
    for (let y = chin; y <= chin + ext; y++) { const t = (y - chin) / ext, hw = type === 'long' ? (rx * .62) * (1 - t * .78) + 1 : rx * .55 * (1 - t * .9) + 1; for (let x = Math.round(cx - hw); x < cx + hw; x++) M.add(x, y); }
    if (type === 'braided') { M.rect(cx - 1, chin + hh * .5, 3, 2, true); }
  }
  mw(); paint(B, M, shader(G, { mode: 'vert', lockW: 2.6, wa: .8, edge: 2 }));
  if (type !== 'stubble') { // sombra de la barba sobre la cara
    for (let y = M.y0; y <= M.y1; y++) for (let x = M.x0; x <= M.x1; x++) if (!M.has(x, y) && M.has(x, y - 1) && y < chin) B.blend(x, y, rp[3], .22);
  }
}
