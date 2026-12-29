'use strict';
// Guiones y archivos de video. Aquí nada se publica: solo se guarda en la carpeta Contenido.
const fs = require('node:fs'), path = require('node:path');
const { ErrorRegla, sinTildes } = require('./reglas');
const { VOCES } = require('./voz');
/** Figuras que cuentan ideas parecidas: al cambiar una se busca primero en su grupo. */
const GRUPOS = [['chat', 'telefono', 'sobre', 'campana'], ['reloj', 'arena', 'calendario'], ['hoja', 'papeles', 'factura', 'lupa'], ['pedidos', 'estante', 'camion', 'mapa'], ['tienda', 'pago', 'web'], ['flujo', 'engranajes', 'rompecabezas', 'nube', 'escudo'], ['panel', 'medidor', 'escalera'], ['lista', 'bombillo'], ['agente', 'equipo'], ['colegio']];
const DIBUJOS = GRUPOS.flat(), COMODIN = ['bombillo', 'escalera', 'engranajes', 'lupa', 'equipo', 'medidor', 'rompecabezas', 'web', 'telefono'], FESTIVOS = ['fiesta', 'regalo', 'velas', 'corazon', 'bandera', 'sol'], MAX_BYTES = 120e6;
const MUSICAS = ['animada', 'tranquila', 'moderna'];
const corto = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

/** Escenas por formato: [mínimo, máximo]. */
const CUANTAS = { reel: [3, 8], galeria: [3, 8], historia: [1, 3], imagen: [1, 1] };
const dato = (v, regla) => (regla.test(String(v ?? '')) ? String(v) : '');
function validarVideo(v) {
  const formato = Object.hasOwn(CUANTAS, String(v?.formato)) ? v.formato : 'reel', [min, max] = CUANTAS[formato];
  const escenas = (Array.isArray(v?.escenas) ? v.escenas : []).slice(0, max).map((e) => ({ dibujo: DIBUJOS.includes(e?.dibujo) || FESTIVOS.includes(e?.dibujo) ? e.dibujo : 'lista', titular: corto(e?.titular, 80), resaltar: corto(e?.resaltar, 40), apoyo: corto(e?.apoyo, 130), dice: corto(e?.dice, 240) })).filter((e) => e.titular);
  if (escenas.length < min) throw new ErrorRegla(min > 1 ? `${formato === 'reel' ? 'El video' : 'La galería'} necesita al menos ${min} escenas con texto.` : 'La imagen necesita un texto.', 400);
  const f = v.fecha && { nombre: corto(v.fecha.nombre, 80), dia: dato(v.fecha.dia, /^\d{4}-\d\d-\d\d$/), antes: v.fecha.antes === true };
  return { formato, tema: corto(v.tema, 200), servicio: dato(v.servicio, /^[a-z]{2,12}$/), para: dato(v.para, /^\d{4}-\d\d-\d\d$/), hora: dato(v.hora, /^\d\d:\d\d$/), ...(f ? { fecha: f } : {}), ...(dato(v.relato, /^[a-z]{2,12}$/) ? { relato: v.relato } : {}), ...(Number.isSafeInteger(v.diseno) && v.diseno >= 0 ? { diseno: v.diseno } : {}), voz: v.voz === 'no' || Object.hasOwn(VOCES, String(v.voz)) ? v.voz : 'latina', musica: MUSICAS.includes(v.musica) ? v.musica : 'animada', escenas };
}
/** Las figuras de las últimas piezas, de la más nueva a la más vieja. Se descansan antes de volver a usarlas. */
function figurasRecientes(a, menos = 0, cuantas = 14) {
  const l = new Set(); for (const p of a.todos("SELECT video FROM pieza WHERE tipo='contenido' AND video IS NOT NULL AND estado<>'rechazada' AND id<>? ORDER BY id DESC LIMIT 8", menos)) { for (const e of JSON.parse(p.video).escenas || []) if (DIBUJOS.includes(e.dibujo)) l.add(e.dibujo); if (l.size >= cuantas) break; } return [...l].slice(0, cuantas);
}
/** Busca otra figura con sentido parecido que no esté ya en la pieza ni, si se puede, en las recientes. */
function cambiarFigura(dibujo, usadas, evitar, giro) {
  const grupo = GRUPOS.find((g) => g.includes(dibujo)) || [], libre = (l, x) => { const r = l.filter((d) => d !== dibujo && !usadas.has(d) && !x.includes(d)); return r[giro % (r.length || 1)]; };
  return libre(grupo, evitar) || libre(COMODIN, evitar) || libre(grupo, []) || libre(COMODIN, []) || dibujo;
}
/** Ninguna figura sale dos veces en la misma pieza. */
function sinRepetir(v, evitar = []) {
  const usadas = new Set(), todas = new Set(v.escenas.map((e) => e.dibujo)); return { ...v, escenas: v.escenas.map((e, i) => { const d = FESTIVOS.includes(e.dibujo) || !usadas.has(e.dibujo) ? e.dibujo : cambiarFigura(e.dibujo, new Set([...usadas, ...todas]), evitar, i); usadas.add(d); return { ...e, dibujo: d }; }) };
}
/** La misma historia con otras figuras, colores, composición y transiciones. */
function otroDiseno(v, id, evitar = []) {
  const diseno = (v.diseno ?? id) + 7, viejas = v.escenas.map((e) => e.dibujo), usadas = new Set(); return { ...v, diseno, escenas: v.escenas.map((e, i) => { if (FESTIVOS.includes(e.dibujo)) return e; const d = cambiarFigura(e.dibujo, usadas, [...evitar, ...viejas], diseno + i); usadas.add(d); return { ...e, dibujo: d }; }) };
}
const texto = (p) => `${p.asunto}\n\n${p.cuerpo}\n`;
const nombre = (p) => `${String(p.id).padStart(2, '0')} ${sinTildes(p.asunto).replace(/^(guion de )?(video|reel|imagen|historia|galeria):\s*/, '').replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 60).trim() || 'contenido'}`;
const formatoDe = (p) => JSON.parse(p.video).formato || 'reel';
/** Un archivo por página. La galería añade al final la página con tus datos. */
const paginas = (p) => { const v = JSON.parse(p.video); return ['imagen', 'historia'].includes(v.formato) ? v.escenas.length : v.formato === 'galeria' ? v.escenas.length + 1 : 1; };
const archivos = (p) => { const n = paginas(p), base = nombre(p); return formatoDe(p) === 'reel' ? [`${base}.mp4`] : Array.from({ length: n }, (_, i) => (n > 1 ? `${base} - ${i + 1}.jpg` : `${base}.jpg`)); };
const pieza = (a, id) => { const p = a.uno("SELECT * FROM pieza WHERE id=? AND tipo='contenido' AND video IS NOT NULL", id); if (!p) throw new ErrorRegla('Ese video no existe.', 404); return p; };
const enDisco = (p) => (!p.archivo ? [] : formatoDe(p) === 'reel' ? [path.basename(p.archivo)] : archivos(p));
const ruta = (carpeta, p, n = 0) => (enDisco(p)[n] ? path.join(carpeta, enDisco(p)[n]) : null);

