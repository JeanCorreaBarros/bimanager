// Música propia de los videos: se compone nota por nota en este computador, sin canciones de nadie.
// Sigue a la voz: los cambios de escena caen en el pulso y el volumen baja cuando se habla.
const SR = 48000, hz = (m) => 440 * 2 ** ((m - 69) / 12);
export const MUSICAS = { animada: 'Animada', tranquila: 'Tranquila', moderna: 'Moderna' };
// b: bajo, n: notas del acorde. Un acorde por compás de 4 pulsos.
const ESTILOS = {
  animada: { bpm: [100, 116], swing: 0, acordes: [{ b: 36, n: [60, 64, 67, 74] }, { b: 43, n: [59, 62, 67, 74] }, { b: 45, n: [57, 60, 64, 72] }, { b: 41, n: [57, 60, 65, 72] }], final: { b: 36, n: [60, 64, 67, 72] } },
  tranquila: { bpm: [78, 92], swing: 0.12, acordes: [{ b: 41, n: [57, 60, 64, 67] }, { b: 40, n: [55, 59, 62, 67] }, { b: 38, n: [53, 57, 60, 64] }, { b: 36, n: [55, 59, 62, 64] }], final: { b: 36, n: [55, 60, 64, 67] } },
  moderna: { bpm: [92, 106], swing: 0, acordes: [{ b: 45, n: [57, 60, 64, 67] }, { b: 41, n: [57, 60, 65, 69] }, { b: 36, n: [55, 60, 64, 67] }, { b: 43, n: [55, 59, 62, 67] }], final: { b: 36, n: [55, 60, 64, 72] } },
};
export const estiloDe = (video) => (Object.hasOwn(MUSICAS, String(video.musica)) ? video.musica : 'animada');

/**
 * Reparte las escenas sobre el pulso. pedidas: lo mínimo que dura cada escena.
 * Prueba cada velocidad del estilo y se queda con la que menos pausas añade a la voz.
 */
export function acomodar(pedidas, estilo) {
  const [lento, rapido] = ESTILOS[estilo].bpm; let mejor = null;
  for (let bpm = lento; bpm <= rapido; bpm += 0.5) {
    const medio = 30 / bpm; let t = 0, extra = 0; const cortes = [];
    for (const [i, d] of pedidas.entries()) { const paso = i === pedidas.length - 1 ? medio * 2 : medio, fin = Math.ceil((t + d) / paso - 1e-6) * paso, sobra = fin - t - d; if (i < pedidas.length - 1) extra += sobra + sobra ** 2 * 3; cortes.push([t, fin - t]); t = fin; }
    if (!mejor || extra < mejor.extra - 1e-9) mejor = { bpm, cortes, total: t, extra };
  }
  return mejor;
}

/** Para que las tres músicas suenen igual de fuerte. */
export const VOLUMEN = { animada: 1, tranquila: 1.6, moderna: 1.15 };

