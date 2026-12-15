// Sistema emocional de los NPC (sin IA). Síntesis de: OCC (evaluación de eventos), core affect / PAD (valencia-activación-dominancia),
// DF/RimWorld/Sims (pensamientos con magnitud y caducidad, estrés acumulado, umbrales de ruptura, catarsis), Frijda (tendencias de acción),
// Gross (regulación), Lerner & Keltner (riesgo según emoción) y atribución hostil. Los números son de diseño, no datos empíricos.
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

// [valencia, activación, dominancia, tau (min de juego), "etiqueta" por intensidad]
export const EMO = {
  alegria:    [.8, .5, .4, 180, ['contento', 'alegre', 'eufórico'], '😊'],
  enojo:      [-.5, .7, .5, 240, ['molesto', 'enfadado', 'furioso'], '😠'],
  irritacion: [-.3, .4, .2, 60, ['fastidiado', 'irritado', 'exasperado'], '😒'],
  tristeza:   [-.6, -.4, -.4, 900, ['melancólico', 'triste', 'abatido'], '😢'],
  miedo:      [-.6, .7, -.6, 40, ['inquieto', 'asustado', 'aterrado'], '😨'],
  asco:       [-.5, .2, .1, 40, ['receloso', 'asqueado', 'repugnado'], '🤢'],
  sorpresa:   [0, .8, -.1, 8, ['intrigado', 'sorprendido', 'atónito'], '😮'],
  verguenza:  [-.5, .3, -.5, 360, ['incómodo', 'avergonzado', 'mortificado'], '😳'],
  culpa:      [-.5, .1, -.3, 720, ['inquieto', 'culpable', 'atormentado'], '😔'],
  orgullo:    [.7, .4, .6, 240, ['satisfecho', 'orgulloso', 'henchido'], '😌'],
  celos:      [-.5, .6, -.1, 1500, ['suspicaz', 'celoso', 'consumido por los celos'], '😤'],
  envidia:    [-.4, .3, -.3, 1500, ['picado', 'envidioso', 'corroído'], '😑'],
  esperanza:  [.4, .3, .1, 800, ['esperanzado', 'ilusionado', 'radiante de ilusión'], '🙂'],
  decepcion:  [-.4, -.1, -.2, 300, ['algo decepcionado', 'decepcionado', 'desilusionado'], '😞'],
  alivio:     [.5, -.3, .2, 90, ['tranquilo', 'aliviado', 'liberado'], '😮‍💨'],
  nostalgia:  [0, -.2, -.2, 200, ['pensativo', 'nostálgico', 'ensimismado'], '🥹'],
  aburrimiento: [-.2, -.6, -.1, 120, ['desganado', 'aburrido', 'hastiado'], '😐'],
  soledad:    [-.5, -.3, -.4, 500, ['algo solo', 'solo', 'muy solo'], '🥺'],
  gratitud:   [.6, .3, -.1, 300, ['agradecido', 'muy agradecido', 'profundamente agradecido'], '🙏'],
  admiracion: [.5, .4, -.1, 120, ['interesado', 'admirado', 'fascinado'], '🤩'],
};
export const NEG = new Set(['enojo', 'irritacion', 'tristeza', 'miedo', 'asco', 'verguenza', 'culpa', 'celos', 'envidia', 'decepcion', 'aburrimiento', 'soledad']);

// Ganancia por temperamento (rasgos Big Five 0-100 → [-1,1]): multiplica la intensidad con que se siente cada emoción.
const GAIN = { miedo: { N: .5, A: 0 }, tristeza: { N: .5 }, verguenza: { N: .5, C: .2 }, culpa: { N: .4, A: .4, C: .4 }, enojo: { N: .3, A: -.4 }, irritacion: { N: .3, A: -.3 }, alegria: { E: .4 }, orgullo: { E: .4, C: .4 }, gratitud: { A: .4 }, sorpresa: { O: .5 }, nostalgia: { O: .5 }, soledad: { E: .3 }, aburrimiento: { O: .3, E: .2 } };
const z = v => (v - 50) / 50;

export function ensureEmo(b) { b.emo ||= {}; b.stress ??= 0; b.th ||= []; b.regCd ??= 0; b.brk ??= 0; return b; }

// Siente una emoción con intensidad I∈[0,1]. Aplica temperamento, ánimo congruente y cuerpo (sueño/hambre/dolor amplifican la reactividad).
export function feel(b, name, I, why) {
  ensureEmo(b); const g = GAIN[name] || {}; let k = 1; for (const t in g) k += (b.t[t] != null ? z(b.t[t]) : 0) * g[t];
  if (NEG.has(name)) { k *= 1 + (b.need.energy < 25 ? .3 : 0) + (b.need.hunger > 75 ? .2 : 0) + (b.need.pain > 60 ? .2 : 0) + (b.mood < 35 ? .25 : 0) + b.stress * .3; }
  else if (b.mood > 65) k *= 1.15;
  const v = clamp(I * Math.max(.2, k)); b.emo[name] = clamp(Math.max(b.emo[name] || 0, v) + Math.min(v, b.emo[name] || 0) * .3);
  if (why) { const dup = b.th.find(x => x.why === why); if (dup) { dup.t = 0; dup.I = Math.round(v * 100) / 100; } else b.th.unshift({ tag: name, why, I: Math.round(v * 100) / 100, t: 0 }); if (b.th.length > 7) b.th.length = 7; }
  if (NEG.has(name)) b.stress = clamp(b.stress + v * .08);
  return v;
}

