// Todas las reglas del panel. Cada consulta filtra por empresa_id: una empresa nunca ve datos de otra.
import { q, uno, tx } from './db.js';
import { Aviso, cifrarClave, comprobarClave, correoValido, crearCodigo, huella, limpiarCodigo, limpiarCorreo, llave, revisarClave, texto } from './seguridad.js';
import { ROLES, puede } from './permisos.js';
import { exigirPlan, resumenPlan, planDe } from './planes.js';
import { chatsDe } from './chat.js';
import { guardarConsumo } from './consumo.js';

const DIAS_WEB = 14, DIAS_APP = 90, DIAS_INVITACION = 7;
export const horasSinInternet = () => Math.min(168, Math.max(1, Number(process.env.HORAS_SIN_INTERNET) || 24));
export const anotar = (c, empresa, quien, accion) => c('INSERT INTO bitacora(empresa_id,quien,accion) VALUES($1,$2,$3)', [empresa, quien, accion]);
const uuid = (v) => { if (!/^[0-9a-f-]{36}$/i.test(String(v))) throw new Aviso('No existe.', 404); return v; };
const numero = (v) => { if (!/^\d{1,15}$/.test(String(v))) throw new Aviso('No existe.', 404); return v; };

/* ---------- Entrada ---------- */
export async function contar(clave, tope, minutos) {
  const f = await uno(`INSERT INTO intento VALUES($1,1,now()+$2*interval '1 minute')
    ON CONFLICT(clave) DO UPDATE SET veces=CASE WHEN intento.hasta<now() THEN 1 ELSE intento.veces+1 END, hasta=CASE WHEN intento.hasta<now() THEN excluded.hasta ELSE intento.hasta END RETURNING veces`, [huella(clave), minutos]);
  if (f.veces > tope) throw new Aviso('Demasiados intentos. Espera 15 minutos y prueba de nuevo.', 429);
}
async function abrirSesion(usuario, dias, equipo = null, maestra = false) {
  const t = llave();
  await q('DELETE FROM sesion WHERE vence<now()'); await q('DELETE FROM intento WHERE hasta<now()');
  await q("INSERT INTO sesion(huella,usuario_id,equipo_id,vence,visto,maestra) VALUES($1,$2,$3,now()+$4*interval '1 day',now(),$5)", [huella(t), usuario, equipo, dias, maestra]); await q('UPDATE usuario SET visto=now() WHERE id=$1', [usuario]);
  return t;
}
async function identificar({ codigo, correo, clave, ip }) {
  codigo = limpiarCodigo(codigo); correo = limpiarCorreo(correo);
  await contar(`ip:${ip}`, 60, 15); await contar(`u:${codigo}:${correo}`, 8, 15);
  const u = await uno('SELECT u.*, e.activa, e.codigo, e.claude, e.nombre AS empresa FROM usuario u JOIN empresa e ON e.id=u.empresa_id WHERE e.codigo=$1 AND u.correo=$2', [codigo, correo]);
  if (!(await comprobarClave(clave, u?.clave))) throw new Aviso('El ID, el correo o la contraseña no coinciden.', 401);
  await q('DELETE FROM intento WHERE clave=$1', [huella(`u:${codigo}:${correo}`)]);
  return u;
}
export async function entrarWeb(d) {
  const u = await identificar(d);
  if (!u.activa) throw new Aviso('El acceso de tu empresa está desactivado. Escribe a tu proveedor.', 403, { bloqueada: true });
  await q('UPDATE usuario SET ultima_entrada=now() WHERE id=$1', [u.id]);
  return { llave: await abrirSesion(u.id, DIAS_WEB), codigo: u.codigo, dias: DIAS_WEB };
}
/** La entrada del maestro, aparte de la de las empresas: solo correo y contraseña. */
export async function entrarMaestro({ correo, clave, ip }) {
  correo = limpiarCorreo(correo); await contar(`ip:${ip}`, 60, 15); await contar(`m:${correo}`, 8, 15); await asegurarMaestro();
  const u = await uno('SELECT id,clave FROM usuario WHERE maestro AND correo=$1', [correo]); if (!(await comprobarClave(clave, u?.clave))) throw new Aviso('El correo o la contraseña no coinciden.', 401);
  await q('DELETE FROM intento WHERE clave=$1', [huella(`m:${correo}`)]); await q('UPDATE usuario SET ultima_entrada=now() WHERE id=$1', [u.id]); return { llave: await abrirSesion(u.id, DIAS_WEB, null, true), dias: DIAS_WEB };
}
/** Persona de una sesión web, o null. Una empresa desactivada pierde el acceso en el acto. */
export async function deSesion(t) {
  if (!t) return null;
  return uno(`SELECT u.id, u.nombre, u.correo, u.rol, (u.maestro AND s.maestra) maestro, u.empresa_id, e.codigo, e.nombre AS empresa, e.propia, e.claude FROM sesion s JOIN usuario u ON u.id=s.usuario_id JOIN empresa e ON e.id=u.empresa_id
    WHERE s.huella=$1 AND s.vence>now() AND s.equipo_id IS NULL AND e.activa`, [huella(t)]);
}
/** Señal de que la persona tiene el panel a la vista. Sin sesión válida devuelve false. */
export async function presente(t) { const yo = await deSesion(t); if (!yo) return false; await q('UPDATE sesion SET visto=now() WHERE huella=$1', [huella(t)]); await q('UPDATE usuario SET visto=now() WHERE id=$1', [yo.id]); return true; }
export const salir = (t) => q('DELETE FROM sesion WHERE huella=$1', [huella(t || '')]);

