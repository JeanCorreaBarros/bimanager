// Los planes: cuántos computadores, usuarios y agentes propios tiene cada empresa, y qué puede usar.
import { z } from 'zod';
import { q, tx } from './db.js';
import { Aviso, limpiarCodigo } from './seguridad.js';
import { ajustarEquipos, anotar, exigir, soloMaestro } from './negocio.js';
import { OPCIONES, enFrase } from './opciones.js';
import { OBJETIVOS, recomendadas, SECTORES } from './sectores.js';
const entero = (min, max) => z.coerce.number().int().min(min).max(max);
const PLAN = z.object({ nombre: z.string().trim().min(2).max(40), descripcion: z.string().trim().max(160).default(''), equipos: entero(1, 50), usuarios: entero(1, 500), agentes: entero(0, 12), permisos: z.object(Object.fromEntries(OPCIONES.map(([k]) => [k, z.boolean().default(false)]))) });
const MAL = { nombre: 'El nombre va de 2 a 40 letras.', descripcion: 'La descripción va hasta 160 letras.', equipos: 'Los computadores van de 1 a 50.', usuarios: 'Los usuarios van de 1 a 500.', agentes: 'Los agentes propios van de 0 a 12.' };
/** La empresa dueña del sistema no tiene límites de plan. */
const TODO = { id: null, nombre: 'Sin límites', equipos: 50, usuarios: 500, agentes: 12, permisos: Object.fromEntries(OPCIONES.map(([k]) => [k, true])) };
export async function planDe(empresa, x = q) {
  const [e] = await x('SELECT e.propia,e.extras,e.opciones,p.id,p.nombre,p.equipos,p.usuarios,p.agentes,p.permisos FROM empresa e LEFT JOIN plan p ON p.id=e.plan_id WHERE e.id=$1', [empresa]);
  if (e?.propia) return { ...TODO, opciones: e.opciones }; if (!e?.id) throw new Aviso('Tu empresa no tiene un plan. Habla con quien administra Bi-vooManager.', 403); const { propia, extras, ...p } = e; return { ...p, permisos: { ...p.permisos, ...extras } };
}
/** Tres niveles: el plan y el maestro permiten (incluye); la empresa apaga (usa) u oculta en una app (seVe). */
export const incluye = (plan, k) => plan.permisos[k] === true;
export const usa = (plan, k) => incluye(plan, k) && plan.opciones?.[k]?.activa !== false;
export const seVe = (plan, k, app) => usa(plan, k) && plan.opciones?.[k]?.[app] !== false;
const estadoOpcion = (plan, k) => (!incluye(plan, k) ? 'no' : usa(plan, k) ? 'si' : 'apagada');
/** El plan como lo reciben la app y la guía. */
export const resumenPlan = (plan, app, trabajan = 0) => ({ nombre: plan.nombre, equipos: plan.equipos, usuarios: plan.usuarios, agentes: plan.agentes, trabajan, ensenar: usa(plan, 'ensenar'), opciones: Object.fromEntries(OPCIONES.map(([k]) => [k, estadoOpcion(plan, k)])), ocultas: OPCIONES.filter(([k, , , x]) => x.ver?.includes(app) && plan.opciones?.[k]?.[app] === false).map(([k]) => k) });
export const exigirPlan = (plan, k) => { if (!incluye(plan, k)) throw new Aviso(`Tu plan ${plan.nombre} no incluye: ${enFrase(OPCIONES.find(([c]) => c === k)[1])}.`, 403); if (!usa(plan, k)) throw new Aviso(`Tu empresa apagó: ${enFrase(OPCIONES.find(([c]) => c === k)[1])}. Se enciende en Opciones de las apps.`, 403); };

