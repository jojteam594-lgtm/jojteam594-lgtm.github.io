// "Biblia del mundo": estructura de worldbuilding en capas (cosmogonía, panteón, verdad oculta, arcos,
// continentes, pueblos, sitios con reglas, economía, rangos, antagonista, tema).
// Es contenido narrativo: NO modifica las reglas base de D&D 5e (SRD). Los efectos especiales deben equivaler a conjuros/objetos del SRD.
import { rnd, pick } from './rules.js';

const SYL = ['ar', 'el', 'dor', 'ven', 'mar', 'tal', 'kor', 'is', 'an', 'oth', 'ur', 'ley', 'gal', 'dun', 'ris', 'fen', 'tar', 'syl', 'bran', 'eth', 'ion', 'va', 'zu', 'mel', 'ost', 'qua'];
const nm = (n = 2) => { let s = ''; for (let i = 0; i < n; i++) s += pick(SYL); return s[0].toUpperCase() + s.slice(1); };
export const TRAIT_KEY = { B: 'Buenos', N: 'Neutrales', M: 'Malignos', Sr: 'Razonan', Nr: 'No razonan', Ag: 'Agresivos', P: 'Pacíficos', L: 'Hablan lenguaje común', SinL: 'Sin lenguaje común', R: 'Rencorosos', Ah: 'Amigables con humanos' };
const DOMAINS = ['Sol', 'Luna', 'Luz', 'Sombra', 'Agua', 'Viento', 'Tierra', 'Tormenta', 'Guerra', 'Vida', 'Muerte', 'Conocimiento', 'Engaño', 'Naturaleza', 'Forja', 'Mar', 'Fuego', 'Hielo'];
const CREATE = ['Un ser sin nombre soñó el mundo y lo dejó a cargo de sus criaturas.', 'Del choque de dos mares de luz nacieron las primeras tierras.', 'Una voz primordial pronunció una palabra, y cada eco se volvió un dios.', 'El mundo es el cadáver dormido de algo antiguo y colosal.'];
const TRUTHS = [
  ['Los mortales creen que los dioses crearon el mundo.', 'Los dioses solo fueron creados por alguien mayor, que ya no está.', 'Solo un puñado de ancianos y una criatura sellada lo sospechan.'],
  ['Todos creen que la plaga de cada generación es un castigo divino.', 'Es el efecto secundario de un sello antiguo que se debilita.', 'Un gremio secreto de guardianes lo sabe y lo oculta.'],
  ['La corona dice descender de un héroe fundador.', 'El héroe fundador fue en realidad un impostor que robó el trono.', 'Solo la biblioteca privada del castillo conserva la prueba.']];
const THEMES = [['El destino te elige… o tú eliges tu destino.', '¿Eres héroe porque te eligieron o porque decides serlo?'], ['El poder siempre tiene un precio.', '¿Cuánto estás dispuesto a pagar por proteger lo que amas?'], ['La memoria es un arma.', '¿Qué merece ser recordado y qué debe olvidarse?']];
const ARC_LABELS = [['Inicio', 'El grupo actúa por interés propio; el mundo aún parece pequeño.'], ['Quiebre', 'Alguien cercano paga las consecuencias de lo que el grupo no quiso afrontar.'], ['Conflicto', 'Quieren actuar, pero aún dudan del papel que les toca.'], ['Resolución', 'Aceptan la responsabilidad y deciden quiénes quieren ser.']];
const CONTINENT = [['Reino de los pactos', 'Cultura de contratos y venganzas; hostil a forasteros.', 'Barco confiable (semanas) o portal con destino aleatorio.'], ['Tierras cerradas', 'Neutral y aislado; difícil entrar si no eres de allí.', 'Solo por puertos autorizados.'], ['Continente volcánico', 'Guerreros, metales raros y culturas marciales distintas.', 'Travesía por mar; los vientos son impredecibles.'], ['Continente sin regreso', 'Casi nadie regresa; posible sede de lo que fue sellado.', 'Se permite entrar, salir está mal visto por ley cultural.']];
const PEOPLES = [['Humanos', 'B,Sr,Ag,L,R', 'Pueblo mayoritario.', 'humano'], ['Elfos', 'B,P,L,Sr,Ah', 'Pacíficos, amigables con humanos.', 'elfo'], ['Hadas', 'N,Sr,L,Ah', 'Neutrales y curiosas.', 'hada/sprite'], ['Goblinoides', 'Ag,Sr,SinL,R,M', 'Nómadas con campamentos temporales.', 'goblin'], ['Muertos errantes', 'M,Ag,Nr', 'No-muertos sin razón.', 'esqueleto/zombi'], ['Gentes del metal', 'N,Sr,L,P,Ah', 'Herreros sobresalientes; no buscan la guerra.', 'enano']];
const SITES = [['Pozos antiguos', [['Normal', 85, 'Agua para beber o limpiar heridas.'], ['Menor milagro', 1, 'Concede un efecto equivalente a un conjuro de nivel ≤ 3 y se seca.'], ['Trampa', 14, 'Consecuencias negativas al usarlo.']], ['Curar una enfermedad o maldición menor (como *quitar maldición*).', 'Restaurar un objeto roto (como *reparar*).', 'Localizar una persona viva (como *localizar criatura*).'], ['Matar a alguien concreto.', 'Dar poder ilimitado.', 'Revelar secretos de los dioses.', 'Revivir a quien murió hace más de 7 días.']]];
const ECON = [['Moneda de cobre', 'Bajo', 'Comida, posada básica, objetos comunes.'], ['Moneda de plata', 'Medio', 'Equipo estándar, servicios de gremio, curaciones.'], ['Moneda de oro', 'Alto', 'Armas y armaduras de calidad, metales raros, favores.']];
const RANKS = [['F', 'Principiante'], ['E', 'Novato'], ['D', 'Aprendiz'], ['C', 'Competente'], ['B', 'Veterano'], ['A', 'Élite'], ['S', 'Leyenda']];
const SETTLE = [['gremio de aventureros, herrería, posada, mercado'], ['iglesia, panadería, plaza, biblioteca pequeña'], ['mazmorra artificial cercana, guarnición, gremio activo'], ['escuela de magia, biblioteca, tranquilidad'], ['castillo, biblioteca real, mercado amplio']];

