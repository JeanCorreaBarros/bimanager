'use strict';
// Instala la voz que imita la de la persona. Solo empieza con su clic, baja de los sitios oficiales y comprueba la huella de cada archivo.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), { spawn } = require('node:child_process'), { Readable } = require('node:stream');
const { ErrorRegla } = require('./reglas');
const GB = 1024 ** 3, ESPACIO = 16 * GB, UV = { url: 'https://github.com/astral-sh/uv/releases/download/0.14.0/uv-x86_64-pc-windows-msvc.zip', archivo: 'uv.zip', peso: 15809813, huella: '4599e5fcab7f4eb1c1524c2ead0a95f825971b5d32015cdc22477193b4b7e27f' };
const COMUN = 'https://huggingface.co/ResembleAI/chatterbox/resolve/5bb1f6ee58e50c3b8d408bc82a6d3740c2db6e18/', LATINA = 'https://huggingface.co/ResembleAI/Chatterbox-Multilingual-es-mx-latam/resolve/27e595bf2fe7be0533ca299d9afafcde08b7cca7/';
/** t3 va al final: mientras falte, la app sabe que la voz no está lista. */
const MODELO = [
  { url: `${COMUN}grapheme_mtl_merged_expanded_v1.json`, archivo: 'grapheme_mtl_merged_expanded_v1.json', peso: 69989, huella: '69632f47220a788a52ce2661d096453c5655e9bf25289d89a8d832c46ee07dbf' },
  { url: `${COMUN}ve.safetensors`, archivo: 've.safetensors', peso: 5695784, huella: 'f0921cab452fa278bc25cd23ffd59d36f816d7dc5181dd1bef9751a7fb61f63c' },
  { url: `${COMUN}s3gen_v3.safetensors`, archivo: 's3gen.safetensors', peso: 1056381804, huella: '4a46190f3dccc2230fbb3488a930bccc925862ee68f2662433dfcfe93ce6c2cb' },
  { url: `${LATINA}t3_es_mx_latam.safetensors`, archivo: 't3.safetensors', peso: 2143990280, huella: 'c66c4517f11c2b35a56e28615c0689deb864cbc411e329552223bbd0a6a063f8' },
];
const huellaDe = async (f) => { const h = crypto.createHash('sha256'); for await (const x of fs.createReadStream(f, { highWaterMark: 4e6 })) h.update(x); return h.digest('hex'); };
/** Baja un archivo y sigue donde quedó si se cortó. Con otra huella no se usa. */
async function bajar({ url, archivo, peso, huella }, dir, { senal, avance = () => {}, red = fetch }) {
  const fin = path.join(dir, archivo), parte = `${fin}.parte`; if (fs.existsSync(fin) && fs.statSync(fin).size === peso) return avance(peso); fs.mkdirSync(dir, { recursive: true });
  let hay = fs.existsSync(parte) ? fs.statSync(parte).size : 0; if (hay > peso) { fs.rmSync(parte); hay = 0; }
  if (hay < peso) {
    const r = await red(url, { headers: hay ? { Range: `bytes=${hay}-` } : {}, signal: senal }); if (!r.ok) throw new Error(`${archivo}: ${r.status}`); if (hay && r.status !== 206) hay = 0;
    const s = fs.createWriteStream(parte, { flags: hay ? 'a' : 'w' }); let mal = null; s.on('error', (e) => { mal = e; });
    try { for await (const x of Readable.fromWeb(r.body)) { if (mal) throw mal; hay += x.length; if (hay > peso) throw new Error(`${archivo}: más grande de lo esperado`); if (!s.write(x)) await new Promise((ok) => { s.once('drain', ok); s.once('error', ok); }); avance(hay); } } finally { await new Promise((ok) => { s.end(ok); s.once('error', ok); }); }
  }
  if (fs.statSync(parte).size !== peso) throw new Error(`${archivo}: quedó incompleto`); if ((await huellaDe(parte)) !== huella) { fs.rmSync(parte); throw new Error(`${archivo}: la huella no coincide`); } fs.renameSync(parte, fin);
}
const correr = (exe, partes, { senal, env }) => new Promise((ok, mal) => { const p = spawn(exe, partes, { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'], env, signal: senal }); let e = ''; p.stderr.setEncoding('utf8').on('data', (d) => { e = (e + d).slice(-3000); }); p.on('error', mal); p.on('close', (c) => (c === 0 ? ok() : mal(new Error(e || `salió ${c}`)))); });

class InstalarVoz {
  constructor({ carpeta, avisar = () => {}, alTerminar = async () => {}, red = fetch, ejecutar = correr, uv = UV, modelo = MODELO, espacio = ESPACIO }) { Object.assign(this, { carpeta, avisar, alTerminar, red, ejecutar, uv, modelo, espacio, ahora: null, error: '' }); }
  estado() { return this.ahora ? { paso: this.ahora.paso, avance: Math.round(this.ahora.avance * 100) } : this.error ? { error: this.error } : null; }
  libre() { let d = this.carpeta; while (!fs.existsSync(d) && path.dirname(d) !== d) d = path.dirname(d); const s = fs.statfsSync(d); return s.bavail * s.bsize; }
  poner(paso, avance) { const n = Math.round(avance * 100); if (!this.ahora || (this.ahora.paso === paso && Math.round(this.ahora.avance * 100) === n)) return; this.ahora.paso = paso; this.ahora.avance = avance; this.avisar(); }
  empezar() {
    if (this.ahora) throw new ErrorRegla('Ya se está instalando.'); const hay = this.libre(); if (hay < this.espacio) throw new ErrorRegla(`Hacen falta ${Math.round(this.espacio / GB)} GB libres en el disco y hay ${Math.floor(hay / GB)}.`);
    this.error = ''; this.ahora = { paso: 'Preparando', avance: 0, parar: new AbortController() }; this.avisar(); this.fin = this.correr().then(() => { this.ahora = null; return this.alTerminar(); }, (e) => { const paro = this.ahora?.parar.signal.aborted; this.ahora = null; if (!paro) { console.error('Instalar voz:', e.message); this.error = /ENOSPC|no space/i.test(e.message) ? 'El disco se llenó. Libera espacio y pulsa Continuar.' : /huella|esperado/.test(e.message) ? 'Un archivo llegó dañado y se borró. Pulsa Continuar.' : 'Se cortó la instalación. Revisa el internet y pulsa Continuar: sigue donde quedó.'; } }).finally(() => this.avisar());
  }
  cancelar() { this.ahora?.parar.abort(); }
  async correr() {
    const c = this.carpeta, senal = this.ahora.parar.signal, dirUv = path.join(c, 'uv'), exe = path.join(dirUv, 'uv.exe'), py = path.join(c, 'entorno', 'Scripts', 'python.exe'), listo = path.join(c, 'entorno', 'listo.txt'), lista = path.join(__dirname, 'voz-requisitos.txt'), sello = crypto.createHash('sha256').update(fs.readFileSync(lista)).digest('hex');
    const env = { ...process.env, UV_CACHE_DIR: path.join(dirUv, 'cache'), UV_PYTHON_INSTALL_DIR: path.join(c, 'python'), UV_NO_CONFIG: '1', UV_NO_PROGRESS: '1', UV_HTTP_TIMEOUT: '120' }, op = { senal, env };
    if (!fs.existsSync(listo) || fs.readFileSync(listo, 'utf8') !== sello) {
      if (!fs.existsSync(exe)) { this.poner('Descargando el instalador', 0); await bajar(this.uv, dirUv, { senal, red: this.red }); await this.ejecutar(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe'), ['-xf', path.join(dirUv, this.uv.archivo), '-C', dirUv], op); }
      this.poner('Preparando Python', 0.02); await this.ejecutar(exe, ['python', 'install', '3.11', '--no-bin'], op); if (!fs.existsSync(py)) await this.ejecutar(exe, ['venv', '--python', '3.11', '--managed-python', '--clear', path.join(c, 'entorno')], op);
      // Este paso no dice cuánto lleva: se calcula por el espacio que ocupa.
      const antes = this.libre(), t = 'Descargando los programas de voz', reloj = setInterval(() => this.poner(t, 0.04 + 0.41 * Math.min(0.97, Math.max(0, antes - this.libre()) / (9 * GB))), 2000); this.poner(t, 0.04);
      try { await this.ejecutar(exe, ['pip', 'install', '--python', py, '--no-deps', '--index-strategy', 'unsafe-best-match', '--extra-index-url', 'https://download.pytorch.org/whl/cu124', '-r', lista], op); } finally { clearInterval(reloj); }
      fs.writeFileSync(listo, sello); fs.rmSync(env.UV_CACHE_DIR, { recursive: true, force: true });
    }
    const total = this.modelo.reduce((n, x) => n + x.peso, 0); let van = 0; for (const x of this.modelo) { await bajar(x, path.join(c, 'modelo'), { senal, red: this.red, avance: (n) => this.poner('Descargando la voz', 0.45 + 0.54 * ((van + n) / total)) }); van += x.peso; }
  }
}
module.exports = { InstalarVoz, bajar };
