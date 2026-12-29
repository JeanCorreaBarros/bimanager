// Oficina isométrica dibujada píxel a píxel. Solo muestra lo que dice el servidor: no inventa actividad.
const TW = 32, TH = 16, ANCHO = 18, FONDO = 15, MURO = 104;
const OX = FONDO * TW + 24, OY = MURO + 28, W = (ANCHO + FONDO) * TW + 48, H = (ANCHO + FONDO) * TH + MURO + 60;
const P = (x, y, z = 0) => [Math.round((x - y) * TW), Math.round((x + y) * TH - z)];
const TINTA = '#0b2c3a';
const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const tono = (hex, f) => '#' + [1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * f))).toString(16).padStart(2, '0')).join('');

// ---------- Pinceles sin suavizado ----------
function poli(c, pts, color) {
  c.fillStyle = color;
  const ys = pts.map((p) => p[1]);
  for (let y = Math.floor(Math.min(...ys)); y < Math.max(...ys); y++) {
    const xs = [];
    for (let i = 0; i < pts.length; i++) {
      const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length], m = y + 0.5;
      if ((y1 <= m) !== (y2 <= m)) xs.push(x1 + ((m - y1) * (x2 - x1)) / (y2 - y1));
    }
    if (xs.length > 1) { const a = Math.round(Math.min(...xs)), b = Math.round(Math.max(...xs)); c.fillRect(a, y, Math.max(1, b - a), 1); }
  }
}
function linea(c, [x0, y0], [x1, y1], color) {
  c.fillStyle = color;
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1;
  for (let i = 0; i <= n; i++) c.fillRect(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), 1, 1);
}
function caja(c, x, y, z, w, d, h, color, borde = true) {
  const a = P(x, y, z + h), b = P(x + w, y, z + h), e = P(x + w, y + d, z + h), f = P(x, y + d, z + h), e0 = P(x + w, y + d, z), f0 = P(x, y + d, z), b0 = P(x + w, y, z);
  poli(c, [f, e, e0, f0], tono(color, 0.8)); poli(c, [e, b, b0, e0], tono(color, 0.62)); poli(c, [a, b, e, f], color);
  if (borde) { const k = tono(color, 0.36); for (const [p, q] of [[a, b], [a, f], [f, f0], [f0, e0], [e0, b0], [b0, b]]) linea(c, p, q, k); const l = tono(color, 1.18); linea(c, [f[0] + 1, f[1]], [e[0], e[1]], l); linea(c, e, [b[0] - 1, b[1]], l); }
}
const muroX = (c, u0, u1, z0, z1, col) => poli(c, [P(u0, 0, z1), P(u1, 0, z1), P(u1, 0, z0), P(u0, 0, z0)], col);
const muroY = (c, u0, u1, z0, z1, col) => poli(c, [P(0, u0, z1), P(0, u1, z1), P(0, u1, z0), P(0, u0, z0)], col);

