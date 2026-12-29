'use strict';
// Voz de los videos: Chatterbox latino (Resemble AI, MIT) imita la grabación de la persona. Todo ocurre en este computador.
const { spawn } = require('node:child_process'), path = require('node:path'), fs = require('node:fs'), os = require('node:os');
const { ErrorRegla } = require('./reglas');
const VOCES = { latina: 'latina' }, MAX_GRABACION = 4e6;
const CARPETA = path.join(process.env.BIVOO_VOZ || path.join(os.homedir(), 'Bi-vooManager-datos', 'voz'), 'chatterbox');
const cache = new Map(); let turno = Promise.resolve();

/** La grabación que se imita: solo de alguien que dio su permiso. */
const miVoz = {
  ruta: (c = CARPETA) => path.join(c, 'mi-voz.wav'), existe: (c) => fs.existsSync(miVoz.ruta(c)),
  guardar(b, permiso, c = CARPETA) {
    if (permiso !== true) throw new ErrorRegla('Confirma que es tu voz o que tienes permiso de esa persona.', 400);
    if (b.length < 44 || b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 16) !== 'WAVEfmt ' || b.readUInt16LE(22) !== 1 || b.readUInt32LE(24) !== 24000 || b.readUInt16LE(34) !== 16) throw new ErrorRegla('La grabación no es válida.', 400);
    const s = (b.length - 44) / 48000; if (s < 6) throw new ErrorRegla('La grabación es muy corta. Habla al menos 6 segundos.', 400); if (s > 40) throw new ErrorRegla('La grabación es muy larga. Con 15 segundos basta.', 400);
    const f = miVoz.ruta(c); fs.mkdirSync(c, { recursive: true }); fs.writeFileSync(`${f}.parte`, b); fs.renameSync(`${f}.parte`, f); miVoz.olvidar(c);
  },
  borrar(c = CARPETA) { fs.rmSync(miVoz.ruta(c), { force: true }); miVoz.olvidar(c); },
  /** Quita lo calculado con la grabación anterior. */
  olvidar(c) { cache.clear(); const m = path.join(c, 'modelo'); if (fs.existsSync(m)) for (const f of fs.readdirSync(m)) if (/^voz-[0-9a-f]{16}\.pt$/.test(f)) fs.rmSync(path.join(m, f), { force: true }); },
};
/** Un trabajo a la vez, para no llenar la memoria. Los textos entran como datos, nunca como parte del comando. */
function latina(textos, carpeta = CARPETA, referencia = miVoz.ruta(carpeta)) {
  const trabajo = turno.then(async () => {
    const exe = path.join(carpeta, 'entorno', 'Scripts', 'python.exe'), modelo = path.join(carpeta, 'modelo');
    if (!fs.existsSync(exe) || !fs.existsSync(path.join(modelo, 't3.safetensors'))) throw new ErrorRegla('La voz no está instalada en este computador. Elige «Sin voz».');
    if (!fs.existsSync(referencia)) throw new ErrorRegla('Primero graba tu voz en Contenido.');
    const salida = fs.mkdtempSync(path.join(os.tmpdir(), 'bivoo-voz-'));
    try {
      await new Promise((ok, mal) => {
        const p = spawn(exe, ['-I', '-X', 'utf8', path.join(__dirname, 'chatterbox.py')], { windowsHide: true, stdio: ['pipe', 'ignore', 'pipe'] }), reloj = setTimeout(() => p.kill(), 600000); let e = '';
        p.stderr.setEncoding('utf8'); p.stderr.on('data', (d) => (e = (e + d).slice(-4000)));
        p.on('error', () => { clearTimeout(reloj); mal(new ErrorRegla('No se pudo abrir la voz.')); });
        p.on('close', (c) => { clearTimeout(reloj); if (c === 0) return ok(); console.error(e); mal(new ErrorRegla(/out of memory|MemoryError|paging file|archivo de paginaci/i.test(e) ? 'No alcanzó la memoria para la voz. Cierra Chrome, Docker y otros programas, e inténtalo de nuevo.' : 'La voz no respondió bien. Inténtalo de nuevo.')); });
        p.stdin.on('error', () => {}); p.stdin.end(JSON.stringify({ modelo, referencia, salida, textos }));
      });
      return textos.map((_, i) => fs.readFileSync(path.join(salida, `${i}.wav`)).toString('base64'));
    } finally { fs.rmSync(salida, { recursive: true, force: true }); }
  });
  turno = trabajo.catch(() => {}); return trabajo;
}
/** Devuelve un audio WAV en base64 por cada texto. */
async function narrar(b, motor = latina) {
  if (!Object.hasOwn(VOCES, String(b.voz))) throw new ErrorRegla('Esa voz no existe.', 400);
  if (!Array.isArray(b.textos) || !b.textos.length || b.textos.length > 9) throw new ErrorRegla('Faltan los textos de la voz.', 400);
  const textos = b.textos.map((t) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, 260)); if (textos.some((t) => !t)) throw new ErrorRegla('Hay una escena sin texto para la voz.', 400);
  // Cada frase continúa a la anterior, así que se guarda el guion entero y no frase por frase.
  const clave = JSON.stringify(textos); if (!cache.has(clave)) { const l = await motor(textos); if (cache.size > 20) cache.clear(); cache.set(clave, l); }
  return { audios: cache.get(clave) };
}
module.exports = { VOCES, MAX_GRABACION, narrar, latina, miVoz };
