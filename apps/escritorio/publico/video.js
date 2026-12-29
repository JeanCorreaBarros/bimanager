// Videos verticales de Bi-voo. La vista previa y el archivo final usan exactamente el mismo dibujo.
import { retrato } from '/oficina.js';
import { FIGURAS, NOMBRES, aparece, caja, linea, rebote, suave, visto } from '/figuras.js';
import { acomodar, componer, estiloDe, nivelar, VOLUMEN } from '/musica.js';
export { MUSICAS, estiloDe } from '/musica.js';
export const ANCHO = 1080, ALTO = 1920, FPS = 30;
export const DIBUJOS = { ...NOMBRES, chat: 'Chat con mensajes', hoja: 'Hoja de cálculo', reloj: 'Reloj', pedidos: 'Cajas de pedidos', calendario: 'Calendario', flujo: 'Pasos conectados', lista: 'Lista de tareas', panel: 'Panel de control', agente: 'Agente trabajando', fiesta: 'Celebración', regalo: 'Regalo', velas: 'Velitas', corazon: 'Corazón', bandera: 'Bandera de Colombia', sol: 'Día de descanso' };
const NOCHE = '#1c1238', VIOLETA = '#6a3df0', LAVANDA = '#efe9fd', CORAL = '#ff7a50', CREMA = '#ffe3b8', BLANCO = '#ffffff';
const TEMAS = [
  { fondo: NOCHE, tinta: BLANCO, apoyo: '#d5caf5', marca: VIOLETA, claro: BLANCO, fuerte: CORAL },
  { fondo: VIOLETA, tinta: BLANCO, apoyo: '#ece5ff', marca: NOCHE, claro: BLANCO, fuerte: CORAL },
  { fondo: LAVANDA, tinta: NOCHE, apoyo: '#4b3f70', marca: '#cdbbff', claro: BLANCO, fuerte: VIOLETA },
  { fondo: CREMA, tinta: NOCHE, apoyo: '#54406a', marca: '#ffb594', claro: BLANCO, fuerte: VIOLETA },
  { fondo: CORAL, tinta: NOCHE, apoyo: '#3a1d45', marca: '#ffd9a8', claro: BLANCO, fuerte: VIOLETA },
  { fondo: '#d8f3e6', tinta: NOCHE, apoyo: '#3f4a66', marca: '#9be0c0', claro: BLANCO, fuerte: VIOLETA },
  { fondo: '#dbe9ff', tinta: NOCHE, apoyo: '#41507a', marca: '#a9c9ff', claro: BLANCO, fuerte: CORAL },
  { fondo: '#0f3d3e', tinta: BLANCO, apoyo: '#c5e6df', marca: '#1f7a74', claro: BLANCO, fuerte: CORAL },
];
const LETRA = 'Nunito, sans-serif', lim = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const palabras = (t) => String(t || '').trim().split(/\s+/).filter(Boolean);
const limpia = (t) => t.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
export const VOCES = { latina: 'Tu voz', no: 'Sin voz, solo música' };
/** Lo que lee la voz en cada escena. Si no hay texto propio, lee lo que se ve. */
export const loQueDice = (e) => (e.dice || '').trim() || [e.titular, e.apoyo].filter(Boolean).map((x) => x.trim().replace(/([^.!?…])$/, '$1.')).join(' ');
const ENTRA = 0.12; // la imagen cambia un instante antes de que empiece la frase
const dura = (e, i) => e.audio ? Math.max(e.audio.duration + (i ? ENTRA : 0.3) + (e.cierre ? 1.5 : 0.08), e.cierre ? 3.2 : 1.8) : (e.cierre ? 3.4 : lim(1.3 + (palabras(e.titular).length + palabras(e.apoyo).length) * 0.2, 2.8, 5));
/** Añade el cierre con la marca y coloca cada escena sobre el pulso de la música. */
export function preparar(video, empresa, audios = null) {
  const hay = (x) => x && x !== 'sin confirmar', estilo = estiloDe(video);
  const escenas = [...video.escenas, { cierre: true, titular: '¿Lo conversamos?', lineas: [hay(empresa.whatsapp) && `WhatsApp ${empresa.whatsapp}`, hay(empresa.web) && empresa.web.replace(/^https?:\/\/|\/$/g, '')].filter(Boolean) }].map((e, i) => ({ ...e, audio: audios?.[i] }));
  const { bpm, cortes, total } = acomodar(escenas.map(dura), estilo); escenas.forEach((e, i) => { [e.desde, e.dura] = cortes[i]; e.habla = e.desde + (i ? ENTRA : 0.3); });
  return { escenas, total, bpm, estilo, diseno: video.diseno || 0 };
}
/** Prepara el guion con su voz: cada escena dura lo que tarda en decirse. */
export async function conVoz(video, empresa, pedirVoz) {
  if (video.voz === 'no') return preparar(video, empresa);
  const audios = []; for (const b of await pedirVoz({ voz: video.voz || 'latina', textos: [...video.escenas.map(loQueDice), '¿Lo conversamos? Escríbenos por WhatsApp.'] })) audios.push(await limpiar(b));
  return preparar(video, empresa, audios);
}
/** Quita los silencios de los bordes. No cambia el volumen de cada frase: eso rompía la continuidad. */
async function limpiar(base64) {
  const bytes = Uint8Array.from(atob(base64), (x) => x.charCodeAt(0)), c = new OfflineAudioContext(1, 1, 48000), a = await c.decodeAudioData(bytes.buffer), d = a.getChannelData(0);
  let max = 0; for (const x of d) max = Math.max(max, Math.abs(x)); if (max < 0.001) throw new Error('La voz salió vacía.');
  let i = 0, j = d.length - 1; while (i < j && Math.abs(d[i]) < max * 0.02) i++; while (j > i && Math.abs(d[j]) < max * 0.02) j--; i = Math.max(0, i - 960); j = Math.min(d.length, j + 3840);
  const r = c.createBuffer(1, j - i, 48000), z = r.getChannelData(0), b = 480; for (let k = 0; k < z.length; k++) z[k] = d[i + k] * Math.min(1, k / b, (z.length - k) / (b * 4)); return r;
}
/** Convierte cualquier audio en la grabación que se imita: 24 kHz, un canal, sin silencios y con buen volumen. */
export async function prepararGrabacion(datos) {
  let a; try { a = await new OfflineAudioContext(1, 1, 24000).decodeAudioData(datos); } catch { throw new Error('No se pudo leer ese audio. Prueba con otro archivo o graba aquí.'); }
  const n = Math.min(a.duration, 60), c = new OfflineAudioContext(1, Math.max(1, Math.ceil(n * 24000)), 24000), s = c.createBufferSource(); s.buffer = a; s.connect(c.destination); s.start(); const d = (await c.startRendering()).getChannelData(0);
  let max = 0; for (const x of d) max = Math.max(max, Math.abs(x)); if (max < 0.02) throw new Error('Casi no se oye. Acércate al micrófono y graba otra vez.');
  let i = 0, j = d.length - 1; while (i < j && Math.abs(d[i]) < max * 0.04) i++; while (j > i && Math.abs(d[j]) < max * 0.04) j--; i = Math.max(0, i - 2400); j = Math.min(d.length, j + 4800, i + 24000 * 20);
  const b = new ArrayBuffer(44 + (j - i) * 2), v = new DataView(b), t = (p, x) => { for (let k = 0; k < x.length; k++) v.setUint8(p + k, x.charCodeAt(k)); }; t(0, 'RIFF'); v.setUint32(4, b.byteLength - 8, true); t(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 24000, true); v.setUint32(28, 48000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); t(36, 'data'); v.setUint32(40, (j - i) * 2, true);
  for (let k = i; k < j; k++) v.setInt16(44 + (k - i) * 2, Math.max(-1, Math.min(1, (d[k] / max) * 0.9)) * 32767, true); return { bytes: b, segundos: (j - i) / 24000 };
}
let logo; const cargarLogo = () => (logo ??= new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = '/logo.png'; }));
let imagen = null;
export async function listo() { imagen = await cargarLogo(); await Promise.all([document.fonts.load(`900 100px ${LETRA}`), document.fonts.load(`600 50px ${LETRA}`)]); }