/** Azar con semilla: el mismo video suena siempre igual. */
const dado = (s) => () => { s = (s * 16807 + 11) % 2147483647; return s / 2147483647; };
const memoria = new Map();
function muestra(c, clave, segundos, llenar) {
  if (!memoria.has(clave)) { const d = new Float32Array(Math.ceil(segundos * SR)); llenar(d); memoria.set(clave, d); }
  const d = memoria.get(clave), b = c.createBuffer(1, d.length, SR); b.copyToChannel(d, 0); return b;
}
/** Cuerda pulsada: un golpe de ruido que se va suavizando, como una guitarra. */
const cuerda = (c, m, brillo) => muestra(c, `cuerda${m}-${brillo}`, 1.8, (d) => {
  const n = SR / hz(m), k = Math.floor(n), f = n - k, r = dado(m * 97 + 5); let x = 0; for (let i = 0; i < k + 2; i++) { x += brillo * (r() * 2 - 1 - x); d[i] = x * 1.4; }
  const cae = 0.5 * 0.9965 ** (1 + (m - 55) / 30); for (let i = k + 2; i < d.length; i++) { const a = d[i - k] * (1 - f) + d[i - k - 1] * f, b = d[i - k - 1] * (1 - f) + d[i - k - 2] * f; d[i] = (a + b) * cae; }
  for (let i = 0; i < 96; i++) d[i] *= i / 96; for (let i = 0; i < 4800; i++) d[d.length - 1 - i] *= i / 4800;
});
/** Piano eléctrico: una campana suave sobre un tono redondo. */
const piano = (c, m) => muestra(c, `piano${m}`, 2.6, (d) => { const w = 2 * Math.PI * hz(m); for (let i = 0; i < d.length; i++) { const t = i / SR, cae = Math.exp(-t * 1.9), punta = Math.exp(-t * 9); d[i] = Math.sin(w * t + 1.1 * cae * Math.sin(w * t) + 0.35 * punta * Math.sin(w * 7 * t)) * cae * Math.min(1, t * 220) * 0.7 * Math.min(1, (2.6 - t) * 8); } });
/** Marimba: madera corta y clara. */
const marimba = (c, m) => muestra(c, `marimba${m}`, 0.9, (d) => { const w = 2 * Math.PI * hz(m); for (let i = 0; i < d.length; i++) { const t = i / SR; d[i] = (Math.sin(w * t) * Math.exp(-t * 6.5) + 0.32 * Math.sin(w * 3.93 * t) * Math.exp(-t * 22) + 0.1 * Math.sin(w * 9.2 * t) * Math.exp(-t * 45)) * Math.min(1, t * 700) * Math.min(1, (0.9 - t) * 12) * 0.75; } });
const bajo = (c, m) => muestra(c, `bajo${m}`, 1.1, (d) => { const w = 2 * Math.PI * hz(m); for (let i = 0; i < d.length; i++) { const t = i / SR, cae = Math.exp(-t * 2.4); d[i] = Math.tanh((Math.sin(w * t) + 0.45 * Math.sin(2 * w * t) * Math.exp(-t * 5) + 0.18 * Math.sin(3 * w * t) * Math.exp(-t * 8)) * 1.3) * cae * Math.min(1, t * 160) * Math.min(1, (1.1 - t) * 14) * 0.75; } });
const bombo = (c, suave) => muestra(c, `bombo${suave}`, 0.34, (d) => { let f = 0; for (let i = 0; i < d.length; i++) { const t = i / SR; f += (2 * Math.PI * (46 + (suave ? 70 : 120) * Math.exp(-t * 34))) / SR; d[i] = Math.sin(f) * Math.exp(-t * (suave ? 13 : 10)) * Math.min(1, t * 900) * Math.min(1, (0.34 - t) * 20); } });
const ruido = (c, clave, segundos, forma) => muestra(c, clave, segundos, (d) => { const r = dado(clave.length * 7919 + 3); for (let i = 0; i < d.length; i++) d[i] = (r() * 2 - 1) * forma(i / SR, i / d.length); });
const palma = (c) => ruido(c, 'palma', 0.24, (t) => (t < 0.03 ? 0.8 * Math.exp(-((t % 0.011) * 260)) : Math.exp(-(t - 0.03) * 24)));
const platillo = (c) => ruido(c, 'platillo', 0.09, (t) => Math.exp(-t * 62));
const viento = (c, s) => ruido(c, `viento${s.toFixed(2)}`, s, (_, p) => p ** 2.4 * Math.min(1, (1 - p) * 14));
const sala = (c) => { const b = c.createBuffer(2, SR * 1.7, SR); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k), r = dado(31 + k * 17); let x = 0; for (let i = 0; i < d.length; i++) { const t = i / SR; x += (0.5 - 0.22 * Math.min(1, t)) * (r() * 2 - 1 - x); d[i] = x * Math.exp(-t * 3.6) * Math.min(1, t * 90); } } return b; };