let maestroListo = false;
/** La cuenta maestra sale de las variables de entorno, una sola vez. Cuando existe, esas variables ya no cuentan: vale la contraseña que la persona ponga en Mi perfil. */
export async function asegurarMaestro() {
  if (maestroListo) return; if (await uno('SELECT 1 FROM usuario WHERE maestro')) { maestroListo = true; return; }
  const { MAESTRO_ID, MAESTRO_CORREO, MAESTRO_CLAVE, MAESTRO_NOMBRE, MAESTRO_EMPRESA } = process.env, codigo = limpiarCodigo(MAESTRO_ID);
  if (!MAESTRO_CORREO || !MAESTRO_CLAVE) throw new Aviso('Falta la cuenta maestra: escribe MAESTRO_CORREO y MAESTRO_CLAVE en EasyPanel e implementa otra vez.', 503);
  if (codigo && !/^[A-Z0-9][A-Z0-9-]{3,19}$/.test(codigo)) throw new Aviso('MAESTRO_ID debe tener de 4 a 20 letras, números o guiones, sin espacios ni tildes.', 503);
  if (MAESTRO_CLAVE.length < 10) throw new Aviso('MAESTRO_CLAVE debe tener al menos 10 caracteres.', 503);
  revisarClave(MAESTRO_CLAVE); const c = await cifrarClave(MAESTRO_CLAVE), v = correoValido(MAESTRO_CORREO), nombre = texto(MAESTRO_NOMBRE || 'Administrador', 'tu nombre'), empresa = texto(MAESTRO_EMPRESA || 'Bi-voo', 'el nombre de la empresa');
  await tx(async (x) => {
    await x('LOCK TABLE usuario IN SHARE ROW EXCLUSIVE MODE'); if ((await x('SELECT 1 FROM usuario WHERE maestro')).length) return;
    const [e] = await x("INSERT INTO empresa(codigo,nombre,claude,propia) VALUES($1,$2,'cuenta',true) RETURNING id", [codigo || await codigoLibre(x, empresa), empresa]);
    await x("INSERT INTO usuario(empresa_id,correo,nombre,rol,maestro,clave) VALUES($1,$2,$3,'dueno',true,$4)", [e.id, v, nombre, c]); await anotar(x, e.id, nombre, 'Creó la cuenta maestra');
  }); maestroListo = true;
}

/* ---------- Invitaciones y contraseñas ---------- */
async function invitar(x, usuario) {
  const t = llave(); await x('DELETE FROM invitacion WHERE usuario_id=$1', [usuario]);
  await x("INSERT INTO invitacion VALUES($1,$2,now()+$3*interval '1 day')", [huella(t), usuario, DIAS_INVITACION]); return t;
}
export const verInvitacion = (t) => uno('SELECT u.id, u.nombre, u.correo, e.nombre AS empresa, e.codigo FROM invitacion i JOIN usuario u ON u.id=i.usuario_id JOIN empresa e ON e.id=u.empresa_id WHERE i.huella=$1 AND i.vence>now() AND e.activa', [huella(t)]);
export async function crearClave(t, clave) {
  revisarClave(clave); const c = await cifrarClave(clave);
  return tx(async (x) => {
    const [i] = await x('DELETE FROM invitacion WHERE huella=$1 AND vence>now() RETURNING usuario_id', [huella(t)]);
    if (!i) throw new Aviso('Este enlace ya se usó o venció. Pide uno nuevo.', 410);
    await x('DELETE FROM sesion WHERE usuario_id=$1', [i.usuario_id]);
    const [u] = await x('UPDATE usuario SET clave=$2 WHERE id=$1 RETURNING empresa_id,nombre', [i.usuario_id, c]);
    await anotar(x, u.empresa_id, u.nombre, 'Creó su contraseña');
    return (await x('SELECT codigo FROM empresa WHERE id=$1', [u.empresa_id]))[0].codigo;
  });
}
/** Devuelve la invitación si la cuenta existe. Quien llama siempre muestra el mismo mensaje. */
export async function olvide({ codigo, correo, ip }) {
  await contar(`olv:${ip}`, 10, 15); await contar(`olv:${limpiarCodigo(codigo)}:${limpiarCorreo(correo)}`, 3, 15);
  const u = await uno('SELECT u.id,u.nombre,u.correo,e.nombre AS empresa,e.codigo FROM usuario u JOIN empresa e ON e.id=u.empresa_id WHERE e.codigo=$1 AND u.correo=$2 AND e.activa', [limpiarCodigo(codigo), limpiarCorreo(correo)]);
  return u && { ...u, llave: await tx((x) => invitar(x, u.id)) };
}

/* ---------- Panel maestro ---------- */
export const soloMaestro = (yo) => { if (!yo?.maestro) throw new Aviso('No tienes permiso.', 403); };
async function codigoLibre(x, nombre) { for (let i = 0; i < 20; i++) { const c = crearCodigo(nombre); if (!(await x('SELECT 1 FROM empresa WHERE codigo=$1', [c])).length) return c; } throw new Error('Sin ID libre'); }
/** El maestro ve el estado de cada empresa, no sus clientes ni sus mensajes. */
export async function empresas(yo) {
  soloMaestro(yo);
  return q(`SELECT e.id,e.codigo,e.nombre,e.ciudad,e.claude,e.propia,e.activa,e.desactivada_en,e.plan_id,e.extras,e.opciones,p.permisos,p.nombre plan,p.equipos plan_equipos,
    (SELECT count(*)::int FROM equipo k WHERE k.empresa_id=e.id AND k.trabaja) trabajan,
    (SELECT count(*)::int FROM usuario u WHERE u.empresa_id=e.id) usuarios,
    (SELECT count(*)::int FROM equipo k WHERE k.empresa_id=e.id) equipos,
    (SELECT max(visto) FROM equipo k WHERE k.empresa_id=e.id) visto,
    (SELECT max(bloqueo_visto) FROM equipo k WHERE k.empresa_id=e.id) bloqueo_visto,
    EXISTS(SELECT 1 FROM usuario u WHERE u.empresa_id=e.id AND u.rol='dueno' AND u.clave IS NOT NULL) aceptada
    FROM empresa e LEFT JOIN plan p ON p.id=e.plan_id ORDER BY e.propia DESC, e.creada`);
}
export async function crearEmpresa(yo, d) {
  soloMaestro(yo); const n = texto(d.empresa, 'el nombre de la empresa'), p = texto(d.nombre, 'el nombre de la persona'), c = correoValido(d.correo), { opcionesPara, perfilValido } = await import('./planes.js'), perfil = perfilValido(d);
  return tx(async (x) => {
    const [pl] = await x("SELECT id FROM plan WHERE $1='' OR id::text=$1 ORDER BY orden,nombre LIMIT 1", [String(d.plan || '')]); if (!pl) throw new Aviso('Elige un plan.');
    const codigo = await codigoLibre(x, n), [e] = await x('INSERT INTO empresa(codigo,nombre,ciudad,plan_id,perfil,opciones) VALUES($1,$2,$3,$4,$5::jsonb,$6::jsonb) RETURNING id', [codigo, n, String(d.ciudad || '').trim().slice(0, 80), pl.id, JSON.stringify(perfil || {}), JSON.stringify(perfil ? opcionesPara(perfil) : {})]);
    const [u] = await x("INSERT INTO usuario(empresa_id,correo,nombre,rol) VALUES($1,$2,$3,'dueno') RETURNING id", [e.id, c, p]);
    await anotar(x, e.id, yo.nombre, 'Creó la empresa'); return { codigo, empresa: n, nombre: p, correo: c, llave: await invitar(x, u.id) };
  });
}
export async function cambiarEstado(yo, codigo, activa) {
  soloMaestro(yo);
  return tx(async (x) => {
    const [e] = await x('SELECT id,propia,activa FROM empresa WHERE codigo=$1 FOR UPDATE', [limpiarCodigo(codigo)]);
    if (!e) throw new Aviso('Esa empresa no existe.', 404); if (e.propia) throw new Aviso('Tu propia empresa no se puede desactivar.');
    if (e.activa === activa) return;
    await x('UPDATE empresa SET activa=$2, desactivada_en=CASE WHEN $2 THEN NULL ELSE now() END WHERE id=$1', [e.id, activa]);
    if (!activa) { // se cierran las entradas web; la app conserva su llave solo para enterarse del bloqueo
      await x('DELETE FROM sesion WHERE equipo_id IS NULL AND usuario_id IN (SELECT id FROM usuario WHERE empresa_id=$1)', [e.id]);
      await x("UPDATE orden SET estado='en_espera', equipo_id=NULL, actualizada=now() WHERE empresa_id=$1 AND estado='trabajando'", [e.id]);
    }
    await anotar(x, e.id, yo.nombre, activa ? 'Activó la empresa' : 'Desactivó la empresa');
  });
}
/** Enlace nuevo para la persona que dirige una empresa, solo si todavía no ha creado su contraseña. */
export async function reinvitarDueno(yo, codigo) {
  soloMaestro(yo);
  const u = await uno("SELECT u.id,u.nombre,u.correo,e.nombre AS empresa,e.codigo FROM usuario u JOIN empresa e ON e.id=u.empresa_id WHERE e.codigo=$1 AND e.activa AND u.rol='dueno' AND u.clave IS NULL ORDER BY u.creado LIMIT 1", [limpiarCodigo(codigo)]);
  if (!u) throw new Aviso('Esa persona ya creó su contraseña.'); return { ...u, llave: await tx((x) => invitar(x, u.id)) };
}

