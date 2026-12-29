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
  d.alPaso({ tipo: 'pulsar', nombre: 'Nuevo', url: u }); d.alPaso({ tipo: 'escribir', nombre: 'Nombre', texto: 'Me', url: u }); d.alPaso({ tipo: 'escribir', nombre: 'Nombre', texto: 'Mesa', url: u }); d.alPaso({ tipo: 'escribir', nombre: 'Clave', texto: 'nunca', secreto: true, url: u }); d.alPaso({ tipo: 'otro', nombre: 'x' }); d.alPaso({ tipo: 'escribir', nombre: 'Correo', texto: 'nunca', url: 'https://accounts.google.com/v3/signin' });
  n.terminarGrabacion(); d.alPaso({ tipo: 'pulsar', nombre: 'Tarde', url: u }); const l = n.estado().grabando.pasos; assert.deepEqual(l.map((x) => x.nombre), [E, 'Nuevo', 'Nombre', 'Clave']); assert.equal(l[2].ejemplo, 'Mesa'); assert.doesNotMatch(JSON.stringify(l), /nunca/);
});
test('en WhatsApp solo mira cuando se lo piden y deja un borrador', async () => {
  const d = falso({}), n = new Navegador({ driver: d }), o = { yo: { nombre: 'Ana', oficio: 'x' }, empresa: { nombre: 'E' }, servicios: [], pensar: async (x) => { assert.equal(x.imagen, 'aW1n'); return { entendido: 'Pide precio', respuesta: 'Hola' }; } };
  await assert.rejects(n.responderChat(o), /Abre primero/); d.u = 'https://web.whatsapp.com/'; d.foto = async (parte) => { assert.equal(parte, '#main', 'la lista de chats no se mira'); return d.chat ? 'aW1n' : 'falta'; };
  await assert.rejects(n.responderChat({ ...o, pensar: () => assert.fail('sin chat abierto no se consulta a Claude') }), /ningún chat abierto/); d.chat = true; assert.equal((await n.responderChat(o)).respuesta, 'Hola'); assert.deepEqual(d.hechos, []);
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
  assert.equal((await hacer({ yo, trabajo: 'cotiza', datos: {}, pedir: async () => r.shift(), consultar: 1, nav, base: null })).texto, 'Hecho'); assert.equal(visto.funcion.id, 'f1'); assert.match(visto.objetivo, /solo puedes: .*: mirar/); a.cerrar();
});
test('trae solo archivos seguros, comprime carpetas y sube solo lo de su carpeta', () => {
  const c = fs.mkdtempSync(path.join(os.tmpdir(), 'bivoo-carpeta-')), P = Buffer.from('89504e47', 'hex'); assert.equal(carpetas.meter(c, 'Logos', '../../mi:logo?.PNG', P), path.join('Logos', 'mi logo.png')); assert.equal(carpetas.meter(c, 'Logos', 'mi logo.png', P), path.join('Logos', 'mi logo (2).png'));
  for (const n of ['virus.exe', 'x.png.bat', 'x.js', 'x.lnk', 'nada']) assert.throws(() => carpetas.meter(c, '', n, P), /No se guardan/, n); assert.throws(() => carpetas.meter(c, '../fuera', 'x.png', P)); for (const r of ['../x', 'C:/Windows/win.ini', 'no-existe', '']) assert.throws(() => carpetas.paraSubir(c, r), undefined, r);
  assert.equal(carpetas.paraSubir(c, 'Logos/mi logo.png').archivo, path.join(c, 'Logos', 'mi logo.png')); const z = carpetas.paraSubir(c, 'Logos/'); assert.equal(z.nombre, 'Logos.zip'); const f = fs.mkdtempSync(path.join(os.tmpdir(), 'bivoo-zip-')); const corre = require('node:child_process').execFileSync; if (process.platform === 'win32') corre(path.join(process.env.SystemRoot, 'System32', 'tar.exe'), ['-xf', z.archivo, '-C', f]); else corre('unzip', ['-q', z.archivo, '-d', f]); assert.deepEqual(fs.readFileSync(path.join(f, 'Logos', 'mi logo.png')), P); assert.deepEqual(fs.readdirSync(path.join(f, 'Logos')).length, 2);
});
test('Google: el buscador no abre Gmail, y para entrar solo la persona', () => {
  const G = 'https://www.google.com', M = 'https://mail.google.com'; assert.ok(permitido('https://www.google.com/search?q=x', G)); for (const u of [M, 'https://drive.google.com', 'https://myaccount.google.com']) assert.ok(!permitido(u, G), u); assert.ok(permitido(M + '/mail/u/0', M)); assert.ok(permitido('https://accounts.google.com/x', M)); assert.ok(!permitido(G, M));
});
test('un proceso pasa por varios sitios autorizados, guarda, adjunta y pide permiso antes de subir y de enviar', async () => {
  const c = fs.mkdtempSync(path.join(os.tmpdir(), 'bivoo-carpeta-')), C = 'https://correo.example.com/', d = falso((x) => ({ url: x.u, elementos: x.u === C ? [b('Adjuntar', { ref: 5 }), b('Enviar', { ref: 6 }), b('Para', { ref: 7, tipo: 'campo', valor: 'yo@ejemplo.com' })] : [b('Logo', { ref: 3, tipo: 'imagen' })] })); d.imagen = async () => ({ nombre: 'Logo', ext: '.png', datos: Buffer.from('x') }); d.subir = async (ref, f) => { d.hechos.push({ sube: path.basename(f), ref }); return 'hecho'; };
  const n = new Navegador({ driver: d }), g = guion({ accion: 'crear_carpeta', texto: 'Marca' }, { accion: 'guardar_imagen', ref: 3, texto: 'Marca/logo.png' }, { accion: 'ir', texto: 'https://otra.com' }, { accion: 'ir', texto: C }, { accion: 'pulsar', ref: 5 }, { accion: 'adjuntar', ref: 5, texto: 'Marca' }, { accion: 'pulsar', ref: 6 }), p = n.trabajar({ ...base, enlaces: [E, C], base: c, pensar: g }); await tick();
  assert.ok(fs.existsSync(path.join(c, 'Marca', 'logo.png'))); assert.equal(n.pide.tipo, 'pulsar'); n.responder(n.pide.id, true); await tick(); assert.match(n.pide.texto, /subir «Marca.zip» a correo/); assert.ok(!d.hechos.some((x) => x.sube)); n.responder(n.pide.id, true); await tick(); assert.match(n.pide.texto, /«Enviar»/); assert.deepEqual(n.pide.detalle, ['Para: yo@ejemplo.com', 'Adjunto: Marca.zip']); n.responder(n.pide.id, false);
  assert.match((await p).texto, /No se autorizó pulsar «Enviar».*Adjuntó Marca.zip/); assert.ok(!d.hechos.some((x) => x.ref === 6)); assert.equal(d.destino, null); assert.ok(g.vistos.some((x) => x.datos.hechos.some((y) => /fuera de tus enlaces/.test(y.salio))));
  const sin = guion({ accion: 'crear_carpeta', texto: 'No' }); await new Navegador({ driver: falso({}) }).trabajar({ ...base, pensar: sin }); assert.ok(!sin.vistos[0].esquema.properties.accion.enum.includes('adjuntar'), 'sin permiso de carpeta no puede');
});
test('al enseñar también quedan la carpeta, la imagen y el adjunto', async () => {
  const c = fs.mkdtempSync(path.join(os.tmpdir(), 'bivoo-carpeta-')), d = falso({}); let elige, puesto; Object.assign(d, { vigilar: async () => {}, alElegir: (f) => { elige = f; }, adjuntar: async (_n, f) => { puesto = path.basename(f); }, imagen: async () => ({ nombre: '', ext: '.png', datos: Buffer.from('x') }) }); const n = new Navegador({ driver: d, base: () => c });
  await n.ensenar({ agente: 'p1', nombre: 'Mandar logo', url: E, conCarpeta: true }); n.crearCarpeta('Logos'); await n.traerImagen({ src: 'x', nombre: 'Bi-voo' }); await n.abrir('https://correo.example.com/'); const e = elige(9); await tick(); assert.deepEqual(n.pide.opciones, ['Logos/', 'Logos/Bi-voo.png']); n.responder(n.pide.id, true, 'Logos/'); await e; assert.equal(puesto, 'Logos.zip');
  n.terminarGrabacion(); assert.deepEqual(n.grabando.pasos.map((x) => [x.tipo, x.nombre]), [['ir', E], ['carpeta', 'Logos'], ['guardar', 'Logos/Bi-voo.png'], ['ir', 'https://correo.example.com/'], ['adjuntar', 'Logos']]); assert.equal(d.destino, null);
  await n.ensenar({ agente: 'p1', nombre: 'Otra', url: E }); assert.throws(() => n.crearCarpeta('x'), /permiso de carpeta/);
});
test('se enseña empezando en el computador y pasando al navegador, como una sola ruta', async () => {
  const c = fs.mkdtempSync(path.join(os.tmpdir(), 'bivoo-carpeta-')), d = falso({}); Object.assign(d, { vigilar: async () => {}, alElegir: () => {} }); const n = new Navegador({ driver: d, base: () => c }); fs.mkdirSync(path.join(c, 'Clientes'));
  await assert.rejects(n.ensenar({ agente: 'p1', nombre: 'Sin permiso' }), /permiso de carpeta/); await n.ensenar({ agente: 'p1', nombre: 'Ficha de cliente', conCarpeta: true }); assert.deepEqual(n.grabando.pasos, []); assert.deepEqual(n.verCarpeta('').carpetas, ['Clientes']);
  assert.equal(n.crearCarpeta('Ana', 'Clientes'), 'Clientes/Ana'); assert.throws(() => n.crearCarpeta('Ana', 'Clientes'), /ya existe/); await n.abrir(E); assert.equal(path.relative(c, d.destino('Informe.pdf')), path.join('Clientes', 'Ana', 'Informe.pdf')); fs.writeFileSync(d.destino('Informe.pdf'), 'x'); d.alBajar(path.join(c, 'Clientes', 'Ana', 'Informe.pdf'));
  n.crearDocumento({ nombre: 'notas', texto: 'hola', dentro: 'Clientes/Ana' }); assert.deepEqual(n.verCarpeta('Clientes/Ana').archivos, ['Informe.pdf', 'notas.txt']); n.abrirDocumento('Clientes/Ana/notas.txt'); fs.writeFileSync(path.join(c, 'x.exe'), ''); assert.throws(() => n.abrirDocumento('x.exe'), /no se abre/); for (const x of ['../', '..', 'C:/', '/etc']) assert.throws(() => n.verCarpeta(x), undefined, x);
  assert.deepEqual(n.grabando.pasos.map((x) => [x.tipo, x.nombre]), [['carpeta', 'Clientes/Ana'], ['ir', E], ['guardar', 'Clientes/Ana/Informe.pdf'], ['documento', 'Clientes/Ana/notas.txt'], ['leer', 'Clientes/Ana/notas.txt']]); n.olvidarGrabacion(); n.crearCarpeta('Libre'); assert.equal(n.grabando, null);
});
test('el agente crea y lee documentos solo en su carpeta', async () => {
  const c = fs.mkdtempSync(path.join(os.tmpdir(), 'bivoo-carpeta-')), g = guion({ accion: 'crear_documento', texto: 'Clientes/a.txt\nHola Ana' }, { accion: 'leer_documento', texto: 'Clientes/a.txt' }, { accion: 'leer_documento', texto: '../../x.txt' }); await new Navegador({ driver: falso({}) }).trabajar({ ...base, base: c, pensar: g });
  assert.equal(fs.readFileSync(path.join(c, 'Clientes', 'a.txt'), 'utf8'), 'Hola Ana'); const h = g.vistos.at(-1).datos.hechos; assert.equal(h[1].contenido, 'Hola Ana'); assert.match(h[2].salio, /no es válido/);
});
