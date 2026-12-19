// Modelo base del cuerpo (sin ropa ni pelo): 7 complexiones x 4 alturas x 2 sexos. Pixel art con volumen.
// Las proporciones se expresan como fracción de la altura H para que todas las alturas conserven la forma.
import { Buf, GROUND, clamp, skinRamp, ramp, mix, interp, ell, cap, rows, outline, hexRGB } from './gfx.js';

export const PX_PER_CM = 1.16;
// ancho = medio ancho (fracción de H). mus = definición muscular 0-1, fat = grasa -1 (hueso) .. 1 (obeso)
export const BUILD_SHAPE = {
  escualido: { sh: .098, chest: .070, waist: .056, hip: .068, arm: .017, thigh: .030, calf: .020, mus: 0, fat: -1 },
  delgado: { sh: .108, chest: .078, waist: .064, hip: .074, arm: .021, thigh: .035, calf: .024, mus: 0, fat: -.35 },
  normal: { sh: .118, chest: .088, waist: .072, hip: .080, arm: .025, thigh: .040, calf: .027, mus: .05, fat: 0 },
  atletico: { sh: .130, chest: .100, waist: .068, hip: .080, arm: .031, thigh: .046, calf: .031, mus: .5, fat: -.1 },
  musculoso: { sh: .150, chest: .122, waist: .082, hip: .088, arm: .045, thigh: .058, calf: .037, mus: 1, fat: 0 },
  robusto: { sh: .130, chest: .110, waist: .105, hip: .105, arm: .037, thigh: .052, calf: .033, mus: .15, fat: .55 },
  obeso: { sh: .135, chest: .125, waist: .148, hip: .130, arm: .047, thigh: .066, calf: .040, mus: 0, fat: 1 },
};
const FEM = { sh: .84, chest: .90, waist: .80, hip: 1.20, arm: .84, thigh: 1.06, calf: .94 };
const BUST = { escualido: 0, delgado: .8, normal: 1.4, atletico: 1.3, musculoso: 1.0, robusto: 2.2, obeso: 3 };

