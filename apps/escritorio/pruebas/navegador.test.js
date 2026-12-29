'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { Navegador, riesgo } = require('../servidor/navegar'), { permitido, asistido, publica } = require('../servidor/enlaces'), carpetas = require('../servidor/carpetas'), { Almacen } = require('../servidor/almacen'), { equipoDe } = require('../servidor/agentes'), { usar, encargarPropio } = require('../servidor/herramientas'), { hacer } = require('../servidor/trabajo');
const E = 'https://tienda.example.com/admin', b = (nombre, x = {}) => ({ ref: 1, tipo: 'boton', nombre, enFormulario: false, abre: false, ...x });
/** Un navegador de mentira: recuerda qué se pulsó de verdad. */
function falso(paginas) { const d = { hechos: [], limite: null, i: 0, u: '', vis: false, visible: () => d.vis, url: () => d.u, limitar: (f) => { d.limite = f; }, abrir: async (u) => { d.u = u; }, leer: async () => ({ url: E, titulo: 't', texto: 'x', elementos: [], ...(typeof paginas === 'function' ? paginas(d) : paginas) }), hacer: async (x) => { d.hechos.push(x); return 'hecho'; }, grabar() {}, foto: async () => 'aW1n', cerrar() {} }; return d; }
const guion = (...l) => { const vistos = []; const f = async (o) => { vistos.push(o); return { ref: 0, texto: '', motivo: 'm', ...(l.shift() || { accion: 'terminar', texto: 'fin' }) }; }; f.vistos = vistos; return f; };
const base = { agente: 'p1', nombre: 'Ana', enlace: E, objetivo: 'algo' }, tick = () => new Promise((r) => setTimeout(r, 15));

