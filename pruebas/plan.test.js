'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { Almacen, sumarDias } = require('../servidor/almacen'), { planificar, estadoPlan } = require('../servidor/plan'), { validarAjustes } = require('../servidor/reglas'), iniciales = require('../servidor/ajustes-iniciales');
const LUNES = '2026-12-28';
const nuevo = (m = {}) => { const a = new Almacen(null, 'real'); a.guardar('dia', LUNES); a.guardarAjustes({ ...a.ajustes, metas: { ...a.ajustes.metas, ...m } }); const pedidos = []; return { a, pedidos, motor: { repartir: (n) => pedidos.push(n) }, dia(h) { while (planificar(a, this.motor, h)); } }; };
const n = (a, sql) => a.uno(sql).n;
const VIDEOS = "SELECT COUNT(*) n FROM tarea WHERE tipo='contenido'";
let serie = 0;
const mensaje = (a) => { a.guardar('tope', 999); const k = ++serie, ya = new Date().toISOString(); const e = Number(a.hacer('INSERT INTO empresa(clave,nombre,creada,actualizada) VALUES(?,?,?,?)', 'e' + k, 'E' + k, ya, ya).lastInsertRowid), p = Number(a.hacer("INSERT INTO pieza(tipo,empresa_id,cuerpo,creada) VALUES('mensaje',?,'x',?)", e, ya).lastInsertRowid); a.hacer("UPDATE pieza SET estado='por_aprobar' WHERE id=?", p); return p; };

