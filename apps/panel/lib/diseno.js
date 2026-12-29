// La oficina virtual y el equipo de agentes de cada empresa. Se guardan aquí y la app de escritorio los recibe.
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { q, tx } from './db.js';
import { Aviso } from './seguridad.js';
import { anotar, exigir } from './negocio.js';
import { ACCESORIOS, conPuestos, EQUIPO, equipoCon, FIGURAS, LADOS, LIMITES, MUEBLES, MUROS, oficinaBase, PISOS, revisarOficina } from '../public/oficina/modelo.js';

const t = (max, min = 0) => z.string().trim().min(min).max(max), una = (o) => z.enum(Object.keys(o)), medida = z.number().min(0).max(LIMITES.max), lado = z.number().min(LIMITES.min).max(LIMITES.max), id = z.string().regex(/^[a-z0-9]{1,12}$/), clave = z.string().regex(/^[a-z0-9]{2,20}$/), color = z.string().regex(/^#[0-9a-f]{6}$/i);
const OFICINA = z.object({ pisos: z.array(z.object({
  nombre: t(30, 1),ancho: lado, fondo: lado, piso: una(PISOS), muro: color,
  salas: z.array(z.object({ id, nombre: t(40, 1), x: medida, y: medida, ancho: medida.min(1), fondo: medida.min(1), muros: una(MUROS), puerta: una(LADOS), piso: una(PISOS) })).max(LIMITES.salas),
  muebles: z.array(z.object({ id, tipo: una(MUEBLES), x: medida, y: medida, giro: z.number().int().min(0).max(3), agente: clave.optional() })).max(LIMITES.muebles),
})).min(1).max(LIMITES.pisos) });
const AGENTE = z.object({ nombre: t(40, 2), oficio: t(160, 3), instrucciones: t(1500), color, figura: una(FIGURAS), accesorio: una(ACCESORIOS), diario: t(600).default(''), web: z.boolean().default(false) });
const CAMPOS = { nombre: 'El nombre va de 2 a 40 letras.', oficio: 'Escribe qué hace, en máximo 160 letras.', instrucciones: 'Las indicaciones van hasta 1500 letras.', diario: 'La tarea de cada día va hasta 600 letras.' };
const deBase = (c) => EQUIPO.find((a) => a.clave === c);
const leer = async (empresa, x = q) => (await x('SELECT oficina,agentes,version,cambiado_por,actualizado,logo IS NOT NULL AS con_logo FROM diseno WHERE empresa_id=$1', [empresa]))[0] || { oficina: null, agentes: [], version: 0, con_logo: false };
const completa = (d) => { const equipo = equipoCon(d.agentes); return { ...d, equipo, oficina: conPuestos(d.oficina || oficinaBase(), equipo.map((a) => a.clave)) }; };

export async function diseno(yo) { exigir(yo, 'ver'); return completa(await leer(yo.empresa_id)); }
/** Lo que recibe la app: siempre completo, con los puestos ya repartidos. */
export async function disenoApp(s) { const d = completa(await leer(s.empresa_id)); return { version: d.version, oficina: d.oficina, agentes: d.agentes, logo: d.con_logo ? Buffer.from(await logo(s)).toString('base64') : null }; }
/** El logo de la empresa, o null si no ha subido uno. */
export const logo = async (s) => (await q('SELECT logo FROM diseno WHERE empresa_id=$1', [s.empresa_id]))[0]?.logo || null;
/** Dirección del logo que se ve: el suyo o, solo en la empresa dueña del sistema, el de Bi-voo. */
export const verLogo = (yo, d) => (d.con_logo ? `/e/${yo.codigo}/logo?v=${d.version}` : yo.propia ? '/logo.png' : null);
export const marca = async (yo) => { const d = await leer(yo.empresa_id); return { logo: verLogo(yo, d), suyo: d.con_logo }; };

/** Un cambio a la vez por empresa. Si otra persona guardó antes, no se pisa su trabajo. */
const cambiar = (yo, version, accion, hacer) => {
  exigir(yo, 'administrar');
  return tx(async (x) => {
    await x('SELECT id FROM empresa WHERE id=$1 FOR UPDATE', [yo.empresa_id]); const d = await leer(yo.empresa_id, x);
    if (version != null && Number(version) !== d.version) throw new Aviso('Otra persona cambió la oficina mientras la editabas. Recarga la página para ver su versión.', 409);
    const r = { oficina: d.oficina, agentes: d.agentes, ...hacer(d) }, v = d.version + 1;
    if (r.oficina) r.oficina = conPuestos(r.oficina, equipoCon(r.agentes).map((a) => a.clave));
    await x('INSERT INTO diseno(empresa_id,oficina,agentes,version,cambiado_por) VALUES($1,$2::jsonb,$3::jsonb,$4,$5) ON CONFLICT(empresa_id) DO UPDATE SET oficina=excluded.oficina,agentes=excluded.agentes,version=excluded.version,cambiado_por=excluded.cambiado_por,actualizado=now()', [yo.empresa_id, r.oficina && JSON.stringify(r.oficina), JSON.stringify(r.agentes), v, yo.nombre]);
    if (r.logo !== undefined) await x('UPDATE diseno SET logo=$2 WHERE empresa_id=$1', [yo.empresa_id, r.logo]);
    await anotar(x, yo.empresa_id, yo.nombre, accion); return { version: v, clave: r.clave };
  });
};
export function guardarOficina(yo, oficina, version) {
  exigir(yo, 'administrar'); const r = OFICINA.safeParse(oficina); if (!r.success) throw new Aviso('La oficina tiene un dato que no es válido. Revisa los nombres y las medidas.');
  const mal = revisarOficina(r.data); if (mal) throw new Aviso(mal);
  return cambiar(yo, version, 'Cambió la oficina virtual', () => ({ oficina: r.data }));
}
/** Guarda el logo (un PNG que preparó el navegador) o, sin imagen, lo quita. */
export function guardarLogo(yo, imagen) {
  exigir(yo, 'administrar'); if (!imagen) return cambiar(yo, null, 'Quitó el logo de la empresa', () => ({ logo: null }));
  const m = /^data:image\/png;base64,([A-Za-z0-9+/]+=*)$/.exec(imagen), b = m && Buffer.from(m[1], 'base64');
  if (!b || b.length < 60 || b.length > 600000 || b.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a' || b.subarray(12, 16).toString('latin1') !== 'IHDR') throw new Aviso('Ese logo no se pudo leer. Prueba con una imagen PNG o JPG.');
  const an = b.readUInt32BE(16), al = b.readUInt32BE(20); if (!an || !al || an > 900 || al > 900) throw new Aviso('Ese logo es demasiado grande.');
  return cambiar(yo, null, 'Cambió el logo de la empresa', () => ({ logo: b }));
}
/** Cambia un agente, o crea uno propio si no llega clave. */
export function guardarAgente(yo, cual, datos) {
  exigir(yo, 'administrar'); const r = AGENTE.safeParse(datos); if (!r.success) throw new Aviso(CAMPOS[r.error.issues[0].path[0]] || 'Revisa los datos del agente.');
  return cambiar(yo, null, cual ? `Cambió al agente ${r.data.nombre}` : `Creó al agente ${r.data.nombre}`, (d) => {
    const equipo = equipoCon(d.agentes), igual = (a) => a.nombre.toLowerCase() === r.data.nombre.toLowerCase(); let c = cual;
    if (c && !equipo.some((a) => a.clave === c)) throw new Aviso('Ese agente no existe.', 404); if (equipo.some((a) => a.clave !== c && igual(a))) throw new Aviso('Ya hay un agente con ese nombre.');
    if (!c) { if (equipo.length >= LIMITES.agentes) throw new Aviso(`Puedes tener hasta ${LIMITES.agentes - EQUIPO.length} agentes propios.`); c = `p${randomBytes(6).toString('hex')}`; }
    const { diario, web, ...comun } = r.data, a = deBase(c) ? { clave: c, ...comun } : { clave: c, ...r.data };
    return { clave: c, agentes: d.agentes.some((x) => x.clave === c) ? d.agentes.map((x) => (x.clave === c ? a : x)) : [...d.agentes, a], oficina: d.oficina || oficinaBase() };
  });
}
/** Quita un agente propio, o deja uno de los nueve como venía. */
export function quitarAgente(yo, c) {
  return cambiar(yo, null, deBase(c) ? `Dejó a ${deBase(c).nombre} como venía` : 'Quitó un agente', (d) => { if (!d.agentes.some((a) => a.clave === c)) throw new Aviso('Ese agente no existe o no tiene cambios.', 404); return { agentes: d.agentes.filter((a) => a.clave !== c) }; });
}
export async function informes(yo) { exigir(yo, 'ver'); return q('SELECT id::text,clave,titulo,texto,fecha FROM informe WHERE empresa_id=$1 ORDER BY fecha DESC,id DESC LIMIT 100', [yo.empresa_id]); }
