import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
process.env.PANEL_PRUEBA = '1'; delete process.env.DATABASE_URL; if (process.env.PRUEBA_PG) { process.env.DATABASE_URL = process.env.PRUEBA_PG; delete process.env.PANEL_PRUEBA; }
process.env.CLAVE_SECRETA ||= 'solo-para-pruebas-'.repeat(3);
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
  const cod = 'BIVOO-2026', E = process.env, inicial = 'clave-inicial-de-entorno', entra = (clave) => n.entrarMaestro({ correo: 'yo@ejemplo.com', clave, ip }); delete E.MAESTRO_ID;
  await falla(entra(C), /Falta la cuenta maestra/); Object.assign(E, { MAESTRO_ID: 'bivoo-2026', MAESTRO_CORREO: 'Yo@Ejemplo.com', MAESTRO_CLAVE: 'corta' }); await falla(entra(C), /10 caracteres/);
  E.MAESTRO_CLAVE = inicial; await falla(entra('otra-clave-cualquiera'), /no coinciden/); const t = (await entra(inicial)).llave; assert.equal((await n.deSesion(t)).maestro, true);
  // Al cambiarla en Mi perfil, la de la variable deja de servir; otra variable tampoco crea otro maestro.
  await n.cambiarClave(await n.deSesion(t), inicial, C, t); await falla(entra(inicial), /no coinciden/); E.MAESTRO_ID = 'OTRO-2026'; await n.asegurarMaestro(); assert.equal((await uno('SELECT count(*)::int n FROM usuario WHERE maestro')).n, 1);
  maestro = await n.deSesion((await entra(C)).llave);
  // Por el acceso de empresas, ni la cuenta maestra llega al panel maestro; y una empresa no entra por el del maestro.
  const comun = await yo(cod, 'yo@ejemplo.com'); assert.equal(comun.maestro, false); await falla(n.empresas(comun), /No tienes permiso/);
  const alta = async (empresa) => { const r = await n.crearEmpresa(maestro, { empresa, nombre: 'Dueño', correo: 'd@ejemplo.com' }); assert.equal(await n.crearClave(r.llave, C), r.codigo); await falla(n.crearClave(r.llave, C), /ya se usó/); return r.codigo; };
  A = await alta('Panadería Ñandú'); B = await alta('Otra'); dueno = await yo(A, 'd@ejemplo.com'); otra = await yo(B, 'd@ejemplo.com'); await falla(n.entrarMaestro({ correo: 'd@ejemplo.com', clave: C, ip }), /no coinciden/);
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
test('cada persona edita su perfil y quien dirige edita el de los demás', async () => {
  const M = maestro, D = { nombre: 'Vera', correo: 'vera@ejemplo.com', rol: 'equipo' }, alta = async (correo) => { await n.crearClave((await n.invitarUsuario(M, { nombre: 'Tmp', correo, rol: 'equipo' })).llave, C); return yo(M.codigo, correo); }, t = await alta('t@ejemplo.com');
  await falla(n.editarUsuario(equipo, ver.id, D), /no permite/); await falla(n.editarUsuario(otra, t.id, D), /No existe/); await falla(n.editarUsuario(M, M.id, D), /Mi perfil/); await falla(n.editarUsuario(M, t.id, { ...D, rol: 'maestro' }), /tipo/); await falla(n.editarUsuario(M, t.id, { ...D, correo: 'yo@ejemplo.com' }), /ya tiene usuario/);
  const j = await alta('j@ejemplo.com'); await n.editarUsuario(M, j.id, { nombre: 'J', correo: 'j@ejemplo.com', rol: 'dueno' }); const jefa = await yo(M.codigo, 'j@ejemplo.com'); await falla(n.editarUsuario(jefa, M.id, D), /No se puede cambiar/); await n.quitarUsuario(M, j.id); await falla(n.editarUsuario(jefa, t.id, D), /no permite/);
  const enlace = (await n.enlaceUsuario(M, t.id)).llave, pc = await entrar(M.codigo, 'pct', 't@ejemplo.com'); assert.equal(pc.trabaja, true); await n.editarUsuario(M, t.id, { ...D, rol: 'ver' }); const v2 = await yo(M.codigo, D.correo); assert.deepEqual([v2.nombre, v2.rol], ['Vera', 'ver']); await falla(n.deApp(pc.llave, true), /solo consulta/); await falla(n.crearClave(enlace, C), /venció/, 'el enlace del correo anterior ya no sirve'); await falla(yo(M.codigo, 't@ejemplo.com'), /no coinciden/);
  await n.guardarMiPerfil(v2, { nombre: 'Vera M', correo: D.correo, rol: 'dueno' }); assert.deepEqual([(await yo(M.codigo, D.correo)).nombre, (await yo(M.codigo, D.correo)).rol], ['Vera M', 'ver']); await falla(n.guardarMiPerfil(v2, { nombre: 'V', correo: 'v2@ejemplo.com' }), /actual no es/); await falla(n.guardarMiPerfil(v2, { nombre: 'V', correo: 'yo@ejemplo.com', actual: C }), /ya tiene usuario/); await n.guardarMiPerfil(v2, { nombre: 'Vera', correo: 'v2@ejemplo.com', actual: C });
  const a = (await n.entrarWeb({ codigo: M.codigo, correo: 'v2@ejemplo.com', clave: C, ip })).llave, b = (await n.entrarWeb({ codigo: M.codigo, correo: 'v2@ejemplo.com', clave: C, ip })).llave, u = await n.deSesion(a), N = 'otra-clave-larga'; await falla(n.cambiarClave(u, 'mala', N, a), /actual no es/); await falla(n.cambiarClave(u, C, 'corta', a), /al menos 10/); await n.cambiarClave(u, C, N, a);
  assert.ok(await n.deSesion(a)); assert.equal(await n.deSesion(b), null, 'se cierran las otras'); await falla(n.entrarWeb({ codigo: M.codigo, correo: 'v2@ejemplo.com', clave: C, ip }), /no coinciden/); assert.ok(await n.entrarWeb({ codigo: M.codigo, correo: 'v2@ejemplo.com', clave: N, ip }));
  await n.quitarUsuario(M, u.id); await q("DELETE FROM equipo WHERE nombre='PC pct'"); await q('DELETE FROM intento');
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
test('el plan decide cuántos computadores trabajan y qué se puede usar', async () => {
  const pl = await import('../lib/planes.js'), d = await import('../lib/diseno.js'), l = await pl.planes(maestro), P = (x) => l.find((p) => p.nombre === x); assert.deepEqual(l.map((p) => p.nombre), ['Básico', 'Startup', 'Pymes', 'Empresarial']); assert.ok((await n.empresas(maestro)).filter((e) => !e.propia).every((e) => e.plan === 'Básico'));
  for (const u of [dueno, ver]) { await falla(pl.planes(u), /permiso/); await falla(pl.guardarPlan(u, P('Básico').id, {}), /permiso/); await falla(pl.ponerPlan(u, A, P('Pymes').id), /permiso/); await falla(pl.borrarPlan(u, P('Pymes').id), /permiso/); }
  await falla(n.invitarUsuario(otra, { nombre: 'a', correo: 'a@ejemplo.com', rol: 'ver' }).then(() => n.invitarUsuario(otra, { nombre: 'b', correo: 'b@ejemplo.com', rol: 'ver' })).then(() => n.invitarUsuario(otra, { nombre: 'c', correo: 'c@ejemplo.com', rol: 'ver' })), /3 usuarios/);
  const base = await d.diseno(otra); await falla(d.guardarOficina(otra, { pisos: base.oficina.pisos }, null), /no incluye/); await falla(d.guardarAgente(otra, null, { nombre: 'Extra', oficio: 'Algo', instrucciones: '', color: '#1fa39a', figura: 'gato', accesorio: 'gafas' }), /no incluye agentes/); await falla(d.guardarFuncion(otra, 'ventas', { nombre: 'Algo', pasos: [{ tipo: 'nota', nota: 'uno' }] }), /no incluye/);
  // Con un computador en el plan, el segundo consulta. Con más, entra solo si el primero comparte sus clientes.
  const e1 = await entrar(B, 'b1'), e2 = await entrar(B, 'b2'), t = async (e) => (await n.deApp(e.llave)).trabaja; await n.ponerATrabajar(otra, (await n.equipos(otra)).find((k) => k.nombre === 'PC b1').id); assert.deepEqual([await t(e1), await t(e2)], [true, false]);
  await pl.ponerPlan(maestro, B, P('Startup').id); const k2 = (await n.equipos(otra)).find((k) => k.nombre === 'PC b2').id; await falla(n.ponerATrabajar(otra, k2), /no comparte sus clientes/); const s1 = await n.deApp(e1.llave); await n.latido(s1, { copia: true }); await n.ponerATrabajar(otra, k2); const s2 = await n.deApp(e2.llave, true); await n.latido(s2, { copia: true });
  const r1 = await n.latido(s1, { copia: true }), r2 = await n.latido(s2, { copia: true }); assert.deepEqual([r1.varios, r1.principal, r2.principal, r1.plan.nombre, r1.plan.trabajan, r1.plan.opciones.ensenar], [true, true, false, 'Startup', 2, 'no']); assert.equal((await entrar(B, 'b3')).trabaja, false); await falla(n.ponerATrabajar(otra, (await n.equipos(otra)).find((k) => k.nombre === 'PC b3').id), /permite 2/);
  // Dos computadores no atienden a la misma empresa, la baja vale para los dos y el límite diario se comparte.
  const h = (x) => huella(x), b1 = 'a'.repeat(12), b2 = 'b'.repeat(12), sale = (s, base, externo, x, limite = 2) => n.pedirSalida(s, { base, externo, huellas: [h(x)], dia: '2030-01-07', limite, cuenta: true });
  await n.contactos(s1, { base: b1, lista: [{ huella: h('uno'), baja: false }, { huella: h('fuera'), baja: true }] }); const aj = (await n.contactos(s2, { base: b2, lista: [{ huella: h('uno'), baja: false }, { huella: h('dos'), baja: false }] })).ajenos; assert.deepEqual(Object.fromEntries(aj), { [h('uno')]: false, [h('fuera')]: true });
  await falla(sale(s2, b2, '2-1', 'uno'), /ya atiende/); await falla(sale(s2, b2, '2-2', 'fuera'), /no se le escriba/); await falla(sale(s1, b1, '1-2', 'fuera'), /no se le escriba/); await sale(s1, b1, '1-1', 'uno'); await sale(s1, b1, '1-1', 'uno'); await sale(s2, b2, '2-3', 'dos'); await falla(sale(s1, b1, '1-3', 'tres'), /límite de 2/); await n.contactos(s1, { base: b1, lista: [{ huella: h('fuera'), baja: false }] }); assert.ok((await n.contactos(s1, { base: b1, lista: [] })).ajenos.some(([k, b]) => k === h('fuera') && b), 'la baja no se quita');
  assert.equal((await n.contactos(app, { base: b1, lista: [] })).ajenos.length, 0, 'otra empresa no ve nada');
  // Cada uno cuenta lo suyo y el panel lo suma.
  const ag = (estado, tarea) => ({ clave: 'ventas', nombre: 'Ventas', oficio: '', estado, tarea, avance: null }), R = (x, m) => ({ nuevas: x, mensajes: m }); await n.sincronizar(s1, { ...vacio, agentes: [ag('trabajando', 'Prepara')], resumen: R([2, 5], [1, 5]) }); await n.sincronizar(s2, { ...vacio, agentes: [ag('libre', '')], resumen: R([3, 5], [1, 5]) }); const g = await n.oficina(otra); assert.deepEqual([g.agentes.length, g.agentes[0].tarea, g.resumen.datos.nuevas, g.resumen.datos.mensajes], [1, 'Prepara', [5, 10], [2, 5]]);
  await n.ordenar(otra, 'Una'); await n.ordenar(otra, 'Dos'); const o1 = await n.tomarOrden(s1), o2 = await n.tomarOrden(s2); assert.notEqual(o1.id, o2.id);
  // Al bajar de plan sobra el último; sus órdenes vuelven a la fila y las del principal siguen.
  await pl.ponerPlan(maestro, B, P('Básico').id); assert.deepEqual([await t(e1), await t(e2)], [true, false]); const os = await n.ordenes(otra); assert.deepEqual([os.find((o) => o.id === o1.id).estado, os.find((o) => o.id === o2.id).estado], ['trabajando', 'en_espera']);
  // Editar el plan cambia a todas sus empresas en el acto.
  const datos = (p, x) => ({ ...p, ...x }); await pl.guardarPlan(maestro, P('Pymes').id, datos(P('Pymes'), { nombre: 'Pyme' })); await falla(pl.guardarPlan(maestro, null, datos(P('Pymes'), { nombre: 'básico' })), /Ya hay/); await falla(pl.guardarPlan(maestro, null, datos(P('Pymes'), { nombre: 'X1', equipos: 0 })), /1 a 50/); await falla(pl.borrarPlan(maestro, P('Básico').id), /empresas con ese plan/); await falla(pl.ponerPlan(maestro, maestro.codigo, P('Básico').id), /propia/);
  await pl.guardarPlan(maestro, null, datos(P('Básico'), { nombre: 'Prueba', permisos: { movil: false } })); const nuevoPlan = (await pl.planes(maestro)).find((p) => p.nombre === 'Prueba'); await pl.ponerPlan(maestro, B, nuevoPlan.id); const cel = () => n.entrarApp({ codigo: B, correo: 'd@ejemplo.com', clave: C, ip, marca: 'celb', equipo: 'Cel', tipo: 'movil' }); await falla(cel(), /app móvil/); await pl.ponerPlan(maestro, B, P('Empresarial').id); assert.ok((await cel()).llave); await pl.borrarPlan(maestro, nuevoPlan.id);
  await pl.ponerPlan(maestro, A, P('Empresarial').id); assert.equal((await d.diseno(ver)).version, 0);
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
test('un sitio se da, se edita y se quita a varios agentes de una vez', async () => {
  const d = await import('../lib/diseno.js'), jefe = await yo(A, 'd@ejemplo.com'), ajeno = await yo(B, 'd@ejemplo.com'), de = async (c, j = jefe) => (await d.diseno(j)).equipo.find((a) => a.clave === c).enlaces || [], s = { url: 'https://sitio.example.com', que: 'mirar precios' }, tenia = await de('ventas'), antes = (await d.diseno(jefe)).equipo.find((a) => a.clave === 'analista');
  assert.throws(() => d.guardarSitio({ ...jefe, rol: 'equipo' }, { ...s, claves: ['ventas'] }), /no permite/); for (const url of ['http://x.com', 'https://192.168.0.1']) assert.throws(() => d.guardarSitio(jefe, { ...s, url, claves: ['ventas'] }), /Revisa los enlaces/); await falla(d.guardarSitio(jefe, { ...s, claves: ['nadie'] }), /no existe/);
  await d.guardarSitio(jefe, { ...s, claves: ['ventas', 'analista'] }); assert.deepEqual(await de('ventas'), [...tenia, s]); assert.deepEqual(await de('analista'), [s]); assert.deepEqual(await de('analista', ajeno), []); const x = (await d.diseno(jefe)).equipo.find((a) => a.clave === 'analista'); assert.deepEqual([x.nombre, x.oficio, x.color, x.figura], [antes.nombre, antes.oficio, antes.color, antes.figura]);
  const otro = { url: 'https://sitio.example.com', que: 'mirar y anotar precios' }; await d.guardarSitio(jefe, { ...otro, claves: ['analista'], antes: s }); assert.deepEqual(await de('ventas'), tenia); assert.deepEqual(await de('analista'), [otro]);
  for (let i = 0; i < 9; i++) await d.guardarSitio(jefe, { url: `https://s${i}.example.com`, que: 'mirar', claves: ['analista'] }); await falla(d.guardarSitio(jefe, { url: 'https://uno-mas.example.com', que: 'mirar', claves: ['analista'] }), /ya tiene 10/);
  await d.guardarSitio(jefe, { ...otro, claves: [], antes: otro }); assert.equal((await de('analista')).length, 9); await d.quitarAgente(jefe, 'analista');
});
test('lo que el plan deja de incluir se guarda, pero la app no lo recibe', async () => {
  const pl = await import('../lib/planes.js'), d = await import('../lib/diseno.js'), l = await pl.planes(maestro), P = (x) => l.find((p) => p.nombre === x).id, jefe = await yo(A, 'd@ejemplo.com'), ag = { nombre: 'Demos', oficio: 'Muestras', instrucciones: '', color: '#c9b8f5', figura: 'gato', accesorio: 'gafas' };
  await d.guardarAgente(jefe, 'demos', { ...ag, whatsapp: true, carpeta: true, enlaces: [{ url: 'https://tienda.example.com', que: 'mirar' }] }); const { clave } = await d.guardarAgente(jefe, null, { ...ag, nombre: 'Propio' }); await d.guardarFuncion(jefe, 'demos', { nombre: 'Algo', pasos: [{ tipo: 'nota', nota: 'uno' }] }); const v = (await d.disenoApp(jefe)).version;
  await pl.ponerPlan(maestro, A, P('Básico')); let x = await d.disenoApp(jefe), y = x.agentes.find((a) => a.clave === 'demos'); assert.ok(x.version > v); assert.deepEqual([y.whatsapp, y.carpeta, y.enlaces, x.funciones.length, x.agentes.some((a) => a.clave === clave)], [false, true, [], 0, false]); assert.equal(M.revisarOficina(x.oficina), '');
  await d.guardarAgente(jefe, 'demos', { ...ag, instrucciones: 'nuevo' }); await pl.ponerPlan(maestro, A, P('Empresarial')); x = await d.disenoApp(jefe); y = x.agentes.find((a) => a.clave === 'demos'); assert.deepEqual([y.whatsapp, y.enlaces.length, y.instrucciones, x.funciones.length, x.agentes.some((a) => a.clave === clave)], [true, 1, 'nuevo', 1, true]);
});
test('plan, maestro y empresa deciden cada opción en ese orden', async () => {
  const pl = await import('../lib/planes.js'), P = Object.fromEntries((await pl.planes(maestro)).map((p) => [p.nombre, p.id])), jefe = await yo(B, 'd@ejemplo.com'), s = await n.deApp((await entrar(B, 'op1')).llave), v = async (x = s) => (await n.latido(x, { copia: true })).plan;
  await pl.ponerPlan(maestro, B, P['Básico']); let r = await v(); assert.deepEqual([r.opciones.clientes, r.opciones.ensenar, r.ocultas], ['si', 'no', []]);
  // La empresa apaga y oculta lo suyo, pero no enciende lo que su plan no trae.
  await pl.guardarOpciones(jefe, { clientes: { activa: false, escritorio: true, movil: true }, contenido: { activa: true, escritorio: false, movil: true }, ensenar: { activa: true }, plan: { activa: false, escritorio: true, movil: true } }); r = await v(); assert.deepEqual([r.opciones.clientes, r.opciones.contenido, r.opciones.ensenar, r.opciones.plan, r.ocultas], ['apagada', 'si', 'no', 'si', ['contenido']]);
  // El maestro manda sobre el plan y sobre la empresa, y su decisión sigue al cambiar de plan.
  await pl.guardarExtras(maestro, B, { ensenar: 'si', contenido: 'no', logo: 'cualquiera' }); r = await v(); assert.deepEqual([r.opciones.ensenar, r.opciones.contenido, r.opciones.logo], ['si', 'no', 'si']); await pl.guardarOpciones(jefe, { contenido: { activa: true, escritorio: true, movil: true } }); r = await v(); assert.deepEqual([r.opciones.contenido, r.ocultas], ['no', ['contenido']], 'lo bloqueado no se toca');
  await pl.ponerPlan(maestro, B, P.Empresarial); assert.equal((await v()).opciones.contenido, 'no'); await pl.guardarExtras(maestro, B, {}); assert.equal((await v()).opciones.contenido, 'si');
  for (const u of [jefe, dueno]) await falla(pl.guardarExtras(u, B, { chat: 'si' }), /permiso/); await falla(pl.guardarOpciones(ver, {}), /no permite/); await falla(pl.guardarExtras(maestro, maestro.codigo, {}), /propia/);
  // Apagar el celular lo saca de verdad; al encenderlo vuelve.
  const cel = await n.entrarApp({ codigo: B, correo: 'd@ejemplo.com', clave: C, ip, marca: 'op-cel', equipo: 'Cel', tipo: 'movil' }); await pl.guardarOpciones(jefe, { movil: { activa: false }, clientes: { activa: true, escritorio: true, movil: false } }); await falla(n.deApp(cel.llave), /apagó/); await pl.guardarOpciones(jefe, { movil: { activa: true } }); assert.deepEqual((await v(await n.deApp(cel.llave))).ocultas, ['clientes']); await pl.guardarOpciones(jefe, { clientes: { activa: true, escritorio: true, movil: true }, contenido: { activa: true, escritorio: true, movil: true } });
});
test('la guía dice lo que cada empresa tiene de verdad', async () => {
  const { guia, buscarEnGuia, OPCIONES } = await import('../public/oficina/guia.js'), pl = await import('../lib/planes.js'), plan = pl.resumenPlan(await pl.planDe(otra.empresa_id), 'escritorio', 2), con = (x) => guia({ en: 'panel', empresa: 'X', codigo: 'X-1', rol: 'dueno', agentes: [{ nombre: 'Ana', oficio: 'Vende', propio: true }], plan: { ...plan, ...x } }), tema = (g, id) => g.grupos.flatMap((y) => y.temas).find((t) => t.id === id);
  assert.match(tema(con({}), 'plan').titulo, /Empresarial/); assert.match(tema(con({}), 'equipos').texto[0], /permite 15 y hoy trabajan 2/); assert.equal(tema(con({ opciones: { ...plan.opciones, chat: 'no' } }), 'chat').estado, 'no'); assert.equal(buscarEnGuia(con({}), 'disenar pisos').length, 1); assert.equal(buscarEnGuia(con({}), 'zzz').length, 0);
  for (const en of ['panel', 'app', 'maestro']) { const g = guia({ en, plan: en === 'app' ? null : plan, planes: await pl.planes(maestro) }), ids = g.grupos.flatMap((y) => y.temas.map((t) => t.id)); assert.equal(new Set(ids).size, ids.length); } assert.equal(new Set(OPCIONES.map(([k]) => k)).size, OPCIONES.length);
});
test('el consumo se suma por período, por computador y sin contar doble', async () => {
  const { consumo } = await import('../lib/consumo.js'), s = await n.deApp((await entrar(B, 'gasto')).llave), jefe = await yo(B, 'd@ejemplo.com'), G = (e) => ({ entrada: e, salida: 1, memoria: 0, llamadas: 1 }), dia = (d, e, clave = 'ventas') => ({ dia: d, clave, nombre: 'Ventas', ...G(e) }), manda = (base, dias) => n.sincronizar(s, { ...vacio, consumo: { base: base.repeat(12), dias, tareas: [{ externo: 't1', clave: 'ventas', nombre: 'Ventas', titulo: 'Una', fecha: '2031-03-05T10:00:00.000Z', ...G(7) }] } });
  // 5 de marzo de 2031 es miércoles.
  await manda('a', [dia('2031-03-05', 9), dia('2031-03-03', 9), dia('2031-03-02', 9), dia('2031-02-10', 9), dia('2030-12-31', 9)]); await manda('a', [dia('2031-03-05', 19)]); await manda('a', [dia('2031-03-05', 19)]); await manda('b', [dia('2031-03-05', 4)]);
  const c = await consumo(jefe, '2031-03-05'), v = c.agentes[0]; assert.deepEqual([v.hoy, v.semana, v.mes, v.ano], [25, 35, 45, 55]); assert.equal(c.dias.at(-1).n, 25); assert.equal(c.tareas.length, 2); assert.equal((await consumo(dueno, '2031-03-05')).agentes.length, 0, 'otra empresa no lo ve');
});
test('la empresa decide el plan del día y la clave de IA, y la clave se guarda cifrada', async () => {
  const T = await import('../lib/trabajo.js'), jefe = await yo(B, 'd@ejemplo.com'), propia = maestro, K = `sk-ant-api03-${'a'.repeat(40)}WXYZ`, m = { ...T.METAS_BASE, empresasPorDia: '7' }; const s = await n.deApp((await entrar(B, 'tr')).llave);
  assert.deepEqual((await n.latido(s, {})).trabajo, { plan: 'app', metas: null, ia: 'app', marca: null }); await falla(T.trabajo({ ...jefe, rol: 'equipo' }).catch((e) => { throw e; }), /no permite/); await falla(T.guardarMetas(jefe, { plan: 'panel', metas: { ...m, inicio: 2 } }), /hora de inicio/); await T.guardarMetas(jefe, { plan: 'panel', metas: m }); assert.equal((await n.latido(s, {})).trabajo.metas.empresasPorDia, 7); await T.guardarMetas(jefe, { plan: 'app' }); assert.equal((await n.latido(s, {})).trabajo.metas, null); assert.equal((await T.trabajo(jefe)).metas.empresasPorDia, 7, 'las recuerda');
  await falla(T.guardarIa(jefe, { ia: 'panel' }), /Escribe la clave/); await falla(T.guardarIa(jefe, { ia: 'panel', clave: 'hola' }), /no parece/); await falla(T.guardarIa(propia, { ia: 'panel', clave: K }), /sin claves/); await assert.rejects(q("UPDATE empresa SET ia_clave='x' WHERE propia"));
  await T.guardarIa(jefe, { ia: 'panel', clave: K }); const [g] = await q('SELECT ia_clave,trabajo FROM empresa WHERE id=$1', [jefe.empresa_id]); assert.ok(!JSON.stringify(g).includes('aaaa')); const v = await T.trabajo(jefe); assert.deepEqual([v.hay, v.pista], [true, 'WXYZ']); assert.ok(!JSON.stringify(v).includes('aaaa')); const l = (await n.latido(s, {})).trabajo; assert.equal(l.ia, 'panel'); assert.ok(l.marca && !JSON.stringify(l).includes('aaaa'));
  assert.equal((await T.claveIa(s)).clave, K); assert.equal((await T.claveIa({ ...s, tipo: 'movil' })).clave, null); const [ot] = await q('SELECT empresa_id FROM usuario u JOIN empresa e ON e.id=u.empresa_id WHERE NOT e.propia AND e.id<>$1 LIMIT 1', [jefe.empresa_id]); if (ot) { await q("UPDATE empresa SET ia_clave=$2,trabajo='{\"ia\":\"panel\"}' WHERE id=$1", [ot.empresa_id, g.ia_clave]); await falla(T.claveIa({ ...s, empresa_id: ot.empresa_id }), /no se puede leer/); await q("UPDATE empresa SET ia_clave=NULL,trabajo='{}' WHERE id=$1", [ot.empresa_id]); }
  await T.guardarIa(jefe, { ia: 'app' }); assert.equal((await q('SELECT ia_clave FROM empresa WHERE id=$1', [jefe.empresa_id]))[0].ia_clave, null); assert.equal((await T.claveIa(s)).clave, null); assert.ok(!JSON.stringify(await q('SELECT * FROM bitacora')).includes('sk-ant'));
});
test('el sector y los objetivos encienden solo lo que sirve, y la empresa lo cambia', async () => {
  const pl = await import('../lib/planes.js'), { MODELOS, SECTORES, OBJETIVOS } = await import('../lib/sectores.js'), d = await import('../lib/diseno.js'); for (const [t, o, m] of Object.values(SECTORES)) { assert.ok(t && o.every((x) => OBJETIVOS[x]) && m.every((x) => MODELOS[x])); }
  await falla(n.crearEmpresa(maestro, { empresa: 'Sector', nombre: 'D', correo: 'd@ejemplo.com', sector: 'x' }), /sector/); await falla(n.crearEmpresa(maestro, { empresa: 'Sector', nombre: 'D', correo: 'd@ejemplo.com', sector: 'salud', objetivos: [] }), /objetivo/);
  const r = await n.crearEmpresa(maestro, { empresa: 'Clínica Sector', nombre: 'D', correo: 'd@ejemplo.com', sector: 'salud', objetivos: ['atender'] }), [e] = await q('SELECT id,opciones,perfil FROM empresa WHERE codigo=$1', [r.codigo]), u = { empresa_id: e.id, rol: 'dueno', nombre: 'D' }; assert.equal(e.perfil.sector, 'salud'); assert.deepEqual(Object.keys(e.opciones).sort(), ['carpetas', 'clientes', 'contenido', 'ensenar', 'navegador']); assert.equal(e.opciones.contenido.activa, false);
  await falla(pl.guardarPerfil({ ...u, rol: 'equipo' }, { sector: 'salud', objetivos: ['redes'] }), /no permite/); await q("UPDATE empresa SET opciones=opciones||'{\"contenido\":{\"activa\":false,\"movil\":false}}' WHERE id=$1", [e.id]); await pl.guardarPerfil(u, { sector: 'comercio', objetivos: ['redes'] }); const p = await pl.planDe(e.id); assert.deepEqual(p.opciones.contenido, { movil: false }); assert.equal(p.opciones.chat.activa, false); assert.deepEqual((await pl.perfilDe(u)).objetivos, ['redes']);
  for (const m of Object.values(MODELOS)) { assert.ok(m.nombre.length <= 40 && m.oficio.length <= 160 && !/env[ií]a |cobra /i.test(m.oficio)); }
});
test('el flujo de WhatsApp se guarda en orden, y las claves de sus conexiones no salen al panel', async () => {
  const F = await import('../lib/flujo.js'), d = await import('../lib/diseno.js'), jefe = await yo(B, 'd@ejemplo.com'), ajeno = await yo(A, 'd@ejemplo.com'), s = await n.deApp((await entrar(B, 'flujo')).llave), ag = { nombre: 'Ventanilla', oficio: 'Atiende', instrucciones: '', color: '#1fa39a', figura: 'gato', accesorio: 'gafas', whatsapp: true }, c = { nombre: 'Pedidos', que: 'Estado', url: 'https://api.example.com/p/{Número de pedido}', encabezado: 'X-Api-Key', clave: 'Bearer SUPERSECRETA' };
  const { clave } = await d.guardarAgente(jefe, null, ag); for (const url of ['http://api.example.com/x', 'https://localhost/x', 'https://{x}.example.com/', 'https://10.0.0.1/x', 'https://api.example.com/{x']) await falla(F.guardarConexion(jefe, null, { ...c, url }), /empieza por https/); await falla(F.guardarConexion(jefe, null, { ...c, encabezado: 'Host' }), /encabezado/); await falla((async () => F.guardarConexion({ ...jefe, rol: 'equipo' }, null, c))(), /no permite/);
  await F.guardarConexion(jefe, null, c); const [k] = await F.conexiones(jefe); assert.equal(k.con_clave, true); assert.ok(!JSON.stringify([k, await q('SELECT * FROM conexion'), await d.disenoApp(s)]).includes('SUPERSECRETA')); assert.equal((await F.clavesConexion(s)).claves[k.id], c.clave); assert.deepEqual((await F.clavesConexion({ ...s, tipo: 'movil' })).claves, {}); assert.deepEqual(await F.conexiones(ajeno), []);
  const con = { tipo: 'consultar', conexion: k.id }, pide = { tipo: 'pedir', datos: [{ nombre: 'numero de pedido', clase: 'codigo' }] }; await falla(F.guardarFlujo(jefe, clave, [con, pide]), /hace falta pedir antes/); await falla((async () => F.guardarFlujo(jefe, clave, [{ tipo: 'imagen', archivo: '../x.png' }]))(), /Paso 1/); await falla(F.guardarFlujo(ajeno, clave, [pide]), /permiso/); await F.guardarFlujo(jefe, clave, [pide, con, { tipo: 'responder', texto: 'Dile el estado' }]);
  await d.guardarAgente(jefe, clave, { ...ag, oficio: 'Atiende mejor' }); const v = await d.disenoApp(s); assert.equal(v.agentes.find((x) => x.clave === clave).flujo.length, 3, 'editar la ficha no borra el flujo'); assert.equal(v.conexiones[0].id, k.id);
  await falla(F.guardarConexion(jefe, k.id, { ...c, clave: '', url: 'https://otro.example.com/{numero de pedido}' }), /otra vez su clave/); await falla(F.guardarConexion(jefe, k.id, { ...c, clave: '', url: 'https://api.example.com/{cedula}' }), /no pide antes/); await F.guardarConexion(jefe, k.id, { ...c, clave: '', nombre: 'Mis pedidos' }); assert.equal((await F.clavesConexion(s)).claves[k.id], c.clave); await falla(F.guardarConexion(ajeno, k.id, c), /ya no existe/); await falla(F.quitarConexion(jefe, k.id), /La usa el flujo/); await F.guardarFlujo(jefe, clave, []); await F.quitarConexion(jefe, k.id); await d.quitarAgente(jefe, clave);
});
test('los documentos del chat se leen, se buscan y son solo de su empresa', async () => {
  const { deflateRawSync } = await import('node:zlib'), D = await import('../lib/documentos.js'), c = await import('../lib/chat.js'), d = await import('../lib/diseno.js'), jefe = await yo(B, 'd@ejemplo.com'), ajeno = await yo(A, 'd@ejemplo.com'), B8 = (s) => Buffer.from(s);
  const word = (x) => { const n = B8('word/document.xml'), z = deflateRawSync(B8(x)), l = Buffer.alloc(30), k = Buffer.alloc(46), f = Buffer.alloc(22); l.writeUInt32LE(0x04034b50); l.writeUInt16LE(8, 8); l.writeUInt16LE(n.length, 26); k.writeUInt32LE(0x02014b50); k.writeUInt16LE(8, 10); k.writeUInt32LE(z.length, 20); k.writeUInt16LE(n.length, 28); f.writeUInt32LE(0x06054b50); f.writeUInt16LE(1, 10); f.writeUInt32LE(30 + n.length + z.length, 16); return Buffer.concat([l, n, z, k, n, f]); };
  assert.equal(await D.leerDocumento('a.docx', word('<w:p><w:t>Envíos &amp; entregas</w:t></w:p><w:p><w:t>Llegan en 3 días</w:t></w:p>')), 'Envíos & entregas\nLlegan en 3 días');
  const pdf = '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 300]/Contents 4 0 R/Resources<</Font<</F 5 0 R>>>>>>endobj 4 0 obj<</Length 56>>stream\nBT /F 12 Tf 20 200 Td (La garantia dura doce meses) Tj ET\nendstream endobj 5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj trailer<</Root 1 0 R>>'; assert.match(await D.leerDocumento('g.pdf', B8(pdf)), /garantia dura doce meses/);
  assert.match(await D.leerDocumento('viejo.txt', Buffer.from('Atención los sábados por la mañana', 'latin1')), /Atención los sábados/); for (const [n, b] of [['a.exe', 'x'.repeat(50)], ['a.pdf', 'no es un pdf de verdad'], ['a.docx', 'tampoco es un word'], ['a.txt', 'corto']]) await assert.rejects(D.leerDocumento(n, B8(b)), (e) => e.name === 'Aviso' || /documento|Sube/.test(e.message), n);
  for (const p of D.trocear(`${'Una frase cualquiera. '.repeat(300)}\n\n${'x'.repeat(2500)}`)) assert.ok(p.length <= 900);
  const { clave } = await d.guardarAgente(jefe, null, { nombre: 'Mostrador', oficio: 'Atiende', instrucciones: '', color: '#1fa39a', figura: 'gato', accesorio: 'gafas', tipo: 'chat' }), relleno = Array.from({ length: 60 }, (_, i) => `Producto ${i}. Tornillo de acero número ${i} para madera, caja de cien unidades con empaque resistente.\nSe vende por caja cerrada y no por unidad suelta en ninguna sede.`).join('\n\n');
  await D.guardarDocumento(jefe, clave, 'Catálogo.txt', B8(`${relleno}\n\nDevoluciones. Recibimos cambios durante treinta días con la factura.\n\n${relleno}`)); const r = await D.buscarEnDocumentos(jefe.empresa_id, clave, '¿Puedo hacer una devolución o un cambio?'); assert.match(r, /treinta días con la factura/); assert.match(r, /^\[Catálogo\.txt\]/); assert.ok(r.length < 9000);
  assert.equal(await D.buscarEnDocumentos(ajeno.empresa_id, clave, 'devolución'), ''); assert.deepEqual(await D.documentos(ajeno, clave), []); const [x] = await D.documentos(jefe, clave); await falla(D.quitarDocumento(ajeno, x.id), /ya no está/); await falla(D.guardarDocumento({ ...jefe, rol: 'equipo' }, clave, 'a.txt', B8('x'.repeat(50))), /no permite/); await falla(D.guardarDocumento(ajeno, clave, 'a.txt', B8('texto largo de sobra para guardar')), /no existe/);
  assert.equal((await D.guardarDocumento(jefe, clave, 'Catálogo.txt', B8('Abrimos los domingos de 9 a 1, con parqueadero.'))).cambio, true); assert.equal((await D.documentos(jefe, clave)).length, 1); assert.match(await D.buscarEnDocumentos(jefe.empresa_id, clave, 'hola'), /domingos/);
  const [k] = (await c.chats(jefe)).filter((y) => y.clave === clave); await c.guardarChat(jefe, clave, { ...k.config, sabe: 'Somos una ferretería.' }, true); await c.escribirChat(await c.chatPublico(k.id), { texto: '¿Abren el domingo?' }, { ip: '31' }); const s = await n.deApp((await entrar(B, 'docs')).llave), t = await c.tomarChat(s); assert.match(t.sabe, /^Somos una ferretería\.\n\nDe los documentos de la empresa:\n\[Catálogo\.txt\]\nAbrimos los domingos/); await c.soltarChat(s, { id: t.id });
  await D.quitarDocumento(jefe, x.id).catch(() => {}); await d.quitarAgente(jefe, clave);
});
test('el chat de la web: nada llega al visitante sin una persona, y cada visitante ve solo lo suyo', async () => {
  const c = await import('../lib/chat.js'), d = await import('../lib/diseno.js'), pl = await import('../lib/planes.js'), jefe = await yo(B, 'd@ejemplo.com'), s = await n.deApp((await entrar(B, 'gasto')).llave), v = { ip: '9', sitio: 'x' }, ag = { nombre: 'Recepción', oficio: 'Atiende la web', instrucciones: '', color: '#c9b8f5', figura: 'gato', accesorio: 'gafas', tipo: 'chat' };
  const { clave } = await d.guardarAgente(jefe, null, ag), [k] = await c.chats(jefe), F = { ...k.config, sabe: 'SECRETO INTERNO. Abrimos a las 8.', sitios: ['tienda.example.com', 'http://localhost:3000/x'], rapidas: [{ p: '¿Horario?', r: 'Desde las 8.' }] }; assert.match(k.id, /^ch_[0-9a-f]{24}$/); assert.equal(k.clave, clave);
  await falla(c.chatPublico(k.id), /no está disponible/); await falla(c.guardarChat(jefe, clave, { ...F, sitios: ['javascript:1'] }, true), /no es válido/); await falla(c.guardarChat(dueno, clave, F, true), /no existe/); await c.guardarChat(jefe, clave, F, true); const p = await c.chatPublico(k.id); assert.deepEqual(p.config.sitios, ['https://tienda.example.com', 'http://localhost:3000']); assert.doesNotMatch(JSON.stringify(p.ver), /SECRETO/);
  const a = await c.escribirChat(p, { texto: '¿Abren hoy?', nombre: 'Ana' }, v), b = await c.escribirChat(p, { rapida: 0 }, v); assert.deepEqual(b.mensajes.map((m) => m.texto), ['¿Horario?', 'Desde las 8.']); assert.equal((await n.latido(s, {})).chats.espera, 1); await falla(c.leerChat(p, { llave: 'x' }), /terminó/); assert.equal((await c.leerChat(p, { llave: b.llave })).mensajes.length, 2);
  // El agente redacta; el visitante no lo ve hasta que una persona lo envía.
  const t = await c.tomarChat(s); assert.deepEqual([t.clave, t.mensajes.length, t.visitante], [clave, 1, 'Ana']); assert.equal(await c.tomarChat(s), null); await c.borradorChat(s, { id: t.id, texto: 'Sí, desde las 8.', falta: '' }); assert.equal((await c.leerChat(p, { llave: a.llave })).mensajes.length, 1); assert.equal(await c.chatsEsperan(jefe.empresa_id), 1);
  await assert.rejects(q("UPDATE chat_mensaje SET estado='enviado' WHERE estado='por_aprobar'")); await falla(c.responderChat(ver, t.id, 'x'), /no permite/); await falla(c.responderChat(dueno, t.id, 'x'), /no existe/); const visto = a.mensajes[0].id;
  // Si llega algo nuevo, el borrador viejo ya no se puede mandar sin leer.
  const otro = await c.escribirChat(p, { llave: a.llave, texto: '¿Y el domingo?' }, v); await falla(c.responderChat(jefe, t.id, 'Sí', visto), /escribió algo más/); const t2 = await c.tomarChat(s); await c.escribirChat(p, { llave: a.llave, texto: 'Hola?' }, v); await c.borradorChat(s, { id: t2.id, texto: 'viejo', falta: '' }); assert.ok(!(await c.conversaciones(jefe)).find((x) => x.id === t.id).mensajes.some((m) => m.texto === 'viejo'));
  await c.responderChat(jefe, t.id, 'No abrimos los domingos.'); const l = (await c.leerChat(p, { llave: a.llave, desde: otro.mensajes[0].id })).mensajes; assert.deepEqual(l.map((m) => m.texto), ['Hola?', 'No abrimos los domingos.']); assert.equal(await c.chatsEsperan(jefe.empresa_id), 0);
  await falla((async () => { for (let i = 0; i < 45; i++) await c.escribirChat(p, { rapida: 0 }, { ip: 'pesado' }); })(), /Demasiados/); assert.equal((await c.conversaciones(dueno)).length, 0);
  // Sin plan, apagado o sin agente, el enlace deja de responder.
  await pl.guardarExtras(maestro, B, { chat: 'no' }); await falla(c.chatPublico(k.id), /no está disponible/); assert.equal(await c.tomarChat(s), null); await pl.guardarExtras(maestro, B, {}); await n.cambiarEstado(maestro, B, false); await falla(c.chatPublico(k.id), /no está disponible/); await n.cambiarEstado(maestro, B, true); const j2 = await yo(B, 'd@ejemplo.com'); await c.borrarConversacion(j2, t.id); await falla(c.leerChat(p, { llave: a.llave }), /terminó/); await d.quitarAgente(j2, clave); await falla(c.chatPublico(k.id), /no está disponible/);
});

test('la página de descarga dice la versión que de verdad se descarga', async () => {
  const { versionDe } = await import('../lib/instalador.js'), b = 'https://github.com/x/y/releases/download/';
  assert.equal(versionDe(b + 'escritorio-v1.1.0/a.exe'), '1.1.0'); assert.equal(versionDe(b + 'v1.0.0/a.exe'), '1.0.0');
  for (const x of [null, '', 'https://github.com/login', b + 'movil-v2.0.0/a.exe']) assert.equal(versionDe(x), null);
});