// ---------- Fondo: suelos y muros ----------
function pintarFondo() {
  const b = lienzo(W, H), c = b.getContext('2d'); c.translate(OX, OY);
  const logo = pintarFondo.logo;
  poli(c, [P(0, FONDO), P(ANCHO, FONDO), P(ANCHO, FONDO, -14), P(0, FONDO, -14)], '#1f6585'); poli(c, [P(ANCHO, FONDO), P(ANCHO, 0), P(ANCHO, 0, -14), P(ANCHO, FONDO, -14)], '#174f69');
  for (let x = 0; x < ANCHO; x++) for (let y = 0; y < FONDO; y++) {
    const r = [P(x, y), P(x + 1, y), P(x + 1, y + 1), P(x, y + 1)];
    if (x < 5 && y < 9) { poli(c, r, (x + y) % 2 ? '#6f5fc4' : '#6757bb'); linea(c, r[0], r[1], '#7a6bd0'); }
    else if (y >= 10 && x < 9) { poli(c, r, (x + y) % 2 ? '#f6ead7' : '#8cc9da'); linea(c, r[0], r[1], '#dfcdb2'); linea(c, r[0], r[3], '#dfcdb2'); }
    else {
      poli(c, r, ['#dba873', '#d6a16b', '#e0b07d'][(x * 7 + (y >> 1) * 5) % 3]);
      linea(c, r[0], r[3], '#b98350'); if ((x + y * 3) % 4 === 0) linea(c, r[0], r[1], '#b98350');
      linea(c, P(x + 0.5, y), P(x + 0.5, y + 1), '#cd9760');
    }
  }
  // alfombra del descanso
  poli(c, [P(10, 11), P(17, 11), P(17, 14), P(10, 14)], '#c94f2b'); poli(c, [P(10.15, 11.15), P(16.85, 11.15), P(16.85, 13.85), P(10.15, 13.85)], '#f2673c'); poli(c, [P(10.4, 11.4), P(16.6, 11.4), P(16.6, 13.6), P(10.4, 13.6)], '#f58a66');
  // muros
  muroY(c, 0, FONDO, 0, MURO, '#8fc6d8'); muroX(c, 0, ANCHO, 0, MURO, '#b4dfeb');
  muroY(c, 0, 9, 0, MURO, '#8d80d3'); muroX(c, 0, 5, 0, MURO, '#a79be3');
  for (let i = 1; i < ANCHO; i += 1) linea(c, P(i, 0, MURO), P(i, 0, 40), i < 5 ? '#a093de' : '#aad7e5');
  muroY(c, 0, 9, 0, 34, '#7667c4'); muroX(c, 0, 5, 0, 34, '#8a7cd2'); muroY(c, 9, FONDO, 0, 34, '#5f9fb5'); muroX(c, 5, ANCHO, 0, 34, '#7fb9cc');
  linea(c, P(0, 0, 34), P(0, FONDO, 34), '#dff4f9'); linea(c, P(0, 0, 34), P(ANCHO, 0, 34), '#f2fbfd');
  muroY(c, 0, FONDO, 0, 7, '#1f6585'); muroX(c, 0, ANCHO, 0, 7, '#2b7fa3');
  poli(c, [P(0, 0, MURO + 5), P(ANCHO, 0, MURO + 5), P(ANCHO, 0, MURO), P(0, 0, MURO)], '#1f6585'); poli(c, [P(0, 0, MURO + 5), P(0, FONDO, MURO + 5), P(0, FONDO, MURO), P(0, 0, MURO)], '#174f69');
  linea(c, P(0, 0), P(0, 0, MURO + 5), '#174f69');
  // ventanas con ciudad
  for (const u of [11.2, 14.4]) {
    muroX(c, u - 0.12, u + 2.32, 46, 94, '#fff'); muroX(c, u, u + 2.2, 49, 91, '#6fc3e4'); muroX(c, u, u + 2.2, 49, 62, '#a5e0f2');
    for (const [a, w, h] of [[0.1, 0.4, 14], [0.55, 0.35, 22], [1.2, 0.45, 17], [1.7, 0.4, 25]]) muroX(c, u + a, u + a + w, 49, 49 + h, '#3b88a8');
    muroX(c, u + 1.06, u + 1.14, 49, 91, '#fff'); muroX(c, u - 0.2, u + 2.4, 43, 47, '#dff4f9');
  }
  // ventana del café y cuadro de reuniones
  muroY(c, 11.4, 13.6, 52, 92, '#fff'); muroY(c, 11.55, 13.45, 55, 89, '#7ecbe7'); muroY(c, 11.55, 13.45, 55, 66, '#ffe9cc'); muroY(c, 12.45, 12.55, 55, 89, '#fff');
  muroY(c, 2.4, 5.8, 44, 88, '#fff'); muroY(c, 2.55, 5.65, 47, 85, '#f3f8fa');
  for (const [u, z, w, k] of [[3, 76, 1.6, '#7c4dff'], [3, 69, 2.1, '#2b7fa3'], [3, 62, 1.2, '#f2673c'], [4.8, 56, 0.5, '#8fd6ea']]) muroY(c, u, u + w, z, z + 3, k);
  // letrero
  c.save(); c.transform(1, 0.5, 0, 1, 1.1 * TW, 1.1 * TH - 88); c.fillStyle = '#4b3da0'; c.fillRect(-9, -3, 118, 34); c.fillStyle = '#fff'; c.fillRect(-11, -5, 118, 34); if (logo) { c.imageSmoothingQuality = 'high'; c.drawImage(logo, -4, 1, 104, 22.6); } c.restore();
  // marco del tablero vivo
  muroX(c, 5.7, 10.3, 40, 97, TINTA); muroX(c, 5.8, 10.2, 43, 94, '#f3f8fa');
  return b;
}