export function renderBody({ sex = 'm', cm = 172, build = 'normal', skin = '#f0bf9a' } = {}) {
  const B = new Buf(), S = BUILD_SHAPE[build], f = sex === 'f', sk = skinRamp(skin), cx = 80;
  const H = Math.round(cm * PX_PER_CM), top = GROUND - H;
  const m = k => S[k] * (f ? FEM[k] : 1) * H;
  const sh = m('sh'), chest = m('chest'), waist = m('waist'), hip = m('hip'), armR = Math.max(1.6, m('arm')), thR = m('thigh'), calfR = m('calf');
  const mus = S.mus, fat = S.fat;
  const hh = H * .145, rx = hh * (f ? .37 : .39) + fat * .6, chin = top + hh, neckHW = Math.max(2, (f ? .02 : .026) * H + mus * 1.6 + fat * 1.2);
  const shY = chin + H * .03, chestY = top + H * .29, waistY = top + H * .40, hipY = top + H * .485, crotch = top + H * .53;
  const kneeY = top + H * .735, ankleY = top + H * .95;
  const dk = sk[2], dd = sk[3], lt = sk[0];

  /* piernas */
  for (const s of [-1, 1]) {
    const x = cx + s * hip * .46, kx = x + s * .6, ax = x + s * .2;
    cap(B, x, crotch - 4, kx, kneeY, thR * 1.08, thR * .68, sk);
    cap(B, kx, kneeY, ax, ankleY, thR * .72, calfR * .62, sk);
    ell(B, kx - s * .3, kneeY + H * .075, calfR * 1.05, H * .06, sk); // pantorrilla
    if (fat < -.2) ell(B, kx, kneeY, thR * .62, 2.4, sk);            // rodilla marcada
    ell(B, ax + s * 2.2, GROUND - 2, calfR * 1.1 + 1, 2.6, sk);       // pie
    ell(B, ax + s * 3.2, GROUND - 1, calfR * 1.4 + 1.5, 1.6, sk);
  }
  /* torso */
  const bustF = f ? BUST[build] * (H / 210) * 1.9 : 0;
  const hwT = y => interp([[shY - 3, neckHW], [shY + H * .008, neckHW * 1.9], [shY + H * .022, sh * .8], [shY + H * .04, sh * .96], [chestY, chest], [waistY, waist], [waistY + H * .045, (waist + hip) / 2 * 1.02], [hipY, hip * 1.0], [crotch, hip * .9]], y)
    + (f ? bustF * Math.exp(-(((y - (chestY + H * .01)) / (H * .045)) ** 2)) * .35 : 0);
  rows(B, chin - 5, shY + 2, cx, () => neckHW, sk, { fn: (x, y, t, rp) => rp[y < chin + 2 ? 3 : y < chin + 4 ? 2 : Math.max(1, t)] });
  rows(B, shY - 2, crotch + 1, cx, hwT, sk);
  // vientre blando
  if (fat > .1) {
    const bw = waist * (.82 + fat * .2), by = waistY + H * (.045 + fat * .02), bh = H * (.05 + fat * .035);
    ell(B, cx, by, bw, bh, sk);
    for (let x = -Math.round(bw * .8); x <= bw * .8; x++) { const yy = by + bh * Math.sqrt(Math.max(0, 1 - (x / (bw * .98)) ** 2)) - .5; B.blend(cx + x, yy, dd, .55); B.blend(cx + x, yy - 1, dk, .35); }
    B.set(cx, by - 2, dd);
  }
  /* pecho femenino o masculino blando */
  const chestC = f ? chest * .5 : chest * .5;
  if (f && bustF > 0) for (const s of [-1, 1]) {
    ell(B, cx + s * chestC * .85, chestY + H * .02, bustF * .78 + 1.4, bustF * .62 + 1.4, sk);
    for (let i = -Math.round(bustF * .6); i <= bustF * .6; i++) B.blend(cx + s * chestC * .85 + i, chestY + H * .02 + bustF * .62 + 1.4 - .3, dk, .5);
  }
  if (!f && fat > .3) for (const s of [-1, 1]) { ell(B, cx + s * chest * .45, chestY + H * .035, chest * .38, H * .03, sk); for (let i = -4; i <= 4; i++) B.blend(cx + s * chest * .45 + i, chestY + H * .035 + H * .03 - .3, dk, .45); }
  /* clavículas y costillas (delgados) */
  if (fat < -.2) {
    for (const s of [-1, 1]) { for (let i = 2; i < sh * .8; i++) B.blend(cx + s * i, shY + 2 + i * .08, dd, .5 * (-fat)); }
    for (const s of [-1, 1]) for (let r = 0; r < 3; r++) for (let i = 3; i < chest * .7; i++) B.blend(cx + s * i, chestY + H * .035 + r * 4 + i * .09, dd, .32 * (-fat));
  }
  /* musculatura */
  if (mus > .2) {
    const a = clamp(mus, 0, 1) * .6 + .15;
    for (const s of [-1, 1]) {
      // pectoral: borde inferior
      const len = Math.round(chest * .85);
      for (let i = 1; i <= len; i++) { const t = i / len; B.blend(cx + s * i, chestY + H * .052 - Math.sin(t * Math.PI * .75) * (H * .012 + mus * 1.2), dd, a + .1); B.blend(cx + s * i, chestY + H * .052 - Math.sin(t * Math.PI * .75) * (H * .012 + mus * 1.2) + 1, dk, a * .6); }
      // abdominales
      for (let r = 0; r < 3; r++) { const yy = Math.round(waistY - H * .012 + r * H * .033); for (let i = 1; i <= Math.max(2, waist * .45); i++) B.blend(cx + s * i + (s > 0 ? 0 : -1), yy, dk, a * .9); }
      // oblicuos
      for (let y = Math.round(chestY + H * .08); y < waistY + H * .03; y++) B.blend(cx + s * (hwT(y) * .72), y, dk, a * .55);
      // línea de sierra (serrato)
      for (let r = 0; r < 3; r++) B.blend(cx + s * (chest * .82 - r), chestY + H * .06 + r * 3, dd, a * .6);
    }
    for (let y = Math.round(chestY + H * .05); y < crotch - H * .05; y++) B.blend(cx, y, dk, a * .8);
    if (mus > .5) { for (let y = Math.round(shY + 2); y < chestY + H * .05; y++) B.blend(cx, y, dk, .5); }
  }
  /* brazos */
  for (const s of [-1, 1]) {
    const sx = cx + s * (sh - armR * .5), sy = shY + 4, ex = sx + s * (1.6 + mus), ey = sy + H * .16, wx = ex + s * (2.6 + mus * .6), wy = ey + H * .145;
    ell(B, sx + s * .6, sy + 1.2, armR + .6 + mus * 1.2, armR + .9 + mus * .9, sk); // deltoides
    cap(B, sx, sy, ex, ey, armR * (1 + fat * .05), armR * .8, sk);
    cap(B, ex, ey, wx, wy, armR * .82 + mus * .5, armR * .55, sk);
    if (mus > .35) { ell(B, ex - s * .3, ey - H * .06, armR * .75 + 1, H * .05, sk); for (let i = 0; i < 4; i++) B.blend(ex + s * (armR * .45), ey - H * .08 + i * 2, dk, .4 * mus + .1); } // bíceps/tríceps
    if (mus > .35) { for (let y = Math.round(sy + 3); y < sy + H * .06; y++) B.blend(sx - s * (armR + 1.2), y, dk, .45); }
    if (fat > .3) { ell(B, ex - s * .5, ey - H * .05, armR * (.9 + fat * .15), H * .05, sk); }
    ell(B, wx + s * .5, wy + 2.4, armR * .75 + .4, armR * 1.05 + 1.2, sk); // mano
  }
  /* cabeza (maniquí neutro, sin pelo) */
  const hcy = top + hh * .5;
  ell(B, cx, hcy, rx, hh * .5, sk);
  for (const s of [-1, 1]) ell(B, cx + s * (rx * .97), hcy + hh * .06, 1.9, 3, sk);
  // jaw/mentón más estrecho
  const eyeY = Math.round(top + hh * .56), eyeDX = Math.round(rx * .46), eyeC = [46, 30, 48];
  for (const s of [-1, 1]) { const x = cx + s * eyeDX; for (let j = 0; j < 4; j++) { B.set(x, eyeY + j - 1, eyeC); B.set(x + 1, eyeY + j - 1, eyeC); } B.set(x + (s > 0 ? 0 : 1), eyeY - 1, [250, 250, 255]); for (let k = -1; k <= 2; k++) B.blend(x + k, eyeY - 3, dd, .6); }
  B.set(cx, Math.round(top + hh * .76), dk); B.set(cx - 1, Math.round(top + hh * .88), dd); B.set(cx, Math.round(top + hh * .89), dd); B.set(cx + 1, Math.round(top + hh * .88), dd);
  return outline(B, .8);
}

