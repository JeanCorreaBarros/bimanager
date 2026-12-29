// La oficina virtual y el equipo de agentes de cada empresa. Se guardan aquí y la app de escritorio los recibe.
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { q, tx } from './db.js';
import { Aviso } from './seguridad.js';
import { anotar, exigir } from './negocio.js';
import { crearChat } from './chat.js';
import { exigirPlan, incluye, planDe, usa } from './planes.js';
import { ACCESORIOS, conPuestos, EQUIPO, equipoCon, FIGURAS, LADOS, LIMITES, MUEBLES, MUROS, oficinaBase, PISOS, revisarOficina } from '../public/oficina/modelo.js';

const t = (max, min = 0) => z.string().trim().min(min).max(max), una = (o) => z.enum(Object.keys(o)), medida = z.number().min(0).max(LIMITES.max), lado = z.number().min(LIMITES.min).max(LIMITES.max), id = z.string().regex(/^[a-z0-9]{1,12}$/), clave = z.string().regex(/^[a-z0-9]{2,20}$/), color = z.string().regex(/^#[0-9a-f]{6}$/i);
const OFICINA = z.object({ pisos: z.array(z.object({
  nombre: t(30, 1),ancho: lado, fondo: lado, piso: una(PISOS), muro: color,
  salas: z.array(z.object({ id, nombre: t(40, 1), x: medida, y: medida, ancho: medida.min(1), fondo: medida.min(1), muros: una(MUROS), puerta: una(LADOS), piso: una(PISOS) })).max(LIMITES.salas),
  muebles: z.array(z.object({ id, tipo: una(MUEBLES), x: medida, y: medida, giro: z.number().int().min(0).max(3), agente: clave.optional() })).max(LIMITES.muebles),
})).min(1).max(LIMITES.pisos) });
/** Solo direcciones públicas y seguras: ni redes internas ni archivos. */
export const enlaceValido = (u) => { try { const x = new URL(u); return x.protocol === 'https:' && !x.username && !x.password && /\.[a-z]{2,}$/i.test(x.hostname) && !/\.(local|localhost|internal|lan|home)$/i.test(x.hostname); } catch { return false; } };
const AGENTE = z.object({ tipo: z.enum(['trabajo', 'chat']).default('trabajo'), nombre: t(40, 2), oficio: t(160, 3), instrucciones: t(1500), color, figura: una(FIGURAS), accesorio: una(ACCESORIOS), diario: t(600).default(''), web: z.boolean().default(false), carpeta: z.boolean().default(false), whatsapp: z.boolean().default(false), pc: z.boolean().default(false),
  enlaces: z.array(z.object({ url: z.string().trim().max(300).refine(enlaceValido), que: t(300, 3) })).max(10).default([]) });
const PASO = z.object({ tipo: z.enum(['ir', 'pulsar', 'escribir', 'elegir', 'carpeta', 'documento', 'leer', 'guardar', 'adjuntar', 'nota', 'programa']), nombre: t(200).default(''), ejemplo: t(120).default(''), nota: t(300).default(''), sitio: t(200).default('') }).refine((p) => p.tipo === 'nota' ? p.nota.length > 1 : p.nombre);
const FUNCION = z.object({ nombre: t(80, 3), para: t(300).default(''), pasos: z.array(PASO).min(1).max(60) }), FUNCIONES = 30;
const CAMPOS = { nombre: 'El nombre va de 2 a 40 letras.', oficio: 'Escribe qué hace, en máximo 160 letras.', instrucciones: 'Las indicaciones van hasta 1500 letras.', diario: 'La tarea de cada día va hasta 600 letras.', enlaces: 'Revisa los enlaces: cada uno empieza por https:// y dice qué debe hacer el agente allí.' };
const deBase = (c) => EQUIPO.find((a) => a.clave === c);
const leer = async (empresa, x = q) => (await x('SELECT oficina,agentes,version,cambiado_por,actualizado,logo IS NOT NULL AS con_logo FROM diseno WHERE empresa_id=$1', [empresa]))[0] || { oficina: null, agentes: [], version: 0, con_logo: false };
const completa = (d) => { const equipo = equipoCon(d.agentes); return { ...d, equipo, oficina: conPuestos(d.oficina || oficinaBase(), equipo.map((a) => a.clave)) }; };

export async function diseno(yo) { exigir(yo, 'ver'); return completa(await leer(yo.empresa_id)); }
/** Lo que recibe la app: siempre completo, con los puestos ya repartidos. */
export async function disenoApp(s) {
  const plan = await planDe(s.empresa_id), v = await leer(s.empresa_id); let propios = 0; const si = (k) => usa(plan, k);
  // Lo que el plan ya no incluye queda guardado, pero la app no lo recibe.
  const d = completa({ ...v, agentes: v.agentes.filter((a) => deBase(a.clave) || ++propios <= plan.agentes).map((a) => ({ ...a, carpeta: !!a.carpeta && si('carpetas'), whatsapp: !!a.whatsapp && si('whatsapp'), pc: !!a.pc && si('ensenar'), flujo: a.whatsapp && si('whatsapp') ? a.flujo || [] : [], enlaces: si('navegador') ? a.enlaces || [] : [] })) }), hay = new Set(d.equipo.map((a) => a.clave));
  return { version: d.version, conexiones: si('whatsapp') ? await q('SELECT id::text,nombre,que,url,encabezado FROM conexion WHERE empresa_id=$1 ORDER BY nombre,id', [s.empresa_id]) : [], oficina: d.oficina, agentes: d.agentes, funciones: (si('ensenar') ? await funciones(s) : []).filter((f) => hay.has(f.clave)).map(({ id, clave, nombre, para, pasos }) => ({ id, clave, nombre, para, pasos })), logo: d.con_logo ? Buffer.from(await logo(s)).toString('base64') : null };
}
/** El logo de la empresa, o null si no ha subido uno. */
export const logo = async (s) => (await q('SELECT logo FROM diseno WHERE empresa_id=$1', [s.empresa_id]))[0]?.logo || null;
/** Dirección del logo que se ve: el suyo o, solo en la empresa dueña del sistema, el de Bi-voo. */
export const verLogo = (yo, d) => (d.con_logo ? `/e/${yo.codigo}/logo?v=${d.version}` : yo.propia ? '/logo.png' : null);
export const marca = async (yo) => { const d = await leer(yo.empresa_id); return { logo: verLogo(yo, d), suyo: d.con_logo }; };

/** Un cambio a la vez por empresa. Si otra persona guardó antes, no se pisa su trabajo. */
export const cambiar = (yo, version, accion, hacer) => {
  exigir(yo, 'administrar');
  return tx(async (x) => {
    await x('SELECT id FROM empresa WHERE id=$1 FOR UPDATE', [yo.empresa_id]); const d = await leer(yo.empresa_id, x), plan = await planDe(yo.empresa_id, x);
    if (version != null && Number(version) !== d.version) throw new Aviso('Otra persona cambió la oficina mientras la editabas. Recarga la página para ver su versión.', 409);
    const r = { oficina: d.oficina, agentes: d.agentes, ...(await hacer(d, x, plan)) }, v = d.version + 1;
    if (r.oficina) r.oficina = conPuestos(r.oficina, equipoCon(r.agentes).map((a) => a.clave));
    await x('INSERT INTO diseno(empresa_id,oficina,agentes,version,cambiado_por) VALUES($1,$2::jsonb,$3::jsonb,$4,$5) ON CONFLICT(empresa_id) DO UPDATE SET oficina=excluded.oficina,agentes=excluded.agentes,version=excluded.version,cambiado_por=excluded.cambiado_por,actualizado=now()', [yo.empresa_id, r.oficina && JSON.stringify(r.oficina), JSON.stringify(r.agentes), v, yo.nombre]);
    if (r.logo !== undefined) await x('UPDATE diseno SET logo=$2 WHERE empresa_id=$1', [yo.empresa_id, r.logo]);
    await anotar(x, yo.empresa_id, yo.nombre, accion); return { version: v, clave: r.clave };
  });
};
export function guardarOficina(yo, oficina, version) {
  exigir(yo, 'administrar'); const r = OFICINA.safeParse(oficina); if (!r.success) throw new Aviso('La oficina tiene un dato que no es válido. Revisa los nombres y las medidas.');
  const mal = revisarOficina(r.data); if (mal) throw new Aviso(mal);
  return cambiar(yo, version, 'Cambió la oficina virtual', (_d, _x, plan) => { exigirPlan(plan, 'oficina'); return { oficina: r.data }; });
}
/** Guarda el logo (un PNG que preparó el navegador) o, sin imagen, lo quita. */
export function guardarLogo(yo, imagen) {
  exigir(yo, 'administrar'); if (!imagen) return cambiar(yo, null, 'Quitó el logo de la empresa', () => ({ logo: null }));
  const m = /^data:image\/png;base64,([A-Za-z0-9+/]+=*)$/.exec(imagen), b = m && Buffer.from(m[1], 'base64');
  if (!b || b.length < 60 || b.length > 600000 || b.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a' || b.subarray(12, 16).toString('latin1') !== 'IHDR') throw new Aviso('Ese logo no se pudo leer. Prueba con una imagen PNG o JPG.');
  const an = b.readUInt32BE(16), al = b.readUInt32BE(20); if (!an || !al || an > 900 || al > 900) throw new Aviso('Ese logo es demasiado grande.');
  return cambiar(yo, null, 'Cambió el logo de la empresa', (_d, _x, plan) => { exigirPlan(plan, 'logo'); return { logo: b }; });
}
/** Cambia un agente, o crea uno propio si no llega clave. */
export function guardarAgente(yo, cual, datos) {
  exigir(yo, 'administrar'); const r = AGENTE.safeParse(datos); if (!r.success) throw new Aviso(CAMPOS[r.error.issues[0].path[0]] || 'Revisa los datos del agente.');
  return cambiar(yo, null, cual ? `Cambió al agente ${r.data.nombre}` : `Creó al agente ${r.data.nombre}`, async (d, x, plan) => {
    const equipo = equipoCon(d.agentes), igual = (a) => a.nombre.toLowerCase() === r.data.nombre.toLowerCase(); let c = cual;
    if (c && !equipo.some((a) => a.clave === c)) throw new Aviso('Ese agente no existe.', 404); if (equipo.some((a) => a.clave !== c && igual(a))) throw new Aviso('Ya hay un agente con ese nombre.');
    if (!c && d.agentes.filter((x) => !deBase(x.clave)).length >= plan.agentes) throw new Aviso(plan.agentes ? `Tu plan ${plan.nombre} incluye hasta ${plan.agentes} agentes propios.` : `Tu plan ${plan.nombre} no incluye agentes propios.`);
    if (!c) { if (equipo.length >= LIMITES.agentes) throw new Aviso(`Puedes tener hasta ${LIMITES.agentes - EQUIPO.length} agentes propios.`); c = `p${randomBytes(6).toString('hex')}`; }
    // Lo que el plan no incluye se queda como estaba.
    const antes = d.agentes.find((x) => x.clave === c) || {}; if (!incluye(plan, 'carpetas')) r.data.carpeta = !!antes.carpeta; if (!incluye(plan, 'whatsapp')) r.data.whatsapp = !!antes.whatsapp; if (!incluye(plan, 'navegador')) r.data.enlaces = antes.enlaces || []; if (!incluye(plan, 'ensenar')) r.data.pc = !!antes.pc;
    // El tipo se elige al crear y no cambia: su chat y su ID dependen de él.
    r.data.tipo = cual ? antes.tipo || 'trabajo' : r.data.tipo; if (!cual && r.data.tipo === 'chat') { exigirPlan(plan, 'chat'); await crearChat(x, yo.empresa_id, c); }
    const { diario, web, tipo, ...comun } = r.data, suyo = antes.flujo?.length ? { flujo: antes.flujo } : {}, a = deBase(c) ? { clave: c, ...comun, ...suyo } : { clave: c, ...r.data, ...suyo };
    return { clave: c, agentes: d.agentes.some((x) => x.clave === c) ? d.agentes.map((x) => (x.clave === c ? a : x)) : [...d.agentes, a], oficina: d.oficina || oficinaBase() };
  });
}
const SITIO = z.object({ url: z.string().trim().max(300).refine(enlaceValido), que: t(300, 3) });
/** Da un sitio a varios agentes de una vez. antes: el sitio que se está editando. Sin agentes, el sitio se quita. */
export function guardarSitio(yo, { url, que, claves = [], antes = null }) {
  exigir(yo, 'administrar'); const r = SITIO.safeParse({ url, que }); if (!r.success) throw new Aviso(CAMPOS.enlaces); const nuevo = r.data, es = (a, b) => !!b && a.url === b.url && a.que === b.que;
  return cambiar(yo, null, claves.length ? `Dio acceso a ${new URL(nuevo.url).hostname}` : `Quitó el acceso a ${new URL(nuevo.url).hostname}`, (d, _x, plan) => {
    exigirPlan(plan, 'navegador'); const equipo = equipoCon(d.agentes), agentes = [...d.agentes]; if (claves.some((c) => !equipo.some((a) => a.clave === c))) throw new Aviso('Ese agente no existe.', 404);
    for (const a of equipo) {
      const tenia = a.enlaces || [], i = tenia.findIndex((e) => es(e, antes)), pide = claves.includes(a.clave), resto = tenia.filter((e, k) => k !== i && !(pide && e.url === nuevo.url)), l = pide ? resto.toSpliced(i < 0 ? resto.length : Math.min(i, resto.length), 0, nuevo) : resto;
      if (JSON.stringify(l) === JSON.stringify(tenia)) continue; if (l.length > 10) throw new Aviso(`${a.nombre} ya tiene 10 enlaces. Quítale uno primero.`);
      const k = agentes.findIndex((x) => x.clave === a.clave); if (k >= 0) agentes[k] = { ...agentes[k], enlaces: l }; else { const { nombre, oficio, instrucciones = '', color, figura, accesorio } = a; agentes.push({ clave: a.clave, nombre, oficio, instrucciones, color, figura, accesorio, carpeta: false, whatsapp: false, enlaces: l }); }
    }
    return { agentes, oficina: d.oficina || oficinaBase() };
  });
}
/** Quita un agente propio, o deja uno de los nueve como venía. */
export function quitarAgente(yo, c) {
  return cambiar(yo, null, deBase(c) ? `Dejó a ${deBase(c).nombre} como venía` : 'Quitó un agente', async (d, x) => { if (!d.agentes.some((a) => a.clave === c)) throw new Aviso('Ese agente no existe o no tiene cambios.', 404); await x('DELETE FROM funcion WHERE empresa_id=$1 AND clave=$2', [yo.empresa_id, c]); await x('DELETE FROM chat WHERE empresa_id=$1 AND clave=$2', [yo.empresa_id, c]); return { agentes: d.agentes.filter((a) => a.clave !== c) }; });
}
/* ---------- Funciones aprendidas ---------- */
export const funciones = (s) => q('SELECT id::text,clave,nombre,para,pasos,quien,creada FROM funcion WHERE empresa_id=$1 ORDER BY creada,id', [s.empresa_id]);
/** Guarda lo que se le enseñó a un agente. Sin id, es una función nueva. Llega de la grabación en la app o escrita en el panel. */
export function guardarFuncion(yo, clave, datos, cual) {
  exigir(yo, 'administrar'); const r = FUNCION.safeParse(datos); if (!r.success) throw new Aviso('Revisa la función: necesita un nombre y al menos un paso.'); const { nombre, para, pasos } = r.data;
  return cambiar(yo, null, `${cual ? 'Cambió' : 'Enseñó'} una función: ${nombre}`, async (d, x, plan) => {
    exigirPlan(plan, 'ensenar');
    if (!equipoCon(d.agentes).some((a) => a.clave === clave)) throw new Aviso('Ese agente no existe.', 404);
    const l = await x('SELECT id::text,nombre FROM funcion WHERE empresa_id=$1 AND clave=$2', [yo.empresa_id, clave]); if (cual && !l.some((f) => f.id === cual)) throw new Aviso('Esa función no existe.', 404);
    if (l.some((f) => f.id !== cual && f.nombre.toLowerCase() === nombre.toLowerCase())) throw new Aviso('Ese agente ya tiene una función con ese nombre.'); if (!cual && l.length >= FUNCIONES) throw new Aviso(`Un agente aprende hasta ${FUNCIONES} funciones.`);
    if (cual) await x('UPDATE funcion SET nombre=$3,para=$4,pasos=$5::jsonb WHERE empresa_id=$1 AND id=$2', [yo.empresa_id, cual, nombre, para, JSON.stringify(pasos)]);
    else await x('INSERT INTO funcion(empresa_id,clave,nombre,para,pasos,quien) VALUES($1,$2,$3,$4,$5::jsonb,$6)', [yo.empresa_id, clave, nombre, para, JSON.stringify(pasos), yo.nombre]); return {};
  });
}
export function olvidarFuncion(yo, id) {
  return cambiar(yo, null, 'Quitó una función aprendida', async (d, x) => { if (!(await x('DELETE FROM funcion WHERE empresa_id=$1 AND id::text=$2 RETURNING id', [yo.empresa_id, String(id)])).length) throw new Aviso('Esa función no existe.', 404); return {}; });
}
export async function informes(yo) { exigir(yo, 'ver'); return q('SELECT id::text,clave,titulo,texto,fecha FROM informe WHERE empresa_id=$1 ORDER BY fecha DESC,id DESC LIMIT 100', [yo.empresa_id]); }
