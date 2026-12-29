'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), f = require('../servidor/flujo-chat'), { Navegador } = require('../servidor/navegar');
const C = { id: 'c1', nombre: 'Pedidos', que: 'estado', url: 'https://api.tienda.com/p/{número de pedido}?x=1', encabezado: 'X-Api-Key' };
const PASOS = [{ tipo: 'pedir', datos: [{ nombre: 'número de pedido', clase: 'codigo', opcional: false }, { nombre: 'correo', clase: 'correo', opcional: true }] }, { tipo: 'consultar', conexion: 'c1' }, { tipo: 'responder', texto: 'Dile el estado' }, { tipo: 'imagen', archivo: 'mapa.png', cuando: 'si pregunta dónde' }, { tipo: 'persona', cuando: 'se queja' }];
const memoria = () => { const m = new Map(); return { m, leer: (k) => m.get(k), guardar: (k, v) => m.set(k, v), limpiar: (d) => { for (const [k, v] of m) if (v.fecha <= d) m.delete(k); } }; };
const guion = (lee, escribe) => { const vistos = []; return Object.assign(async (o) => { vistos.push(o); return o.esquema.properties.hayQueResponder ? { contacto: 'Ana', entendido: 'Pregunta', hayQueResponder: true, datos: [], ...lee } : { respuesta: 'Hola', imagen: '', persona: false, motivo: '', ...escribe }; }, { vistos }); };
const comun = { empresa: { nombre: 'E' }, servicios: [] }, yo = { nombre: 'Leo', oficio: 'x' };

test('cada dato se valida en el código', () => {
  const v = (c, x) => f.CLASES[c](x);
  assert.equal(v('numero', '1.250.000'), '1250000'); assert.equal(v('numero', '3,5'), '3.5'); assert.equal(v('numero', 'dos'), null); assert.equal(v('telefono', '+57 300 123 4567'), '573001234567'); assert.equal(v('telefono', '123'), null); assert.equal(v('correo', 'A@b.co'), 'a@b.co'); assert.equal(v('correo', 'a@b'), null); assert.equal(v('documento', '900.123.456-7'), '9001234567'); assert.equal(v('codigo', 'AB-12'), 'AB-12'); assert.equal(v('codigo', '4'), '4'); assert.equal(v('codigo', '../x'), null); assert.equal(v('fecha', '2026-02-30'), null); assert.equal(v('fecha', '2026-02-28'), '2026-02-28');
});
test('si falta un dato no consulta ni adelanta pasos; cuando llega, sigue donde iba', async () => {
  const m = memoria(), base = { yo, pasos: PASOS, conexiones: [C], secretos: { c1: 'clave' }, imagen: 'x', memoria: m, comun, consultar: () => assert.fail('no debe consultar todavía') };
  let p = guion({ datos: [{ nombre: 'Correo', valor: 'ana@x' }] }), r = await f.conFlujo({ ...base, pensar: p }); assert.deepEqual([r.paso, r.falta, r.completo], [1, ['número de pedido'], false]); const d = p.vistos[1].datos; assert.deepEqual(d.indicaciones, []); assert.equal(d.noSirven[0].dato, 'correo'); assert.deepEqual(d.pasarAPersona, ['se queja']);
  let pedido; p = guion({ datos: [{ nombre: 'NUMERO DE PEDIDO', valor: 'A/7' }] }, { imagen: 'mapa.png' }); r = await f.conFlujo({ ...base, pensar: p, consultar: async (u, h) => { pedido = [u, h]; return '{"estado":"en camino"}'; } });
  assert.deepEqual(pedido, ['https://api.tienda.com/p/A%2F7?x=1', { 'X-Api-Key': 'clave' }]); assert.equal(r.completo, true); assert.equal(r.imagen, 'mapa.png'); assert.match(p.vistos[1].datos.consultas[0].resultado, /en camino/); assert.ok(!JSON.stringify(p.vistos).includes('clave"'), 'la clave no llega a Claude');
  p = guion({}); r = await f.conFlujo({ ...base, pensar: p, consultar: async () => { throw new Error('caída'); } }); assert.equal(r.completo, true, 'recuerda el dato'); assert.equal(r.consultas[0].bien, false); assert.match(p.vistos[1].datos.consultas[0].error, /No se pudo/);
  p = guion({ contacto: 'Beto' }); assert.equal((await f.conFlujo({ ...base, pensar: p })).paso, 1, 'los datos de Ana no pasan a Beto'); assert.equal(m.m.size, 2); await f.conFlujo({ ...base, pensar: guion({ contacto: '' }), ya: Date.now() + 40 * 864e5 }); assert.equal(m.m.size, 0, 'se olvidan a los 30 días');
});
test('la prueba no guarda nada y una imagen inventada no pasa', async () => {
  const m = { leer: () => assert.fail(), guardar: () => assert.fail(), limpiar: () => assert.fail() }, p = guion({}, { imagen: 'otra.png' }), r = await f.conFlujo({ yo, prueba: [{ de: 'cliente', texto: 'hola' }], pasos: [PASOS[2]], memoria: m, comun, pensar: p }); assert.equal(r.imagen, ''); assert.equal(p.vistos[0].imagen, undefined); assert.equal(p.vistos[1].datos.chat[0].texto, 'hola');
  const q = guion({ hayQueResponder: false }); assert.equal((await f.conFlujo({ yo, prueba: [], pasos: PASOS, memoria: m, comun, pensar: q })).respuesta, ''); assert.equal(q.vistos.length, 1);
});
test('la consulta no sale de su sitio ni entra a la red interna', async () => {
  for (const x of ['127.0.0.1', '10.1.1.1', '172.16.0.1', '192.168.0.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '::1', 'fe80::1', 'fd00::1', '::ffff:10.0.0.1']) assert.ok(f.interna(x), x); for (const x of ['8.8.8.8', '172.32.0.1', '2606:4700::1']) assert.ok(!f.interna(x), x);
  assert.throws(() => f.direccion({ url: 'https://a.com/{x}/b' }, { x: '..' })); assert.throws(() => f.direccion({ url: 'http://a.com/{x}' }, { x: '1' })); assert.equal(f.direccion({ url: 'https://a.com/{x}' }, { x: '../../y?z#k' }), 'https://a.com/..%2F..%2Fy%3Fz%23k'); await assert.rejects(f.consultarApi('https://localhost/x', {}), /red interna/);
});
test('con flujo, el navegador deja un borrador y no toca la página', async () => {
  const hechos = [], n = new Navegador({ driver: { url: () => 'https://web.whatsapp.com/', foto: async () => 'aW1n', al: () => {}, cerrar: () => {}, hacer: async (x) => hechos.push(x) } });
  const r = await n.responderChat({ yo, ...comun, nota: '', pensar: guion({}), flujo: { pasos: [PASOS[2]], conexiones: [], secretos: {}, memoria: memoria() } }); assert.equal(r.respuesta, 'Hola'); assert.equal(n.borrador, r); assert.deepEqual(hechos, []);
});