test('un agente solo entra a su enlace, nunca a redes internas ni a sitios que lo prohíben', () => {
  assert.ok(permitido('https://tienda.example.com/x', E)); assert.ok(permitido('https://a.tienda.example.com', E)); for (const u of ['https://example.com', 'https://malatienda.example.com', 'http://tienda.example.com', 'https://otra.com/?u=tienda.example.com', 'file:///c:/x', 'javascript:1']) assert.ok(!permitido(u, E), u);
  for (const u of ['https://localhost', 'https://192.168.1.1', 'https://10.0.0.1', 'https://nas.local', 'https://u:p@example.com']) assert.ok(!publica(u), u); for (const u of ['https://web.whatsapp.com', 'https://www.instagram.com/x', 'https://m.facebook.com']) { assert.ok(asistido(u)); assert.ok(!permitido(u, u)); } assert.equal(asistido('https://netflix.com'), null);
});
test('ante la duda pregunta, y nunca paga', () => {
  for (const n of ['Publicar', 'Enviar mensaje', 'Guardar', 'Eliminar', 'Aceptar todo', '', 'Aplicar', 'Send', 'Cerrar sesión']) assert.equal(riesgo(b(n)), 'pregunta', n); for (const n of ['Pagar ahora', 'Comprar', 'Buy now', 'Eliminar cuenta']) assert.equal(riesgo(b(n)), 'no', n);
  assert.equal(riesgo(b('Buscar')), 'si'); assert.equal(riesgo(b('Opciones', { abre: true })), 'si'); assert.equal(riesgo(b('Productos', { tipo: 'enlace' })), 'si'); assert.equal(riesgo(b('Eliminar', { tipo: 'enlace' })), 'pregunta'); assert.equal(riesgo(b('Activo', { tipo: 'casilla' })), 'pregunta');
});
test('sin permiso no pulsa; con permiso pulsa una sola vez', async () => {
  for (const si of [false, true]) {
    const d = falso({ elementos: [b('Publicar')] }), n = new Navegador({ driver: d }), p = n.trabajar({ ...base, pensar: guion({ accion: 'pulsar', ref: 1 }) }); await tick(); assert.match(n.pide.texto, /«Publicar»/); assert.deepEqual(d.hechos, []); assert.throws(() => n.responder(999, true)); n.responder(n.pide.id, si); const r = await p;
    assert.equal(d.hechos.length, si ? 1 : 0); assert.equal(r.logrado, si); assert.equal(n.trabajo, null); assert.equal(d.limite, null);
  }
});
test('si la página cambia mientras se pide permiso, no se pulsa', async () => {
  let t = 'Publicar'; const d = falso(() => ({ elementos: [b(t)] })), n = new Navegador({ driver: d }), p = n.trabajar({ ...base, pensar: guion({ accion: 'pulsar', ref: 1 }) }); await tick(); t = 'Borrar todo'; n.responder(n.pide.id, true); await p; assert.deepEqual(d.hechos, []);
});
test('no paga, no escribe en campos secretos y no sale de su enlace', async () => {
  const d = falso({ elementos: [b('Pagar'), b('Clave', { ref: 2, tipo: 'campo', secreto: true })] }), n = new Navegador({ driver: d }), g = guion({ accion: 'pulsar', ref: 1 }, { accion: 'escribir', ref: 2, texto: 'x' }, { accion: 'ir', texto: 'https://otra.com' }, { accion: 'ir', texto: 'https://web.whatsapp.com' });
  await n.trabajar({ ...base, pensar: g }); assert.deepEqual(d.hechos, []); assert.equal(d.u, E); assert.equal(g.vistos.at(-1).datos.hechos.filter((x) => /No permitido/.test(x.salio)).length, 4);
  await assert.rejects(n.trabajar({ ...base, enlace: 'https://instagram.com', pensar: g }), /no permite/);
});
test('para entrar espera a la persona, y se puede detener', async () => {
  let clave = true; const d = falso(() => ({ pideClave: clave })), n = new Navegador({ driver: d }), g = guion(), p = n.trabajar({ ...base, pensar: g }); await tick(); assert.equal(n.pide.tipo, 'entrar'); assert.equal(g.vistos.length, 0); clave = false; n.responder(n.pide.id, true); assert.equal((await p).logrado, true);
  const d2 = falso({ elementos: [b('Enviar')] }), n2 = new Navegador({ driver: d2 }), p2 = n2.trabajar({ ...base, pensar: guion({ accion: 'pulsar', ref: 1 }) }); await tick(); n2.detener(); assert.match((await p2).texto, /detuviste/); assert.equal(n2.pide, null);
  const d3 = falso({}); d3.vis = true; d3.u = 'https://web.whatsapp.com/'; const n3 = new Navegador({ driver: d3 }), p3 = n3.trabajar({ ...base, pensar: guion() }); await tick(); assert.equal(n3.pide.tipo, 'usar'); n3.responder(n3.pide.id, false); assert.equal((await p3).logrado, false); assert.equal(d3.u, 'https://web.whatsapp.com/');
});
test('al enseñar se guardan los pasos y nunca lo secreto', async () => {
  const d = falso({}), n = new Navegador({ driver: d }); await n.ensenar({ agente: 'p1', nombre: 'Crear producto', url: E }); const u = E;
  d.alPaso({ tipo: 'pulsar', nombre: 'Nuevo', url: u }); d.alPaso({ tipo: 'escribir', nombre: 'Nombre', texto: 'Me', url: u }); d.alPaso({ tipo: 'escribir', nombre: 'Nombre', texto: 'Mesa', url: u }); d.alPaso({ tipo: 'escribir', nombre: 'Clave', texto: 'nunca', secreto: true, url: u }); d.alPaso({ tipo: 'otro', nombre: 'x' });
  n.terminarGrabacion(); d.alPaso({ tipo: 'pulsar', nombre: 'Tarde', url: u }); const l = n.estado().grabando.pasos; assert.deepEqual(l.map((x) => x.nombre), [E, 'Nuevo', 'Nombre', 'Clave']); assert.equal(l[2].ejemplo, 'Mesa'); assert.doesNotMatch(JSON.stringify(l), /nunca/);
});
test('en WhatsApp solo mira cuando se lo piden y deja un borrador', async () => {
  const d = falso({}), n = new Navegador({ driver: d }), o = { yo: { nombre: 'Ana', oficio: 'x' }, empresa: { nombre: 'E' }, servicios: [], pensar: async (x) => { assert.equal(x.imagen, 'aW1n'); return { entendido: 'Pide precio', respuesta: 'Hola' }; } };
  await assert.rejects(n.responderChat(o), /Abre primero/); d.u = 'https://web.whatsapp.com/'; assert.equal((await n.responderChat(o)).respuesta, 'Hola'); assert.deepEqual(d.hechos, []);
});
test('la carpeta: crea, no reemplaza, no sale de ella', () => {
  const c = fs.mkdtempSync(path.join(os.tmpdir(), 'bivoo-carpeta-')); assert.deepEqual(carpetas.guardar(c, { carpetas: ['Clientes/Cali'], archivos: [{ nombre: 'Clientes/lista.csv', texto: 'a,=1+1' }] }), [path.join('Clientes', 'Cali'), path.join('Clientes', 'lista.csv')]);
  assert.match(fs.readFileSync(path.join(c, 'Clientes', 'lista.csv'), 'utf8'), /a,'=1/); carpetas.guardar(c, { archivos: [{ nombre: 'Clientes/lista.csv', texto: 'otra' }] }); assert.ok(fs.existsSync(path.join(c, 'Clientes', 'lista (2).csv'))); assert.match(fs.readFileSync(path.join(c, 'Clientes', 'lista.csv'), 'utf8'), /a,/);
  for (const nombre of ['../fuera.txt', 'C:/x.txt', '/../../x.txt', 'con.txt', '.oculto.txt', 'x.exe', 'x.bat', 'a/b/c/d/e.txt', 'x.txt:otro']) assert.throws(() => carpetas.guardar(c, { archivos: [{ nombre, texto: 'x' }] }), undefined, nombre);
  assert.equal(carpetas.mirar(c, 'lee lista.csv').leidos.length, 1); for (const x of ['C:/', os.homedir(), path.join(os.homedir(), 'Documents'), path.join(os.homedir(), '.ssh')]) assert.throws(() => carpetas.revisarBase(x), undefined, x);
});
test('los permisos salen del panel; sin ellos el equipo de siempre sigue igual', async () => {
  const a = new Almacen(null, 'real'), f = { id: 'f1', clave: 'redactora', nombre: 'Cotizar', para: '', pasos: [{ tipo: 'nota', nota: 'Pide el NIT' }] }; assert.ok(equipoDe(a).every((x) => !x.encargos && !x.herramientas.includes('guardar_informe')));
  a.guardar('agentes', [{ clave: 'ventas', nombre: 'Ventas', oficio: 'x', instrucciones: '', enlaces: [{ url: E, que: 'mirar' }, { url: 'http://malo', que: 'x' }] }]); a.guardar('funciones', [f]); const l = equipoDe(a), v = l.find((x) => x.id === 'ventas'); assert.equal(v.enlaces.length, 1); assert.ok(l.find((x) => x.id === 'redactora').encargos); assert.ok(encargarPropio(a, 'ventas', 'Mira')); assert.equal(encargarPropio(a, 'calidad', 'x'), null); assert.throws(() => usar(a, 'ventas', 'guardar_borrador', {}), /permiso/);
  // El agente decide entrar a su enlace con la función aprendida y después cuenta el resultado.
  let visto; const nav = { trabajar: async (o) => { visto = o; return { logrado: true, texto: 'ok' }; } }, r = [{ titulo: '', texto: '', navegar: { usar: true, enlace: E, funcion: 'f1', objetivo: 'cotizar' } }, { titulo: 'Listo', texto: 'Hecho' }], yo = { ...v, funciones: [f] };
  assert.equal((await hacer({ yo, trabajo: 'cotiza', datos: {}, pedir: async () => r.shift(), consultar: 1, nav, base: null })).texto, 'Hecho'); assert.equal(visto.funcion.id, 'f1'); assert.match(visto.objetivo, /solo puedes: mirar/); a.cerrar();
});