// Evaluación (OCC simplificado): describe un evento respecto a metas, agente y normas → emociones.
export function appraise(b, e) {
  const I = e.imp ?? .5, g = e.goal ?? 0, neg = clamp(-g), pos = clamp(g), done = (e.prob ?? 1) >= 1, ctl = e.control ?? .5, out = [];
  const add = (n, v) => { if (v > .04) out.push([n, v]); };
  if (done && pos) add('alegria', pos * I);
  if (done && neg && !e.agent) add('tristeza', neg * I * (1 - ctl));
  if (done && neg && e.agent === 'other' && e.intent) add('enojo', neg * I * (.5 + .5 * ctl));
  if (done && neg && e.agent === 'other' && !e.intent) add('irritacion', neg * I * .6);
  if (!done && neg) add('miedo', neg * I * (e.prob ?? .5) * (1 - ctl * .7));
  if (!done && pos) add('esperanza', pos * I * (e.prob ?? .5));
  if (done && neg && (e.expected ?? 0) > .6) add('decepcion', neg * I * e.expected);
  if (done && pos && e.wasThreat) add('alivio', I * .8);
  if (e.novel) add('sorpresa', e.novel * .8);
  if (e.agent === 'self' && (e.norm ?? 0) < 0) { add('culpa', -e.norm * I); add('verguenza', -e.norm * I * clamp((e.witnesses || 0) / 3)); }
  if (e.agent === 'other' && (e.norm ?? 0) < 0 && (e.witnesses || 0) > 0) add('verguenza', -e.norm * I * .6 * clamp((e.witnesses || 0) / 2));
  if (e.agent === 'self' && (e.norm ?? 0) > 0 && pos) add('orgullo', e.norm * pos * I);
  if (e.agent === 'other' && pos) add('gratitud', pos * I * (e.intent ? 1 : .5));
  if (e.agent === 'other' && (e.norm ?? 0) > 0) add('admiracion', e.norm * I * .7);
  if (e.contamination) add('asco', e.contamination);
  if (e.lack === 'social') add('soledad', I);
  if (e.lack === 'novelty') add('aburrimiento', I);
  for (const [n, v] of out) feel(b, n, v, e.why);
  return out;
}

// Paso del tiempo: decaimiento exponencial, estrés y deriva del ánimo.
export function decay(b, dt, asleep) {
  ensureEmo(b);
  for (const k in b.emo) { b.emo[k] *= Math.exp(-dt / (EMO[k]?.[3] || 120)); if (k === 'tristeza' || k === 'culpa') b.emo[k] -= 0; if (b.emo[k] < .03) delete b.emo[k]; }
  b.stress = clamp(b.stress - dt * (asleep ? .0030 : .0004) + (b.need.pain > 70 ? dt * .0002 : 0) + (b.need.hunger > 85 ? dt * .0002 : 0));
  b.regCd = Math.max(0, b.regCd - dt); b.brk = Math.max(0, b.brk - dt);
  for (const t of b.th) t.t += dt; b.th = b.th.filter(t => t.t < 720);
}

export function affect(b) {
  let s = 0, V = 0, A = 0, D = 0; for (const k in b.emo) { const x = b.emo[k], p = EMO[k]; if (!p) continue; s += x; V += x * p[0]; A += x * p[1]; D += x * p[2]; }
  return s ? { V: V / s, A: A / s, D: D / s, total: Math.min(1, s) } : { V: 0, A: 0, D: 0, total: 0 };
}
export function dominant(b) { let best = null, bv = .12; for (const k in b.emo) if (b.emo[k] > bv) { bv = b.emo[k]; best = k; } return best ? { name: best, I: bv } : null; }
export function labelOf(b) {
  const d = dominant(b); if (!d) return { text: 'tranquilo', emoji: '🙂', I: 0, name: null };
  const tier = d.I < .3 ? 0 : d.I < .6 ? 1 : 2; let txt = EMO[d.name][4][tier]; const sec = Object.entries(b.emo).filter(([k, v]) => k !== d.name && v > .25).sort((a, z) => z[1] - a[1])[0]; if (sec) txt += ' y ' + EMO[sec[0]][4][0];
  return { text: txt, emoji: EMO[d.name][5], I: d.I, name: d.name };
}