export async function planes(yo) { soloMaestro(yo); return q('SELECT p.*,(SELECT count(*)::int FROM empresa e WHERE e.plan_id=p.id) empresas FROM plan p ORDER BY p.orden,p.nombre'); }
/** Al cambiar un plan, las apps de esas empresas reciben el cambio y sobran o faltan computadores en el acto. */
async function aplicar(x, empresa) { await x('SELECT id FROM empresa WHERE id=$1 FOR UPDATE', [empresa]); await ajustarEquipos(x, empresa, (await planDe(empresa, x)).equipos); await x('UPDATE diseno SET version=version+1 WHERE empresa_id=$1', [empresa]); }
export async function guardarPlan(yo, id, datos) {
  soloMaestro(yo); const r = PLAN.safeParse(datos); if (!r.success) throw new Aviso(MAL[r.error.issues[0].path[0]] || 'Revisa los datos del plan.'); const p = r.data;
  return tx(async (x) => {
    await x('SELECT pg_advisory_xact_lock(7252027)'); if ((await x('SELECT 1 FROM plan WHERE lower(nombre)=lower($1) AND id::text<>$2', [p.nombre, id || ''])).length) throw new Aviso('Ya hay un plan con ese nombre.');
    if (!id) { await x('INSERT INTO plan(nombre,descripcion,orden,equipos,usuarios,agentes,permisos) VALUES($1,$2,(SELECT COALESCE(max(orden),0)+1 FROM plan),$3,$4,$5,$6::jsonb)', [p.nombre, p.descripcion, p.equipos, p.usuarios, p.agentes, JSON.stringify(p.permisos)]); return; }
    if (!(await x('UPDATE plan SET nombre=$2,descripcion=$3,equipos=$4,usuarios=$5,agentes=$6,permisos=$7::jsonb WHERE id::text=$1 RETURNING id', [id, p.nombre, p.descripcion, p.equipos, p.usuarios, p.agentes, JSON.stringify(p.permisos)])).length) throw new Aviso('Ese plan no existe.', 404);
    for (const e of await x('SELECT id FROM empresa WHERE plan_id::text=$1 ORDER BY id', [id])) await aplicar(x, e.id);
  });
}
export async function borrarPlan(yo, id) {
  soloMaestro(yo);
  return tx(async (x) => {
    await x('SELECT pg_advisory_xact_lock(7252027)'); if ((await x('SELECT 1 FROM empresa WHERE plan_id::text=$1 LIMIT 1', [id])).length) throw new Aviso('Hay empresas con ese plan. Cámbialas a otro antes de quitarlo.');
    if ((await x('SELECT count(*)::int n FROM plan'))[0].n < 2) throw new Aviso('Deja al menos un plan.'); if (!(await x('DELETE FROM plan WHERE id::text=$1 RETURNING id', [id])).length) throw new Aviso('Ese plan no existe.', 404);
  });
}
export async function ponerPlan(yo, codigo, id) {
  soloMaestro(yo);
  return tx(async (x) => {
    const [e] = await x('SELECT id,propia FROM empresa WHERE codigo=$1 FOR UPDATE', [limpiarCodigo(codigo)]), [p] = await x('SELECT id,nombre FROM plan WHERE id::text=$1', [String(id)]);
    if (!e) throw new Aviso('Esa empresa no existe.', 404); if (e.propia) throw new Aviso('Tu propia empresa no tiene límites de plan.'); if (!p) throw new Aviso('Elige un plan.');
    await x('UPDATE empresa SET plan_id=$2 WHERE id=$1', [e.id, p.id]); await aplicar(x, e.id); await anotar(x, e.id, yo.nombre, `Cambió el plan a ${p.nombre}`);
  });
}
/** El maestro regala o bloquea opciones a una sola empresa: { clave: 'si' | 'no' }. Lo que falte sigue el plan. */
export async function guardarExtras(yo, codigo, datos) {
  soloMaestro(yo); const extras = Object.fromEntries(OPCIONES.filter(([k]) => ['si', 'no'].includes(datos[k])).map(([k]) => [k, datos[k] === 'si']));
  return tx(async (x) => {
    const [e] = await x('SELECT id,propia FROM empresa WHERE codigo=$1 FOR UPDATE', [limpiarCodigo(codigo)]); if (!e) throw new Aviso('Esa empresa no existe.', 404); if (e.propia) throw new Aviso('Tu propia empresa no tiene límites de plan.');
    await x('UPDATE empresa SET extras=$2::jsonb WHERE id=$1', [e.id, JSON.stringify(extras)]); await aplicar(x, e.id); await anotar(x, e.id, yo.nombre, 'Cambió las opciones permitidas');
  });
}
/** Sector y objetivos, revisados. Vacío si no se eligieron. */
export function perfilValido({ sector, objetivos = [] }) { if (!sector) return null; if (!Object.hasOwn(SECTORES, sector)) throw new Aviso('Elige el sector.'); const l = [...new Set(objetivos)].filter((o) => Object.hasOwn(OBJETIVOS, o)); if (!l.length) throw new Aviso('Elige al menos un objetivo.'); return { sector, objetivos: l }; }
/** Enciende lo que piden los objetivos y apaga lo demás. Dónde se ve cada pantalla no cambia, y el celular tampoco. */
export function opcionesPara(perfil, antes = {}) { const si = recomendadas(perfil.objetivos), r = { ...antes }; for (const [k, , , m] of OPCIONES) if (m.apagar && k !== 'movil') { const { activa, ...o } = r[k] || {}; if (!si.has(k)) o.activa = false; if (Object.keys(o).length) r[k] = o; else delete r[k]; } return r; }
export const perfilDe = async (yo) => { exigir(yo, 'administrar'); const p = (await q('SELECT perfil FROM empresa WHERE id=$1', [yo.empresa_id]))[0].perfil; return p.sector ? p : null; };
export async function guardarPerfil(yo, datos) {
  exigir(yo, 'administrar'); const p = perfilValido(datos); if (!p) throw new Aviso('Elige el sector.');
  return tx(async (x) => { const [e] = await x('SELECT opciones FROM empresa WHERE id=$1 FOR UPDATE', [yo.empresa_id]); await x('UPDATE empresa SET perfil=$2::jsonb,opciones=$3::jsonb WHERE id=$1', [yo.empresa_id, JSON.stringify(p), JSON.stringify(opcionesPara(p, e.opciones))]); await x('UPDATE diseno SET version=version+1 WHERE empresa_id=$1', [yo.empresa_id]); await anotar(x, yo.empresa_id, yo.nombre, 'Cambió el sector y los objetivos de la empresa'); });
}
/** La empresa apaga u oculta. Lo que su plan no trae no se puede tocar y se conserva como estaba. datos: { clave: { activa, escritorio, movil } } */
export async function guardarOpciones(yo, datos) {
  exigir(yo, 'administrar');
  return tx(async (x) => {
    await x('SELECT id FROM empresa WHERE id=$1 FOR UPDATE', [yo.empresa_id]); const plan = await planDe(yo.empresa_id, x), r = { ...plan.opciones };
    for (const [k, , , m] of OPCIONES) if (incluye(plan, k) && datos[k]) { const o = {}; if (m.apagar && datos[k].activa === false) o.activa = false; for (const app of m.ver || []) if (datos[k][app] === false) o[app] = false; if (Object.keys(o).length) r[k] = o; else delete r[k]; }
    await x('UPDATE empresa SET opciones=$2::jsonb WHERE id=$1', [yo.empresa_id, JSON.stringify(r)]); await x('UPDATE diseno SET version=version+1 WHERE empresa_id=$1', [yo.empresa_id]); await anotar(x, yo.empresa_id, yo.nombre, 'Cambió las opciones de las apps');
  });
}