/* ---------- Panel de una empresa ---------- */
export const exigir = (yo, permiso) => { if (!yo || !puede(yo.rol, permiso)) throw new Aviso('Tu tipo de usuario no permite hacer esto.', 403); };
const PIEZA = "SELECT p.id,p.tipo,p.titulo,p.detalle,p.asunto,p.cuerpo,p.estado,p.decidida_por,p.decidida_en,p.enviada_en,p.creada,p.cliente_externo,c.nombre cliente,c.estado='no_contactar' baja FROM pieza p LEFT JOIN cliente c ON c.empresa_id=p.empresa_id AND c.externo=p.cliente_externo";
/** Primero todo lo que espera decisión; después, lo último decidido. */
export async function piezas(yo) { exigir(yo, 'ver'); return q(PIEZA + " WHERE p.empresa_id=$1 ORDER BY (p.estado='por_aprobar') DESC, CASE WHEN p.estado='por_aprobar' THEN p.id END, p.decidida_en DESC LIMIT 200", [yo.empresa_id]); }
export async function ordenes(yo) { exigir(yo, 'ver'); return q("SELECT o.id,o.texto,o.estado,o.resultado,o.pedida_por,o.creada,o.actualizada,k.nombre equipo FROM orden o LEFT JOIN equipo k ON k.id=o.equipo_id WHERE o.empresa_id=$1 AND o.estado<>'cancelada' ORDER BY o.id DESC LIMIT 200", [yo.empresa_id]); }
/** Junta el avance de los computadores que trabajan. Las empresas nuevas suman sus metas; lo demás es una sola meta para todos. */
function sumar(l) {
  if (!l.length) return null; const hoy = l.filter((r, i) => !i || Date.now() - new Date(r.actualizado) < 12 * 3600e3), datos = {};
  for (const { datos: d } of hoy) for (const [k, [llevas, meta]] of Object.entries(d)) { const [a, b] = datos[k] || [0, 0]; datos[k] = [a + llevas, k === 'nuevas' ? b + meta : Math.max(b, meta)]; }
  return { datos, actualizado: l[0].actualizado };
}
export async function general(yo) {
  exigir(yo, 'ver'); const e = yo.empresa_id;
  const [l, trabajan] = await Promise.all([q('SELECT r.datos,r.actualizado FROM resumen r JOIN equipo k ON k.id=r.equipo_id AND k.trabaja WHERE r.empresa_id=$1 ORDER BY r.actualizado DESC', [e]), q('SELECT nombre,visto,estado FROM equipo WHERE empresa_id=$1 AND trabaja ORDER BY visto DESC NULLS LAST', [e])]);
  return { resumen: sumar(l), equipo: trabajan[0] || null, trabajan };
}
export const pendientes = async (yo) => (await uno("SELECT count(*)::int n FROM pieza WHERE empresa_id=$1 AND estado='por_aprobar'", [yo.empresa_id])).n;
/** La oficina en vivo, para el panel y la app móvil. */
export async function oficina(yo) {
  exigir(yo, 'ver'); const e = yo.empresa_id;
  const [g, agentes, actividad] = await Promise.all([general(yo), q("SELECT * FROM (SELECT DISTINCT ON (g.clave) g.clave,g.nombre,g.oficio,g.estado,g.tarea,g.avance,g.actualizado,g.orden,k.nombre equipo FROM agente g JOIN equipo k ON k.id=g.equipo_id AND k.trabaja WHERE g.empresa_id=$1 ORDER BY g.clave,(g.estado='trabajando' AND k.visto>now()-interval '3 minutes') DESC,k.visto DESC NULLS LAST) t ORDER BY orden,clave", [e]), q('SELECT id::text,agente,texto,fecha FROM actividad WHERE empresa_id=$1 ORDER BY fecha DESC,id DESC LIMIT 60', [e])]);
  return { ...g, agentes, actividad };
}
export async function resultados(yo) {
  exigir(yo, 'ver'); const e = yo.empresa_id;
  const [estados, mes, bitacora] = await Promise.all([q('SELECT estado,count(*)::int n FROM cliente WHERE empresa_id=$1 GROUP BY estado', [e]),
    uno(`SELECT (SELECT count(*)::int FROM pieza WHERE empresa_id=$1 AND tipo='mensaje' AND enviada_en>now()-interval '30 days') mensajes,(SELECT count(*)::int FROM pieza WHERE empresa_id=$1 AND tipo='contenido' AND estado IN ('aprobada','enviada') AND decidida_en>now()-interval '30 days') contenido,(SELECT count(*)::int FROM orden WHERE empresa_id=$1 AND estado='hecha' AND actualizada>now()-interval '30 days') ordenes`, [e]),
    puede(yo.rol, 'administrar') ? q('SELECT id::text,quien,accion,fecha FROM bitacora WHERE empresa_id=$1 ORDER BY id DESC LIMIT 40', [e]) : []]);
  return { estados: Object.fromEntries(estados.map((x) => [x.estado, x.n])), mes, bitacora };
}
export async function ordenar(yo, t) {
  exigir(yo, 'ordenar'); const v = texto(t, 'la orden', 1000, 3);
  if ((await uno("SELECT count(*)::int n FROM orden WHERE empresa_id=$1 AND estado IN ('en_espera','trabajando')", [yo.empresa_id])).n >= 20) throw new Aviso('Ya hay 20 órdenes en la fila. Espera a que terminen o cancela alguna.');
  await q('INSERT INTO orden(empresa_id,texto,pedida_por) VALUES($1,$2,$3)', [yo.empresa_id, v, yo.nombre]);
}
export async function cancelarOrden(yo, id) {
  exigir(yo, 'ordenar'); if (!(await uno("UPDATE orden SET estado='cancelada',actualizada=now() WHERE id=$1 AND empresa_id=$2 AND estado='en_espera' RETURNING id", [numero(id), yo.empresa_id]))) throw new Aviso('Esa orden ya empezó o terminó.');
}
export async function pieza(yo, id) {
  exigir(yo, 'ver'); const p = await uno('SELECT p.*, c.nombre cliente, c.estado cliente_estado FROM pieza p LEFT JOIN cliente c ON c.empresa_id=p.empresa_id AND c.externo=p.cliente_externo WHERE p.id=$1 AND p.empresa_id=$2', [numero(id), yo.empresa_id]);
  if (!p) throw new Aviso('No existe.', 404); return p;
}
export async function decidir(yo, id, aprobar, { asunto, cuerpo, antes } = {}) {
  exigir(yo, 'aprobar');
  return tx(async (x) => {
    const [p] = await x('SELECT * FROM pieza WHERE id=$1 AND empresa_id=$2 FOR UPDATE', [numero(id), yo.empresa_id]);
    if (!p) throw new Aviso('No existe.', 404); if (p.estado !== 'por_aprobar') throw new Aviso('Alguien ya decidió sobre esto.', 409);
    if (aprobar && antes !== huella(p.asunto + '\n' + p.cuerpo)) throw new Aviso('El texto cambió mientras lo leías. Recarga la página y léelo otra vez.', 409);
    if (aprobar && p.cliente_externo && (await x("SELECT 1 FROM cliente WHERE empresa_id=$1 AND externo=$2 AND estado='no_contactar'", [yo.empresa_id, p.cliente_externo])).length) throw new Aviso('Esa empresa pidió que no se le escriba más.');
    const c = aprobar ? texto(cuerpo, 'el texto', 5000) : p.cuerpo, a = aprobar ? String(asunto ?? '').trim().slice(0, 200) : p.asunto;
    await x('UPDATE pieza SET estado=$2,asunto=$3,cuerpo=$4,decidida_por=$5,decidida_en=now() WHERE id=$1', [p.id, aprobar ? 'aprobada' : 'rechazada', a, c, yo.nombre]);
    await anotar(x, yo.empresa_id, yo.nombre, `${aprobar ? 'Aprobó' : 'Rechazó'}: ${p.titulo}`);
  });
}
export async function clientes(yo, { buscar = '', estado = '', ciudad = '' } = {}, todos = false) {
  exigir(yo, 'ver');
  const b = String(buscar).slice(0, 80).replace(/[\\%_]/g, '\\$&');
  return q(`SELECT id,externo,nombre,ciudad,sector,estado,ultimo_contacto,sigue,aprobo FROM cliente WHERE empresa_id=$1 AND ($2='' OR nombre ILIKE '%'||$2||'%') AND ($3='' OR estado=$3) AND ($4='' OR ciudad=$4) ORDER BY actualizado DESC, id DESC LIMIT ${todos ? 100000 : 500}`, [yo.empresa_id, b, String(estado), String(ciudad)]);
}
/** donde: en qué está ahora mismo (panel, escritorio, movil). Vacío si no hay señal en los últimos 2 minutos. */
export async function usuarios(yo) {
  exigir(yo, 'ver');
  return q(`SELECT u.id,u.nombre,u.correo,u.rol,u.maestro,u.ultima_entrada,u.visto,u.clave IS NOT NULL activo,
    COALESCE((SELECT jsonb_agg(DISTINCT COALESCE(k.tipo,'panel')) FROM sesion s LEFT JOIN equipo k ON k.id=s.equipo_id WHERE s.usuario_id=u.id AND s.vence>now() AND s.visto>now()-interval '2 minutes'),'[]'::jsonb) donde
    FROM usuario u WHERE u.empresa_id=$1 ORDER BY u.creado`, [yo.empresa_id]);
}
/** Las personas de la empresa para la app: sin correos. */
export const personas = async (s) => (await usuarios(s)).map((u) => ({ nombre: u.nombre, rol: u.rol, yo: u.id === s.id, invitada: !u.activo, donde: u.donde, visto: u.visto }));
export async function invitarUsuario(yo, d) {
  exigir(yo, 'administrar'); const n = texto(d.nombre, 'el nombre'), c = correoValido(d.correo); if (!Object.hasOwn(ROLES, d.rol)) throw new Aviso('Elige el tipo de usuario.');
  return tx(async (x) => {
    await x('SELECT id FROM empresa WHERE id=$1 FOR UPDATE', [yo.empresa_id]); const plan = await planDe(yo.empresa_id, x), hay = await x('SELECT correo FROM usuario WHERE empresa_id=$1', [yo.empresa_id]);
    if (hay.length >= plan.usuarios && !hay.some((u) => u.correo === c)) throw new Aviso(`Tu plan ${plan.nombre} incluye ${plan.usuarios === 1 ? '1 usuario' : `${plan.usuarios} usuarios`}.`);
    const [u] = await x('INSERT INTO usuario(empresa_id,correo,nombre,rol) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING id', [yo.empresa_id, c, n, d.rol]);
    if (!u) throw new Aviso('Ese correo ya tiene usuario en tu empresa.'); await anotar(x, yo.empresa_id, yo.nombre, `Invitó a ${n} (${ROLES[d.rol]})`);
    return { nombre: n, correo: c, empresa: yo.empresa, codigo: yo.codigo, llave: await invitar(x, u.id) };
  });
}
export async function enlaceUsuario(yo, id) {
  exigir(yo, 'administrar'); const u = await uno('SELECT id,nombre,correo,maestro FROM usuario WHERE id=$1 AND empresa_id=$2', [uuid(id), yo.empresa_id]);
  if (!u) throw new Aviso('No existe.', 404); if (u.maestro && u.id !== yo.id) throw new Aviso('No tienes permiso.', 403);
  return { ...u, empresa: yo.empresa, codigo: yo.codigo, llave: await tx(async (x) => { await anotar(x, yo.empresa_id, yo.nombre, `Creó un enlace nuevo para ${u.nombre}`); return invitar(x, u.id); }) };
}
/** Pide la contraseña de hoy antes de cambiar con qué se entra. */
async function confirmarClave(yo, clave) {
  await contar(`clave:${yo.id}`, 8, 15); const u = await uno('SELECT clave FROM usuario WHERE id=$1', [yo.id]);
  if (!(await comprobarClave(clave || '', u?.clave))) throw new Aviso('La contraseña actual no es correcta.'); await q('DELETE FROM intento WHERE clave=$1', [huella(`clave:${yo.id}`)]);
}
const sinRepetir = (e) => { throw e.code === '23505' ? new Aviso('Ese correo ya tiene usuario en tu empresa.') : e; };
/** Cada persona cambia su nombre y su correo, no su tipo. */
export async function guardarMiPerfil(yo, d) {
  if (!yo) throw new Aviso('No tienes permiso.', 403); const n = texto(d.nombre, 'tu nombre'), c = correoValido(d.correo); if (c !== yo.correo) await confirmarClave(yo, d.actual);
  return tx(async (x) => {
    await x('UPDATE usuario SET nombre=$2,correo=$3 WHERE id=$1', [yo.id, n, c]); if (c !== yo.correo) await x('DELETE FROM invitacion WHERE usuario_id=$1', [yo.id]);
    if (n !== yo.nombre || c !== yo.correo) await anotar(x, yo.empresa_id, n, 'Cambió sus datos');
  }).catch(sinRepetir);
}
/** Cierra las demás sesiones, también las de la app. sesion: la que está usando ahora. */
export async function cambiarClave(yo, actual, nueva, sesion) {
  if (!yo) throw new Aviso('No tienes permiso.', 403); revisarClave(nueva); await confirmarClave(yo, actual); const c = await cifrarClave(nueva);
  await tx(async (x) => { await x('UPDATE usuario SET clave=$2 WHERE id=$1', [yo.id, c]); await x('DELETE FROM sesion WHERE usuario_id=$1 AND huella<>$2', [yo.id, huella(sesion || '')]); await x('DELETE FROM invitacion WHERE usuario_id=$1', [yo.id]); await anotar(x, yo.empresa_id, yo.nombre, 'Cambió su contraseña'); });
}
/** Quien dirige cambia los datos y el tipo de los demás. Los suyos, en su perfil: así siempre queda alguien que dirige. */
export async function editarUsuario(yo, id, d) {
  exigir(yo, 'administrar'); if (id === yo.id) throw new Aviso('Tus datos se cambian en Mi perfil.'); const n = texto(d.nombre, 'el nombre'), c = correoValido(d.correo); if (!Object.hasOwn(ROLES, d.rol)) throw new Aviso('Elige el tipo de usuario.');
  return tx(async (x) => {
    await x('SELECT id FROM empresa WHERE id=$1 FOR UPDATE', [yo.empresa_id]); if ((await x('SELECT rol FROM usuario WHERE id=$1', [yo.id]))[0]?.rol !== 'dueno') throw new Aviso('Tu tipo de usuario no permite hacer esto.', 403);
    const [u] = await x('SELECT id,nombre,correo,rol,maestro FROM usuario WHERE id=$1 AND empresa_id=$2 FOR UPDATE', [uuid(id), yo.empresa_id]);
    if (!u) throw new Aviso('No existe.', 404); if (u.maestro) throw new Aviso('No se puede cambiar a esa persona.', 403);
    await x('UPDATE usuario SET nombre=$2,correo=$3,rol=$4 WHERE id=$1', [u.id, n, c, d.rol]); if (c !== u.correo) await x('DELETE FROM invitacion WHERE usuario_id=$1', [u.id]);
    if (d.rol === 'ver') for (const k of await x('SELECT id FROM equipo WHERE usuario_id=$1 AND trabaja', [u.id])) await soltar(x, k.id);
    const que = [n !== u.nombre && 'el nombre', c !== u.correo && 'el correo', d.rol !== u.rol && `el tipo a ${ROLES[d.rol]}`].filter(Boolean); if (que.length) await anotar(x, yo.empresa_id, yo.nombre, `Cambió ${que.join(', ')} de ${n}`);
  }).catch(sinRepetir);
}
export async function quitarUsuario(yo, id) {
  exigir(yo, 'administrar'); if (id === yo.id) throw new Aviso('No puedes quitarte a ti mismo.');
  return tx(async (x) => {
    const [u] = await x('SELECT id,nombre,maestro FROM usuario WHERE id=$1 AND empresa_id=$2 FOR UPDATE', [uuid(id), yo.empresa_id]);
    if (!u) throw new Aviso('No existe.', 404); if (u.maestro) throw new Aviso('No se puede quitar a esa persona.', 403);
    for (const k of await x('SELECT id FROM equipo WHERE usuario_id=$1 AND trabaja', [u.id])) await soltar(x, k.id);
    await x('DELETE FROM usuario WHERE id=$1', [u.id]); await anotar(x, yo.empresa_id, yo.nombre, `Quitó a ${u.nombre}`);
  });
}
export async function equipos(yo) { exigir(yo, 'ver'); return q('SELECT k.id,k.nombre,k.tipo,k.trabaja,k.trabaja AND k.trabaja_desde=(SELECT min(trabaja_desde) FROM equipo z WHERE z.empresa_id=k.empresa_id AND z.trabaja) principal,k.visto,k.estado,u.nombre usuario, EXISTS(SELECT 1 FROM sesion s WHERE s.equipo_id=k.id AND s.vence>now()) conectado FROM equipo k LEFT JOIN usuario u ON u.id=k.usuario_id WHERE k.empresa_id=$1 ORDER BY k.trabaja DESC,k.trabaja_desde,k.creado', [yo.empresa_id]); }
export async function ponerATrabajar(yo, id) {
  exigir(yo, 'administrar');
  return tx(async (x) => {
    await x('SELECT id FROM empresa WHERE id=$1 FOR UPDATE', [yo.empresa_id]);
    const [k] = await x("SELECT k.id,k.nombre FROM equipo k JOIN usuario u ON u.id=k.usuario_id WHERE k.id=$1 AND k.empresa_id=$2 AND u.rol<>'ver' AND k.tipo='escritorio' AND EXISTS(SELECT 1 FROM sesion s WHERE s.equipo_id=k.id AND s.vence>now())", [uuid(id), yo.empresa_id]);
    if (!k) throw new Aviso('Ese computador no puede trabajar: es un celular, su usuario es «Solo ver» o cerró la sesión.');
    const plan = await planDe(yo.empresa_id, x), l = await trabajando(x, yo.empresa_id); if (l.some((y) => y.id === k.id)) return;
    // Con un solo computador en el plan, el nuevo reemplaza al anterior.
    if (plan.equipos === 1) for (const y of l) await soltar(x, y.id);
    else if (l.length >= plan.equipos) throw new Aviso(`Tu plan ${plan.nombre} permite ${plan.equipos} computadores trabajando a la vez. Pon otro en consulta primero.`);
    else { const sin = l.find((y) => !y.copia); if (sin) throw new Aviso(`${sin.nombre} todavía no comparte sus clientes con el panel. Ábrelo, cierra sesión, entra otra vez y acepta copiar. Así no le escriben dos veces a la misma empresa.`); }
    await empezar(x, k.id); await anotar(x, yo.empresa_id, yo.nombre, `Puso a trabajar a ${k.nombre}`);
  });
}
export async function ponerEnConsulta(yo, id) {
  exigir(yo, 'administrar');
  return tx(async (x) => {
    await x('SELECT id FROM empresa WHERE id=$1 FOR UPDATE', [yo.empresa_id]); const [k] = await x('SELECT id,nombre FROM equipo WHERE id=$1 AND empresa_id=$2 AND trabaja', [uuid(id), yo.empresa_id]); if (!k) throw new Aviso('Ese computador ya no estaba trabajando.');
    await soltar(x, k.id); await anotar(x, yo.empresa_id, yo.nombre, `Dejó en consulta a ${k.nombre}`);
  });
}
const trabajando = (x, empresa) => x("SELECT id,nombre,COALESCE((estado->>'copia')::boolean,false) copia FROM equipo WHERE empresa_id=$1 AND trabaja ORDER BY trabaja_desde,id", [empresa]);
const empezar = (x, equipo) => x('UPDATE equipo SET trabaja=true,trabaja_desde=clock_timestamp() WHERE id=$1', [equipo]);
/** El computador que trabajaba devuelve sus órdenes a la fila. */
async function soltar(x, equipo) {
  await x("UPDATE orden SET estado='en_espera',equipo_id=NULL,actualizada=now() WHERE equipo_id=$1 AND estado='trabajando'", [equipo]); await x('UPDATE equipo SET trabaja=false,trabaja_desde=NULL WHERE id=$1', [equipo]);
}
/** Si el plan ahora permite menos computadores, los últimos en llegar pasan a consulta. */
export async function ajustarEquipos(x, empresa, cuantos) { for (const k of (await trabajando(x, empresa)).slice(cuantos)) await soltar(x, k.id); }
export async function desconectar(yo, id) {
  exigir(yo, 'administrar');
  return tx(async (x) => {
    await x('SELECT id FROM empresa WHERE id=$1 FOR UPDATE', [yo.empresa_id]);
    const [k] = await x('SELECT id,nombre,trabaja FROM equipo WHERE id=$1 AND empresa_id=$2', [uuid(id), yo.empresa_id]); if (!k) throw new Aviso('No existe.', 404);
    if (k.trabaja) await soltar(x, k.id); await x('DELETE FROM equipo WHERE id=$1', [k.id]); await anotar(x, yo.empresa_id, yo.nombre, `Desconectó ${k.nombre}`);
  });
}