/** Cada dibujo ocupa un cuadro de 800 x 520 con el centro en 0,0. */
const PINTA = {
  ...FIGURAS,
  chat(c, t, m) {
    [[-1, 470, 0], [1, 380, 0.7], [-1, 520, 1.5]].forEach(([lado, w, d], i) => aparece(c, lado * (400 - w / 2), -185 + i * 180, (t - d) * 2.4, () => {
      caja(c, -w / 2, -65, w, 130, 44, lado < 0 ? m.claro : m.fuerte); const tono = lado < 0 ? '#c9bfe6' : 'rgba(255,255,255,.75)';
      if (i === 2 && t < 2.5) for (let k = 0; k < 3; k++) { c.fillStyle = '#8b7bbd'; c.beginPath(); c.arc(-50 + k * 50, -Math.max(0, Math.sin(t * 9 - k)) * 16, 15, 0, 7); c.fill(); } else { caja(c, -w / 2 + 48, -30, w - 130, 20, 10, tono); caja(c, -w / 2 + 48, 12, w - 220, 20, 10, tono); }
    }));
  },
  hoja(c, t, m) {
    aparece(c, 0, 0, t * 2.4, () => {
      caja(c, -400, -250, 800, 500, 28, m.claro); caja(c, -400, -250, 800, 82, [28, 28, 0, 0], m.fuerte);
      const n = Math.floor(t * 3.4);
      for (let f = 0; f < 5; f++) for (let k = 0; k < 4; k++) { const x = -376 + k * 192, y = -148 + f * 77, i = f * 4 + k; caja(c, x, y, 176, 61, 8, '#f1edfb'); if (i < n) caja(c, x + 18, y + 21, 90 + ((i * 37) % 50), 19, 9, i === n - 1 ? m.fuerte : '#a99bd4'); if (i === n) { c.strokeStyle = m.fuerte; c.lineWidth = 7; c.strokeRect(x, y, 176, 61); if (Math.sin(t * 14) > 0) caja(c, x + 18, y + 14, 5, 33, 2, NOCHE); } }
    });
  },
  reloj(c, t, m) {
    aparece(c, 0, 0, t * 2.4, () => {
      c.fillStyle = m.fuerte; c.beginPath(); c.arc(0, 0, 255, 0, 7); c.fill(); c.fillStyle = m.claro; c.beginPath(); c.arc(0, 0, 216, 0, 7); c.fill();
      for (let i = 0; i < 12; i++) { c.save(); c.rotate(i * Math.PI / 6); caja(c, -6, -196, 12, i % 3 ? 24 : 42, 6, '#a99bd4'); c.restore(); }
      const g = t * 2.6; c.save(); c.rotate(g / 12 + 1); linea(c, [[0, 0], [0, -105]], NOCHE, 22); c.restore(); c.save(); c.rotate(g); linea(c, [[0, 0], [0, -162]], NOCHE, 14); c.restore(); c.fillStyle = m.fuerte; c.beginPath(); c.arc(0, 0, 22, 0, 7); c.fill();
    });
  },
  pedidos(c, t, m) {
    caja(c, -400, 212, 800, 26, 13, m.claro);
    [[-255, 100], [0, 100], [255, 100], [-128, -118], [128, -118]].forEach(([x, y], i) => { const p = suave((t - 0.15 - i * 0.32) * 2.2); if (p <= 0) return; c.save(); c.translate(x, y - (1 - p) * 80); c.globalAlpha *= lim(p * 2); caja(c, -118, -108, 236, 216, 16, i % 2 ? m.fuerte : '#d9a066'); caja(c, -26, -108, 52, 216, 0, 'rgba(255,255,255,.35)'); caja(c, 30, 44, 66, 42, 6, BLANCO); caja(c, 40, 56, 46, 6, 3, '#8b7bbd'); caja(c, 40, 69, 30, 6, 3, '#8b7bbd'); c.restore(); });
  },
  calendario(c, t, m) {
    aparece(c, 0, 0, t * 2.4, () => {
      caja(c, -360, -245, 720, 500, 32, m.claro); caja(c, -360, -245, 720, 100, [32, 32, 0, 0], m.fuerte); for (const x of [-200, 200]) caja(c, x - 13, -282, 26, 84, 13, NOCHE);
      for (let f = 0; f < 3; f++) for (let k = 0; k < 5; k++) { const i = f * 5 + k, x = -272 + k * 136, y = -72 + f * 124, on = [1, 3, 7, 9, 12].indexOf(i); caja(c, x - 52, y - 46, 104, 92, 14, '#f1edfb'); if (on >= 0) { const p = (t - 0.6 - on * 0.4) * 2.5; if (p > 0) { c.globalAlpha = lim(p); caja(c, x - 52, y - 46, 104, 92, 14, m.fuerte); c.globalAlpha = 1; visto(c, x, y, 25, p, BLANCO); } } }
    });
  },
  flujo(c, t, m) {
    const xs = [-300, 0, 300];
    for (let i = 0; i < 2; i++) { const p = suave((t - 0.5 - i * 0.7) * 2); if (p > 0) { linea(c, [[xs[i] + 105, 0], [xs[i] + 105 + 90 * p, 0]], m.claro, 14); if (p === 1) { const u = (t * 1.3 + i * 0.4) % 1; c.fillStyle = m.fuerte; c.beginPath(); c.arc(xs[i] + 105 + 90 * u, 0, 17, 0, 7); c.fill(); } } }
    xs.forEach((x, i) => aparece(c, x, 0, (t - i * 0.7) * 2.4, () => {
      caja(c, -108, -108, 216, 216, 48, i === 1 ? m.fuerte : m.claro);
      if (i === 0) { caja(c, -62, -46, 124, 78, 24, VIOLETA); c.fillStyle = VIOLETA; c.beginPath(); c.moveTo(-36, 22); c.lineTo(-40, 62); c.lineTo(4, 26); c.fill(); for (let k = 0; k < 3; k++) { c.fillStyle = BLANCO; c.beginPath(); c.arc(-32 + k * 32, -7, 9, 0, 7); c.fill(); } }
      if (i === 1) { c.save(); c.rotate(t * 1.2); for (let k = 0; k < 8; k++) { c.rotate(Math.PI / 4); caja(c, -14, -72, 28, 36, 8, BLANCO); } c.beginPath(); c.arc(0, 0, 50, 0, 7); c.fillStyle = BLANCO; c.fill(); c.beginPath(); c.arc(0, 0, 21, 0, 7); c.fillStyle = m.fuerte; c.fill(); c.restore(); }
      if (i === 2) visto(c, 0, 0, 52, (t - 1.7) * 2, '#2f8f5b');
    }));
  },
  lista(c, t, m) {
    for (let i = 0; i < 4; i++) aparece(c, 0, -198 + i * 132, (t - i * 0.18) * 2.6, () => { caja(c, -390, -55, 780, 110, 26, m.claro); const p = (t - 0.9 - i * 0.45) * 2.5; caja(c, -364, -33, 66, 66, 16, p > 0 ? m.fuerte : '#e2daf5'); visto(c, -331, 0, 19, p, BLANCO); caja(c, -264, -12, [470, 380, 540, 420][i], 24, 12, p > 0 ? '#cfc6e8' : '#8b7bbd'); });
  },
  panel(c, t, m) {
    aparece(c, 0, 0, t * 2.4, () => {
      caja(c, -400, -255, 800, 510, 32, m.claro); for (let k = 0; k < 3; k++) { caja(c, -366 + k * 250, -221, 232, 116, 18, '#f1edfb'); caja(c, -342 + k * 250, -192, 90, 16, 8, '#a99bd4'); caja(c, -342 + k * 250, -158, 148 * suave((t - 0.4 - k * 0.2) * 1.6), 26, 13, k === 1 ? m.fuerte : VIOLETA); }
      [0.45, 0.62, 0.5, 0.78, 0.7, 0.95].forEach((v, k) => { const h = 270 * v * suave((t - 0.6 - k * 0.14) * 1.5); caja(c, -352 + k * 122, 218 - h, 92, h, [14, 14, 0, 0], k === 5 ? m.fuerte : '#b9a5f7'); });
    });
  },
  agente(c, t, m, n) {
    const quien = retrato(['redactora', 'analista', 'investigador', 'estratega', 'demos'][n % 5]);
    c.save(); c.imageSmoothingEnabled = false; const s = suave(t * 2); c.beginPath(); c.rect(-400, -400, 800, 590); c.clip(); c.drawImage(quien, -340, -262 + (1 - s) * 460 + Math.round(Math.sin(t * 3) * 1) * 7, 448, 448); c.restore();
    caja(c, -400, 178, 800, 34, 17, m.claro); caja(c, 92, 8, 300, 172, 18, m.fondo === NOCHE ? '#5b46a0' : NOCHE); caja(c, 108, 24, 268, 138, 8, '#2a1d4f'); for (let k = 0; k < 4; k++) caja(c, 126, 44 + k * 28, (120 + ((k * 53) % 90)) * suave((t * 1.1 - k * 0.5) * 1.5), 13, 6, k % 2 ? m.fuerte : '#cdbbff');
    aparece(c, 240, -160, (t - 0.8) * 2.4, () => { caja(c, -135, -85, 270, 150, 40, m.claro); c.fillStyle = m.claro; c.beginPath(); c.moveTo(-90, 50); c.lineTo(-150, 112); c.lineTo(-30, 60); c.fill(); visto(c, 0, -8, 42, (t - 1.2) * 2, '#2f8f5b'); });
  },
  fiesta(c, t, m) {
    const colores = [m.fuerte, m.claro, '#ffd34d', '#cdbbff'];
    for (let i = 0; i < 46; i++) { const a = i * 2.4, d = 90 + ((i * 67) % 300), p = suave((t - 0.1 - (i % 5) * 0.08) * 1.4); if (p <= 0) continue; c.save(); c.translate(Math.cos(a) * d * p * 1.15, Math.sin(a) * d * p * 0.78 + Math.sin(t * 2 + i) * 6); c.rotate(i + t * 0.8); if (i % 3) caja(c, -17, -8, 34, 16, 5, colores[i % 4]); else { c.fillStyle = colores[i % 4]; c.beginPath(); c.arc(0, 0, 12, 0, 7); c.fill(); } c.restore(); }
    aparece(c, 0, 0, (t - 0.1) * 2.2, () => { c.fillStyle = m.fuerte; c.beginPath(); for (let i = 0; i < 20; i++) { const r = i % 2 ? 92 : 158, a = (i * Math.PI) / 10 + t * 0.12; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill(); c.fillStyle = BLANCO; c.beginPath(); c.arc(0, 0, 58, 0, 7); c.fill(); });
  },
  regalo(c, t, m) {
    aparece(c, 0, 20, t * 2.4, () => { caja(c, -210, -60, 420, 290, 20, m.fuerte); caja(c, -240, -130, 480, 96, 18, m.claro); caja(c, -34, -130, 68, 360, 0, '#ffd34d'); c.lineWidth = 30; c.strokeStyle = '#ffd34d'; for (const l of [-1, 1]) { c.beginPath(); c.ellipse(l * 72, -178, 66, 38, l * 0.45, 0, 7); c.stroke(); } caja(c, -30, -164, 60, 46, 14, '#ffd34d'); });
  },
  velas(c, t, m) {
    caja(c, -400, 200, 800, 30, 15, m.claro); const tonos = ['#ffd34d', m.fuerte, '#cdbbff', '#7fd1a6', '#ff9fb0'];
    for (let i = 0; i < 5; i++) aparece(c, -300 + i * 150, 200, (t - i * 0.16) * 2.6, () => { const h = [210, 270, 320, 250, 200][i]; caja(c, -38, -h, 76, h, [12, 12, 0, 0], tonos[i]); linea(c, [[0, -h], [0, -h - 18]], '#54406a', 7); const s = 1 + Math.sin(t * 7 + i * 2) * 0.06; c.save(); c.translate(0, -h - 26); c.scale(1, s); for (const [r, col] of [[1, '#ff9a3d'], [0.55, '#fff1b8']]) { c.fillStyle = col; c.beginPath(); c.moveTo(0, -92 * r); c.bezierCurveTo(46 * r, -34 * r, 34 * r, 14, 0, 14); c.bezierCurveTo(-34 * r, 14, -46 * r, -34 * r, 0, -92 * r); c.fill(); } c.restore(); });
  },
  corazon(c, t, m) {
    const forma = (s, color) => { c.fillStyle = color; c.beginPath(); c.moveTo(0, 0.9 * s); c.bezierCurveTo(-1.5 * s, -0.1 * s, -0.85 * s, -1.15 * s, 0, -0.45 * s); c.bezierCurveTo(0.85 * s, -1.15 * s, 1.5 * s, -0.1 * s, 0, 0.9 * s); c.fill(); };
    aparece(c, 0, 20, t * 2.2, () => { const k = 1 + Math.max(0, Math.sin(t * 4)) * 0.03; c.scale(k, k); forma(262, m.fuerte); });
    [[-315, -120, 62], [305, -165, 74], [330, 110, 46], [-300, 140, 40]].forEach(([x, y, s], i) => aparece(c, x, y, (t - 0.5 - i * 0.18) * 2.4, () => forma(s, i % 2 ? m.claro : m.marca)));
  },
  bandera(c, t) {
    aparece(c, 0, 0, t * 2.2, () => { c.beginPath(); c.roundRect(-350, -225, 700, 450, 26); c.save(); c.clip(); for (const [y, h, col] of [[-225, 225, '#fcd116'], [0, 113, '#003893'], [113, 113, '#ce1126']]) { c.fillStyle = col; c.fillRect(-350, y, 700, h); } c.restore(); c.strokeStyle = BLANCO; c.lineWidth = 12; c.stroke(); });
  },
  sol(c, t, m) {
    c.save(); c.beginPath(); c.roundRect(-400, -250, 800, 490, 32); c.clip(); c.fillStyle = m.fondo === LAVANDA ? '#cfe6ff' : '#dfeeff'; c.fillRect(-400, -250, 800, 490);
    c.save(); c.translate(150, -40 + (1 - suave(t * 1.4)) * 220); c.rotate(t * 0.15); for (let i = 0; i < 12; i++) { c.rotate(Math.PI / 6); caja(c, -9, -168, 18, 46, 9, '#ffb84d'); } c.fillStyle = '#ffc94d'; c.beginPath(); c.arc(0, 0, 98, 0, 7); c.fill(); c.restore();
    for (const [x, r, col] of [[-240, 330, '#7fc79a'], [210, 380, '#5fb383']]) { c.fillStyle = col; c.beginPath(); c.arc(x, 240 + r * 0.62, r, 0, 7); c.fill(); } c.restore();
  },
};

function partir(c, texto, ancho) { const filas = [[]]; for (const p of palabras(texto)) { const f = filas.at(-1); if (f.length && c.measureText([...f, p].join(' ')).width > ancho) filas.push([p]); else f.push(p); } return filas; }
// Las redes recortan distinto: el cuadrado del centro (420 a 1500) se ve siempre. Todo lo importante va ahí dentro.
const ZONA = { arriba: 452, abajo: 1478 };
/** Relleno de arriba y abajo: solo adorno y marca, puede recortarse sin perder nada. */
function adorno(c, m, t, sello = 240, tipo = 0) {
  c.save(); c.globalAlpha = 0.5; c.fillStyle = m.marca; const r = Math.sin(t * 0.7) * 14;
  if (tipo === 1) { c.strokeStyle = m.marca; c.lineWidth = 46; for (let k = 0; k < 4; k++) { const z = k * 108 + r; c.beginPath(); c.moveTo(660 + z, -40); c.lineTo(1120, 420 - z); c.stroke(); c.beginPath(); c.moveTo(-40, 1500 + z); c.lineTo(420 - z, 1960); c.stroke(); } }
  else if (tipo === 2) for (let f = 0; f < 6; f++) for (let k = 0; k < 7; k++) { const s = 13 + Math.sin(t * 2 + f + k) * 5; for (const [x, y] of [[640 + k * 72, 30 + f * 66], [30 + k * 72, 1560 + f * 66]]) { c.beginPath(); c.arc(x, y, s, 0, 7); c.fill(); } }
  else if (tipo === 3) for (const [base, l] of [[150, -1], [1700, 1]]) for (let j = 0; j < 2; j++) { c.globalAlpha = 0.28; c.beginPath(); c.moveTo(0, l < 0 ? 0 : ALTO); for (let x = 0; x <= ANCHO; x += 40) c.lineTo(x, base + l * j * 60 + Math.sin(x / 150 + t * 0.9 + j * 2) * 38); c.lineTo(ANCHO, l < 0 ? 0 : ALTO); c.fill(); }
  else {
    c.beginPath(); c.arc(1010, 60 + r, 300, 0, 7); c.fill(); c.beginPath(); c.arc(70, 1880 - r, 330, 0, 7); c.fill();
    c.fillStyle = m.fondo; c.globalAlpha = 1; c.beginPath(); c.arc(930, 10 + r, 240, 0, 7); c.fill(); c.beginPath(); c.arc(170, 1950 - r, 270, 0, 7); c.fill();
  }
  c.restore(); if (imagen && sello != null) { caja(c, 82, sello, 306, 92, 46, BLANCO); c.drawImage(imagen, 113, sello + 20, 244, 53); }
}
/** Cada pieza tiene su diseño: colores, fondo, entrada de las palabras, composición y transición. Dos seguidas nunca coinciden. */
const COLORES = [[0, 1, 2, 3], [4, 0, 5, 1], [6, 1, 3, 0], [7, 3, 1, 5], [2, 4, 0, 6]];
const tema = (d, n) => { const l = COLORES[d % 5]; return TEMAS[l[n % l.length]]; };
const disposicion = (d, n) => ['arriba', 'abajo', 'centro'][(d + n) % 3];
function escena(c, e, n, t, sello, d = 0) {
  const m = tema(d, n), fondo = d % 4;
  if (e.cierre) return cierre(c, e, t, tema(d, 0), fondo);
  c.fillStyle = m.fondo; c.fillRect(0, 0, ANCHO, ALTO); adorno(c, m, t, sello, fondo); c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  let cuerpo = 106, filas; for (; ; cuerpo -= 6) { c.font = `900 ${cuerpo}px ${LETRA}`; filas = partir(c, e.titular, 900); if (cuerpo <= 64 || (filas.length <= (cuerpo > 88 ? 2 : 3) && filas.every((f) => c.measureText(f.join(' ')).width <= 900))) break; }
  c.font = `600 44px ${LETRA}`; const apoyo = e.apoyo ? partir(c, e.apoyo, 890) : []; c.font = `900 ${cuerpo}px ${LETRA}`;
  const modo = disposicion(d, n), alto = cuerpo * 1.12, bloque = alto * (filas.length - (apoyo.length ? 0 : 1)) + (apoyo.length ? 57 * (apoyo.length - 1) - cuerpo * 0.2 : 0), y0 = modo === 'abajo' ? ZONA.abajo - 16 - bloque : ZONA.arriba + cuerpo * 0.8, centro = modo === 'centro';
  const todas = palabras(e.titular).map(limpia), busca = palabras(e.resaltar).map(limpia).filter(Boolean), ini = busca.length ? todas.findIndex((_, k) => busca.every((b, j) => todas[k + j] === b)) : -1, marcada = (k) => ini >= 0 && k >= ini && k < ini + busca.length; let y = y0, i = 0;
  for (const f of filas) {
    let x = 0; const sitios = f.map((p) => { const w = c.measureText(p).width, z = { p, x, w, i: i++ }; x += w + cuerpo * 0.25; return z; }), mueve = centro ? (ANCHO - (x - cuerpo * 0.25)) / 2 : 90; for (const z of sitios) z.x += mueve; const m1 = sitios.filter((z) => marcada(z.i));
    if (m1.length) { const izq = m1[0].x - 14, r = suave((t - 0.35 - m1[0].i * 0.07) * 2.6); caja(c, izq, y - cuerpo * 0.8, (m1.at(-1).x + m1.at(-1).w + 14 - izq) * r, cuerpo * 1.02, 14, m.marca); }
    for (const z of sitios) palabra(c, z, y, cuerpo, t - 0.1 - z.i * 0.07, (d + Math.floor(d / 4)) % 4, m.tinta);
    y += alto;
  }
  if (apoyo.length) { c.font = `600 44px ${LETRA}`; const q = suave((t - 0.45) * 2.2); c.save(); c.globalAlpha = q; c.fillStyle = m.apoyo; c.textAlign = centro ? 'center' : 'left'; y -= cuerpo * 0.2; for (const f of apoyo) { c.fillText(f.join(' '), centro ? ANCHO / 2 : 90, y + (1 - q) * 30); y += 57; } c.restore(); }
  const arriba = modo === 'abajo' ? ZONA.arriba : y - (apoyo.length ? 22 : alto - cuerpo * 0.35), abajo = modo === 'abajo' ? y0 - cuerpo * 0.8 - 26 : ZONA.abajo, k = Math.min(1.08, (abajo - arriba) / 585), lado = (d + n) % 4, q = suave(t * 1.7), z = 1 + Math.min(t, 7) * 0.006;
  c.save(); c.translate(ANCHO / 2 + [0, -1, 1, 0][lado] * (1 - q) * 380, (arriba + abajo) / 2 + (modo === 'abajo' ? 0 : 12) + (lado === 3 ? (1 - q) * 260 : 0)); c.scale(k * z, k * z); c.rotate([0, -1, 1, 0][lado] * (1 - q) * 0.16); (PINTA[e.dibujo] || PINTA.lista)(c, t - 0.35, m, n + d); c.restore();
}
/** Cuatro maneras de entrar: sube, crece, llega de lado o cae. */
function palabra(c, z, y, cuerpo, t, como, tinta) {
  const q = suave(t * 3.2); if (q <= 0) return; c.save(); c.globalAlpha = q; c.fillStyle = tinta;
  if (como === 1) { const k = 0.4 + 0.6 * rebote(t * 3); c.translate(z.x + z.w / 2, y - cuerpo * 0.35); c.scale(k, k); c.fillText(z.p, -z.w / 2, cuerpo * 0.35); }
  else if (como === 2) c.fillText(z.p, z.x - (1 - q) * 130, y);
  else if (como === 3) { c.translate(z.x, y - (1 - q) * 80); c.rotate((1 - q) * -0.16); c.fillText(z.p, 0, 0); }
  else c.fillText(z.p, z.x, y + (1 - q) * 60);
  c.restore();
}
function cierre(c, e, t, m, fondo) {
  c.fillStyle = BLANCO; c.fillRect(0, 0, ANCHO, ALTO); adorno(c, { fondo: BLANCO, marca: m.fondo === LAVANDA ? VIOLETA : m.fondo }, t, null, fondo); c.textAlign = 'center';
  if (imagen) aparece(c, ANCHO / 2, 700, t * 2, () => c.drawImage(imagen, -380, -83, 760, 166));
  const q = suave((t - 0.5) * 2.4); c.save(); c.globalAlpha = q; c.fillStyle = NOCHE; c.font = `900 92px ${LETRA}`; c.fillText(e.titular, ANCHO / 2, 985 + (1 - q) * 40); c.restore();
  e.lineas.forEach((l, i) => aparece(c, ANCHO / 2, 1130 + i * 140, (t - 0.85 - i * 0.25) * 2.4, () => { c.font = `800 52px ${LETRA}`; const w = c.measureText(l).width + 90; caja(c, -w / 2, -55, w, 110, 20, i ? LAVANDA : VIOLETA); c.fillStyle = i ? NOCHE : BLANCO; c.fillText(l, 0, 18); }));
  c.textAlign = 'left';
}
/** Páginas de una imagen, historia o galería. La historia ocupa toda la pantalla; las demás salen en 4:5. */
export const altoDe = (formato) => (['imagen', 'galeria'].includes(formato) ? 1350 : ALTO);
const sinNada = (x) => !x || x === 'sin confirmar';
export function paginasDe(video, empresa) { return video.formato === 'galeria' ? [...video.escenas, preparar({ escenas: [] }, empresa).escenas[0]] : video.escenas; }
export function dibujarPagina(c, video, empresa, i, semilla = 0) {
  const l = paginasDe(video, empresa), e = l[i = lim(i, 0, l.length - 1)], alto = altoDe(video.formato), sube = (ALTO - alto) / 2, d = video.diseno ?? semilla, m = tema(d, i);
  c.save(); c.translate(0, -sube); escena(c, e, i, 5.2, sube ? 326 : 240, d);
  if (!e.cierre) {
    c.textBaseline = 'alphabetic'; c.font = `800 38px ${LETRA}`; c.fillStyle = m.apoyo;
    if (l.length > 1) { c.textAlign = 'right'; c.fillText(`${i + 1} de ${l.length}`, 990, (sube ? 326 : 240) + 60); }
    c.textAlign = 'left'; if (!sinNada(empresa.web)) c.fillText(empresa.web.replace(/^https?:\/\/|\/$/g, ''), 90, 1572);
    if (video.formato === 'galeria') { c.textAlign = 'right'; c.fillText('Desliza', 926, 1572); linea(c, [[946, 1559], [988, 1559]], m.apoyo, 7); linea(c, [[974, 1545], [988, 1559], [974, 1573]], m.apoyo, 7); }
    c.textAlign = 'left';
  }
  c.restore();
}
/** Crea los archivos JPG, uno por página. */
export async function exportarImagenes(video, empresa, semilla) {
  await listo(); const n = paginasDe(video, empresa).length, l = [];
  for (let i = 0; i < n; i++) { const z = new OffscreenCanvas(ANCHO, altoDe(video.formato)); dibujarPagina(z.getContext('2d', { alpha: false }), video, empresa, i, semilla); l.push(await z.convertToBlob({ type: 'image/jpeg', quality: 0.95 })); } return l;
}
/** Cinco maneras de pasar a la escena siguiente. Recorta donde ya se ve la nueva; devuelve cuánto se desplaza. */
function pasar(c, tipo, p, color) {
  const s = p * p * (3 - 2 * p), corte = () => { c.fillStyle = color; }; c.beginPath();
  if (tipo === 0) { corte(); c.arc(ANCHO, ALTO * 0.72, s * 2576, 0, 7); c.fill(); c.beginPath(); c.arc(ANCHO + 40, ALTO * 0.72 + 60, s * 2300, 0, 7); }
  else if (tipo === 1) { const x = -700 + s * 2700, z = (k) => { c.beginPath(); c.moveTo(-800, 0); c.lineTo(k + 500, 0); c.lineTo(k, ALTO); c.lineTo(-800, ALTO); c.closePath(); }; corte(); z(x + 130); c.fill(); z(x); }
  else if (tipo === 2) for (let k = 0; k < 6; k++) { const w = ANCHO * suave(lim(p * 1.6 - k * 0.12)); c.rect(k % 2 ? ANCHO - w : 0, k * 320, w, 321); }
  else if (tipo === 3) { c.rect(0, ALTO * (1 - s), ANCHO, ALTO); }
  else { const w = (ANCHO / 2) * s; corte(); c.rect(ANCHO / 2 - w - 40 * (1 - s), 0, 2 * w + 80 * (1 - s), ALTO); c.fill(); c.beginPath(); c.rect(ANCHO / 2 - w, 0, 2 * w, ALTO); }
  c.clip(); return tipo === 3 ? ALTO * (1 - s) : 0;
}
/** Dibuja el instante t. */
export function dibujar(c, guion, t) {
  t = lim(t, 0, guion.total - 0.001); const d = guion.diseno, n = guion.escenas.findIndex((e) => t < e.desde + e.dura), e = guion.escenas[n], u = t - e.desde, ya = (k) => (k ? 0 : 0.9); // la primera escena abre con el título puesto: es la portada en las redes
  c.save(); c.globalAlpha = 1;
  if (n && u < 0.55) { const a = guion.escenas[n - 1], p = lim(u / 0.55), tipo = (d + n) % 5; c.save(); if (tipo === 3) c.translate(0, -ALTO * p * p * (3 - 2 * p) * 0.4); escena(c, a, n - 1, a.dura + u + ya(n - 1), undefined, d); c.restore(); c.translate(0, pasar(c, tipo, p, e.cierre ? VIOLETA : tema(d, n).fuerte)); }
  escena(c, e, n, u + ya(n), undefined, d); c.restore();
}

/** Mezcla la voz con la música. La música baja al hablar y vuelve en las pausas largas y al final. solo: para medir cada parte. */
export async function sonido(guion, semilla, solo = null) {
  const { total, escenas } = guion, c = new OfflineAudioContext(2, Math.ceil(total * 48000), 48000), voces = escenas.filter((e) => e.audio), musica = c.createGain(), hueco = c.createBiquadFilter(), junto = c.createDynamicsCompressor();
  hueco.type = 'peaking'; hueco.frequency.value = 2300; hueco.Q.value = 0.7; hueco.gain.value = voces.length ? -5 : 0; // deja libre la zona donde se entienden las palabras
  junto.threshold.value = -16; junto.ratio.value = 2.5; junto.attack.value = 0.012; junto.release.value = 0.18; musica.gain.value = VOLUMEN[guion.estilo]; musica.connect(junto).connect(hueco); const baja = c.createGain(); hueco.connect(baja); if (solo !== 'voz') baja.connect(c.destination);
  const ALTA = 1.05, BAJA = 0.24; baja.gain.setValueAtTime(voces.length ? ALTA : 1, 0);
  voces.forEach((e, i) => { const fin = e.habla + e.audio.duration, sigue = voces[i + 1]?.habla ?? Infinity, antes = i ? voces[i - 1].habla + voces[i - 1].audio.duration : -Infinity; if (e.habla - antes > 0.7) { baja.gain.setValueAtTime(ALTA, Math.max(0, e.habla - 0.22)); baja.gain.linearRampToValueAtTime(BAJA, e.habla + 0.05); } if (sigue - fin > 0.7) { baja.gain.setValueAtTime(BAJA, fin - 0.05); baja.gain.linearRampToValueAtTime(ALTA, fin + 0.45); } });
  if (voces.length) { // voz: sin retumbe, más clara y pareja
    const grave = c.createBiquadFilter(), claro = c.createBiquadFilter(), parejo = c.createDynamicsCompressor(); grave.type = 'highpass'; grave.frequency.value = 85; claro.type = 'highshelf'; claro.frequency.value = 4200; claro.gain.value = 2; parejo.threshold.value = -22; parejo.ratio.value = 2.6; parejo.attack.value = 0.006; parejo.release.value = 0.14; parejo.knee.value = 10;
    grave.connect(claro).connect(parejo); if (solo !== 'musica') parejo.connect(c.destination); for (const e of voces) { const v = c.createBufferSource(); v.buffer = e.audio; v.connect(grave); v.start(e.habla); }
  }
  componer(c, guion, semilla, musica); musica.gain.setValueAtTime(VOLUMEN[guion.estilo], Math.max(0, total - 0.7)); musica.gain.linearRampToValueAtTime(0, total);
  const r = await c.startRendering(); return solo ? r : nivelar(r);
}

/** Crea el MP4 en este computador. Devuelve los bytes del archivo. */
export async function exportar(guion, { semilla = 1, avance = () => {} } = {}) {
  await listo();
  const { Muxer, ArrayBufferTarget } = await import('/lib/mp4-muxer.js'), target = new ArrayBufferTarget(); let error = null;
  const audio = { codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: 128000 }, conAudio = !!globalThis.AudioEncoder && (await AudioEncoder.isConfigSupported(audio)).supported;
  const mux = new Muxer({ target, fastStart: 'in-memory', firstTimestampBehavior: 'offset', video: { codec: 'avc', width: ANCHO, height: ALTO, frameRate: FPS }, ...(conAudio ? { audio: { codec: 'aac', sampleRate: 48000, numberOfChannels: 2 } } : {}) });
  const ve = new VideoEncoder({ output: (x, y) => mux.addVideoChunk(x, y), error: (e) => (error = e) }); ve.configure({ codec: 'avc1.640028', width: ANCHO, height: ALTO, bitrate: 7e6, framerate: FPS, avc: { format: 'avc' } });
  const lz = new OffscreenCanvas(ANCHO, ALTO), c = lz.getContext('2d', { alpha: false }), cuadros = Math.ceil(guion.total * FPS);
  try {
    for (let i = 0; i < cuadros; i++) {
      if (error) throw error;
      dibujar(c, guion, i / FPS); const f = new VideoFrame(lz, { timestamp: Math.round((i * 1e6) / FPS), duration: Math.round(1e6 / FPS) }); ve.encode(f, { keyFrame: i % 60 === 0 }); f.close();
      if (i % 5 === 0) { avance(i / cuadros); await new Promise((r) => { const m = new MessageChannel(); m.port1.onmessage = () => { m.port1.close(); r(); }; m.port2.postMessage(0); }); }
      while (ve.encodeQueueSize > 8 && !error) await new Promise((r) => ve.addEventListener('dequeue', r, { once: true }));
    }
    await ve.flush();
    if (conAudio) {
      const b = await sonido(guion, semilla), ae = new AudioEncoder({ output: (x, y) => mux.addAudioChunk(x, y), error: (e) => (error = e) }); ae.configure(audio);
      for (let i = 0; i < b.length; i += 4800) { const n = Math.min(4800, b.length - i), d = new Float32Array(n * 2); for (let k = 0; k < 2; k++) d.set(b.getChannelData(k).subarray(i, i + n), k * n); const a = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round((i * 1e6) / 48000), data: d }); ae.encode(a); a.close(); }
      await ae.flush(); ae.close();
    }
    if (error) throw error;
    mux.finalize(); avance(1); return target.buffer;
  } finally { if (ve.state !== 'closed') ve.close(); }
}
