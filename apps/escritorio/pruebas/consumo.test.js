'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { Almacen, sumarDias } = require('../servidor/almacen'), { anotarConsumo, resumenConsumo, consumoNuevo } = require('../servidor/consumo'), { sumarUso, deMensajes } = require('../servidor/claude'), { puede, exigir, opcionDe } = require('../servidor/opciones'), { MotorReal } = require('../servidor/motor-real');
const U = (n) => ({ entrada: n, salida: 1, memoria: 0 });
test('cada respuesta de Claude se anota a su agente y a su tarea', () => {
  const a = new Almacen(null, 'real'); a.guardar('dia', '2031-03-05'); const en = (d, ag, t, n) => { a.guardar('dia', d); anotarConsumo(a, { agente: ag, tarea: t, titulo: 'T' + t }, U(n)); };
  en('2030-12-31', 'ventas', 1, 9); en('2031-02-10', 'ventas', 2, 9); en('2031-03-03', 'ventas', 3, 9); en('2031-03-05', 'ventas', 4, 9); en('2031-03-05', 'ventas', 4, 9); en('2031-03-05', 'creador', 5, 4); anotarConsumo(a, {}, { entrada: 0, salida: 0, memoria: 0 }); anotarConsumo(a, undefined, U(2));
  const r = resumenConsumo(a), v = r.agentes.find((x) => x.clave === 'ventas'); assert.deepEqual([v.hoy, v.semana, v.mes, v.ano], [20, 30, 30, 40]); assert.equal(r.dias.at(-1).n, 28); assert.equal(r.tareas.find((t) => t.titulo === 'T4').entrada, 18); assert.equal(r.agentes.find((x) => x.clave === 'directora').hoy, 3); assert.equal(resumenConsumo(a), r, 'no se recalcula sin cambios');
  const n = consumoNuevo(a); assert.equal(n.dias.find((d) => d.clave === 'ventas' && d.dia === '2031-03-05').entrada, 18); a.guardar('panel:consumo', n.hasta); assert.equal(consumoNuevo(a), null); en('2031-03-05', 'ventas', 6, 1); const m = consumoNuevo(a); assert.equal(m.dias.length, 1); assert.equal(m.dias[0].entrada, 19, 'manda el total del día'); assert.equal(m.tareas.length, 1);
});
test('suma los tokens de todos los modelos, y lo gastado aunque se corte', () => {
  assert.deepEqual(sumarUso({ a: { inputTokens: 1, outputTokens: 2, cacheReadInputTokens: 3, cacheCreationInputTokens: 4 }, b: { inputTokens: 10, outputTokens: 0 } }), { entrada: 11, salida: 2, memoria: 7 }); assert.equal(sumarUso({}), null);
  assert.deepEqual(deMensajes(new Map([['m', { input_tokens: 5, output_tokens: 6, cache_read_input_tokens: 7 }]])), { entrada: 5, salida: 6, memoria: 7 });
});
test('lo apagado en el panel deja de hacerse de verdad y vuelve al encenderlo', async () => {
  const a = new Almacen(null, 'real'), plan = (o) => a.guardar('panel:plan', { opciones: { clientes: 'si', contenido: 'si', ...o } }); assert.ok(puede(a, 'clientes'), 'sin panel todo funciona'); plan({ clientes: 'apagada', contenido: 'no' }); assert.throws(() => exigir(a, 'clientes'), /apagado/); assert.deepEqual([opcionDe({ tipo: 'buscar' }), opcionDe({ tipo: 'contenido' }), opcionDe({ tipo: 'revisar' }), opcionDe({ tipo: 'revisar', empresa_id: 1 }), opcionDe({ tipo: 'encargo' })], ['clientes', 'contenido', 'contenido', 'clientes', null]);
  const hechas = [], m = new MotorReal(a, { alCambiar() {}, hora: () => '12:00', cerebro: { c: {}, async pensar(_a, t) { hechas.push(t.tipo); return ['escribir_resumen', { texto: 'x' }]; } } }); m.conexion = 'lista'; a.guardar('encendido', true);
  a.hacer("INSERT INTO tarea(tipo,agente,titulo,duracion,creada) VALUES('contenido','creador','c',1,'x')"); for (let i = 0; i < 5; i++) { m.paso(); await new Promise((r) => setTimeout(r, 2)); } assert.deepEqual(hechas, []); assert.equal(a.uno("SELECT estado FROM tarea WHERE tipo='contenido'").estado, 'pendiente'); assert.equal(a.uno("SELECT COUNT(*) n FROM tarea WHERE tipo IN ('buscar','repartir')").n, 0);
  a.guardar('dia', a.dia); plan({ clientes: 'no' }); m.paso(); await new Promise((r) => setTimeout(r, 2)); assert.ok(hechas.includes('contenido')); m.parar(true);
});
