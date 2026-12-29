import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
process.env.PANEL_PRUEBA = '1'; delete process.env.DATABASE_URL; if (process.env.PRUEBA_PG) { process.env.DATABASE_URL = process.env.PRUEBA_PG; delete process.env.PANEL_PRUEBA; }
process.env.CODIGO_INICIAL = 'codigo-inicial-de-prueba';
const { Aviso } = await import('../lib/seguridad.js');
const n = await import('../lib/negocio.js'), { q, uno, base } = await import('../lib/db.js'), { huella } = await import('../lib/seguridad.js');
const C = 'clave-de-pruebas', ip = '1', falla = (p, re) => assert.rejects(p, (e) => { assert.match(e.message, re); return true; });
let maestro, dueno, equipo, ver, otra, A, B, app;
const yo = async (codigo, correo) => n.deSesion((await n.entrarWeb({ codigo, correo, clave: C, ip })).llave);
const vacio = { clientes: [], piezas: [], agentes: [], actividad: [], resumen: null };
const cli = (e, estado = 'por_contactar') => ({ externo: e, nombre: 'Cliente ' + e, ciudad: 'Cali', sector: 'x', estado, ultimoContacto: null, sigue: '' });
const pie = (e, cl, cuerpo = 'Hola') => ({ externo: e, clienteExterno: cl, tipo: 'mensaje', titulo: 'M ' + e, detalle: '', asunto: 'As', cuerpo });
const marca = (p) => huella(p.asunto + '\n' + p.cuerpo);

before(async () => {
  await falla(n.configurar({ codigoInicial: 'no', ip }), /no coincide/);
  const cod = await n.configurar({ codigoInicial: process.env.CODIGO_INICIAL, empresa: 'Bi-voo', nombre: 'Yo', correo: 'Yo@Ejemplo.com', clave: C, ip });
  assert.match(cod, /^BIVOO-[A-Z2-9]{4}$/);
  await falla(n.configurar({ codigoInicial: process.env.CODIGO_INICIAL, empresa: 'X', nombre: 'Y', correo: 'y@e.com', clave: C, ip }), /ya está configurado/);
  maestro = await yo(cod, 'yo@ejemplo.com');
  const alta = async (empresa) => { const r = await n.crearEmpresa(maestro, { empresa, nombre: 'Dueño', correo: 'd@ejemplo.com' }); assert.equal(await n.crearClave(r.llave, C), r.codigo); await falla(n.crearClave(r.llave, C), /ya se usó/); return r.codigo; };
  A = await alta('Panadería Ñandú'); B = await alta('Otra'); dueno = await yo(A, 'd@ejemplo.com'); otra = await yo(B, 'd@ejemplo.com');
  for (const [correo, rol] of [['e@ejemplo.com', 'equipo'], ['v@ejemplo.com', 'ver']]) await n.crearClave((await n.invitarUsuario(dueno, { nombre: rol, correo, rol })).llave, C);
  equipo = await yo(A, 'e@ejemplo.com'); ver = await yo(A, 'v@ejemplo.com');
});
after(async () => (await base()).cerrar());
const entrar = (codigo = A, m = 'pc1', correo = 'd@ejemplo.com') => n.entrarApp({ codigo, correo, clave: C, ip, marca: m, equipo: 'PC ' + m });

