// Figuras animadas de los videos. Cada una ocupa un cuadro de 800 x 520 con el centro en 0,0 y no deja de moverse.
import { retrato } from '/oficina.js';
const NOCHE = '#1c1238', VIOLETA = '#6a3df0', BLANCO = '#ffffff', GRIS = '#a99bd4', PAPEL = '#f1edfb', VERDE = '#2f8f5b', SOL = '#ffc94d';
/** Tono oscuro que se distingue también sobre los fondos oscuros. */
const oscuro = (m) => ([NOCHE, '#0f3d3e'].includes(m.fondo) ? '#7d68c4' : NOCHE);
const lim = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const suave = (t) => 1 - (1 - lim(t)) ** 3, rebote = (t) => { t = lim(t); return t === 0 ? 0 : 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2; };
export function caja(c, x, y, w, h, r, color) { c.fillStyle = color; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); }
export function linea(c, puntos, color, ancho) { c.strokeStyle = color; c.lineWidth = ancho; c.lineCap = c.lineJoin = 'round'; c.beginPath(); puntos.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); }
export function visto(c, x, y, s, p, color) { if (p <= 0) return; const a = [x - s, y], b = [x - s * 0.25, y + s * 0.7], d = [x + s, y - s * 0.75], q = lim(p * 2), r = lim(p * 2 - 1); const pts = [a, [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q]]; if (r) pts.push([b[0] + (d[0] - b[0]) * r, b[1] + (d[1] - b[1]) * r]); linea(c, pts, color, s * 0.42); }
export const aparece = (c, x, y, p, fn) => { if (p <= 0) return; c.save(); c.translate(x, y); const k = rebote(p); c.scale(k, k); c.globalAlpha *= lim(p * 3); fn(); c.restore(); };
const bola = (c, x, y, r, color) => { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
const forma = (c, pts, color) => { c.fillStyle = color; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); };
const rueda = (c, x, y, r, dientes, giro, color, centro) => { c.save(); c.translate(x, y); c.rotate(giro); for (let k = 0; k < dientes; k++) { c.rotate((Math.PI * 2) / dientes); caja(c, -r * 0.16, -r * 1.2, r * 0.32, r * 0.5, r * 0.07, color); } bola(c, 0, 0, r, color); bola(c, 0, 0, r * 0.42, centro); c.restore(); };
const pin = (c, x, y, color, s = 1) => { c.save(); c.translate(x, y); c.scale(s, s); forma(c, [[-34, -58], [34, -58], [0, 0]], color); bola(c, 0, -76, 42, color); bola(c, 0, -76, 17, BLANCO); c.restore(); };