export function offlineBible(world) {
  const topics = pick(THEMES), truth = pick(TRUTHS), domains = [...DOMAINS].sort(() => Math.random() - .5).slice(0, 8);
  const sealedDomain = pick(DOMAINS.filter(d => !domains.includes(d)).concat(['Caos']));
  const cont = [...CONTINENT].sort(() => Math.random() - .5).slice(0, 3);
  return {
    version: 1, cosmos: { age: `${rnd(9) * 200000 + 500000} años`, origin: pick(CREATE), pantheon: domains.map(d => ({ domain: d, name: nm(2) + (rnd(2) > 1 ? 'a' : 'ul'), epithet: pick(['el Primero', 'la Silenciosa', 'el Errante', 'la Brillante', 'el Severo', 'la Paciente']) })),
      sealed: { domain: sealedDomain, name: nm(3), note: 'Borrada de los registros por los demás dioses; permanece sellada.' } },
    truth: { surface: truth[0], real: truth[1], whoKnows: truth[2] },
    theme: { conflict: topics[0], question: topics[1] }, arc: ARC_LABELS.map(([l, d], i) => ({ range: ['1–5', '6–10', '11–15', '16+'][i] + ' (sesiones)', label: l, desc: d })),
    continents: cont.map(([n, i, a]) => ({ name: nm(2) + 'ia', identity: n + ': ' + i, access: a })),
    peoples: PEOPLES.map(([n, t, note, srd]) => ({ name: n, traits: t, note, srd })), sites: SITES.map(([name, kinds, can, cannot]) => ({ name, kinds: kinds.map(([type, pct, desc]) => ({ type, pct, desc })), can, cannot })),
    economy: ECON.map(([coin, value, use]) => ({ coin, value, use })), ranks: { rules: 'Se asciende completando encargos del rango actual y una evaluación del gremio. Solo se desciende por una deshonra grave (traición, asesinar a un noble), nunca por fracasos menores.', tiers: RANKS.map(([r, l]) => ({ rank: r, level: l })) },
    antagonist: { name: nm(2) + ' ' + nm(2), role: pick(['antiguo elegido caído', 'archimago exiliado', 'gran inquisidor', 'heredero desposeído']), motive: pick(['romper el ciclo que lo usó como herramienta', 'despertar lo sellado para reescribir el mundo', 'vengar a los suyos', 'demostrar que el destino es una mentira']), knows: 'El ciclo completo y lo que hay bajo el sello.', hides: 'Que una vez estuvo del lado de los héroes.', speech: 'habla despacio, como si cada palabra estuviera calculada' },
    lore: '', dmNotes: '' };
}