test('solo el maestro ve, crea y desactiva empresas', async () => {
  assert.equal((await n.empresas(maestro)).length, 3); assert.match(A, /^PANAD-/);
  for (const u of [dueno, equipo, ver]) { await falla(n.empresas(u), /permiso/); await falla(n.crearEmpresa(u, {}), /permiso/); await falla(n.cambiarEstado(u, B, false), /permiso/); }
  await falla(n.cambiarEstado(maestro, maestro.codigo, false), /propia/);
  await assert.rejects(q("UPDATE empresa SET claude='cuenta' WHERE codigo=$1", [A]));
});
test('cada tipo de usuario hace solo lo suyo', async () => {
  await falla(n.ordenar(ver, 'Buscar'), /no permite/); await falla(n.invitarUsuario(equipo, {}), /no permite/); await falla(n.equipos(null), /no permite/);
  await falla(n.quitarUsuario(dueno, dueno.id), /ti mismo/); await falla(n.quitarUsuario(otra, equipo.id), /No existe/); await falla(n.enlaceUsuario(otra, ver.id), /No existe/);
  await falla(n.invitarUsuario(dueno, { nombre: 'x', correo: 'v@ejemplo.com', rol: 'ver' }), /ya tiene usuario/);
});
test('la entrada no revela cuentas y frena los intentos', async () => {
  await falla(n.entrarWeb({ codigo: A, correo: 'nadie@ejemplo.com', clave: 'x', ip }), /no coinciden/); await falla(n.entrarWeb({ codigo: B, correo: 'v@ejemplo.com', clave: C, ip }), /no coinciden/);
  for (let i = 0; i < 8; i++) await falla(n.entrarWeb({ codigo: B, correo: 'd@ejemplo.com', clave: 'mala', ip }), /no coinciden/);
  await falla(n.entrarWeb({ codigo: B, correo: 'd@ejemplo.com', clave: C, ip }), /Demasiados/); await q('DELETE FROM intento');
  assert.ok(!(await q('SELECT clave FROM usuario')).some((u) => u.clave?.includes(C)));
});
test('un solo computador trabaja y los datos no se mezclan', async () => {
  const p1 = await entrar(), p2 = await entrar(A, 'pc2', 'e@ejemplo.com'), pv = await entrar(A, 'pc3', 'v@ejemplo.com'), pb = await entrar(B, 'pc1');
  assert.deepEqual([p1.trabaja, p2.trabaja, pv.trabaja, pb.trabaja], [true, false, false, true]);
  app = await n.deApp(p1.llave, true); await falla(n.deApp(p2.llave, true), /solo consulta/); assert.equal(await n.deSesion(p1.llave), null, 'la llave de la app no abre la web');
  await n.sincronizar(app, { ...vacio, clientes: [cli('1'), cli('2', 'no_contactar')], piezas: [pie('a', '1'), pie('b', '2')] });
  assert.equal((await n.clientes(dueno)).length, 2); assert.equal((await n.clientes(otra)).length, 0); assert.equal((await n.clientes(dueno, { buscar: '%' })).length, 0);
  const p = (await n.piezas(dueno))[0]; await falla(n.pieza(otra, p.id), /No existe/); await falla(n.decidir(otra, p.id, true, {}), /No existe/);
  const [k1, k2, k3] = await n.equipos(dueno); await falla(n.desconectar(otra, k1.id), /No existe/); await falla(n.ponerATrabajar(dueno, k3.id), /Solo ver/);
  await n.ponerATrabajar(dueno, k2.id); await falla(n.deApp(p1.llave, true), /solo consulta/); await n.ponerATrabajar(dueno, k1.id); app = await n.deApp(p1.llave, true);
});
test('nada sale sin aprobación y la baja es permanente', async () => {
  const [a, b] = (await n.piezas(dueno)); const pa = await n.pieza(dueno, a.id), pb = await n.pieza(dueno, b.id);
  assert.equal((await n.aprobadas(app)).length, 0); await falla(n.marcarEnviada(app, 'a'), /no está aprobado/); await assert.rejects(q("UPDATE pieza SET estado='enviada' WHERE id=$1", [a.id]));
  await falla(n.decidir(ver, a.id, true, {}), /no permite/); await falla(n.decidir(dueno, b.id, true, { antes: marca(pb), cuerpo: 'x' }), /no se le escriba/);
  await n.sincronizar(app, { ...vacio, piezas: [pie('a', '1', 'Texto nuevo')] }); await falla(n.decidir(dueno, a.id, true, { antes: marca(pa), cuerpo: 'Hola' }), /cambió/);
  await n.decidir(equipo, a.id, true, { antes: marca(await n.pieza(dueno, a.id)), asunto: 'Nuevo', cuerpo: 'Texto final' }); await falla(n.decidir(dueno, a.id, false), /ya decidió/);
  await n.sincronizar(app, { ...vacio, piezas: [pie('a', '1', 'Cambio de un agente')] }); const [x] = await n.aprobadas(app); assert.deepEqual([x.cuerpo, x.aprobadaPor], ['Texto final', 'equipo']);
  await assert.rejects(q("UPDATE pieza SET cuerpo='otro' WHERE id=$1", [a.id]));
  await n.marcarEnviada(app, 'a'); await falla(n.marcarEnviada(app, 'a'), /ya se envió/); assert.equal((await n.clientes(dueno, { buscar: 'Cliente 1' }))[0].estado, 'contactada');
  await n.sincronizar(app, { ...vacio, clientes: [cli('2', 'por_contactar')] }); assert.equal((await n.clientes(dueno, { estado: 'no_contactar' })).length, 1); await assert.rejects(q("DELETE FROM cliente WHERE externo='2'"));
});
test('las órdenes van en fila, no se repiten y siguen tras un corte', async () => {
  await n.ordenar(dueno, 'Primera'); await n.ordenar(equipo, 'Segunda'); const o = await n.tomarOrden(app); assert.equal(o.texto, 'Primera'); assert.equal((await n.tomarOrden(app)).id, o.id);
  await falla(n.cancelarOrden(dueno, o.id), /ya empezó/); await n.terminarOrden(app, { id: o.id, estado: 'hecha', resultado: 'Listo' }); await falla(n.terminarOrden(app, { id: o.id, estado: 'hecha', resultado: '' }), /ya no es/);
  const s = await n.tomarOrden(app); assert.equal(s.texto, 'Segunda'); const k = (await n.equipos(dueno)).find((e) => e.trabaja); await n.desconectar(dueno, k.id); await falla(n.latido(app, {}).then(() => n.terminarOrden(app, { id: s.id, estado: 'hecha', resultado: '' })), /ya no es/);
  app = await n.deApp((await entrar()).llave, true); assert.equal((await n.tomarOrden(app)).id, s.id);
});
test('al desactivar una empresa se bloquean el panel y la app; los datos quedan', async () => {
  const a = await entrar(), w = (await n.entrarWeb({ codigo: A, correo: 'd@ejemplo.com', clave: C, ip })).llave; assert.ok(await n.deSesion(w)); assert.ok(new Date((await n.latido(await n.deApp(a.llave), {})).validoHasta) > new Date());
  await n.cambiarEstado(maestro, A, false); assert.equal(await n.deSesion(w), null);
  await assert.rejects(n.deApp(a.llave), (e) => e.extra.bloqueada && e.codigo === 403); await assert.rejects(entrar(), (e) => e.extra.bloqueada === true); await falla(n.entrarWeb({ codigo: A, correo: 'd@ejemplo.com', clave: C, ip }), /desactivado/);
  assert.ok((await n.empresas(maestro)).find((e) => e.codigo === A).bloqueo_visto); assert.equal((await uno('SELECT count(*)::int n FROM cliente')).n, 2); assert.equal((await n.deApp((await entrar(B, 'pc1')).llave)).empresa, 'Otra', 'las demás siguen');
  await n.cambiarEstado(maestro, A, true); assert.equal((await n.latido(await n.deApp(a.llave), {})).activa, true); assert.ok(await yo(A, 'd@ejemplo.com'));
});
test('quitar a una persona cierra todo su acceso', async () => {
  const w = (await n.entrarWeb({ codigo: A, correo: 'e@ejemplo.com', clave: C, ip })).llave, a = await entrar(A, 'pc2', 'e@ejemplo.com'); await n.quitarUsuario(dueno, equipo.id);
  assert.equal(await n.deSesion(w), null); await falla(n.deApp(a.llave), /Vuelve a iniciar/); const o = await n.olvide({ codigo: A, correo: 'e@ejemplo.com', ip }); assert.equal(o, null);
});
test('el celular ve la oficina y decide, pero nunca trabaja', async () => {
  await n.ponerATrabajar(dueno, (await n.equipos(dueno)).find((k) => k.nombre === 'PC pc1').id); app = await n.deApp((await entrar()).llave, true); const fecha = new Date().toISOString(), ev = { externo: 'e1', agente: 'Redactora', texto: 'Escribió', fecha };
  await n.sincronizar(app, { ...vacio, agentes: [{ clave: 'redactora', nombre: 'Redactora', oficio: '', estado: 'trabajando', tarea: 'Escribe', avance: 50 }], actividad: [ev, ev], piezas: [pie('m', '1')] });
  const c = await n.entrarApp({ codigo: A, correo: 'd@ejemplo.com', clave: C, ip, marca: 'pc1', equipo: 'Celular', tipo: 'movil' }); assert.equal(c.trabaja, false); assert.ok(await n.deApp((await entrar(B, 'cel')).llave));
  const s = await n.deApp(c.llave); await falla(n.deApp(c.llave, true), /solo consulta/); const o = await n.oficina(s); assert.deepEqual([o.agentes[0].tarea, o.actividad.length], ['Escribe', 1]); assert.equal((await n.oficina(otra)).agentes.length, 0);
  await falla(n.ponerATrabajar(dueno, s.equipo_id), /celular/); await assert.rejects(q('UPDATE equipo SET trabaja=true WHERE id=$1', [s.equipo_id])); await n.ordenar(s, 'Desde el celular');
  const p = (await n.piezas(s)).find((x) => x.estado === 'por_aprobar' && x.titulo === 'M m'); await n.decidir(s, p.id, true, { asunto: p.asunto, cuerpo: p.cuerpo, antes: marca(p) }); assert.ok((await n.aprobadas(app)).some((x) => x.externo === 'm')); assert.equal((await n.resultados(otra)).bitacora.some((b) => /M m/.test(b.accion)), false);
  const cv = await n.deApp((await n.entrarApp({ codigo: A, correo: 'v@ejemplo.com', clave: C, ip, marca: 'cel2', equipo: 'Celular 2', tipo: 'movil' })).llave); await falla(n.ordenar(cv, 'Algo'), /no permite/);
});
test('desde la app no se llega al panel maestro, ni con el usuario maestro', async () => {
  for (const tipo of ['movil', 'escritorio']) {
    const a = await n.entrarApp({ codigo: maestro.codigo, correo: 'yo@ejemplo.com', clave: C, ip, marca: 'maestro-' + tipo, equipo: 'App', tipo }), s = await n.deApp(a.llave), antes = (await n.empresas(maestro)).length;
    assert.equal(await n.deSesion(a.llave), null, 'la llave de la app no abre la web'); assert.ok(!s.maestro);
    await assert.rejects(async () => n.empresas(s), Aviso); await assert.rejects(async () => n.crearEmpresa(s, { empresa: 'Nueva', ciudad: '', nombre: 'Z', correo: 'z@ejemplo.com' }), Aviso);
    await assert.rejects(async () => n.cambiarEstado(s, B, false), Aviso); assert.equal((await n.empresas(maestro)).length, antes);
  }
});
test('la app sabe qué se rechazó y qué espera, y solo retira lo que nadie decidió', async () => {
  const s = await n.deApp((await entrar()).llave, true); await n.sincronizar(s, { ...vacio, piezas: [pie('r1', '1'), pie('r2', '1'), pie('r3', '1')] }); const de = async (e) => (await n.piezas(dueno)).find((p) => p.titulo === 'M ' + e);
  await n.decidir(dueno, (await de('r1')).id, false); const r2 = await de('r2'); await n.decidir(dueno, r2.id, true, { asunto: r2.asunto, cuerpo: r2.cuerpo, antes: marca(r2) });
  assert.ok((await n.rechazadas(s)).includes('r1')); assert.deepEqual((await n.esperan(s)).filter((p) => p.externo.startsWith('r')).map((p) => p.externo), ['r3']);
  await n.sincronizar(s, { ...vacio, retiradas: ['r1', 'r2', 'r3'] }); assert.equal(await de('r3'), undefined); assert.equal((await de('r1')).estado, 'rechazada'); assert.equal((await de('r2')).estado, 'aprobada');
  assert.equal((await n.esperan(await n.deApp((await entrar(B, 'cel')).llave))).length, 0, 'otra empresa no ve nada'); assert.equal((await entrar()).empresa.claude, 'clave');
});
const d = await import('../lib/diseno.js'), M = await import('../public/oficina/modelo.js');
const nuevo = { nombre: 'Contadora', oficio: 'Ordena las cuentas', instrucciones: 'Habla en pesos', color: '#1fa39a', figura: 'gato', accesorio: 'gafas', diario: '', web: true };
test('cada empresa arma su oficina y nadie más la cambia', async () => {
  const a = await d.diseno(ver); assert.equal(a.version, 0); assert.equal(a.equipo.length, 9); assert.equal(M.revisarOficina(a.oficina), ''); const o = { pisos: [{ ...a.oficina.pisos[0], ancho: 18 }] };
  for (const u of [equipo, ver]) { assert.throws(() => d.guardarOficina(u, o, 0), /no permite/); assert.throws(() => d.guardarAgente(u, null, nuevo), /no permite/); assert.throws(() => d.quitarAgente(u, 'demos'), /no permite/); }
  assert.equal((await d.guardarOficina(dueno, o, 0)).version, 1); assert.equal((await d.diseno(ver)).oficina.pisos[0].ancho, 18); assert.equal((await d.diseno(otra)).oficina.pisos[0].ancho, 14);
  await falla(d.guardarOficina(dueno, o, 0), /Otra persona/);
  const p1 = o.pisos[0], uno = (c) => ({ pisos: [{ ...p1, ...c }] }), con = (c) => uno({ muebles: [{ ...p1.muebles[0], ...c }, ...p1.muebles.slice(1)] });
  for (const [malo, re] of [[uno({ ancho: 2 }), /no es válido/], [uno({ piso: 'x' }), /no es válido/], [{ pisos: [] }, /no es válido/], [{ pisos: Array(6).fill(p1) }, /no es válido/], [con({ tipo: 'constructor' }), /no es válido/], [con({ x: 0.7 }), /medio/], [con({ x: 17 }), /sale|Atraviesa|Choca/], [uno({ muebles: [...p1.muebles, { ...p1.muebles[1], id: 'z9', agente: undefined }] }), /Choca/], [uno({ muebles: Array(141).fill(p1.muebles[0]) }), /no es válido/], [null, /no es válido/]]) assert.throws(() => d.guardarOficina(dueno, malo, 1), re);
});
test('los agentes se cambian y se agregan; los nueve de siempre no se pierden', async () => {
  const { clave } = await d.guardarAgente(dueno, null, nuevo); assert.match(clave, /^p[0-9a-f]{12}$/); let e = await d.diseno(ver); assert.equal(e.equipo.length, 10); assert.ok(e.oficina.pisos.some((p) => p.muebles.some((m) => m.agente === clave)), 'tiene puesto'); assert.equal(M.revisarOficina(e.oficina), '');
  await falla(d.guardarAgente(dueno, null, { ...nuevo, nombre: 'contadora' }), /Ya hay/); await falla(d.guardarAgente(dueno, 'nadie', { ...nuevo, nombre: 'Zeta' }), /no existe/); assert.throws(() => d.guardarAgente(dueno, null, { ...nuevo, nombre: '' }), /nombre/); assert.throws(() => d.guardarAgente(dueno, null, { ...nuevo, instrucciones: 'x'.repeat(1501) }), /1500/);
  await d.guardarAgente(dueno, 'redactora', { ...nuevo, nombre: 'Sofía', diario: 'algo' }); const r = (await d.diseno(ver)).equipo.find((a) => a.clave === 'redactora'); assert.equal(r.nombre, 'Sofía'); assert.deepEqual([r.web, r.diario, r.propio], [false, '', false]);
  await d.quitarAgente(dueno, 'redactora'); assert.equal((await d.diseno(ver)).equipo.find((a) => a.clave === 'redactora').nombre, 'Redactora'); await falla(d.quitarAgente(dueno, 'directora'), /no existe/);
  const s = await n.deApp((await entrar()).llave, true), app = await d.disenoApp(s); assert.equal((await n.latido(s, {})).diseno, app.version); assert.equal(app.agentes[0].instrucciones, 'Habla en pesos');
  const inf = { externo: 'i1', clave, titulo: 'Cuentas', texto: 'Todo al día', fecha: new Date().toISOString() }, ag = (c) => ({ clave: c, nombre: c, oficio: '', estado: 'libre', tarea: '', avance: null });
  await n.sincronizar(s, { ...vacio, informes: [inf, inf], agentes: [ag('directora'), ag(clave)] }); await n.sincronizar(s, { ...vacio, agentes: [ag('directora')] }); assert.equal((await d.informes(ver)).length, 1); assert.equal((await d.informes(otra)).length, 0); assert.deepEqual((await n.oficina(ver)).agentes.map((a) => a.clave), ['directora']);
  await d.quitarAgente(dueno, clave); e = await d.diseno(ver); assert.equal(e.equipo.length, 9); assert.ok(!e.oficina.pisos.some((p) => p.muebles.some((m) => m.agente === clave)));
  const mios = []; for (let i = 0; i < 12; i++) mios.push((await d.guardarAgente(dueno, null, { ...nuevo, nombre: 'Agente ' + i })).clave); await falla(d.guardarAgente(dueno, null, nuevo), /hasta 12/); assert.equal(M.revisarOficina((await d.diseno(ver)).oficina), ''); for (const c of mios) await d.quitarAgente(dueno, c);
});

