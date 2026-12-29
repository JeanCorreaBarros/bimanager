'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), http = require('node:http');
process.env.BIVOO_VOZ = path.join(os.tmpdir(), 'bivoo-sin-voz');
const { Puerta } = require('../servidor/puerta'), { direccion } = require('../servidor/panel'), { Almacen } = require('../servidor/almacen'), { crearServidor } = require('../servidor/servidor'), { Claude } = require('../servidor/claude'), ap = require('../servidor/aprobacion');
const { Pausa } = require('../servidor/claude');

/** Panel de mentira, con las mismas respuestas que el real. */
async function panelFalso() {
  const P = { activa: true, trabaja: true, rol: 'dueno', cae: false, llave: 'k1', horas: 24, claude: 'cuenta', nombre: 'Bi-voo', aprobadas: [], rechazadas: [], esperan: [], orden: null, pedidos: [] };
  const srv = http.createServer(async (q, r) => {
    let t = ''; for await (const c of q) t += c; const d = JSON.parse(t || '{}'), a = q.url.split('/').pop(), dar = (c, v) => { r.writeHead(c, { 'Content-Type': 'application/json' }); r.end(JSON.stringify(v)); };
    if (P.cae) return q.socket.destroy(); P.pedidos.push([a, d]); const hasta = new Date(Date.now() + P.horas * 3600e3).toISOString();
    if (a === 'entrar') return d.clave !== 'buena' ? dar(401, { error: 'El ID, el correo o la contraseña no coinciden.' }) : !P.activa ? dar(403, { error: 'Desactivado', bloqueada: true }) : dar(200, { llave: P.llave, empresa: { codigo: d.codigo, nombre: P.nombre, claude: P.claude }, usuario: { nombre: 'Ana', rol: P.rol }, trabaja: P.trabaja, validoHasta: hasta });
    if (q.headers.authorization !== `Bearer ${P.llave}`) return dar(401, { error: 'Vuelve a iniciar sesión.' }); if (!P.activa) return dar(403, { error: 'Desactivado', bloqueada: true });
    if (a === 'latido') return dar(200, { activa: true, trabaja: P.trabaja, varios: P.varios, principal: P.principal, chats: P.chats, rol: P.rol, claude: P.claude, trabajo: P.trabajo, ordenes: P.orden ? 1 : 0, diseno: P.diseno?.version, validoHasta: hasta }); if (a === 'diseno') return dar(200, P.diseno);
    if (a === 'claveia') return dar(200, { clave: P.claveIa || null });
    if (a === 'tomarchat') { const c = P.chat || null; P.chat = null; return dar(200, { chat: c }); }
    if (a === 'contactos') return dar(200, { ajenos: P.ajenos || [] }); if (a === 'salida' && P.salida) return dar(P.salida[0], { error: P.salida[1] });
    if (a === 'tomar') return dar(200, { orden: P.orden }); if (a === 'terminar') P.orden = null;
    if (a === 'aprobadas') return dar(200, { piezas: P.aprobadas, rechazadas: P.rechazadas, esperan: P.esperan }); dar(200, { ok: true });
  });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok)); P.url = `http://127.0.0.1:${srv.address().port}`; P.cerrar = () => { srv.close(); srv.closeAllConnections(); }; P.de = (a) => P.pedidos.filter((x) => x[0] === a).map((x) => x[1]); return P;
}
const cofreFalso = () => { let v = null; return { disponible: () => true, guardar: (c) => { v = c; }, leer: () => v, borrar: () => { v = null; } }; };
const enviados = [], redCorreo = { smtp: () => ({ close() {}, async verify() {}, async sendMail(m) { enviados.push(m); return { accepted: [m.to.address] }; } }), imap: () => { throw new Error('sin buzón'); } };
const boveda = { disponible: () => true, existe: () => true, leer: () => 'x', guardar() {}, borrar() {} };
const cerebro = { c: { conectar: async () => 'pro' }, pensar: () => new Promise(() => {}), conversar: async (_a, t) => { if (cerebro.pausa) throw new Pausa('Límite'); cerebro.veces = (cerebro.veces || 0) + 1; return { respuesta: `Hecho: ${t}`, accion: 'nada', enfoque: '', formato: 'reel', tema: '' }; } };
async function app(P, { datos = fs.mkdtempSync(path.join(os.tmpdir(), 'bivoo-puerta-')), cofre = cofreFalso(), cada = 1e9 } = {}) {
  const urls = [], p = new Puerta({ datos, panel: P.url, cofre, cada, equipo: 'PC', alCambiar: (u) => urls.push(u), abrir: (extra) => crearServidor({ almacenes: { real: new Almacen(datos, 'real') }, modo: 'real', cerebro, boveda, redCorreo, ...extra }) });
  await p.escuchar(); return Object.assign(p, { urls, cofre, datos, a: () => p.oficina.almacen, paso: () => p.enFila(() => p.comprobar()) });
}
const ana = { codigo: 'bivoo-1', correo: 'ana@ejemplo.com', clave: 'buena' };
const CUERPO = 'Hola, equipo. Le escribimos de Bi-voo. ¿Hablamos 15 minutos?\n\nSi prefiere que no le escribamos más, responda "baja" y no volveremos a contactarle.';
let serie = 0;
function mensaje(a, { cuerpo = CUERPO, canal = 'correo' } = {}) {
  const n = ++serie, ya = new Date().toISOString(); a.guardar('tope', 100);
  const e = Number(a.hacer("INSERT INTO empresa(clave,nombre,sector,estado,canal,contacto,contacto_clave,datos,creada,actualizada) VALUES(?,?,'Metal','por_aprobar',?,?,?,?,?,?)", `e${n}`, `Fábrica ${n}`, canal, `ventas@f${n}.example`, `ventas@f${n}.example`, JSON.stringify([{ campo: 'Ciudad', valor: 'Cali', fuente: 'x' }]), ya, ya).lastInsertRowid);
  const p = Number(a.hacer("INSERT INTO pieza(tipo,empresa_id,canal,asunto,cuerpo,creada) VALUES('mensaje',?,?,'Una idea',?,?)", e, canal, cuerpo, ya).lastInsertRowid); a.hacer("UPDATE pieza SET estado='por_aprobar' WHERE id=?", p); return { e, p };
}
const X = (a, id, v) => `${a.leer('panel:base')}-${id}${v ? `.${v}` : ''}`, C = (a, id) => X(a, pieza(a, id).empresa_id);
const pieza = (a, id) => a.uno('SELECT * FROM pieza WHERE id=?', id), espera = (ms) => new Promise((r) => setTimeout(r, ms));