/* ------------------------------------------------------------------
 *  Efecto de la complexión y la altura en el juego.
 *  Solo usa palancas que YA existen en D&D 5e (modificadores de habilidad, capacidad de carga, sigilo,
 *  paso por huecos) para no tocar las reglas básicas. Idéntico para hombre y mujer.
 * ------------------------------------------------------------------ */
export const HEIGHTS = [
  { id: 'bajo', n: 'Bajo', cm: 150, fx: { stealth: 1, intimidation: -1, carry: .9, gap: 1, reach: -1, note: 'Cabe por huecos estrechos; le cuesta alcanzar salientes.' } },
  { id: 'medio', n: 'Medio', cm: 165, fx: { note: 'Sin ventajas ni penalizaciones.' } },
  { id: 'alto', n: 'Alto', cm: 180, fx: { intimidation: 0, carry: 1.05, reach: 1, note: 'Alcanza salientes más altos.' } },
  { id: 'gigante', n: 'Muy alto', cm: 195, fx: { stealth: -1, intimidation: 1, carry: 1.1, athletics: 1, gap: -1, reach: 2, note: 'Impone y llega lejos, pero choca con techos bajos y se esconde peor.' } },
];
export const BUILDS = [
  { id: 'escualido', n: 'Escuálido', fx: { carry: .7, speed: 0, stealth: 1, acrobatics: 1, athletics: -1, intimidation: -1, charm: -1, cold: 'desventaja en salvaciones de frío y hambre', gap: 1, note: 'Ágil y discreto, pero frágil: se agota y carga poco.' } },
  { id: 'delgado', n: 'Delgado', fx: { carry: .88, stealth: 1, acrobatics: 1, gap: 1, note: 'Ligero y rápido de manos.' } },
  { id: 'normal', n: 'Normal', fx: { note: 'Equilibrado: sin bonificadores ni penalizaciones.' } },
  { id: 'atletico', n: 'Atlético', fx: { carry: 1.1, acrobatics: 1, athletics: 1, speed: 0, charm: 1, note: 'Cuerpo entrenado: ágil y fuerte a la vez; gusta a la vista.' } },
  { id: 'musculoso', n: 'Musculoso', fx: { carry: 1.3, athletics: 2, intimidation: 2, stealth: -1, acrobatics: -1, gap: -1, charm: 0, note: 'Pura potencia: carga y amedrenta, pero es voluminoso y menos sigiloso.' } },
  { id: 'robusto', n: 'Robusto', fx: { carry: 1.15, intimidation: 1, athletics: 1, acrobatics: -1, stealth: -1, speed: 0, gap: -1, note: 'Corpulento y aguantador; algo torpe para colarse o trepar.' } },
  { id: 'obeso', n: 'Obeso', fx: { carry: 1, athletics: 0, acrobatics: -2, stealth: -2, intimidation: 1, speed: -5, charm: -1, gap: -2, cold: 'ventaja en salvaciones de frío', note: 'Aguanta frío y golpes pero corre y se esconde mal; no cabe en huecos.' } },
];
export function bodyEffects(buildId, heightId) {
  const b = BUILDS.find(x => x.id === buildId) || BUILDS[2], h = HEIGHTS.find(x => x.id === heightId) || HEIGHTS[1];
  const sum = k => (b.fx[k] || 0) + (h.fx[k] || 0);
  return { carry: +((b.fx.carry || 1) * (h.fx.carry || 1)).toFixed(2), speed: sum('speed'), stealth: sum('stealth'), acrobatics: sum('acrobatics'), athletics: sum('athletics'),
    intimidation: sum('intimidation'), charm: sum('charm'), gap: sum('gap'), reach: sum('reach'), notes: [b.fx.note, h.id === 'medio' ? '' : h.fx.note, b.fx.cold].filter(Boolean) };
}
