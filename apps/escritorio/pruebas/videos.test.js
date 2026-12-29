'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { Almacen } = require('../servidor/almacen'), { usar } = require('../servidor/herramientas'), v = require('../servidor/videos'), ap = require('../servidor/aprobacion'), preparar = require('../servidor/preparar');
const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 32]), Buffer.from('ftypisom'), Buffer.alloc(3000)]), carpeta = () => fs.mkdtempSync(path.join(os.tmpdir(), 'bivoo-'));
const guion = { escenas: ['chat', 'malo', 'reloj'].map((dibujo) => ({ dibujo, titular: '  Hola   mundo ', apoyo: 'x'.repeat(500) })) };
function montar(asunto = 'Video: ../../¿Pedidos al día?') { const a = new Almacen(null, 'real'); usar(a, 'creador', 'guardar_contenido', { asunto, cuerpo: 'Texto #Pymes', video: guion }); usar(a, 'calidad', 'dictaminar', { pieza: 1 }); return a; }
test('el guion se limpia y necesita al menos 3 escenas', () => {
  const g = v.validarVideo(guion); assert.deepEqual([g.escenas[1].dibujo, g.escenas[0].titular, g.escenas[0].apoyo.length], ['lista', 'Hola mundo', 130]); for (const x of [null, {}, { escenas: guion.escenas.slice(1) }]) assert.throws(() => v.validarVideo(x), /3 escenas/);
});
test('sin aprobar no se crea el archivo; aprobado queda en la carpeta con su texto', () => {
  const a = montar(), d = carpeta(); assert.throws(() => v.guardarVideo(a, d, 1, MP4), /aprueba/);
  const g = structuredClone(guion); g.escenas[0].titular = 'Texto cambiado'; ap.aprobar(a, 1, { video: g }, { entregar() {} }); assert.match(a.uno('SELECT video FROM pieza').video, /Texto cambiado/);
  assert.throws(() => v.guardarVideo(a, d, 1, Buffer.alloc(5000)), /no es válido/); assert.throws(() => ap.videoPublicado(a, 1), /no está lista/); v.guardarVideo(a, d, 1, MP4);
  assert.deepEqual(fs.readdirSync(d).sort(), ['01 pedidos al dia.mp4', '01 pedidos al dia.txt']); assert.equal(v.lista(a, d)[0].listo, true); ap.videoPublicado(a, 1); assert.equal(v.lista(a, d)[0].estado, 'enviada');
  fs.rmSync(path.join(d, '01 pedidos al dia.mp4')); assert.equal(v.lista(a, d)[0].listo, false);
});
test('solo se piden pocos videos a la vez', () => { const a = new Almacen(null, 'real'), m = { encender() {} }; for (let i = 0; i < 2; i++) ap.crearContenido(a, m, { cuantos: 5 }); assert.throws(() => ap.crearContenido(a, m, {}), /ya está creando/); for (const cuantos of [0, 9, 'a']) assert.throws(() => ap.crearContenido(a, m, { cuantos }), /1 a 5/); assert.throws(() => ap.crearContenido(a, m, { formato: '__proto__' }), /Elige/); });
test('una base antigua gana las columnas nuevas sin perder datos', () => { const d = carpeta(); let a = new Almacen(d, 'real'); a.guardar('x', 5); a.db.exec('ALTER TABLE pieza DROP COLUMN video; ALTER TABLE pieza DROP COLUMN archivo'); a.cerrar(); a = new Almacen(d, 'real'); assert.equal(a.leer('x'), 5); a.uno('SELECT video, archivo FROM pieza'); a.cerrar(); });
test('al abrir se borra solo la demo', () => {
  const d = carpeta(), viejo = process.env.BIVOO_DEMO; delete process.env.BIVOO_DEMO; fs.mkdirSync(path.join(d, 'copias')); const deja = ['copias/real-2026-12-28T1.sqlite', 'copias/ajustes-1.json', 'correo.json', 'correo.clave', 'mi-demo.sqlite.txt'], quita = ['demo.sqlite', 'demo.sqlite-wal', 'modo.txt', 'copias/demo-2026-12-28T1.sqlite'];
  for (const f of [...deja, ...quita]) fs.writeFileSync(path.join(d, f), '{}'); preparar(d); if (viejo) process.env.BIVOO_DEMO = viejo;
  for (const f of deja) assert.ok(fs.existsSync(path.join(d, f)), f); for (const f of quita) assert.ok(!fs.existsSync(path.join(d, f)), f); assert.ok(fs.existsSync(path.join(d, 'real.sqlite')));
});