test('el panel exige una dirección segura', () => { assert.equal(direccion(''), null); assert.equal(direccion('https://panel.bi-voo.com/x'), 'https://panel.bi-voo.com'); assert.throws(() => direccion('http://panel.bi-voo.com'), /segura/); assert.equal(direccion('http://localhost:4180'), 'http://localhost:4180'); });
test('sin iniciar sesión no hay oficina ni datos', async () => {
  const P = await panelFalso(), p = await app(P); assert.equal(p.estado, 'entrar'); assert.equal(p.oficina, undefined); assert.ok(!fs.existsSync(path.join(p.datos, 'real.sqlite')));
  assert.equal((await fetch(new URL('/api/entrada', p.url))).status, 401);
  const r1 = await fetch(p.url, { redirect: 'manual' }), cookie = r1.headers.get('set-cookie').split(';')[0]; assert.equal((await fetch(new URL('/', p.url), { headers: { cookie } })).status, 200); assert.equal((await fetch(new URL('/app.js', p.url), { headers: { cookie } })).status, 404);
  const mal = await fetch(new URL('/api/entrar', p.url), { method: 'POST', headers: { cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ ...ana, clave: 'mala' }) }); assert.equal(mal.status, 400); assert.match((await mal.json()).error, /no coinciden/); assert.ok(!p.oficina);
  await p.entrar(ana); assert.ok(p.oficina); assert.equal(p.url, p.urls.at(-1)); assert.equal((await fetch(p.url, { redirect: 'manual' })).status, 303);
  for (const f of ['panel.json']) assert.doesNotMatch(fs.readFileSync(path.join(p.datos, f), 'utf8'), /buena|k1/); assert.doesNotMatch(p.cofre.leer(), /buena/);
  await p.cerrar(); P.cerrar();
});
test('al desactivar la empresa se cierra la oficina y al activarla vuelve con todo', async () => {
  const P = await panelFalso(), p = await app(P); await p.entrar(ana); const { p: id } = mensaje(p.a()), vieja = p.url; p.oficina.motor.encender(true);
  P.activa = false; await p.paso(); assert.equal(p.estado, 'bloqueada'); assert.equal(p.oficina, null); assert.notEqual(p.url, vieja); await assert.rejects(fetch(vieja));
  await p.entrar(ana); assert.equal(p.estado, 'bloqueada');
  // Reiniciar, incluso sin internet, no la desbloquea.
  await p.cerrar(); P.cae = true; const p2 = await app(P, p); assert.equal(p2.estado, 'bloqueada'); assert.ok(!p2.oficina);
  P.cae = false; P.activa = true; await p2.paso(); assert.ok(p2.oficina); assert.equal(pieza(p2.a(), id).estado, 'por_aprobar'); assert.equal(p2.a().leer('encendido'), true); await p2.cerrar(); P.cerrar();
});
test('sin internet sigue hasta el plazo, y cambiar el reloj no lo alarga', async () => {
  const P = await panelFalso(), p = await app(P); await p.entrar(ana); P.cae = true; await p.paso(); assert.ok(p.oficina); assert.equal(p.sinRed, true);
  p.s.visto = Date.now() + 3600e3; await p.paso(); assert.equal(p.estado, 'sin_red'); assert.ok(!p.oficina);
  p.s.visto = Date.now(); p.s.plazo = Date.now() - 1; await p.paso(); assert.ok(!p.oficina); P.cae = false; await p.paso(); assert.ok(p.oficina); await p.cerrar(); P.cerrar();
});
test('sesión cerrada desde el panel, computador que solo consulta y cerrar sesión', async () => {
  const P = await panelFalso(), p = await app(P); await p.entrar(ana); P.trabaja = false; await p.paso(); assert.equal(p.estado, 'consulta'); assert.ok(!p.oficina); P.trabaja = true; await p.paso(); assert.ok(p.oficina);
  P.rol = 'ver'; await p.paso(); assert.equal(p.estado, 'consulta'); P.rol = 'dueno'; P.llave = 'k2'; await p.paso(); assert.equal(p.estado, 'entrar'); assert.match(p.aviso, /se cerró/); assert.equal(p.cofre.leer(), null);
  await p.entrar(ana); await p.enFila(() => p.salir()); assert.equal(p.estado, 'entrar'); assert.equal(P.de('salir').length, 1); assert.equal(p.cofre.leer(), null);
  await assert.rejects(p.entrar({ ...ana, codigo: 'OTRA-2' }), /pertenece a Bi-voo/); await p.cerrar(); P.cerrar();
});
test('los datos que ya había solo se copian con permiso, y nunca a otra empresa', async () => {
  const datos = fs.mkdtempSync(path.join(os.tmpdir(), 'bivoo-puerta-')), a = new Almacen(datos, 'real'); mensaje(a); a.cerrar(); const P = await panelFalso(); P.claude = 'clave'; const p = await app(P, { datos }); await assert.rejects(p.entrar(ana), /otra empresa/); assert.ok(!p.oficina); assert.equal(P.de('salir').length, 1);
  P.claude = 'cuenta'; await p.entrar(ana); assert.equal(p.estado, 'permiso'); assert.deepEqual(p.ver().hay, { empresas: 1, piezas: 1 }); await p.paso(); assert.equal(P.de('sincronizar').length, 0);
  await p.permitir(false); assert.ok(p.oficina); await p.paso(); assert.equal(P.de('sincronizar').length, 0); assert.equal(P.de('aprobadas').length, 0);
  await p.enFila(() => p.salir()); await p.entrar(ana); assert.equal(p.estado, 'permiso'); await p.permitir(true); await p.paso(); const [s] = P.de('sincronizar'); assert.equal(s.clientes[0].ciudad, 'Cali'); assert.equal(s.piezas[0].cuerpo, CUERPO); assert.equal(s.agentes.length, 9); assert.doesNotMatch(JSON.stringify(s), /ventas@f/); await p.cerrar(); P.cerrar();
});
test('una aprobación del panel se envía una sola vez y con el texto aprobado', async () => {
  const P = await panelFalso(), p = await app(P); await p.entrar(ana); const a = p.a(), { p: id, e } = mensaje(a); await espera(50); enviados.length = 0; await p.paso(); assert.equal(enviados.length, 0, 'sin aprobar no sale'); assert.equal(P.de('sincronizar').at(-1).piezas[0].externo, X(a, id));
  P.aprobadas = [{ externo: X(a, id), clienteExterno: C(a, id), tipo: 'mensaje', asunto: 'Otro asunto', cuerpo: CUERPO.replace('Hola', 'Buen día'), aprobadaPor: 'Ana' }]; await p.paso(); assert.equal(enviados.length, 1); assert.equal(enviados[0].subject, 'Otro asunto'); assert.match(enviados[0].text, /^Buen día/); assert.equal(enviados[0].to.address, a.empresa(e).contacto); assert.equal(pieza(a, id).estado, 'enviada');
  await p.paso(); assert.deepEqual(P.de('enviada'), [{ externo: X(a, id) }]); await p.paso(); assert.equal(enviados.length, 1);
  // Sin la frase de baja no sale: vuelve a pedir aprobación como texto nuevo.
  const { p: malo } = mensaje(a); P.aprobadas = [{ externo: X(a, malo), clienteExterno: C(a, malo), tipo: 'mensaje', asunto: 'x', cuerpo: 'Hola, cómprenos.', aprobadaPor: 'Ana' }]; await p.paso(); await p.paso(); assert.equal(enviados.length, 1); assert.equal(pieza(a, malo).estado, 'por_aprobar'); assert.equal(pieza(a, malo).cuerpo, CUERPO); assert.ok(P.de('sincronizar').some((s) => s.piezas.some((x) => x.externo === X(a, malo, 1))));
  // Quien pidió la baja nunca recibe nada, y el límite del día se respeta.
  const { p: fuera, e: ex } = mensaje(a); a.tx(() => a.excluir(ex, 'Baja')); a.guardarAjustes({ ...a.ajustes, limites: { ...a.ajustes.limites, contactosPorDia: 1 } }); const { p: tope } = mensaje(a); P.aprobadas = [fuera, tope].map((x) => ({ externo: X(a, x), clienteExterno: C(a, x), tipo: 'mensaje', asunto: 'x', cuerpo: CUERPO, aprobadaPor: 'Ana' })); await p.paso(); assert.equal(enviados.length, 1); assert.equal(pieza(a, tope).estado, 'por_aprobar');
  a.guardarAjustes({ ...a.ajustes, limites: { ...a.ajustes.limites, contactosPorDia: 5 } }); await p.paso(); assert.equal(enviados.length, 2); assert.equal(pieza(a, fuera).estado, 'rechazada'); await p.cerrar(); P.cerrar();
});
test('lo decidido en la app se refleja en el panel, y lo rechazado allí se rechaza aquí', async () => {
  const P = await panelFalso(), p = await app(P); await p.entrar(ana); const a = p.a(), x = mensaje(a), y = mensaje(a), z = mensaje(a), wh = mensaje(a, { canal: 'whatsapp' }); await p.paso();
  ap.aprobar(a, x.p, {}, { entregar() {} }); ap.pedirCambios(a, y.p, 'más corto'); const en = (i, id) => ({ id: String(i), externo: X(a, id), asunto: 'Una idea', cuerpo: CUERPO }); P.esperan = [en(1, x.p), en(2, y.p), en(3, z.p), en(4, wh.p)]; P.rechazadas = [X(a, z.p)]; await p.paso();
  const d = P.de('decidir'); assert.equal(d.length, 1); assert.deepEqual([d[0].id, d[0].aprobar, d[0].leido.cuerpo], ['1', true, CUERPO]); assert.deepEqual(P.de('sincronizar').at(-1).retiradas, [X(a, y.p), X(a, z.p)]); assert.equal(pieza(a, z.p).estado, 'rechazada');
  // Lo que se devuelve a editar después de aprobado necesita otra aprobación.
  P.esperan = []; P.rechazadas = []; ap.desaprobar(a, x.p); P.aprobadas = [{ externo: X(a, x.p), clienteExterno: C(a, x.p), tipo: 'mensaje', asunto: 'Una idea', cuerpo: CUERPO, aprobadaPor: 'Ana' }]; await p.paso(); await p.paso(); assert.equal(pieza(a, x.p).estado, 'por_aprobar'); assert.ok(P.de('sincronizar').at(-1).piezas.some((q) => q.externo === X(a, x.p, 1)));
  // WhatsApp no se envía solo: queda listo para la persona.
  enviados.length = 0; P.aprobadas = [{ externo: X(a, wh.p), clienteExterno: C(a, wh.p), tipo: 'mensaje', asunto: 'Una idea', cuerpo: CUERPO, aprobadaPor: 'Ana' }]; await p.paso(); assert.equal(pieza(a, wh.p).estado, 'aprobada'); assert.equal(enviados.length, 0); await p.cerrar(); P.cerrar();
});
test('las órdenes del panel llegan a la Directora una sola vez y esperan si Claude está al límite', async () => {
  const P = await panelFalso(), p = await app(P); cerebro.veces = 0; await p.entrar(ana); P.orden = { id: '7', texto: 'Busca ferreterías' }; cerebro.pausa = true; await p.paso(); await espera(30); assert.equal(P.de('terminar').length, 0); assert.ok(P.orden);
  cerebro.pausa = false; p.enlace.luego = 0; await p.paso(); await espera(30); assert.deepEqual(P.de('terminar'), [{ id: '7', estado: 'hecha', resultado: 'Hecho: Busca ferreterías' }]); assert.equal(p.a().uno("SELECT COUNT(*) n FROM chat WHERE de='tu'").n, 1);
  // Si se cortó después de hacerla y antes de avisar, no se repite.
  p.a().guardar('orden:8', { respuesta: 'Ya estaba' }); P.orden = { id: '8', texto: 'Otra' }; await p.paso(); await espera(30); assert.equal(cerebro.veces, 1); assert.equal(P.de('terminar').at(-1).resultado, 'Ya estaba'); await p.cerrar(); P.cerrar();
});
test('la cuenta de Claude del dueño no trabaja para otras empresas', async () => {
  const c = new Claude(os.tmpdir(), { conCuenta: false }); await assert.rejects(c.conectar(), /clave de Claude de tu empresa/); await assert.rejects(c.consultar({ sistema: '', datos: {}, esquema: {} }), /clave de Claude/);
});
test('el panel define el plan del día y la clave de IA, y al soltarlos vuelve lo de este computador', async () => {
  const P = await panelFalso(), p = await app(P); await p.entrar(ana); const a = p.a(), mias = structuredClone(a.ajustes.metas), M = { empresasPorDia: 9, mensajesPorDia: 4, contenidosPorDia: 1, extrasPorDia: 0, reunionesPorSemana: 3, clientesPorMes: 2, inicio: 9, finDeSemana: false };
  P.trabajo = { plan: 'panel', metas: M, ia: 'app', marca: null }; await p.paso(); assert.deepEqual(a.ajustes.metas, M); const v = a.uno("SELECT COUNT(*) n FROM evento").n; await p.paso(); assert.equal(a.uno("SELECT COUNT(*) n FROM evento").n, v, 'no repite el cambio'); P.trabajo = { ...P.trabajo, plan: 'app', metas: null }; await p.paso(); assert.deepEqual(a.ajustes.metas, mias); await p.cerrar();
  // La empresa dueña usa su cuenta: aunque llegara una clave, no la toma.
  assert.equal(p.oficina?.ia ?? null, null); P.cerrar();
  const Q = await panelFalso(); Q.claude = 'clave'; Q.nombre = 'Otra'; Q.trabajo = { plan: 'app', metas: null, ia: 'panel', marca: 'm1' }; Q.claveIa = 'sk-ant-del-panel'; const o = await app(Q); await o.entrar(ana); const puestas = [], de = o.oficina.ia; o.oficina.ia = (k) => { puestas.push(k); de(k); }; await o.paso(); await o.paso(); assert.deepEqual(puestas, ['sk-ant-del-panel'], 'la pide una vez'); assert.equal(o.a().leer('panel:ia'), 'panel'); assert.ok(!JSON.stringify(o.a().todos('SELECT * FROM ajuste')).includes('sk-ant'), 'no queda escrita');
  Q.trabajo = { ...Q.trabajo, marca: 'm2' }; Q.claveIa = 'sk-ant-nueva'; await o.paso(); Q.trabajo = { ...Q.trabajo, ia: 'app', marca: null }; await o.paso(); assert.deepEqual(puestas.slice(1), ['sk-ant-nueva', undefined]); await o.cerrar(); Q.cerrar();
});
test('una clave de IA mala se dice sin gastar, y con la cuenta del dueño no entra ninguna', async () => {
  const pedidos = [], red = async (u, o) => { pedidos.push([u, o.headers['x-api-key']]); return { status: o.headers['x-api-key'] === 'buena' ? 200 : 401, ok: o.headers['x-api-key'] === 'buena' }; }, c = new Claude(os.tmpdir(), { conCuenta: false, red }); assert.equal(c.ponerClave('mala'), true); await assert.rejects(c.conectar(), /no funciona/); c.ponerClave('buena'); assert.equal(await c.conectar(), 'clave'); assert.ok(pedidos.every(([u]) => u.startsWith('https://api.anthropic.com/v1/models')));
  assert.equal(c.entorno().ANTHROPIC_API_KEY, 'buena'); assert.match(c.entorno().CLAUDE_CONFIG_DIR, /sesion$/); const d = new Claude(os.tmpdir()); assert.equal(d.ponerClave('buena'), false); assert.equal(d.entorno().ANTHROPIC_API_KEY, undefined); assert.equal(d.clave, null);
});
test('lo de otro computador de la empresa no se toca ni se confunde', async () => {
  const P = await panelFalso(), p = await app(P); await p.entrar(ana); const a = p.a(), { p: id } = mensaje(a), { e: otra } = mensaje(a); await espera(50); enviados.length = 0; const ok = { tipo: 'mensaje', asunto: 'x', cuerpo: CUERPO, aprobadaPor: 'Ana' };
  P.aprobadas = [{ ...ok, externo: `aaaaaaaaaaaa-${id}`, clienteExterno: C(a, id) }, { ...ok, externo: String(id), clienteExterno: C(a, id) }, { ...ok, externo: X(a, id), clienteExterno: X(a, otra) }]; P.rechazadas = [`aaaaaaaaaaaa-${id}`]; P.esperan = [{ id: '1', externo: 'aaaaaaaaaaaa-99', asunto: '', cuerpo: 'x' }]; await p.paso();
  assert.equal(enviados.length, 0); assert.equal(pieza(a, id).estado, 'por_aprobar'); assert.deepEqual(P.de('sincronizar').flatMap((s) => s.retiradas || []), []); await p.cerrar(); P.cerrar();
});
test('la oficina y el equipo del panel llegan a la app, y un agente propio solo entrega informes', async () => {
  const { equipoDe } = require('../servidor/agentes'), { usar } = require('../servidor/herramientas'), { Cerebro } = require('../servidor/cerebro');
  const P = await panelFalso(), p = await app(P); await p.entrar(ana); const a = p.a(); assert.equal(P.de('diseno').length, 0, 'un panel sin diseño no molesta');
  const eq = [{ clave: 'redactora', nombre: 'Sofía', oficio: 'Escribe', instrucciones: 'Trata de usted' }, { clave: 'pabc', nombre: 'Contadora', oficio: 'Cuentas', instrucciones: 'Sé breve', diario: 'Resume las cuentas', web: false, herramientas: ['guardar_borrador'] }];
  P.diseno = { version: 3, oficina: { ancho: 9 }, agentes: eq }; await p.paso(); await p.paso(); assert.equal(P.de('diseno').length, 1); assert.equal(a.leer('oficina').ancho, 9); const l = equipoDe(a); assert.equal(l.length, 10); assert.equal(l.find((x) => x.id === 'redactora').nombre, 'Sofía'); assert.deepEqual(l[9].herramientas, ['guardar_informe']);
  for (const h of ['guardar_borrador', 'dictaminar', 'guardar_contenido', 'repartir_trabajo']) assert.throws(() => usar(a, 'pabc', h, {}), /no tiene permiso/); assert.throws(() => usar(a, 'redactora', 'guardar_informe', {}), /no tiene permiso/);
  // La Directora se lo encarga, el agente responde y el informe sube una sola vez.
  const pedidos = [], c = new Cerebro({ consultar: async (o) => { pedidos.push(o); return o.esquema.properties.accion ? { respuesta: 'Ya se lo pedí.', accion: 'encargo', agente: 'pabc', encargo: 'Suma lo de hoy' } : { titulo: 'Cuentas', texto: 'Todo al día' }; } });
  const antes = [cerebro.conversar, cerebro.pensar]; cerebro.conversar = (...x) => c.conversar(...x); cerebro.pensar = (...x) => c.pensar(...x);
  try {
    await p.oficina.motor.conversar('Que la contadora sume'); const t = a.uno("SELECT * FROM tarea WHERE tipo='encargo'"); assert.equal(t.agente, 'pabc'); a.hacer("UPDATE tarea SET estado='en_curso' WHERE id=?", t.id); await p.oficina.motor.trabajar(t, 'pabc', new AbortController());
    const o = pedidos.at(-1); assert.match(o.sistema, /Sé breve/); assert.match(o.sistema, /No puedes enviar/); assert.deepEqual(o.herramientas, []); assert.equal(a.uno('SELECT estado FROM tarea WHERE id=?', t.id).estado, 'hecha'); assert.equal(a.uno('SELECT COUNT(*) n FROM pieza').n, 0);
    await p.paso(); await p.paso(); const s = P.de('sincronizar').flatMap((x) => x.informes || []); assert.equal(s.length, 1); assert.equal(s[0].texto, 'Todo al día'); assert.equal(s[0].clave, 'pabc');
    // Quien sale del equipo deja de tener trabajo.
    await p.oficina.motor.conversar('Otra vez'); P.diseno = { version: 4, oficina: null, agentes: [] }; await p.paso(); assert.equal(a.uno("SELECT COUNT(*) n FROM tarea WHERE tipo='encargo' AND estado='cancelada'").n, 1); assert.equal(equipoDe(a).length, 9);
  } finally { [cerebro.conversar, cerebro.pensar] = antes; } await p.cerrar(); P.cerrar();
});
test('con varios computadores no se repiten clientes, la baja se comparte y el panel confirma cada salida', async () => {
  const P = await panelFalso(), p = await app(P); await p.entrar(ana); const a = p.a(), x = mensaje(a), y = mensaje(a), z = mensaje(a); await p.paso(); const l = P.de('contactos').at(-1).lista; assert.ok(l.length >= 3); assert.ok(l.every((c) => /^[0-9a-f]{64}$/.test(c.huella))); assert.doesNotMatch(JSON.stringify(P.pedidos), /ventas@f/);
  const h = (id) => a.huella(a.empresa(id).contacto_clave); P.ajenos = [[h(x.e), false], [h(y.e), true]]; await p.paso(); assert.equal(a.empresa(x.e).estado, 'descartada'); assert.equal(pieza(a, x.p).estado, 'rechazada'); assert.equal(a.empresa(y.e).estado, 'excluida'); assert.equal(a.ajeno(a.empresa(y.e).contacto_clave), 'baja');
  // El panel dice que no: no se aprueba ni sale. Si es por el límite del día, se intenta después.
  await espera(50); enviados.length = 0; const ok = () => [{ externo: X(a, z.p), clienteExterno: C(a, z.p), tipo: 'mensaje', asunto: 'x', cuerpo: CUERPO, aprobadaPor: 'Ana' }]; P.aprobadas = ok(); P.salida = [429, 'límite']; await p.paso(); assert.equal(enviados.length, 0); assert.equal(pieza(a, z.p).estado, 'por_aprobar'); P.salida = null; await p.paso(); assert.equal(enviados.length, 1); assert.equal(P.de('salida').at(-1).cuenta, true);
  const w = mensaje(a); P.salida = [409, 'Otro computador ya atiende']; await assert.rejects(p.enlace.salida(w.p), /ya atiende/); P.aprobadas = []; P.salida = null; P.varios = true; P.principal = false; await p.paso(); assert.equal(a.leer('secundario'), true); P.cae = true; await assert.rejects(p.enlace.salida(w.p), /Sin conexión/); p.enlace.varios = false; await p.enlace.salida(w.p); await p.cerrar(); P.cerrar();
});
test('con varios computadores hace falta compartir los clientes', async () => {
  const datos = fs.mkdtempSync(path.join(os.tmpdir(), 'bivoo-puerta-')), a = new Almacen(datos, 'real'); mensaje(a); a.cerrar(); const P = await panelFalso(), p = await app(P, { datos }); await p.entrar(ana); await p.permitir(false); assert.ok(p.oficina); P.varios = true; await p.paso(); assert.equal(p.estado, 'permiso'); assert.ok(!p.oficina); await p.permitir(false); assert.equal(p.estado, 'permiso'); await p.permitir(true); assert.ok(p.oficina); await p.cerrar(); P.cerrar();
});
test('las respuestas del chat web quedan como borrador en el panel; con la oficina apagada nadie las toma', async () => {
  const P = await panelFalso(), p = await app(P); await p.entrar(ana); const a = p.a(), m = p.oficina.motor; a.guardar('agentes', [{ clave: 'pchat', nombre: 'Recepción', oficio: 'Atiende', tipo: 'chat', instrucciones: '' }]); let visto; m.cerebro.chatear = async (_a, yo, c) => { visto = [yo.nombre, c.sabe]; return { texto: 'Sí', falta: '' }; };
  P.chats = { espera: 1, aprobar: 2 }; P.chat = { id: '11111111-1111-4111-8111-111111111111', clave: 'pchat', visitante: '', sabe: 'Abre a las 8', mensajes: [{ de: 'visita', texto: 'hola' }] }; await p.paso(); await espera(30); assert.equal(P.de('tomarchat').length, 0); assert.equal(p.enlace.chats, 2);
  a.guardar('encendido', true); m.conexion = 'lista'; await p.enlace.chat(); assert.deepEqual(visto, ['Recepción', 'Abre a las 8']); assert.deepEqual(P.de('borradorchat')[0], { id: P_ID, texto: 'Sí', falta: '' }); P.chat = { id: P_ID, clave: 'nadie', sabe: '', mensajes: [] }; await p.enlace.chat(); assert.equal(P.de('soltarchat').length, 1); await p.cerrar(); P.cerrar();
});
const P_ID = '11111111-1111-4111-8111-111111111111';