/* ---------- App de escritorio ---------- */
const plazo = () => new Date(Date.now() + horasSinInternet() * 3600e3).toISOString();
export async function entrarApp({ marca, equipo, tipo = 'escritorio', ...d }) {
  const u = await identificar(d);
  if (!u.activa) throw new Aviso('El acceso de tu empresa está desactivado.', 403, { bloqueada: true });
  const k = await tx(async (x) => {
    await x('SELECT id FROM empresa WHERE id=$1 FOR UPDATE', [u.empresa_id]); const plan = await planDe(u.empresa_id, x); if (tipo === 'movil') exigirPlan(plan, 'movil');
    const [k] = await x('INSERT INTO equipo(empresa_id,usuario_id,marca,nombre,visto,tipo) VALUES($1,$2,$3,$4,now(),$5) ON CONFLICT(empresa_id,marca) DO UPDATE SET usuario_id=excluded.usuario_id,nombre=excluded.nombre,visto=now(),bloqueo_visto=NULL RETURNING id,trabaja', [u.empresa_id, u.id, huella(tipo + ':' + marca), equipo, tipo]);
    await x('DELETE FROM sesion WHERE equipo_id=$1', [k.id]);
    if (u.rol === 'ver' && k.trabaja) { await soltar(x, k.id); k.trabaja = false; }
    // Trabaja si el plan tiene lugar y los que ya trabajan comparten sus clientes; si no, consulta.
    if (!k.trabaja && tipo === 'escritorio' && u.rol !== 'ver') { const l = await trabajando(x, u.empresa_id); if (l.length < plan.equipos && l.every((y) => y.copia)) { await empezar(x, k.id); k.trabaja = true; } }
    await x('UPDATE usuario SET ultima_entrada=now() WHERE id=$1', [u.id]); return k;
  });
  return { llave: await abrirSesion(u.id, DIAS_APP, k.id), empresa: { codigo: u.codigo, nombre: u.empresa, claude: u.claude }, usuario: { nombre: u.nombre, rol: u.rol }, trabaja: k.trabaja, validoHasta: plazo() };
}
/** Comprueba la llave de la app. Si la empresa está desactivada, la app recibe la orden de bloquearse. */
export async function deApp(t, soloQuienTrabaja = false) {
  const s = t && await uno('SELECT s.equipo_id,k.trabaja,k.tipo,k.empresa_id,u.id,u.rol,u.nombre,u.correo,e.activa,e.claude,e.nombre empresa,e.codigo FROM sesion s JOIN equipo k ON k.id=s.equipo_id JOIN usuario u ON u.id=s.usuario_id JOIN empresa e ON e.id=k.empresa_id WHERE s.huella=$1 AND s.vence>now()', [huella(t)]);
  if (!s) throw new Aviso('Vuelve a iniciar sesión.', 401);
  if (!s.activa) { await q('UPDATE equipo SET bloqueo_visto=now() WHERE id=$1', [s.equipo_id]); throw new Aviso('El acceso de tu empresa está desactivado.', 403, { bloqueada: true }); }
  if (s.tipo === 'movil') exigirPlan(await planDe(s.empresa_id), 'movil');
  if (soloQuienTrabaja && (!s.trabaja || !puede(s.rol, 'ordenar'))) throw new Aviso('Este computador solo consulta.', 403);
  return s;
}
export async function latido(s, estado) {
  await q("UPDATE equipo SET visto=now(),estado=$2::jsonb WHERE id=$1", [s.equipo_id, JSON.stringify(estado)]);
  await q("UPDATE sesion SET visto=now(),vence=now()+$2*interval '1 day' WHERE equipo_id=$1", [s.equipo_id, DIAS_APP]); await q('UPDATE usuario SET visto=now() WHERE id=$1', [s.id]);
  const o = s.trabaja ? await uno("SELECT count(*)::int n FROM orden WHERE empresa_id=$1 AND estado='en_espera'", [s.empresa_id]) : { n: 0 };
  const plan = await planDe(s.empresa_id), l = await trabajando(q, s.empresa_id);
  return { activa: true, varios: l.length > 1, principal: l[0]?.id === s.equipo_id, plan: resumenPlan(plan, s.tipo, l.length), trabaja: s.trabaja, rol: s.rol, persona: { nombre: s.nombre, correo: s.correo }, claude: s.claude, trabajo: await (await import('./trabajo.js')).trabajoApp(s.empresa_id), ordenes: o.n, diseno: (await uno('SELECT version FROM diseno WHERE empresa_id=$1', [s.empresa_id]))?.version || 0, chats: s.trabaja ? await chatsDe(s.empresa_id) : null, personas: await personas(s), validoHasta: plazo() };
}
/** Entrega la orden en curso de este computador (si se cortó) o la siguiente de la fila. Nunca la misma a dos. */
export const tomarOrden = (s) => tx(async (x) => {
  const [m] = await x("SELECT id,texto FROM orden WHERE empresa_id=$1 AND equipo_id=$2 AND estado='trabajando' ORDER BY id LIMIT 1", [s.empresa_id, s.equipo_id]); if (m) return m;
  return (await x("UPDATE orden SET estado='trabajando',equipo_id=$2,actualizada=now() WHERE id=(SELECT id FROM orden WHERE empresa_id=$1 AND estado='en_espera' ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING id,texto", [s.empresa_id, s.equipo_id]))[0] || null;
});
export async function terminarOrden(s, { id, estado, resultado }) {
  if (!(await uno("UPDATE orden SET estado=$4,resultado=$5,actualizada=now() WHERE id=$1 AND empresa_id=$2 AND equipo_id=$3 AND estado='trabajando' RETURNING id", [numero(id), s.empresa_id, s.equipo_id, estado, resultado]))) throw new Aviso('Esa orden ya no es de este computador.', 409);
}
/** Recibe el avance. No puede aprobar, ni tocar lo que una persona ya decidió. */
export const sincronizar = (s, d) => tx(async (x) => {
  for (const c of d.clientes) await x(`INSERT INTO cliente(empresa_id,externo,nombre,ciudad,sector,estado,ultimo_contacto,sigue) VALUES($1,$2,$3,$4,$5,$6,$7,$8)
    ON CONFLICT(empresa_id,externo) DO UPDATE SET nombre=excluded.nombre,ciudad=excluded.ciudad,sector=excluded.sector,estado=excluded.estado,ultimo_contacto=excluded.ultimo_contacto,sigue=excluded.sigue,actualizado=now()`, [s.empresa_id, c.externo, c.nombre, c.ciudad, c.sector, c.estado, c.ultimoContacto, c.sigue]);
  for (const p of d.piezas) await x(`INSERT INTO pieza(empresa_id,externo,cliente_externo,tipo,titulo,detalle,asunto,cuerpo) VALUES($1,$2,$3,$4,$5,$6,$7,$8)
    ON CONFLICT(empresa_id,externo) DO UPDATE SET titulo=excluded.titulo,detalle=excluded.detalle,asunto=excluded.asunto,cuerpo=excluded.cuerpo WHERE pieza.estado='por_aprobar'`, [s.empresa_id, p.externo, p.clienteExterno, p.tipo, p.titulo, p.detalle, p.asunto, p.cuerpo]);
  // La app retira lo que ya no espera a nadie (por ejemplo, porque se está reescribiendo). Lo decidido no se toca.
  if (d.retiradas?.length) await x("DELETE FROM pieza WHERE empresa_id=$1 AND estado='por_aprobar' AND externo=ANY($2)", [s.empresa_id, d.retiradas]);
  for (const [i, g] of d.agentes.entries()) await x(`INSERT INTO agente(empresa_id,clave,nombre,oficio,estado,tarea,avance,orden,equipo_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)
    ON CONFLICT(equipo_id,clave) DO UPDATE SET nombre=excluded.nombre,oficio=excluded.oficio,estado=excluded.estado,tarea=excluded.tarea,avance=excluded.avance,orden=excluded.orden,actualizado=now()`, [s.empresa_id, g.clave, g.nombre, g.oficio, g.estado, g.tarea, g.avance, i, s.equipo_id]);
  for (const v of d.actividad) await x('INSERT INTO actividad(empresa_id,externo,agente,texto,fecha) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING', [s.empresa_id, v.externo, v.agente, v.texto, v.fecha]);
  for (const v of d.informes || []) await x('INSERT INTO informe(empresa_id,externo,clave,titulo,texto,fecha) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING', [s.empresa_id, v.externo, v.clave, v.titulo, v.texto, v.fecha]);
  // Quien ya no está en el equipo sale de la lista en vivo.
  if (d.agentes.length) await x('DELETE FROM agente WHERE equipo_id=$1 AND NOT (clave=ANY($2))', [s.equipo_id, d.agentes.map((g) => g.clave)]);
  if (d.actividad.length) await x("DELETE FROM actividad WHERE empresa_id=$1 AND fecha<now()-interval '90 days'", [s.empresa_id]);
  if (d.consumo) await guardarConsumo(x, s.empresa_id, d.consumo);
  if (d.resumen) await x('INSERT INTO resumen(empresa_id,datos,equipo_id) VALUES($1,$2::jsonb,$3) ON CONFLICT(equipo_id) DO UPDATE SET datos=excluded.datos,actualizado=now()', [s.empresa_id, JSON.stringify(d.resumen), s.equipo_id]);
});
/** Reparte los contactos entre los computadores: el primero que encuentra una empresa se queda con ella. La baja vale para todos y no se quita. */
async function tomarContactos(x, empresa, base, lista) {
  for (const c of [...lista].sort((a, b) => (a.huella < b.huella ? -1 : 1))) await x('INSERT INTO contacto VALUES($1,$2,$3,$4) ON CONFLICT(empresa_id,huella) DO UPDATE SET baja=true WHERE excluded.baja AND NOT contacto.baja', [empresa, c.huella, base, c.baja]);
}
export const contactos = (s, { base, lista }) => tx(async (x) => { await tomarContactos(x, s.empresa_id, base, lista); return { ajenos: (await x('SELECT huella,baja FROM contacto WHERE empresa_id=$1 AND (base<>$2 OR baja)', [s.empresa_id, base])).map((c) => [c.huella, c.baja]) }; });
/** Última revisión antes de que un mensaje pueda salir: ni baja, ni cliente de otro computador, ni más mensajes al día que el límite entre todos. */
export const pedirSalida = (s, d) => tx(async (x) => {
  await x('SELECT id FROM empresa WHERE id=$1 FOR UPDATE', [s.empresa_id]); await tomarContactos(x, s.empresa_id, d.base, d.huellas.map((huella) => ({ huella, baja: false })));
  const l = await x('SELECT base,baja FROM contacto WHERE empresa_id=$1 AND huella=ANY($2)', [s.empresa_id, d.huellas]);
  if (l.some((c) => c.baja)) throw new Aviso('Esa empresa pidió que no se le escriba más.', 409); if (l.some((c) => c.base !== d.base)) throw new Aviso('Otro computador de tu empresa ya atiende a ese cliente.', 409);
  if (!d.cuenta) return; const [{ n }] = await x('SELECT count(*)::int n FROM salida WHERE empresa_id=$1 AND dia=$2 AND externo<>$3', [s.empresa_id, d.dia, d.externo]);
  if (n >= d.limite) throw new Aviso(`Entre todos los computadores ya se llegó al límite de ${d.limite} contactos por día.`, 429);
  await x('INSERT INTO salida VALUES($1,$2,$3) ON CONFLICT(empresa_id,externo) DO UPDATE SET dia=excluded.dia', [s.empresa_id, d.externo, d.dia]);
});
/** Lo que una persona aprobó y falta por enviar. Quien pidió la baja nunca aparece. */
export const aprobadas = (s) => q(`SELECT p.externo,p.cliente_externo AS "clienteExterno",p.tipo,p.asunto,p.cuerpo,p.decidida_por AS "aprobadaPor",p.decidida_en AS "aprobadaEn" FROM pieza p WHERE p.empresa_id=$1 AND p.estado='aprobada'
  AND NOT EXISTS(SELECT 1 FROM cliente c WHERE c.empresa_id=p.empresa_id AND c.externo=p.cliente_externo AND c.estado='no_contactar') ORDER BY p.decidida_en LIMIT 500`, [s.empresa_id]);
