// Hace de app de escritorio contra el panel abierto con datos ficticios: node pruebas/conexion.mjs [dirección]
import assert from 'node:assert/strict';
const U = process.argv[2] || 'http://127.0.0.1:4180', clave = (await import('../lib/semilla.js')).CLAVE_PRUEBA;
const pedir = async (a, d = {}, k) => { const r = await fetch(`${U}/api/app/${a}`, { method: 'POST', headers: k ? { authorization: `Bearer ${k}` } : {}, body: typeof d === 'string' ? d : JSON.stringify(d) }); return [r.status, await r.json()]; };
const entrar = (codigo, marca = 'marca-de-prueba-0001') => pedir('entrar', { codigo, correo: 'dueno@ejemplo.com', clave, marca, equipo: 'PC simulado' });
assert.equal((await (await fetch(U + '/api/salud')).json()).ok, true);
let [c, r] = await entrar('FERRE-PRUE'); assert.equal(c, 200, JSON.stringify(r)); const k = r.llave; assert.equal(r.trabaja, false, 'ya trabaja otro computador'); assert.ok(r.validoHasta);
[c, r] = await pedir('latido', { claude: 'conectado', correo: 'falta' }, k); assert.deepEqual([c, r.activa, r.trabaja], [200, true, false]);
[c] = await pedir('tomar', {}, k); assert.equal(c, 403); [c] = await pedir('sincronizar', {}, k); assert.equal(c, 403);
[c] = await pedir('latido', {}, 'inventada'); assert.equal(c, 401); [c] = await pedir('latido'); assert.equal(c, 401); [c] = await pedir('aprobar', {}, k); assert.equal(c, 404); [c] = await pedir('latido', '{mal', k); assert.equal(c, 400); [c] = await pedir('latido', { claude: 'sk-xx' }, k); assert.equal(c, 400);
[c, r] = await entrar('TRANS-PRUE'); assert.deepEqual([c, r.bloqueada], [403, true]);
for (const p of ['/maestro', '/e/BIVOO-PRUE', '/e/BIVOO-PRUE/usuarios']) { const x = await fetch(U + p, { redirect: 'manual' }); assert.ok(x.status === 307 && x.headers.get('location').endsWith(p.startsWith('/maestro') ? '/master' : '/entrar'), `${p} ${x.status}`); }
const csv = await fetch(U + '/e/BIVOO-PRUE/clientes/csv', { redirect: 'manual' }); assert.equal(csv.status, 404); assert.equal(csv.headers.get('x-frame-options'), 'DENY');
[c, r] = await pedir('entrar', { codigo: 'BIVOO-PRUE', correo: 'dueno@ejemplo.com', clave, marca: 'celular-de-prueba-01', equipo: 'Celular simulado', tipo: 'movil' }); assert.deepEqual([c, r.trabaja], [200, false]); const m = r.llave;
[c, r] = await pedir('oficina', {}, m); assert.equal(c, 200); assert.ok(r.agentes.length);
// El celular nunca llega al panel maestro, aunque entre el usuario maestro.
for (const a of ['maestro', 'empresas', 'crear', 'crearEmpresa', 'estadoEmpresa']) { [c] = await pedir(a, {}, m); assert.equal(c, 404, a); }
for (const p of ['/maestro', '/maestro/nueva', '/e/BIVOO-PRUE']) { const x = await fetch(U + p, { redirect: 'manual', headers: { cookie: `panel=${m}`, authorization: `Bearer ${m}` } }); assert.ok(x.status === 307 && x.headers.get('location').endsWith(p.startsWith('/maestro') ? '/master' : '/entrar'), `${p} ${x.status}`); }
await pedir('salir', {}, m); await pedir('salir', {}, k); [c] = await pedir('latido', {}, k); assert.equal(c, 401);
console.log('Conexión de la app: todo correcto');
