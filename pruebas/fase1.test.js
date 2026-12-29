'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), http = require('node:http');
const { Almacen } = require('../servidor/almacen');
const { Motor } = require('../servidor/motor');
const { usar, nombres } = require('../servidor/herramientas');
const EQUIPO = require('../servidor/agentes');
const ap = require('../servidor/aprobacion');
const demo = require('../servidor/demo');
const { crearServidor } = require('../servidor/servidor');
const { revisarMensaje } = require('../servidor/reglas');

const correr = (m) => { let i = 0; while (m.a.uno("SELECT 1 x FROM tarea WHERE estado IN ('pendiente','en_curso')")) { m.paso(1000); assert.ok(++i < 5000, 'el motor no termina'); } };
const nuevo = (carpeta = null) => { const a = new Almacen(carpeta), m = new Motor(a); return { a, m }; };
const piloto = () => { const x = nuevo(); x.m.encender(true); correr(x.m); return x; };
const porAprobar = (a, tipo = 'mensaje') => a.todos("SELECT * FROM pieza WHERE estado='por_aprobar' AND tipo=?", tipo);
const aprobar = (a, p, o = {}) => ap.aprobar(a, p.id, {}, { entregar() {}, ...o });

test('el piloto para en 10 empresas y nada sale sin aprobación', () => {
  const { a } = piloto();
  assert.equal(a.uno('SELECT COUNT(*) n FROM empresa').n, 10);
  assert.equal(a.uno("SELECT COUNT(*) n FROM empresa WHERE estado='descartada'").n, 2);
  assert.equal(porAprobar(a).length, 8);
  assert.equal(a.uno('SELECT COUNT(*) n FROM pieza WHERE salida_en IS NOT NULL OR aprobada_en IS NOT NULL').n, 0);
  assert.equal(a.uno("SELECT COUNT(*) n FROM evento WHERE tipo='devuelta'").n, 2);
  assert.equal(a.uno("SELECT COUNT(*) n FROM evento WHERE tipo='fallo'").n, 0);
  for (const p of porAprobar(a)) assert.deepEqual(ap.fallosDe(a, p), []);
  assert.throws(() => a.hacer("INSERT INTO empresa(clave,nombre,creada,actualizada) VALUES('x','x','','')"), /máximo/);
});
test('los agentes no tienen herramientas para enviar y respetan sus permisos', () => {
  const { a } = piloto(), p = porAprobar(a)[0];
  assert.deepEqual(nombres.filter((n) => /envi|public|aprob/.test(n)), []);
  for (const x of EQUIPO) for (const h of nombres) if (!x.herramientas.includes(h)) assert.throws(() => usar(a, x.id, h, {}), /permiso/);
  for (const f of ['cerebro.js', 'claude.js', 'motor-real.js', 'flujo.js', 'motor.js', 'herramientas.js', 'demo.js']) assert.doesNotMatch(fs.readFileSync(path.join(__dirname, '../servidor', f), 'utf8'), /require\(['"]\.\/aprobacion/);
  assert.throws(() => a.hacer("UPDATE pieza SET estado='enviada' WHERE id=?", p.id), /aprobación/);
  assert.throws(() => a.hacer("UPDATE pieza SET salida_en='x' WHERE id=?", p.id), /aprobación/);
});
test('aprobar dos veces no envía dos veces y se respeta el límite diario', () => {
  const { a } = piloto(); let n = 0;
  a.guardarAjustes({ ...a.ajustes, limites: { ...a.ajustes.limites, contactosPorDia: 2 } });
  const [x, y, z] = porAprobar(a), o = { entregar: () => n++ };
  aprobar(a, x, o); assert.throws(() => aprobar(a, x, o), /ya no espera/);
  aprobar(a, y, o); assert.throws(() => aprobar(a, z, o), /límite/);
  assert.equal(n, 2); assert.equal(porAprobar(a).length, 6);
});
test('si la salida falla, la aprobación se deshace entera', () => {
  const { a } = piloto(), p = porAprobar(a)[0];
  assert.throws(() => aprobar(a, p, { entregar() { throw new Error('corte'); } }), /corte/);
  assert.equal(a.uno('SELECT estado FROM pieza WHERE id=?', p.id).estado, 'por_aprobar');
});
test('una edición sin identidad o sin salida se bloquea; una cifra pide confirmar', () => {
  const { a } = piloto(), p = porAprobar(a)[0], o = { entregar() {} };
  assert.throws(() => ap.aprobar(a, p.id, { cuerpo: 'Compre ya' }, { ...o, confirmo: true }), /quién escribe/);
  assert.equal(a.uno('SELECT cuerpo FROM pieza WHERE id=?', p.id).cuerpo, p.cuerpo);
  const con = { cuerpo: p.cuerpo + ' 20% de descuento.' };
  assert.throws(() => ap.aprobar(a, p.id, con, o), (e) => e.confirmable);
  ap.aprobar(a, p.id, con, { ...o, confirmo: true });
});
test('la exclusión es permanente y cancela lo pendiente', () => {
  const { a } = piloto(), p = porAprobar(a)[0];
  a.tx(() => a.excluir(p.empresa_id, 'prueba'));
  assert.throws(() => aprobar(a, p), /ya no espera/);
  assert.throws(() => a.hacer('DELETE FROM exclusion'), /permanente/);
  assert.throws(() => a.hacer("UPDATE exclusion SET clave='z'"), /permanente/);
  assert.throws(() => usar(a, 'redactora', 'guardar_borrador', { empresa: p.empresa_id, numero: 1, cuerpo: 'x' }), /ya no se le escribe/);
});
test('pedir cambios devuelve el texto y vuelve a revisión', () => {
  const { a, m } = piloto(), p = porAprobar(a)[0];
  assert.throws(() => ap.pedirCambios(a, p.id, ' '), /qué quieres/);
  ap.pedirCambios(a, p.id, 'Más corto'); correr(m);
  const q = a.uno('SELECT * FROM pieza WHERE id=?', p.id);
  assert.equal(q.estado, 'por_aprobar'); assert.notEqual(q.cuerpo, p.cuerpo); assert.deepEqual(ap.fallosDe(a, q), []);
});
test('recorrido completo: todas las empresas terminan y nadie recibe más de 3 mensajes', () => {
  const { a, m } = piloto();
  for (let d = 0; d < 20; d++) { for (const t of ['mensaje', 'demo', 'contenido', 'propuesta']) for (const p of porAprobar(a, t)) aprobar(a, p); correr(m); for (const t of ['mensaje', 'propuesta']) for (const p of porAprobar(a, t)) aprobar(a, p); demo.avanzarDia(a); correr(m); }
  const r = Object.fromEntries(a.todos('SELECT estado, COUNT(*) n FROM empresa GROUP BY estado').map((x) => [x.estado, x.n]));
  assert.deepEqual(r, { descartada: 2, excluida: 1, ganada: 3, perdida: 4 });
  assert.equal(a.uno("SELECT MAX(n) n FROM (SELECT COUNT(*) n FROM pieza WHERE tipo='mensaje' AND estado='enviada' GROUP BY empresa_id)").n, 3);
  assert.equal(a.uno("SELECT COUNT(*) n FROM evento WHERE tipo='fallo'").n, 0);
});
test('tras un corte sigue donde quedó, sin repetir', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bivoo-'));
  let { a, m } = nuevo(dir); m.encender(true);
  for (let c = 0; c < 12; c++) { for (let i = 0; i < 9; i++) m.paso(1000); a.cerrar(); ({ a, m } = nuevo(dir)); assert.equal(a.leer('encendido'), true); } // cierre brusco: sin parar()
  correr(m);
  assert.equal(a.uno('SELECT COUNT(*) n FROM empresa').n, 10); assert.equal(porAprobar(a).length, 8);
  const copia = a.copiaDeSeguridad(); assert.ok(fs.statSync(copia).size > 10000);
  assert.match(a.csv(), /Clínica Dental Sonrisa Coral/); a.cerrar(); fs.rmSync(dir, { recursive: true });
});
test('una tarea que falla se reintenta 3 veces y no frena al equipo', () => {
  const a = new Almacen(null), m = new Motor(a, { pensar(al, t) { if (t.tipo === 'contenido') throw new Error('fallo'); return demo.pensar(al, t); } });
  m.encender(true); correr(m);
  assert.equal(a.uno("SELECT COUNT(*) n FROM tarea WHERE estado='fallida'").n, 1); assert.equal(porAprobar(a).length, 8);
});
test('el CSV no ejecuta fórmulas', () => {
  const { a } = piloto(); a.hacer("UPDATE empresa SET nombre='=1+1' WHERE id=1"); assert.match(a.csv(), /"'=1\+1"/);
});
test('Control de calidad reconoce enlaces ajenos y datos vacíos', () => {
  const { a } = piloto(), empresa = a.empresa(1), base = 'Hola. Soy de Bi-voo. Si no quiere que le escribamos, responda "baja". ';
  const f = (x) => revisarMensaje({ canal: 'whatsapp', cuerpo: base + x }, { empresa, ajustes: a.ajustes }).length;
  assert.deepEqual([f(''), f('https://bi-voo.com/automatizacion'), f('https://bi-voo.com.malo.com'), f('sin confirmar')], [0, 0, 1, 1]);
  const g = (cuerpo) => revisarMensaje({ canal: 'whatsapp', cuerpo }, { empresa, ajustes: a.ajustes }).length;
  assert.deepEqual([g('Bi-voo. Si no quiere que le escribamos, avise.'), g('Bi-voo. No dude en contactarnos.')], [0, 1]);
});
test('el servidor rechaza accesos sin llave, de otro origen o de otro nombre', async () => {
  const s = crearServidor({ almacenes: { demo: new Almacen(null) }, token: 'llave-de-prueba' }), url = new URL(await s.escuchar());
  const pedir = (ruta, h = {}, method = 'GET', cuerpo) => new Promise((ok) => { const r = http.request({ host: '127.0.0.1', port: url.port, path: ruta, method, headers: h }, (x) => { x.resume(); ok(x.statusCode); }); r.end(cuerpo); });
  const Cookie = 'llave=llave-de-prueba', j = { 'Content-Type': 'application/json' };
  assert.deepEqual(await Promise.all([pedir('/api/estado'), pedir('/api/estado', { Cookie }), pedir('/api/estado', { Cookie, Host: 'malo.com' }), pedir('/api/encender', { Cookie, Origin: 'https://malo.com', ...j }, 'POST', '{}'), pedir('/..%5cservidor%5cservidor.js', { Cookie }), pedir('/..%2fpackage.json', { Cookie }), pedir('/api/encender', { Cookie }, 'POST', '{}'), pedir('/api/encender', { Cookie, ...j }, 'POST', '{mal')]), [401, 200, 403, 403, 404, 404, 415, 400]);
  await s.cerrar();
});
