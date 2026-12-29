// Todas las reglas del panel. Cada consulta filtra por empresa_id: una empresa nunca ve datos de otra.
import { q, uno, tx } from './db.js';
import { Aviso, cifrarClave, comprobarClave, correoValido, crearCodigo, huella, limpiarCodigo, limpiarCorreo, llave, revisarClave, texto } from './seguridad.js';
import { ROLES, puede } from './permisos.js';

const DIAS_WEB = 14, DIAS_APP = 90, DIAS_INVITACION = 7;
export const horasSinInternet = () => Math.min(168, Math.max(1, Number(process.env.HORAS_SIN_INTERNET) || 24));
export const anotar = (c, empresa, quien, accion) => c('INSERT INTO bitacora(empresa_id,quien,accion) VALUES($1,$2,$3)', [empresa, quien, accion]);
const uuid = (v) => { if (!/^[0-9a-f-]{36}$/i.test(String(v))) throw new Aviso('No existe.', 404); return v; };
const numero = (v) => { if (!/^\d{1,15}$/.test(String(v))) throw new Aviso('No existe.', 404); return v; };

/* ---------- Entrada ---------- */
async function contar(clave, tope, minutos) {
  const f = await uno(`INSERT INTO intento VALUES($1,1,now()+$2*interval '1 minute')
    ON CONFLICT(clave) DO UPDATE SET veces=CASE WHEN intento.hasta<now() THEN 1 ELSE intento.veces+1 END, hasta=CASE WHEN intento.hasta<now() THEN excluded.hasta ELSE intento.hasta END RETURNING veces`, [huella(clave), minutos]);
  if (f.veces > tope) throw new Aviso('Demasiados intentos. Espera 15 minutos y prueba de nuevo.', 429);
}
async function abrirSesion(usuario, dias, equipo = null) {
  const t = llave();
  await q('DELETE FROM sesion WHERE vence<now()'); await q('DELETE FROM intento WHERE hasta<now()');
  await q("INSERT INTO sesion(huella,usuario_id,equipo_id,vence,visto) VALUES($1,$2,$3,now()+$4*interval '1 day',now())", [huella(t), usuario, equipo, dias]); await q('UPDATE usuario SET visto=now() WHERE id=$1', [usuario]);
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
  return { llave: await abrirSesion(u.id, DIAS_WEB), codigo: u.codigo, maestro: u.maestro, dias: DIAS_WEB };
}
/** Persona de una sesión web, o null. Una empresa desactivada pierde el acceso en el acto. */
export async function deSesion(t) {
  if (!t) return null;
  return uno(`SELECT u.id, u.nombre, u.correo, u.rol, u.maestro, u.empresa_id, e.codigo, e.nombre AS empresa, e.propia, e.claude FROM sesion s JOIN usuario u ON u.id=s.usuario_id JOIN empresa e ON e.id=u.empresa_id
    WHERE s.huella=$1 AND s.vence>now() AND s.equipo_id IS NULL AND e.activa`, [huella(t)]);
}
/** Señal de que la persona tiene el panel a la vista. Sin sesión válida devuelve false. */
export async function presente(t) { const yo = await deSesion(t); if (!yo) return false; await q('UPDATE sesion SET visto=now() WHERE huella=$1', [huella(t)]); await q('UPDATE usuario SET visto=now() WHERE id=$1', [yo.id]); return true; }
export const salir = (t) => q('DELETE FROM sesion WHERE huella=$1', [huella(t || '')]);

