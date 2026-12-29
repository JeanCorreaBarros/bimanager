'use strict';
// La carpeta de los agentes. Pueden crear carpetas y documentos nuevos y leer los que hay. Nunca borran ni reemplazan nada.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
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
/** Qué hay en la carpeta, y el texto de los documentos que el trabajo nombra. */
function mirar(base, trabajo = '') {
  const lista = [], ver = (d, n) => { if (n > HONDO || lista.length >= 200 || !fs.existsSync(d)) return; for (const x of fs.readdirSync(d, { withFileTypes: true })) { if (lista.length >= 200) return; if (x.isSymbolicLink() || x.name.startsWith('.')) continue; const p = path.join(d, x.name); if (x.isDirectory()) { lista.push(path.relative(base, p) + path.sep); ver(p, n + 1); } else if (x.isFile()) lista.push(path.relative(base, p)); } }; ver(base, 1);
  const pide = trabajo.toLowerCase(), leidos = lista.filter((f) => TIPOS.includes(path.extname(f).toLowerCase()) && [path.basename(f), path.parse(f).name].some((n) => n.length > 2 && pide.includes(n.toLowerCase()))).slice(0, 5).map((f) => { const p = path.join(base, f); return fs.statSync(p).size > 500000 ? { nombre: f, texto: 'Es demasiado grande para leerlo.' } : { nombre: f, texto: fs.readFileSync(p, 'utf8').slice(0, 8000) }; });
  return { lista, leidos };
}
module.exports = { revisarBase, guardar, mirar, lugar };