/** Lo rechazado hace poco y lo que aún espera, para que la app quede igual que el panel. */
export const rechazadas = async (s) => (await q("SELECT externo FROM pieza WHERE empresa_id=$1 AND estado='rechazada' AND decidida_en>now()-interval '60 days' ORDER BY decidida_en DESC LIMIT 500", [s.empresa_id])).map((p) => p.externo);
export const esperan = (s) => q("SELECT id::text,externo,asunto,cuerpo FROM pieza WHERE empresa_id=$1 AND estado='por_aprobar' ORDER BY id LIMIT 500", [s.empresa_id]);
export const marcarEnviada = (s, externo) => tx(async (x) => {
  const [p] = await x("UPDATE pieza SET estado='enviada',enviada_en=now() WHERE empresa_id=$1 AND externo=$2 AND estado='aprobada' RETURNING cliente_externo,decidida_por", [s.empresa_id, externo]);
  if (!p) throw new Aviso('Eso no está aprobado o ya se envió.', 409);
  if (p.cliente_externo) await x("UPDATE cliente SET aprobo=$3,ultimo_contacto=now(),estado=CASE WHEN estado='por_contactar' THEN 'contactada' ELSE estado END,actualizado=now() WHERE empresa_id=$1 AND externo=$2", [s.empresa_id, p.cliente_externo, p.decidida_por]);
});
export const salirApp = (s) => tx(async (x) => { await x('SELECT id FROM empresa WHERE id=$1 FOR UPDATE', [s.empresa_id]); if (s.trabaja) await soltar(x, s.equipo_id); await x('DELETE FROM sesion WHERE equipo_id=$1', [s.equipo_id]); });