/** Escribe la pieza completa en `salida`. guion: { escenas, total, bpm, estilo }. */
export function componer(c, guion, semilla, salida) {
  const { escenas, total, bpm, estilo } = guion, E = ESTILOS[estilo], pulso = 60 / bpm, azar = dado(semilla * 131 + 7), tono = [0, 2, -2, 3, -1][semilla % 5];
  const seco = c.createGain(), eco = c.createConvolver(), aEco = c.createGain(), colchon = c.createGain(), rebote = c.createDelay(1), vuelve = c.createGain(), aRebote = c.createGain();
  eco.buffer = sala(c); eco.normalize = true; aEco.connect(eco).connect(salida); seco.connect(salida); seco.connect(aEco); aEco.gain.value = 0.5; colchon.connect(salida); colchon.connect(aEco);
  rebote.delayTime.value = pulso * 0.75; vuelve.gain.value = 0.3; aRebote.gain.value = 0.28; aRebote.connect(rebote).connect(vuelve).connect(rebote); rebote.connect(aEco); rebote.connect(salida);
  const toca = (b, t, v, { lado = 0, a = seco, filtro = null, repite = false, dura = 0 } = {}) => {
    if (t >= total || t < 0) return; const s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = b; g.gain.setValueAtTime(v, t); if (dura && dura < b.duration) { g.gain.setValueAtTime(v, t + dura * 0.8); g.gain.linearRampToValueAtTime(0, t + dura); } p.pan.value = lado; let x = s;
    if (filtro) { const f = c.createBiquadFilter(); f.type = filtro[0]; f.frequency.value = filtro[1]; f.Q.value = filtro[2] ?? 0.7; x = x.connect(f); }
    x.connect(g).connect(p).connect(a); if (repite) p.connect(aRebote); s.start(t); if (dura) s.stop(t + dura + 0.02);
  };
  const sostener = (notas, t, d, v, corte) => { // fondo cálido con ondas apenas desafinadas entre sí
    const f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.Q.value = 0.4; f.frequency.setValueAtTime(corte * 0.7, t); f.frequency.linearRampToValueAtTime(corte, t + d * 0.6); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + Math.min(0.5, d * 0.3)); g.gain.setValueAtTime(v, t + d * 0.85); g.gain.linearRampToValueAtTime(0, t + d + 0.35); f.connect(g).connect(colchon);
    for (const m of notas) for (const [cents, lado] of [[-7, -0.6], [6, 0.6]]) { const o = c.createOscillator(), p = c.createStereoPanner(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = cents; p.pan.value = lado; o.connect(p).connect(f); o.start(t); o.stop(Math.min(total, t + d + 0.4)); }
  };
  const ultima = escenas.length - 1, cual = (t) => { const i = escenas.findIndex((e) => t < e.desde + e.dura - 1e-6); return i < 0 ? ultima : i; };
  const cierre = Math.max(4, Math.round((total - Math.min(2.2, escenas[ultima].dura * 0.55)) / pulso)); // aquí suena el acorde final
  /** Cuántos instrumentos suenan: empieza ligera, crece con las escenas y respira antes del final. */
  const fuerza = (t) => { const i = cual(t); return i === ultima ? 3 : i === 0 ? 1 : i === 1 ? 2 : 3; };
  const golpe = (t, v, suave) => { toca(bombo(c, suave), t, v); colchon.gain.setValueAtTime(0.45, t); colchon.gain.linearRampToValueAtTime(1, t + pulso * 0.7); };
  const dibujo = { animada: [0, 2, 1, 3, 2, 1, 3, 2], tranquila: [0, -1, 2, 1, -1, 3, -1, 2], moderna: [0, 1, 2, -1, 3, 1, -1, 2] }[estilo], giro = Math.floor(azar() * 4);
  for (let b = 0; b < cierre; b++) {
    const t = b * pulso, ac = E.acordes[Math.floor(b / 4) % 4], n = ac.n.map((x) => x + tono), raiz = ac.b + tono, f = fuerza(t), en = b % 4, humano = () => 0.88 + azar() * 0.24;
    if (en === 0) sostener(n.slice(0, 3), t, Math.min(4, cierre - b) * pulso, estilo === 'tranquila' ? 0.03 : 0.036, f > 1 ? 1500 : 850);
    // acordes
    if (estilo === 'tranquila') { if (en === 0 || en === 2) n.forEach((x, k) => toca(piano(c, x), t + k * 0.014 + (en === 2 ? pulso * 0.5 : 0), 0.13 * humano(), { lado: (k - 1.5) * 0.22 })); }
    if (estilo === 'animada' && f > 1) for (const [d, v] of en % 2 ? [[0, 0.12], [0.5, 0.07]] : [[0.5, 0.09]]) n.slice(0, 3).forEach((x, k) => toca(cuerda(c, x, 0.5), t + d * pulso + k * 0.009, v * humano(), { lado: 0.38, dura: pulso * 0.55 }));
    if (estilo === 'moderna' && f > 1) for (const d of en === 1 ? [0, 0.75] : en === 3 ? [0.5] : []) n.forEach((x, k) => toca(piano(c, x), t + d * pulso + k * 0.006, 0.09 * humano(), { lado: (k - 1.5) * 0.25, dura: pulso * 0.7 }));
    // melodía de fondo
    for (let k = 0; k < 2; k++) { const q = dibujo[(b * 2 + k + giro) % 8]; if (q < 0) continue; const x = n[q] + (estilo === 'tranquila' ? 12 : q === 0 && k ? 12 : 0), cuando = t + k * pulso * (0.5 + E.swing / 2), v = humano() * (f > 1 ? 1 : 0.85); toca(estilo === 'animada' ? marimba(c, x + 12) : cuerda(c, x, estilo === 'moderna' ? 0.42 : 0.3), cuando, v * (estilo === 'animada' ? 0.13 : 0.17), { lado: k ? 0.3 : -0.3, repite: true }); }
    // bajo
    if (f > 1 || estilo === 'tranquila') { const notas = estilo === 'tranquila' ? [[0, 0], [2.5, 7]] : estilo === 'animada' ? [[0, 0], [1.5, 0], [2, 7], [3.5, 12]] : [[0, 0], [0.75, 0], [2.5, 0], [3.5, 7]]; for (const [d, i] of notas) if (Math.floor(d) === en) toca(bajo(c, raiz + i), t + (d - en) * pulso, 0.34 * humano(), { dura: pulso * 0.8 }); }
    // ritmo
    const blando = estilo === 'tranquila';
    if (f > 1) { if (estilo === 'animada' || en % 2 === 0) golpe(t, blando ? 0.42 : 0.5, blando); if (estilo === 'moderna' && en === 1) golpe(t + pulso * 0.75, 0.34, false); }
    if (f > 1 && en % 2) toca(palma(c), t, (blando ? 0.12 : 0.2) * humano(), { filtro: ['bandpass', blando ? 1300 : 1700, 0.8] });
    if (f > 1) for (let k = 0; k < 4; k++) { if (blando && k % 2 === 0 && f < 3) continue; toca(platillo(c), t + pulso * (k / 4 + (k % 2 ? E.swing / 4 : 0)), [0.05, 0.028, 0.085, 0.03][k] * (blando ? 0.7 : 1) * humano(), { lado: k % 2 ? 0.28 : -0.12, filtro: ['highpass', blando ? 6000 : 8000] }); }
  }
  // cada cambio de escena se anuncia con un soplo corto y cae en el pulso
  for (const e of escenas.slice(1)) { const s = Math.min(0.5, pulso); toca(viento(c, s), e.desde - s, 0.1, { filtro: ['bandpass', 2600, 0.6] }); toca(marimba(c, E.final.n[2] + tono + 12), e.desde, 0.12, { repite: true }); }
  // acorde final: resuelve y se deja sonar
  const fin = cierre * pulso; golpe(fin, 0.45, estilo === 'tranquila'); toca(bajo(c, E.final.b + tono), fin, 0.36); E.final.n.forEach((x, k) => { toca(piano(c, x + tono), fin + k * 0.03, 0.15, { lado: (k - 1.5) * 0.25 }); toca(cuerda(c, x + tono + (k === 3 ? 12 : 0), 0.45), fin + k * 0.045, 0.13, { lado: (1.5 - k) * 0.25, repite: true }); }); sostener(E.final.n.slice(0, 3).map((x) => x + tono), fin, Math.max(0.6, total - fin - 0.4), 0.034, 1400);
}