// ---------- Muebles ----------
const muebles = [], bloqueadas = new Set(), asientos = new Map();
const K = (x, y) => x + ',' + y;
function mueble(x, y, w, d, pintar, { huella = [x, y, x + w, y + d], bloquea = true } = {}) {
  const s = lienzo(320, 330), c = s.getContext('2d'), [px, py] = P(x, y); c.translate(110 - px, 170 - py); pintar(c, x, y);
  muebles.push({ s, px: px - 110, py: py - 170, h: huella });
  if (bloquea) for (let i = Math.floor(x); i < x + w; i++) for (let j = Math.floor(y); j < y + d; j++) bloqueadas.add(K(i, j));
}
// d: hacia dónde mira quien se sienta
function silla(x, y, d, color) {
  asientos.set(K(x, y), d);
  mueble(x, y, 1, 1, (c) => {
    caja(c, x + 0.44, y + 0.44, 0, 0.12, 0.12, 11, '#5b7280', false); caja(c, x + 0.25, y + 0.25, 0, 0.5, 0.5, 3, '#3a5564');
    caja(c, x + 0.18, y + 0.18, 12, 0.64, 0.64, 5, color);
    if (d === 'SO') caja(c, x + 0.18, y + 0.08, 17, 0.64, 0.12, 20, color);
    if (d === 'SE') caja(c, x + 0.08, y + 0.18, 17, 0.12, 0.64, 20, color);
  }, { bloquea: false, huella: [x + 0.02, y + 0.02, x + 0.12, y + 0.12] });
  if (d === 'NO') mueble(x, y, 1, 1, (c) => caja(c, x + 0.82, y + 0.18, 15, 0.12, 0.64, 20, color), { bloquea: false, huella: [x + 0.85, y + 0.1, x + 0.95, y + 0.9] });
}
const PUESTOS = {};
function escritorio(id, x, y, color) {
  PUESTOS[id] = { x, y, d: 'SO', visita: [x - 1, y] };
  silla(x, y, 'SO', color);
  mueble(x, y + 1, 2, 1, (c) => {
    const m = '#f7efe2', Y = y + 1;
    caja(c, x + 0.06, Y + 0.12, 0, 0.1, 0.72, 24, '#9db4bf', false); caja(c, x + 1.28, Y + 0.12, 0, 0.62, 0.72, 24, color);
    for (const z of [6, 14]) { const [a, b] = [P(x + 1.36, Y + 0.84, z + 5), P(x + 1.82, Y + 0.84, z + 5)]; linea(c, a, b, tono(color, 0.45)); }
    caja(c, x, Y + 0.05, 24, 2, 0.88, 4, m);
    caja(c, x + 0.24, Y + 0.3, 28, 0.56, 0.36, 1, '#5b7280', false); caja(c, x + 0.24, Y + 0.64, 28, 0.56, 0.05, 13, '#dbe7ec'); // portátil
    const [lx, ly] = P(x + 0.52, Y + 0.69, 36); c.fillStyle = color; c.fillRect(lx - 1, ly - 1, 3, 3);
    caja(c, x + 1.2, Y + 0.24, 28, 0.42, 0.34, 3, '#fff'); caja(c, x + 1.22, Y + 0.26, 31, 0.38, 0.3, 2, '#8fd6ea', false);
    caja(c, x + 1.7, Y + 0.5, 28, 0.12, 0.12, 7, '#f2673c', false);
  });
}
function planta(x, y, alta) {
  mueble(x, y, 1, 1, (c) => {
    caja(c, x + 0.28, y + 0.28, 0, 0.44, 0.44, 13, '#f2673c');
    const [cx, cy] = P(x + 0.5, y + 0.5, 15), n = alta ? 46 : 26;
    for (const [dx, dy, r, k] of [[-9, -n * 0.45, 8, '#23714f'], [8, -n * 0.5, 9, '#23714f'], [0, -n * 0.85, 10, '#2f8f63'], [-5, -n * 0.3, 8, '#2f8f63'], [6, -n * 0.25, 7, '#3fae7a'], [-3, -n * 0.75, 6, '#3fae7a'], [3, -n * 0.95, 4, '#6fd09c']]) {
      c.fillStyle = k; for (let j = -r; j <= r; j++) { const a = Math.round(Math.sqrt(r * r - j * j)); c.fillRect(Math.round(cx + dx - a), Math.round(cy + dy + j), a * 2, 1); }
    }
    c.fillStyle = '#7a5230'; c.fillRect(cx - 1, cy - 8, 3, 9);
  });
}
function sofa(x, y, n, d, color) {
  const enX = d === 'SO', w = enX ? n : 1, l = enX ? 1 : n;
  for (let i = 0; i < n; i++) asientos.set(enX ? K(x + i, y) : K(x, y + i), d);
  mueble(x, y, w, l, (c) => {
    caja(c, x, y, 3, w, l, 10, tono(color, 0.9));
    if (enX) { caja(c, x, y, 13, w, 0.24, 21, color); caja(c, x, y, 13, 0.14, 0.95, 11, color); for (let i = 0; i < n; i++) caja(c, x + i + 0.16, y + 0.26, 13, 0.72, 0.68, 5, tono(color, 1.15)); caja(c, x + w - 0.12, y, 13, 0.14, 0.95, 11, color); }
    else { caja(c, x, y, 13, 0.24, l, 21, color); caja(c, x, y, 13, 0.95, 0.14, 11, color); for (let i = 0; i < n; i++) caja(c, x + 0.26, y + i + 0.16, 13, 0.68, 0.72, 5, tono(color, 1.15)); caja(c, x, y + l - 0.12, 13, 0.95, 0.14, 11, color); }
  }, { bloquea: false, huella: enX ? [x, y, x + n, y + 0.1] : [x, y, x + 0.1, y + n] });
}

export const COLORES = { directora: '#7c4dff', investigador: '#2b9ac4', analista: '#1fa38a', estratega: '#e0a21b', redactora: '#e5588f', creador: '#f2673c', demos: '#4f7be8', ventas: '#b8433f', calidad: '#5c9e3d' };
const LOOK = {
  directora: { piel: '#c98a5e', pelo: '#2a1a16', corte: 'mono', ropa: '#7c4dff', pan: '#2e2547', extra: 'chaqueta' },
  investigador: { piel: '#f1c49a', pelo: '#8a4b23', corte: 'corto', ropa: '#2b9ac4', pan: '#5a4a3c', extra: 'gafas' },
  analista: { piel: '#8d5a3b', pelo: '#17120f', corte: 'afro', ropa: '#1fa38a', pan: '#243d4a' },
  estratega: { piel: '#e9b58a', pelo: '#c9ced1', corte: 'corto', ropa: '#e0a21b', pan: '#3a3f55', extra: 'barba' },
  redactora: { piel: '#f3cba6', pelo: '#b63c2b', corte: 'largo', ropa: '#e5588f', pan: '#38506b' },
  creador: { piel: '#b5764c', pelo: '#2a1a16', corte: 'gorra', gorra: '#8fd6ea', ropa: '#f2673c', pan: '#2f5f7a' },
  demos: { piel: '#f1c49a', pelo: '#3a2a6b', corte: 'melena', ropa: '#4f7be8', pan: '#1f2b45', extra: 'gafas' },
  ventas: { piel: '#d79b6c', pelo: '#3b2417', corte: 'corto', ropa: '#f3f8fa', pan: '#22303a', extra: 'corbata' },
  calidad: { piel: '#7a4a30', pelo: '#17120f', corte: 'coleta', ropa: '#5c9e3d', pan: '#46381f', extra: 'chaqueta' },
};
const ORDEN = Object.keys(LOOK);
ORDEN.forEach((id, i) => escritorio(id, 7 + (i % 3) * 4, 1 + Math.floor(i / 3) * 3, COLORES[id]));