export const hayMaestro = async () => !!(await uno('SELECT 1 FROM usuario WHERE maestro'));
export async function configurar({ codigoInicial, empresa, ciudad, nombre, correo, clave, ip }) {
  await contar(`cfg:${ip}`, 8, 15);
  const esperado = process.env.CODIGO_INICIAL || '';
  if (esperado.length < 16) throw new Aviso('Primero escribe CODIGO_INICIAL, de 16 caracteres o más, en EasyPanel.');
  if (huella(codigoInicial) !== huella(esperado)) throw new Aviso('El código inicial no coincide.', 401);
  revisarClave(clave); const c = await cifrarClave(clave), v = correoValido(correo), n = texto(nombre, 'tu nombre'), en = texto(empresa, 'el nombre de la empresa');
  return tx(async (x) => {
    await x('LOCK TABLE usuario IN SHARE ROW EXCLUSIVE MODE');
    if ((await x('SELECT 1 FROM usuario WHERE maestro')).length) throw new Aviso('El panel ya está configurado.', 409);
    const codigo = await codigoLibre(x, en), [e] = await x("INSERT INTO empresa(codigo,nombre,ciudad,claude,propia) VALUES($1,$2,$3,'cuenta',true) RETURNING id", [codigo, en, String(ciudad || '').trim().slice(0, 80)]);
    await x("INSERT INTO usuario(empresa_id,correo,nombre,rol,maestro,clave) VALUES($1,$2,$3,'dueno',true,$4)", [e.id, v, n, c]);
    await anotar(x, e.id, n, 'Configuró el panel'); return codigo;
  });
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
const soloMaestro = (yo) => { if (!yo?.maestro) throw new Aviso('No tienes permiso.', 403); };
async function codigoLibre(x, nombre) { for (let i = 0; i < 20; i++) { const c = crearCodigo(nombre); if (!(await x('SELECT 1 FROM empresa WHERE codigo=$1', [c])).length) return c; } throw new Error('Sin ID libre'); }
/** El maestro ve el estado de cada empresa, no sus clientes ni sus mensajes. */
export async function empresas(yo) {
  soloMaestro(yo);
  return q(`SELECT e.id,e.codigo,e.nombre,e.ciudad,e.claude,e.propia,e.activa,e.desactivada_en,
    (SELECT count(*)::int FROM usuario u WHERE u.empresa_id=e.id) usuarios,
    (SELECT count(*)::int FROM equipo k WHERE k.empresa_id=e.id) equipos,
    (SELECT max(visto) FROM equipo k WHERE k.empresa_id=e.id) visto,
    (SELECT max(bloqueo_visto) FROM equipo k WHERE k.empresa_id=e.id) bloqueo_visto,
    EXISTS(SELECT 1 FROM usuario u WHERE u.empresa_id=e.id AND u.rol='dueno' AND u.clave IS NOT NULL) aceptada
    FROM empresa e ORDER BY e.propia DESC, e.creada`);
}
export async function crearEmpresa(yo, d) {
  soloMaestro(yo); const n = texto(d.empresa, 'el nombre de la empresa'), p = texto(d.nombre, 'el nombre de la persona'), c = correoValido(d.correo);
  return tx(async (x) => {
    const codigo = await codigoLibre(x, n), [e] = await x('INSERT INTO empresa(codigo,nombre,ciudad) VALUES($1,$2,$3) RETURNING id', [codigo, n, String(d.ciudad || '').trim().slice(0, 80)]);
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
export async function general(yo) {
  exigir(yo, 'ver'); const e = yo.empresa_id;
  const [r, equipo] = await Promise.all([uno('SELECT datos,actualizado FROM resumen WHERE empresa_id=$1', [e]), uno('SELECT nombre,visto,estado FROM equipo WHERE empresa_id=$1 AND trabaja', [e])]); return { resumen: r, equipo };
}
export const pendientes = async (yo) => (await uno("SELECT count(*)::int n FROM pieza WHERE empresa_id=$1 AND estado='por_aprobar'", [yo.empresa_id])).n;
/** La oficina en vivo, para el panel y la app móvil. */
export async function oficina(yo) {
  exigir(yo, 'ver'); const e = yo.empresa_id;
  const [g, agentes, actividad] = await Promise.all([general(yo), q('SELECT clave,nombre,oficio,estado,tarea,avance,actualizado FROM agente WHERE empresa_id=$1 ORDER BY orden,clave', [e]), q('SELECT id::text,agente,texto,fecha FROM actividad WHERE empresa_id=$1 ORDER BY fecha DESC,id DESC LIMIT 60', [e])]);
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
export async function quitarUsuario(yo, id) {
  exigir(yo, 'administrar'); if (id === yo.id) throw new Aviso('No puedes quitarte a ti mismo.');
  return tx(async (x) => {
    const [u] = await x('SELECT id,nombre,maestro FROM usuario WHERE id=$1 AND empresa_id=$2 FOR UPDATE', [uuid(id), yo.empresa_id]);
    if (!u) throw new Aviso('No existe.', 404); if (u.maestro) throw new Aviso('No se puede quitar a esa persona.', 403);
    await x('UPDATE equipo SET trabaja=false WHERE usuario_id=$1', [u.id]); await x('DELETE FROM usuario WHERE id=$1', [u.id]); await anotar(x, yo.empresa_id, yo.nombre, `Quitó a ${u.nombre}`);
  });
}
export async function equipos(yo) { exigir(yo, 'ver'); return q('SELECT k.id,k.nombre,k.tipo,k.trabaja,k.visto,k.estado,u.nombre usuario, EXISTS(SELECT 1 FROM sesion s WHERE s.equipo_id=k.id AND s.vence>now()) conectado FROM equipo k LEFT JOIN usuario u ON u.id=k.usuario_id WHERE k.empresa_id=$1 ORDER BY k.trabaja DESC,k.creado', [yo.empresa_id]); }
export async function ponerATrabajar(yo, id) {
  exigir(yo, 'administrar');
  return tx(async (x) => {
    await x('SELECT id FROM empresa WHERE id=$1 FOR UPDATE', [yo.empresa_id]);
    const [k] = await x("SELECT k.id,k.nombre FROM equipo k JOIN usuario u ON u.id=k.usuario_id WHERE k.id=$1 AND k.empresa_id=$2 AND u.rol<>'ver' AND k.tipo='escritorio' AND EXISTS(SELECT 1 FROM sesion s WHERE s.equipo_id=k.id AND s.vence>now())", [uuid(id), yo.empresa_id]);
    if (!k) throw new Aviso('Ese computador no puede trabajar: es un celular, su usuario es «Solo ver» o cerró la sesión.');
    await soltar(x, yo.empresa_id); await x('UPDATE equipo SET trabaja=true WHERE id=$1', [k.id]); await anotar(x, yo.empresa_id, yo.nombre, `Puso a trabajar a ${k.nombre}`);
  });
}
/** El computador que trabajaba devuelve sus órdenes a la fila. */
async function soltar(x, empresa) {
  await x("UPDATE orden SET estado='en_espera',equipo_id=NULL,actualizada=now() WHERE empresa_id=$1 AND estado='trabajando'", [empresa]); await x('UPDATE equipo SET trabaja=false WHERE empresa_id=$1 AND trabaja', [empresa]);
}
export async function desconectar(yo, id) {
  exigir(yo, 'administrar');
  return tx(async (x) => {
    await x('SELECT id FROM empresa WHERE id=$1 FOR UPDATE', [yo.empresa_id]);
    const [k] = await x('SELECT id,nombre,trabaja FROM equipo WHERE id=$1 AND empresa_id=$2', [uuid(id), yo.empresa_id]); if (!k) throw new Aviso('No existe.', 404);
    if (k.trabaja) await soltar(x, yo.empresa_id); await x('DELETE FROM equipo WHERE id=$1', [k.id]); await anotar(x, yo.empresa_id, yo.nombre, `Desconectó ${k.nombre}`);
  });
}

/* ---------- App de escritorio ---------- */
const plazo = () => new Date(Date.now() + horasSinInternet() * 3600e3).toISOString();
export async function entrarApp({ marca, equipo, tipo = 'escritorio', ...d }) {
  const u = await identificar(d);
  if (!u.activa) throw new Aviso('El acceso de tu empresa está desactivado.', 403, { bloqueada: true });
  const k = await tx(async (x) => {
    await x('SELECT id FROM empresa WHERE id=$1 FOR UPDATE', [u.empresa_id]);
    const [k] = await x('INSERT INTO equipo(empresa_id,usuario_id,marca,nombre,visto,tipo) VALUES($1,$2,$3,$4,now(),$5) ON CONFLICT(empresa_id,marca) DO UPDATE SET usuario_id=excluded.usuario_id,nombre=excluded.nombre,visto=now(),bloqueo_visto=NULL RETURNING id,trabaja', [u.empresa_id, u.id, huella(tipo + ':' + marca), equipo, tipo]);
    await x('DELETE FROM sesion WHERE equipo_id=$1', [k.id]);
    if (u.rol === 'ver' && k.trabaja) { await soltar(x, u.empresa_id); k.trabaja = false; }
    // El primer computador que entra es el que trabaja; los demás consultan.
    if (!k.trabaja && tipo === 'escritorio' && u.rol !== 'ver' && !(await x('SELECT 1 FROM equipo WHERE empresa_id=$1 AND trabaja', [u.empresa_id])).length) { await x('UPDATE equipo SET trabaja=true WHERE id=$1', [k.id]); k.trabaja = true; }
    await x('UPDATE usuario SET ultima_entrada=now() WHERE id=$1', [u.id]); return k;
  });
  return { llave: await abrirSesion(u.id, DIAS_APP, k.id), empresa: { codigo: u.codigo, nombre: u.empresa, claude: u.claude }, usuario: { nombre: u.nombre, rol: u.rol }, trabaja: k.trabaja, validoHasta: plazo() };
}
/** Comprueba la llave de la app. Si la empresa está desactivada, la app recibe la orden de bloquearse. */
export async function deApp(t, soloQuienTrabaja = false) {
  const s = t && await uno('SELECT s.equipo_id,k.trabaja,k.tipo,k.empresa_id,u.id,u.rol,u.nombre,e.activa,e.claude,e.nombre empresa,e.codigo FROM sesion s JOIN equipo k ON k.id=s.equipo_id JOIN usuario u ON u.id=s.usuario_id JOIN empresa e ON e.id=k.empresa_id WHERE s.huella=$1 AND s.vence>now()', [huella(t)]);
  if (!s) throw new Aviso('Vuelve a iniciar sesión.', 401);
  if (!s.activa) { await q('UPDATE equipo SET bloqueo_visto=now() WHERE id=$1', [s.equipo_id]); throw new Aviso('El acceso de tu empresa está desactivado.', 403, { bloqueada: true }); }
  if (soloQuienTrabaja && (!s.trabaja || !puede(s.rol, 'ordenar'))) throw new Aviso('Este computador solo consulta.', 403);
  return s;
}
export async function latido(s, estado) {
  await q("UPDATE equipo SET visto=now(),estado=$2::jsonb WHERE id=$1", [s.equipo_id, JSON.stringify(estado)]);
  await q("UPDATE sesion SET visto=now(),vence=now()+$2*interval '1 day' WHERE equipo_id=$1", [s.equipo_id, DIAS_APP]); await q('UPDATE usuario SET visto=now() WHERE id=$1', [s.id]);
  const o = s.trabaja ? await uno("SELECT count(*)::int n FROM orden WHERE empresa_id=$1 AND estado='en_espera'", [s.empresa_id]) : { n: 0 };
  return { activa: true, trabaja: s.trabaja, rol: s.rol, claude: s.claude, ordenes: o.n, diseno: (await uno('SELECT version FROM diseno WHERE empresa_id=$1', [s.empresa_id]))?.version || 0, personas: await personas(s), validoHasta: plazo() };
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
  for (const [i, g] of d.agentes.entries()) await x(`INSERT INTO agente(empresa_id,clave,nombre,oficio,estado,tarea,avance,orden) VALUES($1,$2,$3,$4,$5,$6,$7,$8)
    ON CONFLICT(empresa_id,clave) DO UPDATE SET nombre=excluded.nombre,oficio=excluded.oficio,estado=excluded.estado,tarea=excluded.tarea,avance=excluded.avance,orden=excluded.orden,actualizado=now()`, [s.empresa_id, g.clave, g.nombre, g.oficio, g.estado, g.tarea, g.avance, i]);
  for (const v of d.actividad) await x('INSERT INTO actividad(empresa_id,externo,agente,texto,fecha) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING', [s.empresa_id, v.externo, v.agente, v.texto, v.fecha]);
  for (const v of d.informes || []) await x('INSERT INTO informe(empresa_id,externo,clave,titulo,texto,fecha) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING', [s.empresa_id, v.externo, v.clave, v.titulo, v.texto, v.fecha]);
  // Quien ya no está en el equipo sale de la lista en vivo.
  if (d.agentes.length) await x('DELETE FROM agente WHERE empresa_id=$1 AND NOT (clave=ANY($2))', [s.empresa_id, d.agentes.map((g) => g.clave)]);
  if (d.actividad.length) await x("DELETE FROM actividad WHERE empresa_id=$1 AND fecha<now()-interval '90 days'", [s.empresa_id]);
  if (d.resumen) await x('INSERT INTO resumen VALUES($1,$2::jsonb,now()) ON CONFLICT(empresa_id) DO UPDATE SET datos=excluded.datos,actualizado=now()', [s.empresa_id, JSON.stringify(d.resumen)]);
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
export const salirApp = (s) => tx(async (x) => { await x('SELECT id FROM empresa WHERE id=$1 FOR UPDATE', [s.empresa_id]); if (s.trabaja) await soltar(x, s.empresa_id); await x('DELETE FROM sesion WHERE equipo_id=$1', [s.equipo_id]); });