test('se ve quién está activo ahora y dónde, sin correos en la app', async () => {
  await n.crearClave((await n.invitarUsuario(dueno, { nombre: 'Persona', correo: 'p@ejemplo.com', rol: 'equipo' })).llave, C); const equipo = await yo(A, 'p@ejemplo.com');
  const de = async (c) => (await n.usuarios(ver)).find((u) => u.correo === c);
  const ent = await n.entrarWeb({ codigo: A, correo: 'p@ejemplo.com', clave: C, ip }); assert.deepEqual((await de('p@ejemplo.com')).donde, ['panel']);
  await q("UPDATE sesion SET visto=now()-interval '3 minutes' WHERE usuario_id=$1", [equipo.id]); let u = await de('p@ejemplo.com'); assert.deepEqual(u.donde, []); assert.ok(u.visto, 'guarda la última señal');
  assert.equal(await n.presente(ent.llave), true); assert.deepEqual((await de('p@ejemplo.com')).donde, ['panel']); assert.equal(await n.presente('otra'), false);
  await n.salir(ent.llave); assert.deepEqual((await de('p@ejemplo.com')).donde, []); assert.equal(await n.presente(ent.llave), false);
  const l = await n.personas(equipo); assert.equal(l.find((x) => x.yo).nombre, equipo.nombre); assert.ok(!JSON.stringify(l).includes('@')); assert.ok(!(await n.usuarios(otra)).some((x) => x.id === equipo.id), 'cada empresa ve solo su gente');
});
test('cada empresa sube su logo; solo lo cambia quien la dirige y solo ella lo recibe', async () => {
  const d = await import('../lib/diseno.js'), { readFileSync } = await import('node:fs'), png = 'data:image/png;base64,' + readFileSync(new URL('../public/logo.png', import.meta.url)).toString('base64');
  const jefe = await yo(A, 'd@ejemplo.com'), ajeno = await yo(B, 'd@ejemplo.com'), trabaja = { ...jefe, rol: 'equipo' };
  assert.equal((await d.marca(jefe)).logo, null); assert.equal((await d.marca(maestro)).logo, '/logo.png');
  assert.throws(() => d.guardarLogo(trabaja, png), /no permite/);
  for (const malo of ['hola', 'data:image/svg+xml;base64,PHN2Zz4=', 'data:image/png;base64,' + Buffer.alloc(100).toString('base64')]) assert.throws(() => d.guardarLogo(jefe, malo), /no se pudo leer/);
  await d.guardarLogo(jefe, png); assert.match((await d.marca(jefe)).logo, /\/logo\?v=\d+$/); assert.equal((await d.marca(ajeno)).logo, null);
  assert.equal('data:image/png;base64,' + (await d.disenoApp(jefe)).logo, png); assert.equal((await d.disenoApp(ajeno)).logo, null);
  await d.guardarLogo(jefe, ''); assert.equal((await d.disenoApp(jefe)).logo, null);
});
test('los permisos y las funciones los da quien dirige, y llegan solo a su app', async () => {
  const d = await import('../lib/diseno.js'), jefe = await yo(A, 'd@ejemplo.com'), ajeno = await yo(B, 'd@ejemplo.com'), f = { nombre: 'Cotizar', para: 'Precios', pasos: [{ tipo: 'nota', nota: 'Pide el NIT' }, { tipo: 'pulsar', nombre: 'Nuevo' }] }, ag = { nombre: 'Ventas', oficio: 'Vende', instrucciones: '', color: '#d9534a', figura: 'suave', accesorio: 'nada' };
  for (const url of ['http://x.com', 'https://localhost', 'https://192.168.0.1', 'javascript:alert(1)', 'https://a:b@x.com']) await assert.throws(() => d.guardarAgente(jefe, 'ventas', { ...ag, enlaces: [{ url, que: 'mirar' }] }), /Revisa los enlaces/, url);
  await d.guardarAgente(jefe, 'ventas', { ...ag, whatsapp: true, enlaces: [{ url: 'https://tienda.example.com', que: 'mirar' }] }); assert.throws(() => d.guardarFuncion({ ...jefe, rol: 'equipo' }, 'ventas', f), /no permite/); await falla(d.guardarFuncion(jefe, 'nadie', f), /no existe/); assert.throws(() => d.guardarFuncion(jefe, 'ventas', { ...f, pasos: [] }), /al menos un paso/);
  const antes = (await d.disenoApp(jefe)).version; await d.guardarFuncion(jefe, 'ventas', f); await falla(d.guardarFuncion(jefe, 'ventas', f), /ya tiene/); const x = await d.disenoApp(jefe); assert.ok(x.version > antes); assert.equal(x.funciones[0].pasos.length, 2); assert.equal(x.agentes.find((y) => y.clave === 'ventas').whatsapp, true); assert.equal((await d.disenoApp(ajeno)).funciones.length, 0);
  await falla(d.olvidarFuncion(ajeno, x.funciones[0].id), /no existe/); await d.guardarFuncion(jefe, 'ventas', { ...f, nombre: 'Cotizar bien' }, x.funciones[0].id); assert.equal((await d.disenoApp(jefe)).funciones[0].nombre, 'Cotizar bien'); await d.olvidarFuncion(jefe, x.funciones[0].id); assert.equal((await d.disenoApp(jefe)).funciones.length, 0);
});