// Autocontrol: baja con cansancio, hambre, dolor, estrés y emoción intensa.
export function selfControl(b) { const tr = (b.t.C + (100 - b.t.N)) / 200, d = dominant(b); return clamp(tr * .9 - (b.need.energy < 30 ? .2 : 0) - (b.need.hunger > 75 ? .15 : 0) - (b.need.pain > 65 ? .15 : 0) - b.stress * .45 - (d ? d.I * .35 : 0) + .15); }

// Tendencias de acción (Frijda): cómo cada emoción empuja hacia/contra cada tipo de actividad.
const TEND = {
  enojo:      { work: .2, social: -.5, leisure: -.2, shelter: .2 }, irritacion: { social: -.3, wander: .1 },
  miedo:      { shelter: 1, social: .3, work: -.3, wander: -.6, leisure: -.5 }, tristeza: { shelter: .5, social: -.4, leisure: -.3, wander: -.2 },
  alegria:    { social: .8, leisure: .6, work: .1 }, verguenza: { shelter: .6, social: -.7, leisure: -.4 }, culpa: { shelter: .3, work: .3, social: -.3 },
  soledad:    { social: 1 }, aburrimiento: { wander: .6, leisure: .4, work: -.3 }, orgullo: { social: .4, work: .3 }, gratitud: { social: .4 }, nostalgia: { wander: .2, shelter: .1 },
  esperanza:  { work: .3 }, decepcion: { shelter: .3, social: -.2 }, alivio: { leisure: .3 }, admiracion: { social: .3 }, celos: { social: -.2, wander: .3 }, envidia: { work: .2, social: -.2 }, asco: { social: -.3 }, sorpresa: {},
};
export function tendency(b, kind) { let s = 0; for (const k in b.emo) s += b.emo[k] * (TEND[k]?.[kind] || 0); return s; }

// Disposición hacia un jugador: la emoción actual sesga el trato (alegría suaviza, enojo endurece).
export const emoBias = b => ((b.emo.alegria || 0) * 8 + (b.emo.gratitud || 0) * 6 + (b.emo.esperanza || 0) * 3) - ((b.emo.enojo || 0) * 14 + (b.emo.irritacion || 0) * 7 + (b.emo.miedo || 0) * 6 + (b.emo.asco || 0) * 5 + (b.emo.tristeza || 0) * 3);
// Atribución hostil: probabilidad de leer un gesto ambiguo como agresión.
export const hostileP = (b, trust) => clamp(.06 + .4 * (b.emo.enojo || 0) + .2 * (b.emo.miedo || 0) + .1 * b.stress + .12 * (b.emo.irritacion || 0) - .2 * clamp(trust / 60), 0, .8);

// Cómo se expresa en el habla: aperturas y "emotes" por emoción.
export const OPEN = {
  enojo: ['*te mira con el ceño fruncido*', 'Hoy no estoy para tonterías.', '¿Qué quieres?'], irritacion: ['*resopla*', 'Rápido, que tengo prisa.'], tristeza: ['*suspira*', '…', '*apenas levanta la vista*'],
  alegria: ['¡Qué buen día!', '*sonríe de oreja a oreja*', '¡Hola, hola!'], miedo: ['*mira nervioso a los lados*', 'S-sí… ¿qué pasa?'], verguenza: ['*desvía la mirada*', '*se sonroja*'], culpa: ['*evita tu mirada*'],
  orgullo: ['*se yergue*', 'Pues sí, me va bien.'], aburrimiento: ['*bosteza*', 'Ah… algo de compañía.'], soledad: ['¡Ah, compañía! Por fin.', '*se anima al verte*'], gratitud: ['¡Amigo! Os debo mucho.'], nostalgia: ['*mira a lo lejos*'], decepcion: ['*encoge los hombros*'], esperanza: ['*te mira con ilusión*'], admiracion: ['*te mira con interés*'], asco: ['*arruga la nariz*'], alivio: ['*suelta el aire*'], sorpresa: ['¡Oh!'],
};
export const EMOTE = {
  enojo: ['*aprieta los dientes*', '¡Maldita sea!', '*golpea la mesa*'], irritacion: ['*chasquea la lengua*'], tristeza: ['*se frota los ojos*', '*suspira largo*'], alegria: ['*ríe para sí*', '¡Qué día más bueno!'], miedo: ['*se sobresalta*', '*mira por encima del hombro*'],
  verguenza: ['*se encoge*'], culpa: ['*se muerde el labio*'], orgullo: ['*se endereza*'], aburrimiento: ['*bosteza*', '*juguetea con algo*'], soledad: ['*mira a la gente pasar*'], nostalgia: ['*sonríe con melancolía*'], esperanza: ['*sonríe, ilusionado*'], decepcion: ['*sacude la cabeza*'], gratitud: ['*asiente agradecido*'], celos: ['*lanza una mirada de reojo*'], envidia: ['*mira con fastidio*'], alivio: ['*respira aliviado*'], asco: ['*arruga la nariz*'], admiracion: ['*mira con interés*'], sorpresa: ['¡Vaya!'],
};