test('cada paso sale a su hora y una sola vez', () => {
  const x = nuevo(), { a } = x; x.dia('07:59'); assert.equal(n(a, 'SELECT COUNT(*) n FROM chat'), 0);
  x.dia('08:00'); assert.deepEqual(x.pedidos, [5]); assert.equal(n(a, VIDEOS), 5); assert.equal(a.tope, 5);
  x.dia('10:00'); x.dia('10:00'); assert.deepEqual(x.pedidos, [5]); assert.equal(n(a, VIDEOS), 5);
  x.dia('17:00'); assert.ok(!a.leer('plan').hechos.includes('cierre'), 'no cierra con trabajo en marcha');
  a.hacer("UPDATE tarea SET estado='hecha'"); x.dia('17:00'); x.dia('18:00'); assert.equal(n(a, "SELECT COUNT(*) n FROM chat WHERE texto LIKE 'Cierre del día%'"), 1);
});
test('una semana: empresas de lunes a viernes, salvo que se pida; contenido todos los días', () => {
  for (const [finDeSemana, dias] of [[false, 5], [true, 7]]) { const x = nuevo({ finDeSemana }); for (let i = 0; i < 7; i++) { x.a.guardar('dia', sumarDias(LUNES, i)); x.dia('20:00'); x.a.hacer("UPDATE tarea SET estado='hecha'"); x.dia('20:00'); } assert.equal(x.pedidos.length, dias); assert.equal(n(x.a, VIDEOS), 35); }
});
test('no acumula más de tres días de mensajes sin revisar', () => {
  const x = nuevo({ empresasPorDia: 2 }); for (let i = 0; i < 5; i++) mensaje(x.a); x.dia('09:00'); assert.deepEqual(x.pedidos, [1]);
  mensaje(x.a); x.a.guardar('dia', sumarDias(LUNES, 1)); x.dia('09:00'); assert.deepEqual(x.pedidos, [1]); assert.match(x.a.todos('SELECT texto FROM chat').map((c) => c.texto).join(), /Hoy no busco más/);
});
test('metas en cero no encargan nada', () => { const x = nuevo({ empresasPorDia: 0, contenidosPorDia: 0, extrasPorDia: 0 }); x.dia('12:00'); assert.deepEqual(x.pedidos, []); assert.equal(n(x.a, VIDEOS), 0); });
test('el avance cuenta solo lo enviado de verdad', () => {
  const { a } = nuevo({ finDeSemana: false }), p = mensaje(a), envios = () => estadoPlan(a).metas[1].llevas; a.hacer("UPDATE pieza SET estado='aprobada', aprobada_en='x', dia_salida=? WHERE id=?", LUNES, p); assert.equal(envios(), 0);
  a.hacer("UPDATE pieza SET estado='enviada', salida_en='x' WHERE id=?", p); assert.equal(envios(), 1); assert.equal(estadoPlan(a).semana[5].empresas, 0);
});
test('ajustes guardados antes de las metas siguen intactos', () => {
  const { metas, ...viejos } = structuredClone(iniciales); viejos.limites.contactosPorDia = 3; viejos.empresa.firma = 'Alguien'; const r = validarAjustes(viejos); assert.equal(r.metas.mensajesPorDia, 3); const { metas: _, ...resto } = r; assert.deepEqual(resto, viejos);
  assert.throws(() => validarAjustes({ ...viejos, metas: { ...metas, empresasPorDia: 99 } }), /entre 0 y 15/);
});
test('la interfaz no tiene errores de escritura', async () => {
  const fs = require('node:fs'), path = require('node:path'), { execFileSync } = require('node:child_process'), dir = path.join(__dirname, '..', 'publico');
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.js'))) execFileSync(process.execPath, ['--input-type=module', '--check'], { input: fs.readFileSync(path.join(dir, f)), stdio: ['pipe', 'ignore', 'pipe'] });
});
test('colegios: 3 de cada 10 si se ofrece la plataforma escolar, ninguno si se quita', () => {
  const { MotorReal } = require('../servidor/motor-real'), grupos = (a) => { new MotorReal(a, { cerebro: {}, alCambiar() {} }).repartir(10); return Object.fromEntries(JSON.parse(a.uno("SELECT datos FROM tarea WHERE tipo='repartir' ORDER BY id DESC").datos).grupos); };
  const { a } = nuevo(); assert.equal(grupos(a).colegios, 3); a.guardarAjustes({ ...a.ajustes, servicios: a.ajustes.servicios.filter((s) => !/escolar/i.test(s.nombre)) }); const g = grupos(a); assert.equal(g.colegios, undefined); assert.equal(Object.values(g).reduce((x, y) => x + y), 10);
});
test('la plataforma escolar se suma una vez a los ajustes guardados y no pisa nada', async () => {
  const fs = require('node:fs'), path = require('node:path'), dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'bivoo-')), preparar = require('../servidor/preparar');
  let a = new Almacen(dir, 'real'); const antes = a.guardarAjustes({ ...a.ajustes, empresa: { ...a.ajustes.empresa, firma: 'Alguien' }, servicios: [{ nombre: 'Uno', precio: '5' }] }); a.cerrar();
  const abrir = async () => { const s = preparar(dir); const j = JSON.parse(fs.readFileSync(path.join(dir, 'ajustes.json'), 'utf8')); await s.cerrar(); return j; };
  const r = await abrir(); assert.deepEqual(r.servicios.map((s) => s.nombre), ['Uno', 'Plataforma escolar']); assert.deepEqual({ ...r, servicios: 0 }, { ...antes, servicios: 0 });
  a = new Almacen(dir, 'real'); a.guardarAjustes({ ...a.ajustes, servicios: antes.servicios }); a.cerrar(); assert.equal((await abrir()).servicios.length, 1); fs.rmSync(dir, { recursive: true, force: true });
});
test('plataforma escolar: datos de la web propia, sin cifras ni casos por confirmar', () => {
  const { PLATAFORMA, esColegio } = require('../servidor/escolar'), { vetado } = require('../servidor/cerebro'), { revisarMensaje } = require('../servidor/reglas'), { a } = nuevo(), t = JSON.stringify(PLATAFORMA);
  assert.doesNotMatch(t, /150|50k|testimonio|San José|líder/i); assert.ok(esColegio({ nombre: 'Colegio X', sector: '' })); assert.equal(esColegio({ nombre: 'Tornillos SAS', sector: 'Metalmecánica' }), false);
  assert.equal(vetado(a, { nombre: 'Colegio San José', web: 'x.edu.co' }), null, 'los colegios de ejemplo no son clientes');
  const m = (u) => revisarMensaje({ canal: 'whatsapp', cuerpo: `Bi-voo. ${u} Si prefiere que no le escribamos más, responda "baja".` }, { empresa: {}, ajustes: a.ajustes }); assert.deepEqual(m('https://learning.bi-voo.com/planes'), []); assert.equal(m('https://learning.bi-voo.com.malo.co').length, 1);
});
test('cada día busca clientes; domingos y festivos no se envía', () => {
  const x = nuevo(), { a } = x; let hay = 0; const previsto = estadoPlan(a).semana.map((d) => d.busca);
  for (let i = 0; i < 7; i++) { a.guardar('dia', sumarDias(LUNES, i)); assert.equal(estadoPlan(a).pasos.find((p) => p.clave === 'empresas').detalle, previsto[i], 'lo previsto se cumple'); x.dia('08:00'); a.guardar('tope', 999); for (let k = 0; k < 5; k++) { const ya = new Date().toISOString(); a.hacer('INSERT INTO empresa(clave,nombre,creada,actualizada) VALUES(?,?,?,?)', 'n' + ++hay, 'N', ya, ya); } }
  assert.equal(x.pedidos.length, 7); a.guardar('dia', LUNES); assert.deepEqual(estadoPlan(a).semana.map((d) => d.mensajes), [5, 5, 5, 5, 0, 5, 0]);
});
test('el plan sigue a cada cliente: sin enviar, seguimiento, respuesta, reunión y propuesta', () => {
  const { vencer } = require('../servidor/flujo'), ap = require('../servidor/aprobacion'), { a } = nuevo(), p = mensaje(a), e = a.uno('SELECT id FROM empresa').id, ve = () => estadoPlan(a).clientes.map((x) => x.texto), pasa = (k) => { a.guardar('dia', sumarDias(a.dia, k)); vencer(a); };
  assert.deepEqual(ve(), ['El primer mensaje espera tu revisión']); a.hacer("UPDATE pieza SET estado='aprobada', aprobada_en='x' WHERE id=?", p); assert.match(ve()[0], /no se ha enviado/);
  ap.marcarEnviada(a, p); assert.deepEqual(ve(), []); assert.equal(estadoPlan(a).esperanRespuesta, 1); const d = estadoPlan(a).semana[3]; assert.deepEqual([d.seguimientos, d.citas[0].tipo], [1, 'seguimiento']); pasa(3); assert.deepEqual(ve(), ['El equipo escribe su seguimiento']);
  ap.recibirCorreo(a, e, { texto: 'Hola', asunto: 'Re', baja: false, automatica: false }); assert.match(ve()[0], /^Respondió/); assert.equal(estadoPlan(a).esperanRespuesta, 0); ap.anotarRespuesta(a, e, { que: 'reunion', dia: sumarDias(a.dia, 1), hora: '10:00' }); assert.deepEqual(ve(), []); pasa(1); assert.match(ve()[0], /reunión hoy/); pasa(1); assert.match(ve()[0], /Ya pasó la reunión/);
  a.mover(e, 'propuesta'); const q = Number(a.hacer("INSERT INTO pieza(tipo,empresa_id,cuerpo,creada) VALUES('propuesta',?,'x','x')", e).lastInsertRowid); a.hacer("UPDATE pieza SET estado='enviada', aprobada_en='x', salida_en='x', dia_salida=? WHERE id=?", a.dia, q); assert.deepEqual(ve(), []); pasa(3); assert.match(ve()[0], /propuesta desde hace 3 días/); a.excluir(e, 'baja'); assert.deepEqual(ve(), []);
});
test('si la meta sube con el día repartido se completa una sola vez, sin repetir ni entrar en bucle', () => {
  const x = nuevo(), { a } = x, ya = new Date().toISOString(); a.hacer("INSERT INTO pieza(tipo,asunto,cuerpo,video,creada) VALUES('contenido','Video: x','x','{\"escenas\":[]}',?)", ya); a.guardar('plan', { dia: LUNES, hechos: ['abrir', 'empresas', 'contenido', 'cierre'] });
  x.dia('21:50'); assert.equal(n(a, VIDEOS), 4); assert.equal(n(a, VIDEOS + " AND json_extract(datos,'$.formato')='reel'"), 2); assert.ok(a.todos("SELECT datos FROM tarea").every((t) => JSON.parse(t.datos).hora === '')); assert.deepEqual(x.pedidos, []);
  a.hacer("UPDATE tarea SET estado='fallida'"); x.dia('22:00'); assert.equal(n(a, VIDEOS), 4); a.guardarAjustes({ ...a.ajustes, metas: { ...a.ajustes.metas, contenidosPorDia: 4 } }); x.dia('22:01'); x.dia('22:02'); assert.equal(n(a, VIDEOS), 5); a.guardarAjustes({ ...a.ajustes, metas: { ...a.ajustes.metas, contenidosPorDia: 1 } }); x.dia('22:03'); assert.equal(n(a, VIDEOS), 5);
});
test('lo terminado no aparece como trabajando', () => {
  const { a } = nuevo(), ya = new Date().toISOString(), e = a.uno("SELECT id FROM empresa") || { id: (mensaje(a), a.uno('SELECT id FROM empresa').id) }; for (const emp of [null, e.id]) a.hacer("INSERT INTO tarea(tipo,agente,empresa_id,titulo,estado,duracion,creada) VALUES('revisar','calidad',?,'x','hecha',1,?)", emp, ya);
  a.guardar('plan', { dia: LUNES, hechos: ['abrir', 'empresas', 'contenido', 'cierre'] }); assert.ok(estadoPlan(a).pasos.every((p) => !p.activo));
});
