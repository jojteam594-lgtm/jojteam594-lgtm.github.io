// Utilidades gráficas de pixel art: búfer, máscaras, rellenos con volumen, bisel y colores.
export const SW = 160, SH = 240, GROUND = 232;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const hexRGB = h => { if (Array.isArray(h)) return h; h = (h || '#888888').replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); return [parseInt(h.slice(0, 2), 16) || 0, parseInt(h.slice(2, 4), 16) || 0, parseInt(h.slice(4, 6), 16) || 0]; };
export const toRGB = c => (typeof c === 'string' ? hexRGB(c) : c);
export const rgbHex = c => '#' + c.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
export const mix = (a, b, t) => { a = toRGB(a); b = toRGB(b); return a.map((v, i) => Math.round(v + (b[i] - v) * t)); };
export const lighten = (c, t) => mix(c, [255, 250, 235], t);
export const darken = (c, t) => mix(c, [34, 22, 52], t);
// Rampa de 4 tonos: luz, base, sombra, sombra profunda (sombras con tinte frío/violeta, como en el pixel art clásico)
export const ramp = c => { c = toRGB(c); return [mix(c, [255, 248, 230], .3), c, mix(c, [58, 42, 92], .3), mix(c, [30, 20, 48], .56)]; };
export const skinRamp = c => { c = toRGB(c); return [mix(c, [255, 240, 220], .32), c, mix(c, [170, 84, 100], .22), mix(c, [104, 50, 80], .44)]; };
export const hash = (x, y, s = 0) => { let h = (x * 374761393 + y * 668265263 + s * 2246822519) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const lerp = (a, b, t) => a + (b - a) * t;
export function interp(pts, y) { if (y <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (y <= pts[i][0]) { const [y0, v0] = pts[i - 1], [y1, v1] = pts[i], t = (y - y0) / (y1 - y0), s = t * t * (3 - 2 * t); return v0 + (v1 - v0) * s; } return pts[pts.length - 1][1]; }

export class Buf {
  constructor(w = SW, h = SH) { this.w = w; this.h = h; this.d = new Uint8ClampedArray(w * h * 4); }
  set(x, y, c, a = 255) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = (y * this.w + x) * 4; this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; this.d[i + 3] = a; }
  get(x, y) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null; const i = (y * this.w + x) * 4; return this.d[i + 3] ? [this.d[i], this.d[i + 1], this.d[i + 2]] : null; }
  blend(x, y, c, t) { const o = this.get(x, y); if (o) this.set(x, y, mix(o, c, t)); }
  line(x1, y1, x2, y2, c) { const n = Math.ceil(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1))) || 1; for (let i = 0; i <= n; i++) this.set(x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n, c); }
}

// Máscara binaria con primitivas; se pinta después con un sombreador.
export class Mask {
  constructor(w = SW, h = SH) { this.w = w; this.h = h; this.a = new Uint8Array(w * h); this.x0 = w; this.x1 = 0; this.y0 = h; this.y1 = 0; }
  add(x, y) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; this.a[y * this.w + x] = 1; if (x < this.x0) this.x0 = x; if (x > this.x1) this.x1 = x; if (y < this.y0) this.y0 = y; if (y > this.y1) this.y1 = y; }
  del(x, y) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; this.a[y * this.w + x] = 0; }
  has(x, y) { x = Math.round(x); y = Math.round(y); return x >= 0 && y >= 0 && x < this.w && y < this.h && this.a[y * this.w + x] === 1; }
  ell(cx, cy, rx, ry, erase) { for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) { const nx = (x + .5 - cx) / rx, ny = (y + .5 - cy) / ry; if (nx * nx + ny * ny <= 1) erase ? this.del(x, y) : this.add(x, y); } return this; }
  cap(x1, y1, x2, y2, r1, r2, erase) { const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy || 1, m = Math.max(r1, r2) + 1; for (let y = Math.floor(Math.min(y1, y2) - m); y <= Math.ceil(Math.max(y1, y2) + m); y++) for (let x = Math.floor(Math.min(x1, x2) - m); x <= Math.ceil(Math.max(x1, x2) + m); x++) { const px = x + .5, py = y + .5, t = clamp(((px - x1) * dx + (py - y1) * dy) / l2, 0, 1), r = r1 + (r2 - r1) * t; if (Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t)) <= r) erase ? this.del(x, y) : this.add(x, y); } return this; }
  rect(x, y, w, h, erase) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) erase ? this.del(x + i, y + j) : this.add(x + i, y + j); return this; }
  poly(pts, erase) { let mn = 1e9, mx = -1e9; pts.forEach(p => { mn = Math.min(mn, p[1]); mx = Math.max(mx, p[1]); }); for (let y = Math.floor(mn); y <= Math.ceil(mx); y++) { const xs = []; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; const yy = y + .5; if ((a[1] <= yy && b[1] > yy) || (b[1] <= yy && a[1] > yy)) xs.push(a[0] + (yy - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); } xs.sort((p, q) => p - q); for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x < Math.round(xs[i + 1]); x++) erase ? this.del(x, y) : this.add(x, y); } return this; }
  // relleno por filas con [izq, der] = fn(y)
  rows(y0, y1, fn) { for (let y = Math.round(y0); y <= Math.round(y1); y++) { const r = fn(y); if (!r) continue; for (let x = Math.round(r[0]); x < Math.round(r[1]); x++) this.add(x, y); } return this; }
  union(o) { for (let y = o.y0; y <= o.y1; y++) for (let x = o.x0; x <= o.x1; x++) if (o.a[y * o.w + x]) this.add(x, y); return this; }
  subtract(o) { for (let y = o.y0; y <= o.y1; y++) for (let x = o.x0; x <= o.x1; x++) if (o.a[y * o.w + x]) this.del(x, y); return this; }
  intersect(o) { for (let y = this.y0; y <= this.y1; y++) for (let x = this.x0; x <= this.x1; x++) if (this.a[y * this.w + x] && !o.a[y * o.w + x]) this.a[y * this.w + x] = 0; return this; }
  clipBy(fn) { for (let y = this.y0; y <= this.y1; y++) for (let x = this.x0; x <= this.x1; x++) if (this.a[y * this.w + x] && !fn(x, y)) this.a[y * this.w + x] = 0; return this; }
  count() { let n = 0; for (let y = this.y0; y <= this.y1; y++) for (let x = this.x0; x <= this.x1; x++) n += this.a[y * this.w + x]; return n; }
}