/** Sube o baja el conjunto a un volumen parejo y frena los picos sin que se note. */
export function nivelar(buffer, objetivo = 0.155, techo = 0.84) {
  const canales = [0, 1].map((k) => buffer.getChannelData(k)), n = buffer.length, bloque = 19200, fuertes = [];
  for (let i = 0; i + bloque <= n; i += bloque / 2) { let s = 0; for (const d of canales) for (let k = i; k < i + bloque; k += 3) s += d[k] * d[k]; fuertes.push(Math.sqrt(s / ((bloque / 3) * 2))); }
  const max = Math.max(...fuertes), utiles = fuertes.filter((x) => x > max * 0.2), media = Math.sqrt(utiles.reduce((s, x) => s + x * x, 0) / utiles.length) || 1, g = objetivo / media;
  const ver = 240, pico = new Float32Array(Math.ceil(n / ver)); for (let i = 0; i < n; i++) { const x = Math.max(Math.abs(canales[0][i]), Math.abs(canales[1][i])) * g, b = Math.floor(i / ver); if (x > pico[b]) pico[b] = x; }
  const pide = pico.map((x) => (x > techo ? techo / x : 1)), freno = pide.map((_, b) => Math.min(pide[Math.max(0, b - 1)], pide[b], pide[Math.min(pide.length - 1, b + 1)], pide[Math.min(pide.length - 1, b + 2)]));
  for (let b = 1; b < freno.length; b++) freno[b] = Math.min(freno[b], freno[b - 1] + 0.02); // suelta despacio
  for (let i = 0; i < n; i++) { const b = Math.floor(i / ver), p = (i % ver) / ver, f = freno[b] * (1 - p) + (freno[b + 1] ?? freno[b]) * p; for (const d of canales) d[i] = Math.max(-techo, Math.min(techo, d[i] * g * f)); }
  return buffer;
}