test('la app sabe si el computador puede imitar la voz, y si no puede usa la rápida', async () => {
  const { juzgar, narrar } = require('../servidor/voz'); assert.equal(juzgar({ instalada: true, memoria: 7.3, tarjeta: 4 }).clonar, true); const poco = juzgar({ instalada: true, memoria: 3.8, tarjeta: 0 }); assert.equal(poco.clonar, false); assert.match(poco.falta.join(' y '), /4 GB de memoria.*NVIDIA/); assert.deepEqual([juzgar({ instalada: false, memoria: 16, tarjeta: 8 }).clonar, juzgar({ instalada: false, memoria: 16, tarjeta: 8 }).aguanta], [false, true]);
  await assert.rejects(narrar({ voz: 'latina', textos: ['Sin voz en español'] }, undefined, { equipo: { clonar: false }, voz: '' }), /no tiene una voz en español/);
});
test('las voces de Windows hablan y un texto raro no ejecuta nada', { skip: process.platform !== 'win32' }, async (t) => {
  const { revisarEquipo, rapida } = require('../servidor/voz'), e = await revisarEquipo(path.join(os.tmpdir(), 'no-hay')); assert.equal(e.clonar, false); if (!e.voces.length) return t.skip('este Windows no trae voz en español');
  const [a, b] = await rapida(['¿Alguna vez vendiste algo que ya no tenías?', '"; exit 9; $(Get-Date) \`n ñandú'], e.voces[0].nombre); for (const x of [a, b]) { const w = Buffer.from(x, 'base64'); assert.equal(w.toString('latin1', 0, 4), 'RIFF'); assert.ok(w.length > 20000); } await assert.rejects(rapida(['a'], 'No existe'), /ya no está/);
});
test('la voz recibe el texto como dato, valida y reutiliza lo ya hablado', async () => {
  const { narrar, latina, miVoz } = require('../servidor/voz'), vistos = [], motor = async (t) => { vistos.push(t); return t.map((x) => 'UklG' + x.length); };
  const r = await narrar({ voz: 'latina', textos: ['Hola a todos', 'Hola a todos', 'Chao'] }, motor); assert.equal(r.audios.length, 3); assert.deepEqual(vistos, [['Hola a todos', 'Hola a todos', 'Chao']]); await narrar({ voz: 'latina', textos: ['Hola a todos', 'Hola a todos', 'Chao'] }, motor); assert.equal(vistos.length, 1);
  for (const b of [{ voz: '__proto__', textos: ['a'] }, { voz: 'mujer', textos: ['a'] }, { voz: 'latina', textos: [] }, { voz: 'latina', textos: ['a', ' '] }, { voz: 'latina', textos: Array(20).fill('a') }]) await assert.rejects(narrar(b, motor));
  assert.equal(v.validarVideo(guion).voz, 'latina'); assert.equal(v.validarVideo({ ...guion, voz: 'lola' }).voz, 'latina'); assert.equal(v.validarVideo({ ...guion, voz: 'no' }).voz, 'no');
  const d = carpeta(); await assert.rejects(latina(['Hola'], d), /no está instalada/);
  const wav = (s) => { const b = Buffer.alloc(44 + s * 48000); b.write('RIFF', 0); b.write('WAVEfmt ', 8); b.writeUInt16LE(1, 22); b.writeUInt32LE(24000, 24); b.writeUInt16LE(16, 34); return b; };
  assert.throws(() => miVoz.guardar(wav(10), false, d), /permiso/); assert.throws(() => miVoz.guardar(wav(2), true, d), /corta/); assert.throws(() => miVoz.guardar(wav(50), true, d), /larga/); assert.throws(() => miVoz.guardar(Buffer.from('hola'), true, d), /válida/); assert.equal(miVoz.existe(d), false);
  fs.mkdirSync(path.join(d, 'modelo')); fs.writeFileSync(path.join(d, 'modelo', 'voz-0123456789abcdef.pt'), 'x'); fs.writeFileSync(path.join(d, 'modelo', 't3.safetensors'), 'x'); miVoz.guardar(wav(10), true, d); assert.ok(miVoz.existe(d)); assert.deepEqual(fs.readdirSync(path.join(d, 'modelo')), ['t3.safetensors']);
  await narrar({ voz: 'latina', textos: ['Chao'] }, motor); assert.equal(vistos.length, 2, 'una voz nueva no reutiliza audios de la anterior'); miVoz.borrar(d); assert.equal(miVoz.existe(d), false);
});
test('crear de nuevo cambia solo la música y no toca lo publicado', () => {
  const a = montar(), d = carpeta(); assert.throws(() => ap.rehacerVideo(a, 1, 'tranquila'), /no se puede/); ap.aprobar(a, 1, {}, { entregar() {} }); v.guardarVideo(a, d, 1, MP4); const antes = JSON.parse(a.uno('SELECT video FROM pieza').video);
  ap.rehacerVideo(a, 1, 'tranquila'); const p = a.uno('SELECT video, archivo, estado FROM pieza'), n = JSON.parse(p.video); assert.deepEqual([p.archivo, p.estado, n.musica], [null, 'aprobada', 'tranquila']); assert.deepEqual(n.escenas, antes.escenas); ap.rehacerVideo(a, 1, '__proto__'); assert.equal(JSON.parse(a.uno('SELECT video FROM pieza').video).musica, 'animada');
  v.guardarVideo(a, d, 1, MP4); ap.videoPublicado(a, 1); assert.throws(() => ap.rehacerVideo(a, 1, 'moderna'), /no se puede/);
});
test('ninguna figura se repite en una pieza y otro diseño cambia figuras sin tocar el texto', () => {
  const e = (dibujo) => ({ dibujo, titular: 'Hola', apoyo: 'x', dice: 'y' }), r = v.sinRepetir(v.validarVideo({ escenas: Array.from({ length: 8 }, () => e('reloj')) }), ['arena']); assert.equal(new Set(r.escenas.map((x) => x.dibujo)).size, 8); assert.equal(r.escenas[0].dibujo, 'reloj');
  const antes = v.validarVideo({ escenas: ['chat', 'reloj', 'lista', 'hoja', 'agente', 'pedidos'].map(e) }); let g = antes; for (let i = 0; i < 20; i++) { const n = v.otroDiseno(g, 4, ['arena']); assert.equal(new Set(n.escenas.map((x) => x.dibujo)).size, 6); n.escenas.forEach((x, k) => { assert.notEqual(x.dibujo, g.escenas[k].dibujo); assert.equal(x.titular, 'Hola'); }); assert.notEqual(n.diseno % 5, (g.diseno ?? 4) % 5); g = v.validarVideo(n); }
  assert.deepEqual(v.otroDiseno(v.validarVideo({ formato: 'imagen', escenas: [e('velas')] }), 1).escenas[0].dibujo, 'velas');
});
test('la app conoce las mismas figuras que el servidor', () => {
  const lee = (f) => fs.readFileSync(path.join(__dirname, '..', 'publico', f), 'utf8'), figuras = lee('figuras.js') + lee('video.js'); for (const d of [...v.DIBUJOS, ...v.FESTIVOS]) assert.match(figuras, new RegExp('^  ' + d + '\\(c, t', 'm'), d);
});
test('las maneras de contar rotan y lo pendiente se renueva una sola vez', () => {
  const { RELATOS, relatoPara } = require('../servidor/contenido'), a = new Almacen(null, 'real'), vistos = []; for (let i = 0; i < 9; i++) { const relato = relatoPara(a); vistos.push(relato); usar(a, 'creador', 'guardar_contenido', { asunto: 'Reel: ' + i, cuerpo: 'x', video: { ...guion, relato } }); } assert.equal(new Set(vistos).size, Object.keys(RELATOS).length); assert.equal(relatoPara(a), vistos[0]);
  const d = carpeta(), b = new Almacen(d, 'real'); usar(b, 'creador', 'guardar_contenido', { asunto: 'Reel: viejo', cuerpo: 'x', video: guion }); usar(b, 'calidad', 'dictaminar', { pieza: 1 }); b.cerrar(); for (let i = 0; i < 2; i++) preparar(d).cerrar?.();
  const c = new Almacen(d, 'real'); assert.equal(c.uno('SELECT estado FROM pieza').estado, 'devuelta'); assert.equal(c.uno("SELECT COUNT(*) n FROM tarea WHERE tipo='contenido'").n, 1); c.cerrar();
});