// Bisel: 0 luz (borde superior-izquierdo), 1 base, 2 sombra (borde inferior-derecho), 3 sombra profunda
export function bevel(M, x, y) {
  const R = M.has(x + 1, y), D = M.has(x, y + 1), L = M.has(x - 1, y), U = M.has(x, y - 1);
  if (!R || !D) return (!R && !D) ? 3 : 2;
  if (!L || !U) return 0;
  if (!M.has(x + 2, y + 1) || !M.has(x + 1, y + 2)) return 2;
  return 1;
}
// Pinta una máscara: shade(x, y, bevelTone, mask) → color|null
export function paint(B, M, shade) { for (let y = M.y0; y <= M.y1; y++) for (let x = M.x0; x <= M.x1; x++) if (M.a[y * M.w + x]) { const c = shade(x, y, bevel(M, x, y), M); if (c) B.set(x, y, c); } }
export const flat = rp => (x, y, e) => rp[e];

/* ---------- primitivas con volumen (normal esférica) ---------- */
const LX = -.49, LY = -.54, LZ = .66;
export const tone = l => l > .78 ? 0 : l > .3 ? 1 : l > -.12 ? 2 : 3;
export function ell(B, cx, cy, rx, ry, rp) { for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) { const nx = (x + .5 - cx) / rx, ny = (y + .5 - cy) / ry, d = nx * nx + ny * ny; if (d > 1) continue; B.set(x, y, rp[tone(nx * LX + ny * LY + Math.sqrt(1 - d) * LZ)]); } }
export function cap(B, x1, y1, x2, y2, r1, r2, rp) {
  const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy || 1, m = Math.max(r1, r2) + 1;
  for (let y = Math.floor(Math.min(y1, y2) - m); y <= Math.ceil(Math.max(y1, y2) + m); y++) for (let x = Math.floor(Math.min(x1, x2) - m); x <= Math.ceil(Math.max(x1, x2) + m); x++) {
    const px = x + .5, py = y + .5, t = clamp(((px - x1) * dx + (py - y1) * dy) / l2, 0, 1), qx = x1 + dx * t, qy = y1 + dy * t, r = r1 + (r2 - r1) * t, ex = px - qx, ey = py - qy, d = Math.hypot(ex, ey);
    if (d > r) continue; const nx = ex / r, ny = ey / r; B.set(x, y, rp[tone(nx * LX + ny * LY + Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)) * LZ)]);
  }
}
// relleno por filas con medio ancho hw(y), sombreado cilíndrico; fn opcional (x,y,tono,rampa)
export function rows(B, y0, y1, cx, hw, rp, o = {}) {
  for (let y = Math.round(y0); y <= Math.round(y1); y++) {
    const h = hw(y); if (h <= 0) continue; const off = o.off ? o.off(y) : 0;
    for (let x = Math.round(cx + off - h); x < Math.round(cx + off + h); x++) { const nx = clamp((x + .5 - cx - off) / h, -1, 1), l = nx * LX + Math.sqrt(1 - nx * nx) * LZ; const t = tone(l); const c = o.fn ? o.fn(x, y, t, rp) : rp[t]; if (c) B.set(x, y, c); }
  }
}
export function outline(B, strength = .78) {
  const out = new Buf(B.w, B.h); out.d.set(B.d);
  for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) {
    if (B.get(x, y)) continue; let nb = null; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = B.get(x + a, y + b); if (n) { nb = n; break; } }
    if (nb) out.set(x, y, mix(nb, [18, 10, 26], strength));
  }
  return out;
}
export function toCanvas(B) { const cv = document.createElement('canvas'); cv.width = B.w; cv.height = B.h; cv.getContext('2d').putImageData(new ImageData(B.d, B.w, B.h), 0, 0); return cv; }