/** Guarda el MP4 y su descripción. Solo si la persona ya aprobó el guion. */
function guardarVideo(a, carpeta, id, bytes) {
  const p = pieza(a, id); if (!['aprobada', 'enviada'].includes(p.estado) || !p.aprobada_en) throw new ErrorRegla('Primero aprueba este video.');
  if (formatoDe(p) !== 'reel' || bytes.length < 1000 || bytes.toString('latin1', 4, 8) !== 'ftyp') throw new ErrorRegla('El archivo de video no es válido.', 400);
  const base = nombre(p), destino = path.join(carpeta, `${base}.mp4`); fs.mkdirSync(carpeta, { recursive: true });
  fs.writeFileSync(`${destino}.parte`, bytes); fs.renameSync(`${destino}.parte`, destino); fs.writeFileSync(path.join(carpeta, `${base}.txt`), texto(p));
  a.hacer('UPDATE pieza SET archivo=? WHERE id=?', `${base}.mp4`, id); a.evento('avance', `Video listo en tu carpeta Contenido: ${p.asunto}`, { agente: 'creador' });
}
/** Guarda una página de imagen. La pieza queda lista cuando llega la última. */
function guardarImagen(a, carpeta, id, n, bytes) {
  const p = pieza(a, id), l = archivos(p); if (!['aprobada', 'enviada'].includes(p.estado) || !p.aprobada_en) throw new ErrorRegla('Primero aprueba esta pieza.');
  if (formatoDe(p) === 'reel' || !l[n]) throw new ErrorRegla('Esa página no existe.', 400);
  if (bytes.length < 1000 || bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new ErrorRegla('La imagen no es válida.', 400);
  const destino = path.join(carpeta, l[n]); fs.mkdirSync(carpeta, { recursive: true }); fs.writeFileSync(`${destino}.parte`, bytes); fs.renameSync(`${destino}.parte`, destino);
  if (l.every((f) => fs.existsSync(path.join(carpeta, f)))) { fs.writeFileSync(path.join(carpeta, `${nombre(p)}.txt`), texto(p)); a.hacer('UPDATE pieza SET archivo=? WHERE id=?', l[0], id); if (!p.archivo) a.evento('avance', `Listo en tu carpeta Contenido: ${p.asunto}`, { agente: 'creador' }); }
}
function lista(a, carpeta) {
  return a.todos("SELECT id,asunto,cuerpo,video,estado,archivo,creada FROM pieza WHERE tipo='contenido' AND video IS NOT NULL AND estado IN ('aprobada','enviada') ORDER BY id DESC").map((p) => ({ ...p, paginas: paginas(p), nombres: enDisco(p), listo: !!p.archivo && enDisco(p).every((f) => fs.existsSync(path.join(carpeta, f))) }));
}
/** Entrega el archivo a la ventana, por partes, para poder adelantar y retroceder. */
function servir(a, carpeta, id, req, res, cabeceras, descargar = false, n = 0) {
  const f = ruta(carpeta, pieza(a, id), n); if (!f || !fs.existsSync(f)) throw new ErrorRegla('Ese archivo aún no está creado.', 404);
  const total = fs.statSync(f).size, r = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || ''); let de = 0, a_ = total - 1;
  if (r && (r[1] || r[2])) { de = r[1] ? +r[1] : Math.max(0, total - +r[2]); if (r[1] && r[2]) a_ = Math.min(a_, +r[2]); if (de > a_) { res.writeHead(416, { ...cabeceras, 'Content-Range': `bytes */${total}` }); return res.end(); } }
  res.writeHead(r ? 206 : 200, { ...cabeceras, 'Content-Type': f.endsWith('.jpg') ? 'image/jpeg' : 'video/mp4', 'Accept-Ranges': 'bytes', ...(descargar ? { 'Content-Disposition': `attachment; filename="${path.basename(f)}"` } : {}), 'Content-Length': a_ - de + 1, ...(r ? { 'Content-Range': `bytes ${de}-${a_}/${total}` } : {}) });
  const s = fs.createReadStream(f, { start: de, end: a_ }); s.on('error', () => res.destroy()); res.on('close', () => s.destroy()); s.pipe(res);
}
module.exports = { figurasRecientes, sinRepetir, otroDiseno, FESTIVOS, guardarImagen, DIBUJOS, MAX_BYTES, validarVideo, guardarVideo, lista, servir, nombre };