// Sala de reuniones
mueble(2, 2, 1.6, 5, (c) => { caja(c, 2.5, 2.6, 0, 0.6, 0.6, 22, '#4b3da0'); caja(c, 2.5, 5.6, 0, 0.6, 0.6, 22, '#4b3da0'); caja(c, 2, 2, 22, 1.6, 5, 4, '#f7efe2'); for (const y of [2.7, 4, 5.4]) caja(c, 2.3, y, 26, 0.35, 0.45, 1, '#fff', false); caja(c, 2.7, 3.5, 26, 0.3, 0.3, 6, '#f2673c'); });
const REUNION = { directora: { x: 2, y: 1, d: 'SO' } };
silla(2, 1, 'SO', '#f2673c');
['investigador', 'analista', 'estratega', 'redactora'].forEach((id, i) => { silla(1, 2 + i, 'SE', '#8fd6ea'); REUNION[id] = { x: 1, y: 2 + i, d: 'SE' }; });
['creador', 'demos', 'ventas', 'calidad'].forEach((id, i) => { silla(4, 2 + i, 'NO', '#8fd6ea'); REUNION[id] = { x: 4, y: 2 + i, d: 'NO' }; });
planta(0, 0, true);
// Separador de cristal con paso libre al fondo
for (let y = 0; y < 7; y++) mueble(5, y, 0.1, 1, (c) => { caja(c, 5, y, 0, 0.1, 1, 8, '#4b3da0', false); c.globalAlpha = 0.28; caja(c, 5, y, 8, 0.1, 1, 42, '#d8f3fb', false); c.globalAlpha = 1; caja(c, 5, y, 50, 0.1, 1, 3, '#f3f8fa', false); }, { bloquea: false });
for (let y = 0; y < 7; y++) bloqueadas.add(K(5, y));
// Café
mueble(0, 10, 1, 4, (c) => {
  caja(c, 0, 10, 0, 0.9, 4, 26, '#2b7fa3'); caja(c, 0, 10, 26, 1, 4, 4, '#f7efe2');
  caja(c, 0.15, 10.4, 30, 0.6, 0.8, 24, '#3a4650'); caja(c, 0.75, 10.55, 34, 0.1, 0.5, 9, '#f2673c', false); caja(c, 0.2, 10.5, 54, 0.5, 0.6, 3, '#dbe7ec');
  for (const y of [11.6, 11.9, 12.2]) caja(c, 0.4, y, 30, 0.16, 0.16, 6, '#fff');
  caja(c, 0.2, 12.7, 30, 0.6, 0.9, 3, '#dba873'); for (const y of [12.8, 13.1, 13.35]) caja(c, 0.36, y, 33, 0.22, 0.2, 5, '#e0a21b');
});
for (const [x, y] of [[4, 11], [6, 13]]) { mueble(x, y, 1, 1, (c) => { caja(c, x + 0.42, y + 0.42, 0, 0.16, 0.16, 24, '#5b7280', false); caja(c, x + 0.08, y + 0.08, 24, 0.84, 0.84, 3, '#fff'); caja(c, x + 0.3, y + 0.4, 27, 0.14, 0.14, 5, '#f2673c', false); }); }
silla(3, 11, 'SE', '#f2673c'); silla(4, 10, 'SO', '#f2673c'); silla(5, 13, 'SE', '#f2673c'); silla(6, 12, 'SO', '#f2673c');
// Descanso
sofa(12, 10, 3, 'SO', '#1f8fa8'); sofa(10, 12, 2, 'SE', '#7c4dff');
mueble(12, 12, 2, 1, (c) => { caja(c, 12.2, 12.15, 0, 1.6, 0.7, 8, '#7a5230'); caja(c, 12.1, 12.05, 8, 1.8, 0.9, 4, '#dba873'); caja(c, 12.5, 12.3, 12, 0.5, 0.35, 2, '#8fd6ea', false); });
planta(17, 10, true); planta(9, 14, false); planta(17, 0, true); planta(0, 14, false);
mueble(16, 13, 1, 1, (c) => { caja(c, 16.15, 13.15, 0, 0.7, 0.7, 34, '#dbe7ec'); caja(c, 16.25, 13.25, 34, 0.5, 0.5, 18, '#8fd6ea'); });
const DESCANSO = [{ x: 12, y: 10, d: 'SO' }, { x: 3, y: 11, d: 'SE', cafe: 1 }, { x: 10, y: 12, d: 'SE' }, { x: 4, y: 10, d: 'SO', cafe: 1 }, { x: 14, y: 10, d: 'SO' }, { x: 1, y: 11, d: 'NO', pie: 1, cafe: 1 }, { x: 5, y: 13, d: 'SE', cafe: 1 }, { x: 10, y: 13, d: 'SE' }, { x: 6, y: 12, d: 'SO', cafe: 1 }];