export const FIGURAS = {
  arena(c, t, m) {
    const ciclo = 5.4, u = Math.max(0, t) % ciclo, p = lim(u / 4.7), giro = u > 4.9 ? suave((u - 4.9) * 2) * Math.PI : 0;
    aparece(c, 0, 0, t * 2.4, () => {
      c.rotate(giro); for (const y of [-256, 216]) caja(c, -190, y, 380, 40, 20, m.fuerte);
      const vidrio = () => { c.beginPath(); c.moveTo(-145, -216); c.lineTo(145, -216); c.bezierCurveTo(145, -80, 18, -50, 18, 0); c.bezierCurveTo(18, 50, 145, 80, 145, 216); c.lineTo(-145, 216); c.bezierCurveTo(-145, 80, -18, 50, -18, 0); c.bezierCurveTo(-18, -50, -145, -80, -145, -216); c.closePath(); };
      vidrio(); c.fillStyle = m.claro; c.fill(); c.save(); vidrio(); c.clip(); c.fillStyle = SOL; c.fillRect(-160, -160 + 160 * p, 320, 160 * (1 - p)); forma(c, [[-175, 216], [175, 216], [0, 216 - 215 * p]], SOL); if (p < 1) c.fillRect(-6, 0, 12, 216); c.restore();
      vidrio(); c.strokeStyle = GRIS; c.lineWidth = 12; c.stroke();
    });
  },
  telefono(c, t, m) {
    aparece(c, -60, 0, t * 2.4, () => {
      caja(c, -165, -262, 330, 524, 48, oscuro(m)); caja(c, -147, -244, 294, 488, 34, m.claro); caja(c, -45, -230, 90, 18, 9, oscuro(m));
      for (let i = 0; i < 3; i++) { const p = suave((t - 0.6 - i * 0.7) * 2.4); if (p <= 0) continue; c.save(); c.globalAlpha *= p; c.translate((1 - p) * 90, 0); caja(c, -125, -186 + i * 138, 250, 118, 22, PAPEL); bola(c, -82, -127 + i * 138, 26, i % 2 ? m.fuerte : VIOLETA); caja(c, -42, -150 + i * 138, 140, 17, 8, '#8b7bbd'); caja(c, -42, -120 + i * 138, 95, 17, 8, '#cfc6e8'); c.restore(); }
    });
    const n = lim(Math.floor((t - 0.4) / 0.7), 0, 3); aparece(c, 218, -150, (t - 0.8) * 2.4, () => { const s = 1 + Math.max(0, Math.sin(t * 5)) * 0.06; c.scale(s, s); bola(c, 0, 0, 92, m.fuerte); c.fillStyle = BLANCO; c.font = '900 112px Nunito, sans-serif'; c.textAlign = 'center'; c.fillText(String(Math.max(1, n)), 0, 39); c.textAlign = 'left'; });
    for (let k = 0; k < 2; k++) aparece(c, 215 + k * 60, 70 + k * 100, (t - 1.6 - k * 0.4) * 2.4, () => caja(c, -90, -34, 180, 68, 34, k ? m.claro : m.fuerte));
  },
  campana(c, t, m) {
    for (let k = 0; k < 3; k++) { const p = (t * 0.7 + k / 3) % 1; if (t < 0.5) break; c.save(); c.globalAlpha *= (1 - p) * 0.8; c.strokeStyle = m.claro; c.lineWidth = 14; for (const l of [0, Math.PI]) { c.beginPath(); c.arc(0, -10, 200 + p * 190, l - 0.5, l + 0.5); c.stroke(); } c.restore(); }
    aparece(c, 0, -10, t * 2.4, () => { c.translate(0, -200); c.rotate(Math.sin(t * 6) * 0.2); c.translate(0, 200); bola(c, Math.sin(t * 6 - 0.6) * 26, 186, 42, oscuro(m)); bola(c, 0, -208, 30, m.fuerte); c.fillStyle = m.fuerte; c.beginPath(); c.moveTo(-190, 160); c.bezierCurveTo(-120, 90, -170, -205, 0, -205); c.bezierCurveTo(170, -205, 120, 90, 190, 160); c.closePath(); c.fill(); caja(c, -215, 140, 430, 44, 22, m.fuerte); c.globalAlpha *= 0.4; linea(c, [[-88, 60], [-72, -60], [-40, -124]], BLANCO, 20); });
    aparece(c, 185, -170, (t - 0.7) * 2.4, () => { bola(c, 0, 0, 62, oscuro(m)); caja(c, -8, -34, 16, 42, 8, BLANCO); bola(c, 0, 26, 10, BLANCO); });
  },
  sobre(c, t, m) {
    const abre = suave((t - 0.6) * 2), sale = suave((t - 1) * 1.4);
    aparece(c, 0, 60, t * 2.4, () => {
      caja(c, -300, -130, 600, 320, 26, m.fuerte); if (abre >= 0.5) forma(c, [[-290, -118], [290, -118], [0, -118 - 210 * (abre * 2 - 1)]], m.fuerte);
      c.save(); c.beginPath(); c.rect(-400, -420, 800, 520); c.clip(); const y = 30 - 235 * sale; caja(c, -235, y - 110, 470, 330, 18, BLANCO); caja(c, -190, y - 66, 210, 26, 13, VIOLETA); for (let k = 0; k < 3; k++) caja(c, -190, y - 14 + k * 42, [380, 330, 240][k] * suave((t - 1.5 - k * 0.3) * 1.8), 18, 9, '#cfc6e8'); visto(c, 172, y - 56, 28, (t - 2.4) * 2, VERDE); c.restore();
      forma(c, [[-300, -112], [0, 80], [300, -112], [300, 170], [-300, 170]], m.claro); caja(c, -300, 130, 600, 60, [0, 0, 26, 26], m.claro); linea(c, [[-288, 176], [-70, 38]], '#cfc6e8', 8); linea(c, [[288, 176], [70, 38]], '#cfc6e8', 8);
      if (abre < 0.5) forma(c, [[-290, -118], [290, -118], [0, -118 + 200 * (1 - abre * 2)]], m.fuerte);
    });
  },
  papeles(c, t, m) {
    caja(c, -400, 226, 800, 26, 13, m.claro);
    for (let i = 0; i < 9; i++) { const p = suave((t - 0.1 - i * 0.27) * 2.2); if (p <= 0) continue; const col = i % 3, lado = [-245, 0, 245][col], alto = Math.floor(i / 3); c.save(); c.translate(lado + (i % 2 ? 12 : -12), 82 - alto * 74 - (1 - p) * 260); c.rotate(((i * 37) % 13 - 6) / 60 + (1 - p) * 0.5); c.globalAlpha *= lim(p * 2); caja(c, -106, -136, 212, 272, 12, i % 4 === 1 ? '#ffe9c9' : BLANCO); c.strokeStyle = '#d3c9ee'; c.lineWidth = 5; c.stroke(); caja(c, -80, -108, 100, 22, 8, i % 2 ? m.fuerte : VIOLETA); for (let k = 0; k < 5; k++) caja(c, -80, -64 + k * 34, [160, 130, 150, 95, 140][(k + i) % 5], 12, 6, '#cfc6e8'); c.restore(); }
  },
  factura(c, t, m) {
    const p = suave((t - 0.3) * 0.75), y = -200, largo = 440 * p;
    c.save(); c.beginPath(); c.rect(-400, y, 800, 480); c.clip(); c.translate(0, y - 440 + largo); caja(c, -165, 0, 330, 424, 0, BLANCO); for (let k = 0; k < 11; k++) forma(c, [[-165 + k * 30, 422], [-135 + k * 30, 422], [-150 + k * 30, 442]], BLANCO);
    for (let k = 0; k < 5; k++) { caja(c, -130, 60 + k * 48, [140, 110, 150, 90, 125][k], 17, 8, '#cfc6e8'); caja(c, 70, 60 + k * 48, 60, 17, 8, GRIS); } caja(c, -130, 312, 260, 5, 2, NOCHE); caja(c, -130, 342, 90, 30, 10, NOCHE); caja(c, 30, 342, 100, 30, 10, m.fuerte); c.restore();
    aparece(c, 0, y - 12, t * 2.6, () => { caja(c, -250, -46, 500, 80, 28, m.fuerte); caja(c, -190, -8, 380, 20, 10, NOCHE); });
    aparece(c, 215, 110, (t - 1.9) * 2.4, () => { c.rotate(-0.16 + Math.sin(t * 2) * 0.03); bola(c, 0, 0, 98, VERDE); bola(c, 0, 0, 80, BLANCO); visto(c, 0, 0, 42, (t - 2.2) * 2, VERDE); });
  },
  lupa(c, t, m) {
    const u = Math.max(0, t - 0.5), fin = suave((t - 2.6) * 1.6), bx = Math.sin(u * 1.9) * 200, by = -170 + ((u * 85) % 330), x = bx + (95 - bx) * fin, y = by + (62 - by) * fin;
    aparece(c, 0, 0, t * 2.4, () => { caja(c, -390, -255, 780, 510, 30, m.claro); for (let k = 0; k < 5; k++) { const si = k === 3 && fin > 0.3; caja(c, -355, -218 + k * 91, 710, 72, 16, si ? '#fff0c9' : PAPEL); bola(c, -312, -182 + k * 91, 20, si ? m.fuerte : GRIS); caja(c, -270, -193 + k * 91, [330, 260, 380, 300, 350][k], 22, 11, si ? NOCHE : '#cfc6e8'); } });
    aparece(c, x, y, (t - 0.4) * 2.4, () => { linea(c, [[70, 70], [150, 150]], NOCHE, 42); bola(c, 0, 0, 108, m.fuerte); c.fillStyle = 'rgba(255,255,255,.72)'; c.beginPath(); c.arc(0, 0, 82, 0, 7); c.fill(); visto(c, 0, 4, 40, (t - 3) * 2.2, VERDE); });
  },
  camion(c, t, m) {
    c.save(); c.beginPath(); c.roundRect(-400, -250, 800, 490, 34); c.clip(); c.fillStyle = m.claro; c.fillRect(-400, -250, 800, 490);
    for (let k = 0; k < 7; k++) { const x = ((k * 170 - t * 70) % 1190 + 1190) % 1190 - 560, h = 120 + ((k * 71) % 130); caja(c, x, 130 - h, 130, h, [12, 12, 0, 0], '#e2daf5'); for (let j = 0; j < 4; j++) if (h > 90 + j * 34) caja(c, x + 22 + (j % 2) * 52, 150 - h + Math.floor(j / 2) * 46, 32, 26, 5, BLANCO); }
    c.fillStyle = NOCHE; c.fillRect(-400, 128, 800, 120); for (let k = 0; k < 8; k++) caja(c, ((k * 140 - t * 420) % 1120 + 1120) % 1120 - 540, 180, 78, 12, 6, SOL);
    c.translate(-520 * (1 - suave(t * 0.9)), Math.sin(t * 16) * 2.5); caja(c, -270, -96, 330, 216, 20, m.fuerte); caja(c, 72, -30, 170, 150, [20, 54, 16, 8], VIOLETA === m.fuerte ? SOL : VIOLETA); caja(c, 132, -8, 82, 62, [8, 30, 8, 8], '#dfeeff'); visto(c, -105, 8, 44, (t - 1) * 1.6, BLANCO); caja(c, -270, 104, 520, 24, 10, '#4b3f70');
    for (const x of [-180, 150]) { c.save(); c.translate(x, 130); c.rotate(t * 8); bola(c, 0, 0, 46, '#120b26'); bola(c, 0, 0, 22, BLANCO); caja(c, -4, -20, 8, 40, 4, GRIS); c.restore(); } c.restore();
  },
  estante(c, t, m) {
    aparece(c, 0, 0, t * 2.4, () => { for (const x of [-390, 362]) caja(c, x, -255, 28, 510, 10, oscuro(m)); for (const y of [-92, 74, 236]) caja(c, -390, y, 780, 22, 8, m.claro); });
    const T = [m.fuerte, SOL, '#7fd1a6', '#cdbbff'], falta = 5;
    for (let i = 0; i < 12; i++) { const x = -270 + (i % 4) * 180, y = [-92, 74, 236][Math.floor(i / 4)], p = (t - 0.3 - i * 0.13) * 2.6; if (i === falta) { if (p > 0) { c.save(); c.globalAlpha *= 0.55 + Math.sin(t * 6) * 0.4; c.strokeStyle = m.fuerte; c.lineWidth = 9; c.setLineDash([20, 16]); c.strokeRect(x - 52, y - 118, 104, 110); c.restore(); } continue; }
      aparece(c, x, y, p, () => { const col = T[(i * 3 + 1) % 4]; if (i % 3 === 0) { caja(c, -44, -96, 88, 96, 14, col); caja(c, -32, -116, 64, 24, 8, oscuro(m)); caja(c, -44, -64, 88, 34, 0, BLANCO); } else if (i % 3 === 1) { caja(c, -26, -124, 52, 40, 8, oscuro(m)); caja(c, -42, -94, 84, 94, [34, 34, 12, 12], col); } else for (const [a, b] of [[-32, -28], [32, -28], [0, -80]]) bola(c, a, b, 29, col); }); }
  },
  tienda(c, t, m) {
    caja(c, -400, 226, 800, 24, 12, m.claro);
    aparece(c, 0, 226, t * 2.2, () => {
      caja(c, -310, -330, 620, 330, 10, BLANCO); caja(c, -262, -206, 320, 156, 14, '#dfeeff'); for (let k = 0; k < 3; k++) aparece(c, -200 + k * 100, -50, (t - 0.8 - k * 0.2) * 2.4, () => [() => caja(c, -30, -84, 60, 84, 10, m.fuerte), () => bola(c, 0, -34, 34, SOL), () => forma(c, [[-36, 0], [36, 0], [0, -92]], VIOLETA)][k]());
      const abre = suave((t - 1.2) * 1.4); caja(c, 104, -226, 160, 226, [14, 14, 0, 0], NOCHE); caja(c, 104, -226, 160 - 110 * abre, 226, [14, 14, 0, 0], m.fuerte); bola(c, 238 - 110 * abre, -108, 9, BLANCO);
      for (let k = 0; k < 7; k++) { const x = -350 + k * 100, col = k % 2 ? '#fff4e2' : m.fuerte; c.fillStyle = col; c.fillRect(x, -420, 100, 120); c.beginPath(); c.arc(x + 50, -300, 50, 0, Math.PI); c.fill(); }
    });
    aparece(c, 285, 30, (t - 1.5) * 2.4, () => { c.rotate(Math.sin(t * 3) * 0.1); caja(c, -92, -34, 184, 72, 16, VERDE); c.fillStyle = BLANCO; c.font = '900 40px Nunito, sans-serif'; c.textAlign = 'center'; c.fillText('Abierto', 0, 15); c.textAlign = 'left'; });
  },
  rompecabezas(c, t, m) {
    const p = suave((t - 0.5) * 0.9), col = [m.fuerte, m.claro, SOL, '#cdbbff'], giro = p === 1 ? Math.max(0, 1 - (t - 1.6) * 3) * 0.03 : 0;
    const L = [[-1, -1], [1, -1], [1, 1], [-1, 1]], pieza = (i, fn) => { const [x, y] = L[i], s = 128 * (1 - p), q = lim(t * 3 - i * 0.3); if (q <= 0) return; c.save(); c.globalAlpha *= q; c.translate(x * (118 + s), y * (118 + s * 0.35)); c.rotate((1 - p) * (i % 2 ? 0.35 : -0.35)); fn(); c.restore(); };
    c.save(); c.rotate(giro); for (let i = 0; i < 4; i++) pieza(i, () => caja(c, -116, -116, 232, 232, 20, col[i])); for (let i = 0; i < 4; i++) pieza(i, () => { const [a, b] = [[1, 0], [0, 1], [-1, 0], [0, -1]][i]; bola(c, a * 130, b * 130, 40, col[i]); }); c.restore();
    aparece(c, 0, 0, (t - 1.9) * 2.4, () => { bola(c, 0, 0, 86, BLANCO); visto(c, 0, 0, 44, (t - 2.1) * 2, VERDE); });
  },
  web(c, t, m) {
    aparece(c, 0, 0, t * 2.4, () => {
      caja(c, -400, -255, 800, 510, 28, BLANCO); caja(c, -400, -255, 800, 66, [28, 28, 0, 0], NOCHE); [m.fuerte, SOL, '#7fd1a6'].forEach((x, k) => bola(c, -362 + k * 40, -222, 12, x)); caja(c, -230, -240, 560, 36, 18, '#4b3f70');
      const q = (k) => suave((t - 0.5 - k * 0.35) * 2); caja(c, -365, -160, 350 * q(0), 42, 12, NOCHE); caja(c, -365, -100, 290 * q(1), 20, 10, '#cfc6e8'); caja(c, -365, -66, 320 * q(1.4), 20, 10, '#cfc6e8');
      const pulsa = t > 3 && t < 3.25 ? 0.92 : 1; c.save(); c.translate(-265, 14); c.scale(q(2) * pulsa, q(2) * pulsa); caja(c, -100, -36, 200, 72, 36, m.fuerte); caja(c, -56, -10, 112, 20, 10, BLANCO); c.restore();
      c.save(); c.globalAlpha *= q(2.4); caja(c, 40, -160, 320, 224, 22, '#e2daf5'); forma(c, [[60, 44], [165, -84], [265, 44]], VIOLETA); forma(c, [[190, 44], [270, -36], [342, 44]], GRIS); bola(c, 300, -106, 27, SOL); c.restore(); for (let k = 0; k < 3; k++) { const z = q(3 + k * 0.6); caja(c, -365 + k * 246, 96 + (1 - z) * 60, 232, 128 * z, 18, PAPEL); if (z > 0.8) caja(c, -340 + k * 246, 126, 120, 18, 9, GRIS); }
    });
    const v = suave((t - 1.9) * 1.1); if (t > 1.9) { c.save(); c.translate(330 - 560 * v, 230 - 200 * v); forma(c, [[0, 0], [0, 78], [20, 60], [36, 94], [54, 86], [39, 53], [64, 50]], NOCHE); c.strokeStyle = BLANCO; c.lineWidth = 6; c.stroke(); c.restore(); }
  },
  nube(c, t, m) {
    aparece(c, 0, -110, t * 2.2, () => { c.translate(Math.sin(t * 1.4) * 10, 0); for (const [x, y, r] of [[-130, 24, 92], [-30, -40, 122], [118, 8, 104]]) bola(c, x, y, r, m.claro); caja(c, -222, 10, 444, 106, 53, m.claro); visto(c, 0, 10, 56, (t - 2.2) * 1.8, VERDE); });
    aparece(c, 0, 190, (t - 0.3) * 2.4, () => { caja(c, -210, -66, 420, 112, 18, oscuro(m)); caja(c, -194, -52, 388, 84, 8, m.fuerte); caja(c, -270, 42, 540, 26, 13, m.claro === BLANCO ? '#cdbbff' : m.claro); });
    for (let k = 0; k < 5; k++) { const p = (t * 0.55 + k / 5) % 1; if (t < 0.9) break; c.save(); c.globalAlpha *= Math.sin(p * Math.PI); c.translate(-120 + ((k * 2) % 5) * 60, 116 - p * 130); caja(c, -19, -24, 38, 48, 7, SOL); caja(c, -10, -12, 20, 6, 3, oscuro(m)); caja(c, -10, 1, 14, 6, 3, oscuro(m)); c.restore(); }
  },
  escalera(c, t, m) {
    const n = 5, paso = 0.62, u = lim((t - 0.9) / paso, 0, n - 1), k = Math.floor(u), f = u - k, x = -300 + (k + f) * 150, base = (i) => 250 - (90 + i * 74), y = base(k) + ((base(Math.min(n - 1, k + 1)) - base(k)) * f) - Math.sin(f * Math.PI) * 74 - (u >= n - 1 ? Math.abs(Math.sin(t * 5)) * 20 : 0);
    for (let i = 0; i < n; i++) { const p = suave((t - i * 0.12) * 2.2), h = (90 + i * 74) * p; caja(c, -368 + i * 150, 250 - h, 138, h, [16, 16, 0, 0], u >= i && t > 0.9 ? m.fuerte : m.claro); }
    if (t > 0.5) { linea(c, [[340, base(4)], [340, base(4) - 90]], oscuro(m), 9); forma(c, [[340, base(4) - 92], [398, base(4) - 70 + Math.sin(t * 5) * 6], [340, base(4) - 46]], SOL); bola(c, x, y - 34, 34, oscuro(m)); bola(c, x + 9, y - 42, 8, BLANCO); }
  },
  medidor(c, t, m) {
    const v = suave((t - 0.6) * 0.55), a = Math.PI * (1.08 + v * 0.74) + Math.sin(t * 5) * 0.018;
    aparece(c, 0, 0, t * 2.4, () => {
      caja(c, -390, -255, 780, 510, 38, m.claro); [['#ff9f7f', 1, 1.32], [SOL, 1.35, 1.64], ['#5cc08d', 1.67, 2]].forEach(([col, x, y]) => { c.strokeStyle = col; c.lineWidth = 66; c.lineCap = 'butt'; c.beginPath(); c.arc(0, 120, 262, x * Math.PI, y * Math.PI); c.stroke(); });
      for (let k = 0; k <= 10; k++) { const z = Math.PI * (1 + k / 10); linea(c, [[Math.cos(z) * 196, 120 + Math.sin(z) * 196], [Math.cos(z) * 212, 120 + Math.sin(z) * 212]], GRIS, 7); }
      forma(c, [[Math.cos(a) * 200, 120 + Math.sin(a) * 200], [Math.cos(a + 1.57) * 17, 120 + Math.sin(a + 1.57) * 17], [Math.cos(a - 1.57) * 17, 120 + Math.sin(a - 1.57) * 17]], NOCHE); bola(c, 0, 120, 38, NOCHE); bola(c, 0, 120, 15, BLANCO); caja(c, -150, 188, 300, 34, 17, PAPEL); caja(c, -150, 188, 60 + 240 * v, 34, 17, m.fuerte);
    });
  },
  escudo(c, t, m) {
    const cuerpo = (s, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, -250 * s); c.bezierCurveTo(70 * s, -200 * s, 150 * s, -180 * s, 205 * s, -180 * s); c.bezierCurveTo(215 * s, 60 * s, 130 * s, 190 * s, 0, 255 * s); c.bezierCurveTo(-130 * s, 190 * s, -215 * s, 60 * s, -205 * s, -180 * s); c.bezierCurveTo(-150 * s, -180 * s, -70 * s, -200 * s, 0, -250 * s); c.fill(); };
    for (let k = 0; k < 6; k++) { const p = (t * 0.5 + k / 6) % 1, l = k % 2 ? 1 : -1, y = -170 + k * 64; if (t < 0.8) break; c.save(); c.globalAlpha *= Math.min(1, (1 - p) * 3); const x = l * (400 - 190 * Math.min(1, p * 1.6)) + (p > 0.62 ? l * (p - 0.62) * 260 : 0); c.translate(x, y - (p > 0.62 ? (p - 0.62) * 90 : 0)); c.rotate(p * 5); caja(c, -17, -17, 34, 34, 8, k % 3 ? SOL : m.claro); c.restore(); }
    aparece(c, 0, 0, t * 2.2, () => { const s = 1 + Math.sin(t * 3) * 0.012; c.scale(s, s); cuerpo(1, m.claro); cuerpo(0.86, m.fuerte); caja(c, -78, -30, 156, 128, 24, BLANCO); c.strokeStyle = BLANCO; c.lineWidth = 27; const cierra = suave((t - 0.9) * 2.4); c.beginPath(); c.arc(0, -42 - 34 * (1 - cierra), 52, Math.PI, 0); c.lineTo(52, -22 - 34 * (1 - cierra)); c.moveTo(-52, -42 - 34 * (1 - cierra)); c.lineTo(-52, -22); c.stroke(); visto(c, 0, 32, 34, (t - 1.4) * 2, VERDE); });
  },
  equipo(c, t, m, n) {
    const L = [[-255, 40, 118], [0, -70, 140], [255, 40, 118]], q = ['redactora', 'analista', 'investigador', 'estratega', 'demos']; for (const [a, b] of [[0, 1], [1, 2]]) { const p = suave((t - 0.8 - a * 0.4) * 2); if (p > 0) linea(c, [[L[a][0], L[a][1]], [L[a][0] + (L[b][0] - L[a][0]) * p, L[a][1] + (L[b][1] - L[a][1]) * p]], m.claro, 16); }
    L.forEach(([x, y, r], i) => aparece(c, x, y + Math.sin(t * 2.4 + i * 2) * 7, (t - i * 0.25) * 2.4, () => { bola(c, 0, 0, r, i === 1 ? m.fuerte : m.claro); c.save(); c.beginPath(); c.arc(0, 0, r - 13, 0, 7); c.fillStyle = '#e2daf5'; c.fill(); c.clip(); c.imageSmoothingEnabled = false; const s = r * 1.75; c.drawImage(retrato(q[(n + i * 2) % 5]), -s / 2, -s / 2 + r * 0.14, s, s); c.restore(); }));
    [[-150, -190], [165, -200], [0, 200]].forEach(([x, y], i) => aparece(c, x, y, (t - 1.4 - i * 0.4) * 2.4, () => { caja(c, -70, -36, 140, 72, 36, i % 2 ? SOL : m.claro); if (i === 2) visto(c, 0, 0, 22, (t - 2.5) * 2, VERDE); else for (let k = 0; k < 3; k++) bola(c, -30 + k * 30, -Math.max(0, Math.sin(t * 8 - k)) * 8, 9, NOCHE); }));
  },
  colegio(c, t, m) {
    caja(c, -400, 226, 800, 24, 12, m.claro);
    aparece(c, 0, 226, t * 2.2, () => {
      caja(c, -370, -230, 740, 230, 10, BLANCO); caja(c, -384, -250, 768, 34, 10, m.fuerte); caja(c, -130, -340, 260, 340, 8, '#fff4e2'); forma(c, [[-160, -332], [160, -332], [0, -430]], m.fuerte); bola(c, 0, -362, 21, BLANCO);
      for (let k = 0; k < 8; k++) { const x = [-340, -240, 164, 264][k % 4], y = k < 4 ? -194 : -98, on = t > 0.7 + ((k * 5) % 8) * 0.22; caja(c, x, y, 72, 66, 8, on ? SOL : '#d5caf5'); c.fillStyle = BLANCO; c.fillRect(x + 33, y, 6, 66); }
      for (const x of [-85, 25]) caja(c, x, -270, 60, 70, 8, '#dfeeff'); caja(c, -58, -140, 116, 140, [58, 58, 0, 0], VIOLETA); c.fillStyle = BLANCO; c.fillRect(-3, -140, 6, 140);
    });
    if (t > 0.6) { const p = suave((t - 0.6) * 1.5), y = -204 - 56 * p; linea(c, [[0, -204], [0, y]], NOCHE, 8); c.fillStyle = SOL; c.beginPath(); c.moveTo(0, y); for (let x = 0; x <= 80; x += 10) c.lineTo(x * p, y + Math.sin(x / 16 - t * 6) * 5); for (let x = 80; x >= 0; x -= 10) c.lineTo(x * p, y + 40 + Math.sin(x / 16 - t * 6) * 5); c.fill(); }
  },
  mapa(c, t, m) {
    aparece(c, 0, 0, t * 2.4, () => { for (let k = 0; k < 3; k++) forma(c, [[-390 + k * 260, -220 + (k % 2) * 36], [-130 + k * 260, -184 - (k % 2) * 36], [-130 + k * 260, 246 - (k % 2) * 36], [-390 + k * 260, 210 + (k % 2) * 36]], k % 2 ? '#d8f3e6' : '#eafaf2'); linea(c, [[-380, 90], [-190, 130], [-60, 40], [150, 70], [380, -40]], '#bfe0ff', 34); caja(c, -330, -150, 120, 90, 14, '#c5ead8'); caja(c, 170, 110, 140, 80, 14, '#c5ead8'); });
    const R = [[-280, 160], [-120, -30], [60, 130], [270, -70]], p = lim((t - 0.7) * 0.42) * 3, hasta = (z) => { const i = Math.min(2, Math.floor(z)), f = z - i; return [R[i][0] + (R[i + 1][0] - R[i][0]) * f, R[i][1] + (R[i + 1][1] - R[i][1]) * f]; };
    if (t > 0.7) { c.save(); c.setLineDash([4, 30]); linea(c, [...R.slice(0, Math.floor(p) + 1), hasta(p)], NOCHE, 13); c.restore(); }
    R.forEach(([x, y], i) => aparece(c, x, y, (t - 0.5 - i * 0.79) * 2.6, () => pin(c, 0, 0, i === 3 ? VERDE : i ? VIOLETA : '#ff7a50', i === 3 ? 1.25 : 1))); if (t > 0.7) { const [x, y] = hasta(p); bola(c, x, y, 25 + Math.sin(t * 6) * 3, NOCHE); bola(c, x, y, 13, SOL); }
  },
  pago(c, t, m) {
    const e = suave((t - 0.7) * 1.1);
    aparece(c, 130, 10, t * 2.4, () => { caja(c, -140, -245, 280, 480, 36, oscuro(m)); caja(c, -110, -212, 220, 144, 16, t > 2 ? '#d8f3e6' : '#cdbbff'); visto(c, 0, -140, 44, (t - 2) * 2, VERDE); if (t < 2) for (let k = 0; k < 3; k++) bola(c, -40 + k * 40, -140 - Math.max(0, Math.sin(t * 8 - k)) * 12, 11, oscuro(m)); for (let k = 0; k < 9; k++) caja(c, -106 + (k % 3) * 76, -40 + Math.floor(k / 3) * 66, 60, 48, 12, Math.floor(t * 4) % 9 === k && t < 2 ? m.fuerte : '#5b46a0'); caja(c, -106, 168, 212, 44, 14, VERDE); });
    c.save(); c.globalAlpha *= lim(t * 3); c.translate(-520 + 330 * e, 20); c.rotate(-0.12 + 0.06 * e + Math.sin(t * 2) * 0.012); caja(c, -190, -120, 380, 240, 28, m.fuerte); caja(c, -190, -78, 380, 46, 0, 'rgba(28,18,56,.75)'); caja(c, -156, 0, 70, 52, 10, SOL); for (let k = 0; k < 3; k++) caja(c, -156 + k * 84, 76, 64, 16, 8, BLANCO); c.restore();
    for (let k = 0; k < 3; k++) { const p = (t * 0.8 + k / 3) % 1; if (t < 1.4 || t > 2.6) break; c.save(); c.globalAlpha *= 1 - p; c.strokeStyle = m.claro; c.lineWidth = 11; c.beginPath(); c.arc(130, 10, 170 + p * 90, 2.7, 3.6); c.stroke(); c.restore(); }
  },
  engranajes(c, t, m) {
    const v = suave((t - 0.3) * 0.7) * t * 0.9; aparece(c, -150, 30, t * 2.4, () => rueda(c, 0, 0, 165, 12, v, m.fuerte, BLANCO)); aparece(c, 148, -92, (t - 0.25) * 2.4, () => rueda(c, 0, 0, 110, 8, -v * 1.5 + 0.2, m.claro, m.fuerte)); aparece(c, 168, 150, (t - 0.5) * 2.4, () => rueda(c, 0, 0, 76, 6, v * 2 + 0.3, SOL, NOCHE)); visto(c, -150, 30, 34, (t - 1.6) * 2, VERDE);
    for (let k = 0; k < 4; k++) { const p = (t * 0.6 + k / 4) % 1; if (t < 1) break; c.save(); c.globalAlpha *= Math.sin(p * 3.14); linea(c, [[290 + p * 80, -30 + k * 34], [330 + p * 80, -30 + k * 34]], m.claro, 12); c.restore(); }
  },
  bombillo(c, t, m) {
    const on = t > 1, luz = on ? 0.9 + Math.sin(t * 5) * 0.1 : 0; if (on) for (let k = 0; k < 9; k++) { const a = Math.PI * (0.88 + (k / 8) * 1.24), p = suave((t - 1 - (k % 3) * 0.08) * 2.4), r = 215 + Math.sin(t * 4 + k) * 8; linea(c, [[Math.cos(a) * r, -50 + Math.sin(a) * r], [Math.cos(a) * (r + 62 * p), -50 + Math.sin(a) * (r + 62 * p)]], k % 2 ? m.fuerte : SOL, 19); }
    aparece(c, 0, 0, t * 2.4, () => { bola(c, 0, -60, 158, on ? SOL : m.claro); forma(c, [[-104, 50], [104, 50], [68, 140], [-68, 140]], on ? SOL : m.claro); if (on) { c.save(); c.globalAlpha *= 0.45 * luz; bola(c, 0, -60, 112, BLANCO); c.restore(); } linea(c, [[-34, 126], [-46, -30], [0, 10], [46, -30], [34, 126]], on ? m.fuerte : GRIS, 13); for (let k = 0; k < 3; k++) caja(c, -72 + k * 9, 142 + k * 36, 144 - k * 18, 27, 13, oscuro(m)); });
  },
};
export const NOMBRES = { telefono: 'Celular con avisos', sobre: 'Correo que se abre', campana: 'Campana', arena: 'Reloj de arena', papeles: 'Montón de papeles', factura: 'Factura', lupa: 'Lupa que busca', estante: 'Estante de bodega', camion: 'Camión en ruta', mapa: 'Mapa con recorrido', tienda: 'Tienda', pago: 'Pago con tarjeta', web: 'Página web', engranajes: 'Engranajes', rompecabezas: 'Piezas que encajan', nube: 'Nube y copias', escudo: 'Escudo de seguridad', medidor: 'Medidor', escalera: 'Escalones', bombillo: 'Idea', equipo: 'Equipo', colegio: 'Colegio' };