export function normalizeBible(j, fallback) {
  const b = fallback || offlineBible(); if (!j || typeof j !== 'object') return b; const out = { ...b };
  const arr = (v, f) => Array.isArray(v) && v.length ? v : f;
  if (j.cosmos) out.cosmos = { age: j.cosmos.age || b.cosmos.age, origin: j.cosmos.origin || b.cosmos.origin, pantheon: arr(j.cosmos.pantheon, b.cosmos.pantheon).slice(0, 20).map(g => ({ domain: g.domain || '?', name: g.name || '?', epithet: g.epithet || '' })), sealed: j.cosmos.sealed || b.cosmos.sealed };
  if (j.truth) out.truth = { surface: j.truth.surface || '', real: j.truth.real || '', whoKnows: j.truth.whoKnows || '' };
  if (j.theme) out.theme = { conflict: j.theme.conflict || '', question: j.theme.question || '' };
  out.arc = arr(j.arc, b.arc); out.continents = arr(j.continents, b.continents); out.peoples = arr(j.peoples, b.peoples); out.sites = arr(j.sites, b.sites); out.economy = arr(j.economy, b.economy);
  if (j.ranks?.tiers) out.ranks = j.ranks; if (j.antagonist) out.antagonist = { ...b.antagonist, ...j.antagonist };
  out.lore = typeof j.lore === 'string' ? j.lore : ''; out.dmNotes = typeof j.dmNotes === 'string' ? j.dmNotes : ''; return out;
}

export const BIBLE_JSON_SHAPE = `"bible":{"cosmos":{"age":"","origin":"","pantheon":[{"domain":"","name":"","epithet":""}],"sealed":{"domain":"","name":"","note":""}},"truth":{"surface":"lo que creen los mortales","real":"lo que es verdad","whoKnows":"quién lo sabe"},"theme":{"conflict":"frase de conflicto central","question":"pregunta temática"},"arc":[{"range":"","label":"","desc":""}],"continents":[{"name":"","identity":"","access":""}],"peoples":[{"name":"","traits":"códigos B,N,M,Sr,Nr,Ag,P,L,SinL,R,Ah","note":"","srd":"criatura SRD equivalente"}],"sites":[{"name":"","kinds":[{"type":"","pct":0,"desc":""}],"can":[""],"cannot":[""]}],"economy":[{"coin":"","value":"","use":""}],"ranks":{"rules":"","tiers":[{"rank":"","level":""}]},"antagonist":{"name":"","role":"","motive":"","knows":"","hides":"","speech":""}}`;

export function bibleToText(b, { secrets = false, max = 3800 } = {}) {
  if (!b) return ''; const L = [];
  L.push(`ORIGEN: ${b.cosmos.origin} (edad ${b.cosmos.age}). PANTEÓN: ${b.cosmos.pantheon.map(g => `${g.name} (${g.domain})`).join(', ')}.`);
  L.push(`TEMA: ${b.theme.conflict} ${b.theme.question}`); L.push(`ARCO: ${b.arc.map(a => `${a.label}: ${a.desc}`).join(' | ')}`);
  L.push(`CONTINENTES: ${b.continents.map(c => `${c.name} — ${c.identity}`).join(' | ')}`); L.push(`PUEBLOS: ${b.peoples.map(p => `${p.name} [${p.traits}] ${p.note}`).join(' | ')}`);
  L.push(`SITIOS ESPECIALES: ${b.sites.map(s => `${s.name} (${s.kinds.map(k => `${k.type} ${k.pct}%`).join(', ')}); puede: ${s.can.join('; ')}; no puede: ${s.cannot.join('; ')}`).join(' | ')}`);
  L.push(`MONEDAS: ${b.economy.map(e => `${e.coin}: ${e.use}`).join(' | ')}. RANGOS DE GREMIO: ${b.ranks.tiers.map(t => t.rank).join('>')}. ${b.ranks.rules}`);
  if (secrets) { L.push(`VERDAD OCULTA (solo DM): creen que "${b.truth.surface}", pero ${b.truth.real} Lo saben: ${b.truth.whoKnows}. ENTIDAD SELLADA: ${b.cosmos.sealed.name} (${b.cosmos.sealed.domain}). ANTAGONISTA: ${b.antagonist.name}, ${b.antagonist.role}; motivo: ${b.antagonist.motive}; sabe: ${b.antagonist.knows}; oculta: ${b.antagonist.hides}; habla: ${b.antagonist.speech}.`); }
  if (b.lore) L.push(`NOTAS DE LORE DEL AUTOR:\n${b.lore}`); if (secrets && b.dmNotes) L.push(`NOTAS PRIVADAS DEL DM:\n${b.dmNotes}`);
  return L.join('\n').slice(0, max);
}
// Versión visible para jugadores (sin verdad oculta, antagonista, notas privadas)
export function publicBible(b) { if (!b) return b; const { truth, antagonist, dmNotes, lore, ...rest } = b; return { ...rest, cosmos: { ...b.cosmos, sealed: null }, truth: null, antagonist: null, lore: '', dmNotes: '' }; }