// ---------- Personajes ----------
const cachePj = new Map();
function personaje(id, pose, d, n) {
  const k = [id, pose, d, n].join(); if (cachePj.has(k)) return cachePj.get(k);
  const s = lienzo(48, 84), c = s.getContext('2d'), L = LOOK[id], espalda = d === 'NE' || d === 'NO', sent = pose !== 'pie' && pose !== 'anda' && pose !== 'habla' && pose !== 'cafepie';
  if (d === 'SO' || d === 'NO') { c.translate(48, 0); c.scale(-1, 1); }
  const r = (x, y, w, h, k) => { c.fillStyle = k; c.fillRect(x, y, w, h); };
  const bal = pose === 'anda' ? [0, -1, 0, -1][n] : 0, y = (sent ? 11 : 0) + bal + (pose === 'habla' && n % 2 ? -1 : 0);
  const pan = L.pan, pan2 = tono(pan, 0.78), sh = '#1b2730', ropa2 = tono(L.ropa, 0.8), piel2 = tono(L.piel, 0.84);
  // piernas
  if (sent) { r(17, 59, 16, 6, pan); r(25, 60, 9, 6, pan2); r(28, 65, 6, 10, pan2); r(22, 64, 6, 10, pan); r(28, 74, 9, 4, sh); r(22, 73, 9, 4, sh); }
  else { const g = pose === 'anda' ? [4, 0, -4, 0][n] : 0, al = pose === 'anda' && n % 2 ? 2 : 0; r(17 - g / 2, 53, 7, 20 - (n === 1 ? al : 0), pan); r(25 + g / 2, 53, 7, 20 - (n === 3 ? al : 0), pan2); r(16 - g, 72 - (n === 1 ? al : 0), 9, 4, sh); r(25 + g, 72 - (n === 3 ? al : 0), 9, 4, sh); }
  // torso
  r(16, 35 + y, 17, 20, L.ropa); r(29, 36 + y, 4, 19, ropa2); r(18, 34 + y, 13, 2, L.ropa);
  if (!espalda) {
    if (L.extra === 'chaqueta') { r(22, 35 + y, 6, 20, '#f7efe2'); r(21, 35 + y, 1, 20, ropa2); r(28, 35 + y, 1, 20, tono(L.ropa, 0.6)); }
    if (L.extra === 'corbata') { r(24, 36 + y, 3, 11, '#b8433f'); r(23, 46 + y, 5, 3, '#b8433f'); }
    if (id === 'creador') r(21, 41 + y, 7, 5, '#ffe9cc'); if (id === 'analista') { r(16, 42 + y, 17, 2, '#d5f5ec'); r(16, 47 + y, 17, 2, '#d5f5ec'); }
    if (id === 'calidad') r(17, 40 + y, 4, 5, '#ffe9cc');
  }
  // brazos
  const m = L.piel, bz = pose === 'anda' ? [3, 0, -3, 0][n] : 0;
  if (pose === 'trabaja') { r(13, 37 + y, 4, 9, ropa2); r(15, 45 + y, 13, 4, ropa2); r(28, 45 + y - (n % 2), 5, 4, m); r(32, 37 + y, 4, 8, ropa2); r(33, 44 + y - ((n + 1) % 2), 5, 4, m); }
  else if (pose === 'cafe' || pose === 'cafepie') { const t = n === 3 ? 6 : 0; r(13, 37 + y, 4, 13, ropa2); r(13, 50 + y, 4, 4, m); r(32, 37 + y, 4, 8, ropa2); r(33, 44 + y - t, 5, 4, m); r(36, 40 + y - t, 6, 6, '#fff'); r(42, 41 + y - t, 1, 3, '#dbe7ec'); }
  else if (pose === 'habla') { r(13, 37 + y, 4, 13, ropa2); r(13, 50 + y, 4, 4, m); r(32, 37 + y, 4, 7, ropa2); r(35, 40 + y - n * 2, 5, 4, m); }
  else { r(13 - (bz > 0 ? 1 : 0), 37 + y, 4, 13, ropa2); r(13 + bz, 49 + y, 4, 4, m); r(32, 37 + y, 4, 13, tono(L.ropa, 0.7)); r(32 - bz, 49 + y, 4, 4, piel2); }
  // cabeza
  r(22, 31 + y, 6, 4, piel2);
  r(15, 14 + y, 19, 17, L.piel); r(17, 12 + y, 15, 20, L.piel); r(31, 15 + y, 3, 14, piel2);
  if (!espalda) {
    r(21, 21 + y, 2, 4, '#1b2730'); r(29, 21 + y, 2, 4, '#1b2730'); r(21, 21 + y, 1, 1, '#fff'); r(29, 21 + y, 1, 1, '#fff');
    r(26, 24 + y, 2, 2, piel2); r(18, 26 + y, 3, 2, tono(L.piel, 0.93)); if (pose === 'habla' && n % 2) r(24, 28 + y, 4, 2, '#7a2f2a'); else r(24, 28 + y, 4, 1, '#8d4a3c');
    if (L.extra === 'gafas') { for (const x of [19, 27]) { r(x, 20 + y, 6, 1, TINTA); r(x, 25 + y, 6, 1, TINTA); r(x, 20 + y, 1, 6, TINTA); r(x + 5, 20 + y, 1, 6, TINTA); } r(25, 22 + y, 2, 1, TINTA); }
    if (L.extra === 'barba') { r(17, 27 + y, 15, 5, L.pelo); r(24, 28 + y, 4, 1, '#8d4a3c'); r(22, 26 + y, 8, 1, L.pelo); }
  }
  // pelo
  const p = L.pelo, p2 = tono(p, 1.35);
  if (espalda) r(15, 10 + y, 19, L.corte === 'corto' || L.corte === 'gorra' ? 16 : 20, p);
  if (L.corte === 'afro') { r(12, 7 + y, 24, 11, p); r(14, 4 + y, 20, 5, p); r(11, 10 + y, 6, 14, p); r(33, 10 + y, 3, 9, p); if (espalda) r(11, 8 + y, 25, 19, p); r(17, 6 + y, 7, 2, p2); }
  else {
    r(15, 10 + y, 19, 7, p); r(17, 8 + y, 15, 3, p); r(14, 12 + y, 4, 11, p); r(20, 9 + y, 8, 1, p2);
    if (!espalda) r(18, 16 + y, 8, 2, p);
    if (L.corte === 'largo') { r(12, 13 + y, 5, 26, p); if (espalda) r(13, 14 + y, 21, 25, p); else r(33, 15 + y, 2, 14, p); r(13, 16 + y, 1, 14, p2); }
    if (L.corte === 'melena') { r(12, 13 + y, 5, 17, p); if (espalda) r(13, 13 + y, 21, 18, p); r(18, 16 + y, 15, 2, p); }
    if (L.corte === 'mono') { r(15, 3 + y, 11, 7, p); r(17, 2 + y, 7, 1, p); r(17, 4 + y, 3, 1, p2); }
    if (L.corte === 'coleta') { r(9, 14 + y, 6, 5, p); r(8, 18 + y, 5, 14, p); r(12, 14 + y, 2, 5, '#f2673c'); }
    if (L.corte === 'gorra') { r(14, 7 + y, 20, 9, L.gorra); r(17, 5 + y, 14, 3, L.gorra); if (!espalda) r(27, 14 + y, 12, 3, tono(L.gorra, 0.7)); r(18, 7 + y, 7, 1, '#fff'); }
  }
  // contorno automático
  const im = c.getImageData(0, 0, 48, 84), o = im.data, al = (x, y) => x >= 0 && y >= 0 && x < 48 && y < 84 && o[(y * 48 + x) * 4 + 3] === 255, borde = [];
  for (let j = 0; j < 84; j++) for (let i = 0; i < 48; i++) if (!al(i, j) && (al(i - 1, j) || al(i + 1, j) || al(i, j - 1) || al(i, j + 1))) borde.push((j * 48 + i) * 4);
  for (const i of borde) { o[i] = 20; o[i + 1] = 24; o[i + 2] = 34; o[i + 3] = 255; }
  c.putImageData(im, 0, 0); cachePj.set(k, s); return s;
}
export function retrato(id) {
  const s = lienzo(32, 32), c = s.getContext('2d'); c.drawImage(personaje(id, 'pie', 'SE', 0), 8, 1, 32, 32, 0, 0, 32, 32); return s;
}

