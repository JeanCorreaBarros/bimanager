'use strict';
// La carpeta de los agentes. Pueden crear carpetas y documentos nuevos y leer los que hay. Nunca borran ni reemplazan nada.
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib'), os = require('node:os');
const { ErrorRegla } = require('./reglas');
const PARTE = /^[\p{L}\p{N}][\p{L}\p{N} ._()-]{0,59}$/u, RESERVADO = /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i, TIPOS = ['.txt', '.md', '.csv'], HONDO = 4;
const igual = (a, b) => path.relative(a, b) === '', contiene = (base, x) => { const r = path.relative(base, x); return r === '' || (!r.startsWith('..') && !path.isAbsolute(r)); };
/** Una carpeta general del computador no sirve: el agente vería demasiado. */
function revisarBase(base) {
  if (!path.isAbsolute(base || '') || igual(base, path.parse(base).root)) throw new ErrorRegla('Elige una carpeta, no un disco completo.');
  const casa = os.homedir(), real = fs.existsSync(base) ? fs.realpathSync(base) : base;
  if (contiene(real, casa) || ['Desktop', 'Documents', 'Downloads', 'OneDrive'].some((d) => igual(real, path.join(casa, d)))) throw new ErrorRegla('Esa carpeta es demasiado general. Elige o crea una solo para los agentes.');
  for (const x of [path.join(casa, 'AppData'), path.join(casa, '.ssh'), path.join(casa, '.claude'), process.env.SystemRoot, process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.ProgramData]) if (x && contiene(x, real) && !contiene(os.tmpdir(), real)) throw new ErrorRegla('Esa carpeta es del sistema. Elige otra.');
  return base;
}
function lugar(base, nombre) {
  const partes = String(nombre || '').replace(/\\/g, '/').split('/').map((x) => x.trim()).filter(Boolean);
  if (!partes.length || partes.length > HONDO || partes.some((x) => !PARTE.test(x) || RESERVADO.test(x) || /[. ]$/.test(x))) throw new ErrorRegla(`El nombre «${String(nombre).slice(0, 60)}» no es válido.`);
  const destino = path.join(base, ...partes); let hay = path.dirname(destino); while (!fs.existsSync(hay)) hay = path.dirname(hay);
  if (!contiene(base, destino) || !contiene(fs.realpathSync(base), fs.realpathSync(hay))) throw new ErrorRegla('Los agentes solo escriben en su carpeta.'); return destino;
}
/** Crea lo que entregó el agente. Si un nombre ya existe, guarda otro con número. */
function guardar(base, { carpetas = [], archivos = [] }) {
  fs.mkdirSync(base, { recursive: true }); const hechos = [];
  for (const c of carpetas.slice(0, 20)) { const d = lugar(base, c); if (!fs.existsSync(d)) { fs.mkdirSync(d, { recursive: true }); hechos.push(path.relative(base, d)); } }
  for (const { nombre, texto } of archivos.slice(0, 10)) {
    let d = lugar(base, nombre); const { dir, name, ext } = path.parse(d); if (!TIPOS.includes(ext.toLowerCase())) throw new ErrorRegla('Los agentes solo crean documentos de texto (.txt, .md) y tablas (.csv).');
    let t = String(texto || '').slice(0, 20000); if (ext.toLowerCase() === '.csv') t = '\uFEFF' + t.replace(/(^|[,;\n"])([=@+])/g, "$1'$2"); // una tabla no puede traer fórmulas escondidas
    fs.mkdirSync(dir, { recursive: true }); for (let k = 2; ; k++) try { fs.writeFileSync(d, t, { flag: 'wx' }); break; } catch (e) { if (e.code !== 'EEXIST' || k > 99) throw e; d = path.join(dir, `${name} (${k})${ext}`); }
    hechos.push(path.relative(base, d));
  }
  return hechos;
}
/** Archivos que se pueden traer de una página: imágenes, documentos y medios. Nunca programas. */
const BAJABLES = ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.pdf', '.txt', '.md', '.csv', '.docx', '.xlsx', '.pptx', '.zip', '.mp3', '.mp4'], MAX_BAJAR = 50 * 1024 * 1024, MAX_SUBIR = 24 * 1024 * 1024;
/** Un nombre que Windows acepte, sin importar lo que diga la página. */
const nombreLimpio = (n) => { const { name, ext } = path.parse(String(n || '').split(/[\\/]/).at(-1)); return `${(name.normalize('NFC').replace(/[^\p{L}\p{N} _-]+/gu, ' ').replace(/\s+/g, ' ').trim().replace(/^[^\p{L}\p{N}]+/u, '').slice(0, 45).trim() || 'archivo')}${ext.toLowerCase()}`; };
/** Ruta libre dentro de la carpeta para algo que se va a traer. */
function sitioPara(base, carpeta, nombre) {
  const n = nombreLimpio(nombre), ext = path.extname(n); if (!BAJABLES.includes(ext)) throw new ErrorRegla(`No se guardan archivos ${ext || 'sin tipo'}. Solo imágenes, documentos, audio, video y .zip.`);
  const d = lugar(base, [carpeta, n].filter(Boolean).join('/')); fs.mkdirSync(path.dirname(d), { recursive: true }); const { dir, name } = path.parse(d); let r = d; for (let k = 2; fs.existsSync(r); k++) r = path.join(dir, `${name} (${k})${ext}`); return r;
}
function meter(base, carpeta, nombre, datos) { if (!datos.length) throw new ErrorRegla('Ese archivo llegó vacío.'); if (datos.length > MAX_BAJAR) throw new ErrorRegla('Ese archivo pasa de 50 MB.'); const d = sitioPara(base, carpeta, nombre); fs.writeFileSync(d, datos, { flag: 'wx' }); return path.relative(base, d); }
/** Un .zip normal, sin programas de afuera. */
function comprimir(l) {
  const cuerpo = [], indice = []; let en = 0;
  for (const { nombre, datos } of l) { const n = Buffer.from(nombre.replace(/\\/g, '/')), z = zlib.deflateRawSync(datos), crc = zlib.crc32(datos), c = Buffer.alloc(30), i = Buffer.alloc(46); c.writeUInt32LE(0x04034b50); c.writeUInt16LE(20, 4); c.writeUInt16LE(0x800, 6); c.writeUInt16LE(8, 8); c.writeUInt16LE(0x21, 12); c.writeUInt32LE(crc, 14); c.writeUInt32LE(z.length, 18); c.writeUInt32LE(datos.length, 22); c.writeUInt16LE(n.length, 26); i.writeUInt32LE(0x02014b50); i.writeUInt16LE(20, 4); c.copy(i, 6, 4, 30); i.writeUInt32LE(en, 42); cuerpo.push(c, n, z); indice.push(i, n); en += 30 + n.length + z.length; }
  const t = Buffer.concat(indice), f = Buffer.alloc(22); f.writeUInt32LE(0x06054b50); f.writeUInt16LE(l.length, 8); f.writeUInt16LE(l.length, 10); f.writeUInt32LE(t.length, 12); f.writeUInt32LE(en, 16); return Buffer.concat([...cuerpo, t, f]);
}
/** Prepara un archivo de la carpeta para adjuntarlo. Una carpeta viaja comprimida, porque las páginas no reciben carpetas. */
function paraSubir(base, ruta) {
  const limpia = String(ruta || '').replace(/[\\/]+$/, ''), d = lugar(base, limpia); if (!fs.existsSync(d) || fs.lstatSync(d).isSymbolicLink()) throw new ErrorRegla(`No hay nada llamado «${limpia.slice(0, 80)}» en la carpeta.`);
  if (fs.statSync(d).isFile()) { if (fs.statSync(d).size > MAX_SUBIR) throw new ErrorRegla('Ese archivo pasa de 24 MB.'); return { archivo: d, nombre: path.basename(d) }; }
  const l = [], ver = (x) => { for (const e of fs.readdirSync(x, { withFileTypes: true })) { const p = path.join(x, e.name); if (e.isSymbolicLink()) continue; if (e.isDirectory()) ver(p); else if (e.isFile()) l.push(p); } }; ver(d); if (!l.length) throw new ErrorRegla('Esa carpeta está vacía.'); if (l.length > 200 || l.reduce((n, f) => n + fs.statSync(f).size, 0) > MAX_SUBIR) throw new ErrorRegla('Esa carpeta es muy grande para adjuntarla: hasta 200 archivos y 24 MB.');
  const nombre = `${path.basename(d)}.zip`, archivo = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'bivoo-adjunto-')), nombre); fs.writeFileSync(archivo, comprimir(l.map((f) => ({ nombre: path.relative(path.dirname(d), f), datos: fs.readFileSync(f) })))); return { archivo, nombre };
}
/** Qué hay en la carpeta, y el texto de los documentos que el trabajo nombra. */
function mirar(base, trabajo = '') {
  const lista = [], ver = (d, n) => { if (n > HONDO || lista.length >= 200 || !fs.existsSync(d)) return; for (const x of fs.readdirSync(d, { withFileTypes: true })) { if (lista.length >= 200) return; if (x.isSymbolicLink() || x.name.startsWith('.')) continue; const p = path.join(d, x.name); if (x.isDirectory()) { lista.push(path.relative(base, p) + path.sep); ver(p, n + 1); } else if (x.isFile()) lista.push(path.relative(base, p)); } }; ver(base, 1);
  const pide = trabajo.toLowerCase(), leidos = lista.filter((f) => TIPOS.includes(path.extname(f).toLowerCase()) && [path.basename(f), path.parse(f).name].some((n) => n.length > 2 && pide.includes(n.toLowerCase()))).slice(0, 5).map((f) => { const p = path.join(base, f); return fs.statSync(p).size > 500000 ? { nombre: f, texto: 'Es demasiado grande para leerlo.' } : { nombre: f, texto: fs.readFileSync(p, 'utf8').slice(0, 8000) }; });
  return { lista, leidos };
}
/** Lo que hay en una carpeta, para que la persona se mueva por ella. */
function listar(base, ruta = '') {
  fs.mkdirSync(base, { recursive: true }); const d = ruta ? lugar(base, ruta) : base; if (!fs.existsSync(d) || !fs.statSync(d).isDirectory()) throw new ErrorRegla('Esa carpeta ya no está.'); const l = fs.readdirSync(d, { withFileTypes: true }).filter((x) => !x.isSymbolicLink() && !x.name.startsWith('.')), orden = (a, b) => a.localeCompare(b, 'es', { numeric: true });
  return { ruta: path.relative(base, d).replace(/\\/g, '/'), carpetas: l.filter((x) => x.isDirectory()).map((x) => x.name).sort(orden).slice(0, 300), archivos: l.filter((x) => x.isFile()).map((x) => x.name).sort(orden).slice(0, 300) };
}
/** Un documento de la carpeta que se puede abrir con su programa: nunca un programa. */
function documento(base, ruta) { const d = lugar(base, ruta); if (!fs.existsSync(d) || !fs.lstatSync(d).isFile()) throw new ErrorRegla('Ese documento ya no está.'); if (!BAJABLES.includes(path.extname(d).toLowerCase())) throw new ErrorRegla('Ese tipo de archivo no se abre desde aquí.'); return d; }
/** Los agentes leen solo texto. */
function leerTexto(base, ruta) { const d = documento(base, ruta); if (!TIPOS.includes(path.extname(d).toLowerCase())) throw new ErrorRegla('Solo se leen documentos .txt, .md y .csv.'); if (fs.statSync(d).size > 500000) throw new ErrorRegla('Ese documento es demasiado grande para leerlo.'); return fs.readFileSync(d, 'utf8').slice(0, 6000); }
module.exports = { listar, documento, leerTexto, revisarBase, guardar, mirar, lugar, sitioPara, meter, paraSubir, comprimir, MAX_BAJAR };