// ---------- Caminos ----------
const libre = (x, y) => x >= 0 && y >= 0 && x < ANCHO && y < FONDO && !bloqueadas.has(K(x, y));
function camino(a, b) {
  const ini = K(...a), fin = K(...b), de = new Map([[ini, null]]), cola = [a];
  while (cola.length) {
    const [x, y] = cola.shift(), k = K(x, y);
    if (k === fin) { const r = []; for (let q = k; q !== ini; q = de.get(q)) r.unshift(q.split(',').map(Number)); return r; }
    for (const [i, j] of [[x + 1, y], [x, y + 1], [x - 1, y], [x, y - 1]]) { const q = K(i, j); if (!de.has(q) && libre(i, j) && (q === fin || !asientos.has(q))) { de.set(q, k); cola.push([i, j]); } }
  }
  return null;
}

// ---------- Escena ----------
const VERBO = { repartir: 'Repartiendo', resumir: 'Resumiendo', buscar: 'Buscando', analizar: 'Analizando', puntuar: 'Puntuando', ofertar: 'Eligiendo oferta', redactar: 'Escribiendo', revisar: 'Revisando', contenido: 'Creando contenido', demo: 'Preparando muestra', preparar: 'Preparando reunión', proponer: 'Haciendo propuesta' };


export function crearOficina(canvas, { alElegir }) {
  const ctx = canvas.getContext('2d'), mundo = lienzo(W, H), m = mundo.getContext('2d'), quieto = matchMedia('(prefers-reduced-motion: reduce)');
  let fondo = pintarFondo(), datos = null, ultimo = 0, sobre = null, elegido = null, antes = 0, luz = 0, esc = 1, dx = 0, dy = 0;
  const sobres = [];
  const ag = ORDEN.map((id, i) => { const p = DESCANSO[i]; return { id, i, x: p.x, y: p.y, ruta: [], meta: p, d: p.d, t: i * 700, libre: 9999, visitas: [], habla: null }; });
  const por = Object.fromEntries(ag.map((a) => [a.id, a]));

  function actualizar(d) {
    const primera = !datos; datos = d;
    for (const a of ag) a.tarea = d.encendido ? d.tareas.find((t) => t.agente === a.id && t.estado === 'en_curso') : null;
    const max = d.eventos.at(-1)?.id || 0;
    if (max < ultimo) { ultimo = max; for (const a of ag) a.visitas = []; } // demo reiniciada
    for (const e of d.eventos) if (!primera && e.id > ultimo && Date.now() - Date.parse(e.fecha) < 8000 && (e.tipo === 'entrega' || e.tipo === 'devuelta') && por[e.agente] && por[e.para]) {
      const a = por[e.agente], ocupado = d.tareas.some((t) => t.agente === a.id);
      if (!ocupado && !quieto.matches && a.visitas.length < 1) a.visitas.push({ para: e.para, texto: e.tipo === 'devuelta' ? 'Hay que corregir esto' : 'Te paso este trabajo' });
      else sobres.push({ de: a, a: por[e.para], t: 0, malo: e.tipo === 'devuelta' });
    }
    ultimo = Math.max(ultimo, max);
  }
  function decidir(a, ms) {
    const reunion = datos.encendido && datos.tareas.some((t) => t.tipo === 'repartir');
    if (reunion) { a.visitas = []; a.habla = null; a.libre = 0; return REUNION[a.id]; }
    if (a.tarea) { a.libre = 0; a.visitas = []; a.habla = null; return PUESTOS[a.id]; }
    if (!datos.encendido) { a.visitas = []; a.habla = null; return DESCANSO[a.i]; }
    if (a.habla) { if ((a.habla.t -= ms) > 0) return a.meta; a.habla = null; a.visitas.shift(); a.libre = 0; }
    if (a.visitas.length) { const [x, y] = PUESTOS[a.visitas[0].para].visita; if (!a.ruta.length && a.x === x && a.y === y) a.habla = { t: 2400, texto: a.visitas[0].texto }; return { x, y, d: 'SE', pie: 1, visita: 1 }; }
    a.libre += ms;
    return a.libre > 3000 ? DESCANSO[a.i] : a.meta;
  }
  function mover(a, ms) {
    a.t += ms;
    const meta = decidir(a, ms);
    if (meta !== a.meta && (meta.x !== a.meta.x || meta.y !== a.meta.y)) {
      const sig = a.ruta[0] || [a.x, a.y], r = camino(sig, [meta.x, meta.y]);
      a.meta = meta;
      if (quieto.matches || !r) { a.x = meta.x; a.y = meta.y; a.ruta = []; } else a.ruta = a.ruta.length ? [sig, ...r] : r;
    } else a.meta = meta;
    let queda = (ms / 1000) * 4.6;
    while (a.ruta.length && queda > 0) {
      const [tx, ty] = a.ruta[0], ex = tx - a.x, ey = ty - a.y, l = Math.abs(ex) + Math.abs(ey);
      if (l) a.d = ex > 0 ? 'SE' : ex < 0 ? 'NO' : ey > 0 ? 'SO' : 'NE';
      if (l <= queda) { a.x = tx; a.y = ty; a.ruta.shift(); queda -= l; } else { a.x += Math.sign(ex) * queda; a.y += Math.sign(ey) * queda; queda = 0; }
    }
    if (!a.ruta.length) a.d = a.meta.d;
  }
  function pose(a) {
    if (a.ruta.length) return ['anda', Math.floor(a.t / 130) % 4];
    if (a.habla) return ['habla', Math.floor(a.t / 260) % 2];
    if (a.meta.cafe) return [a.meta.pie ? 'cafepie' : 'cafe', Math.floor(a.t / 900) % 4];
    if (a.tarea && a.meta === PUESTOS[a.id]) return ['trabaja', Math.floor(a.t / 160) % 2];
    return [a.meta.pie ? 'pie' : 'sienta', 0];
  }
  function ordenar(items) {
    const n = items.length, visto = new Uint8Array(n), out = [], eps = 0.001;
    const detras = (a, b) => { const p = a.h[2] <= b.h[0] + eps || a.h[3] <= b.h[1] + eps, q = b.h[2] <= a.h[0] + eps || b.h[3] <= a.h[1] + eps; return p && !q; };
    const ir = (i) => { if (visto[i]) return; visto[i] = 1; for (let j = 0; j < n; j++) if (!visto[j] && detras(items[j], items[i])) ir(j); out.push(items[i]); };
    items.sort((a, b) => a.h[0] + a.h[1] - b.h[0] - b.h[1]); for (let i = 0; i < n; i++) ir(i); return out;
  }
  function tablero() { // cifras reales del embudo en la pared
    const cta = (...e) => datos.empresas.filter((x) => e.includes(x.estado)).length;
    const filas = [['En estudio', cta('encontrada', 'analizada', 'puntuada', 'con_oferta', 'en_revision'), '#2b9ac4'], ['Por aprobar', datos.piezas.length, '#f2673c'], ['Contactadas', cta('contactada', 'seguimiento'), '#7c4dff'], ['Ganadas', cta('ganada'), '#5c9e3d']];
    m.save(); m.transform(1, 0.5, 0, 1, 5.95 * TW, 5.95 * TH - 92); m.font = '800 11px Nunito, sans-serif';
    filas.forEach(([t, n, k], i) => { const y = 2 + i * 12; m.fillStyle = TINTA; m.fillText(t, 0, y + 9); m.fillStyle = '#d9e6ec'; m.fillRect(74, y + 2, 42, 7); m.fillStyle = k; m.fillRect(74, y + 2, Math.min(42, n * 4.2), 7); m.fillStyle = TINTA; m.fillText(n, 120, y + 9); });
    m.restore();
  }
  const pos = (a) => { const [x, y] = P(a.x + 0.5, a.y + 0.5); return [x + OX, y + OY]; };

  function cuadro(ahora) {
    requestAnimationFrame(cuadro);
    const ms = Math.min(ahora - antes, 5000); antes = ahora; // si la ventana estuvo oculta, se pone al día
    if (!datos) return;
    for (let r = ms; r > 0; r -= 100) for (const a of ag) mover(a, Math.min(r, 100));
    if (!canvas.offsetParent) return; // en otra pantalla: la oficina avanza, pero no se dibuja
    const dpr = devicePixelRatio || 1, cw = Math.round(canvas.clientWidth * dpr), ch = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    m.setTransform(1, 0, 0, 1, 0, 0); m.clearRect(0, 0, W, H); m.drawImage(fondo, 0, 0); m.translate(OX, OY); tablero();
    const items = muebles.map((q) => ({ h: q.h, q }));
    for (const a of ag) { const f = 0.22; items.push({ h: [a.x + 0.5 - f, a.y + 0.5 - f, a.x + 0.5 + f, a.y + 0.5 + f], a }); }
    for (const { q, a } of ordenar(items)) {
      if (q) { m.drawImage(q.s, q.px, q.py); continue; }
      const [x, y] = P(a.x + 0.5, a.y + 0.5), [po, n] = pose(a), sentado = ['sienta', 'trabaja', 'cafe'].includes(po);
      if (!sentado) { m.fillStyle = 'rgba(11,44,58,.25)'; for (let j = -4; j <= 4; j++) { const w = Math.round(Math.sqrt(16 - j * j) * 3.2); m.fillRect(x - w, y + j, w * 2, 1); } }
      if (a.id === elegido || a.id === sobre) { m.fillStyle = '#ffe9cc'; m.beginPath(); m.moveTo(x, y - 82); m.lineTo(x - 5, y - 90); m.lineTo(x + 5, y - 90); m.fill(); }
      m.drawImage(personaje(a.id, po, a.d, n), x - 24, y - 75 + (sentado ? -3 : 0));
    }
    luz += ((datos.encendido ? 0 : 0.38) - luz) * Math.min(1, ms / 300);
    if (luz > 0.01) { m.setTransform(1, 0, 0, 1, 0, 0); m.globalCompositeOperation = 'source-atop'; m.fillStyle = `rgba(9,20,48,${luz})`; m.fillRect(0, 0, W, H); m.globalCompositeOperation = 'source-over'; }

    esc = Math.min((cw - 16) / W, (ch - 16) / H); dx = Math.round((cw - W * esc) / 2); dy = Math.round((ch - H * esc) / 2);
    ctx.clearRect(0, 0, cw, ch);
    if (esc > 1) { // ampliar en entero y reducir después: píxeles nítidos a cualquier tamaño
      const k = Math.ceil(esc), g = (cuadro.g ??= lienzo(1, 1)); if (g.width !== W * k) { g.width = W * k; g.height = H * k; }
      const x = g.getContext('2d'); x.imageSmoothingEnabled = false; x.clearRect(0, 0, g.width, g.height); x.drawImage(mundo, 0, 0, g.width, g.height); ctx.imageSmoothingEnabled = true; ctx.drawImage(g, dx, dy, W * esc, H * esc);
    } else { ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(mundo, dx, dy, W * esc, H * esc); }
    rotulos(dpr, ms);
  }
  function globo(x, y, texto, { fondo: f = '#fff', color = TINTA, punta = true }, dpr) {
    ctx.font = `700 ${12 * dpr}px Nunito, sans-serif`; const w = ctx.measureText(texto).width + 14 * dpr, h = 21 * dpr;
    x = Math.max(w / 2 + 2, Math.min(canvas.width - w / 2 - 2, x)); y = Math.max(h + 2, y);
    ctx.fillStyle = f; ctx.strokeStyle = TINTA; ctx.lineWidth = 1.5 * dpr; ctx.beginPath(); ctx.roundRect(x - w / 2, y - h, w, h, 5 * dpr); ctx.fill(); ctx.stroke();
    if (punta) { ctx.beginPath(); ctx.moveTo(x - 4 * dpr, y - dpr); ctx.lineTo(x, y + 5 * dpr); ctx.lineTo(x + 4 * dpr, y - dpr); ctx.fill(); ctx.beginPath(); ctx.moveTo(x - 4 * dpr, y); ctx.lineTo(x, y + 5 * dpr); ctx.lineTo(x + 4 * dpr, y); ctx.stroke(); }
    ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(texto, x, y - h / 2 + 0.5 * dpr);
  }
  function rotulos(dpr, ms) {
    for (let i = sobres.length; i--;) {
      const s = sobres[i]; if ((s.t += ms / 900) >= 1) { sobres.splice(i, 1); continue; }
      const [ax, ay] = pos(s.de), [bx, by] = pos(s.a), x = dx + (ax + (bx - ax) * s.t) * esc, y = dy + (ay - 50 + (by - ay) * s.t - Math.sin(s.t * Math.PI) * 50) * esc, w = 18 * esc, h = 12 * esc;
      ctx.fillStyle = s.malo ? '#ffd3c4' : '#fff'; ctx.strokeStyle = TINTA; ctx.lineWidth = 1.5 * dpr; ctx.beginPath(); ctx.rect(x - w / 2, y - h / 2, w, h); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x - w / 2, y - h / 2); ctx.lineTo(x, y + 1); ctx.lineTo(x + w / 2, y - h / 2); ctx.stroke();
    }
    for (const a of [...ag].sort((p, q) => p.x + p.y - q.x - q.y)) {
      const [x, y] = pos(a), X = dx + x * esc, Y = dy + (y - (a.ruta.length || a.meta.pie ? 78 : 68)) * esc, foco = a.id === sobre || a.id === elegido;
      const nombre = datos.equipo.find((e) => e.id === a.id).nombre;
      if (a.habla) globo(X, Y, a.habla.texto, {}, dpr);
      else if (foco) globo(X, Y - 6 * dpr, `${nombre}: ${a.tarea ? a.tarea.titulo : datos.encendido ? 'en pausa, sin tareas' : 'descansando'}`, { fondo: '#ffe9cc' }, dpr);
      else if (a.tarea && !a.ruta.length) globo(X, Y, VERBO[a.tarea.tipo], { }, dpr);
    }
  }
  const tocar = (ev) => { const r = canvas.getBoundingClientRect(), dpr = canvas.width / r.width, x = ((ev.clientX - r.left) * dpr - dx) / esc, y = ((ev.clientY - r.top) * dpr - dy) / esc; return [...ag].sort((a, b) => b.x + b.y - a.x - a.y).find((a) => { const [px, py] = pos(a); return Math.abs(x - px) < 15 && y < py + 4 && y > py - 72; })?.id || null; };
  canvas.addEventListener('pointermove', (e) => { sobre = tocar(e); canvas.style.cursor = sobre ? 'pointer' : ''; });
  canvas.addEventListener('pointerleave', () => { sobre = null; });
  canvas.addEventListener('click', (e) => alElegir(tocar(e)));
  const logo = new Image(); logo.onload = () => { pintarFondo.logo = logo; fondo = pintarFondo(); }; logo.src = '/logo.png';
  requestAnimationFrame(cuadro);
  return { actualizar, elegir: (id) => { elegido = id; }, inspeccionar: () => ag.map((a) => ({ id: a.id, x: a.x, y: a.y, meta: a.meta, ruta: a.ruta.length, tarea: a.tarea?.tipo || null, habla: !!a.habla })) };
}
