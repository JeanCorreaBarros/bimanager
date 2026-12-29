// Los planes: cuántos computadores, usuarios y agentes propios tiene cada empresa, y qué puede usar.
import { z } from 'zod';
import { q, tx } from './db.js';
import { Aviso, limpiarCodigo } from './seguridad.js';
import { ajustarEquipos, anotar, soloMaestro } from './negocio.js';
import { OPCIONES } from './opciones.js';
const entero = (min, max) => z.coerce.number().int().min(min).max(max);
const PLAN = z.object({ nombre: z.string().trim().min(2).max(40), descripcion: z.string().trim().max(160).default(''), equipos: entero(1, 50), usuarios: entero(1, 500), agentes: entero(0, 12), permisos: z.object(Object.fromEntries(OPCIONES.map(([k]) => [k, z.boolean().default(false)]))) });
const MAL = { nombre: 'El nombre va de 2 a 40 letras.', descripcion: 'La descripción va hasta 160 letras.', equipos: 'Los computadores van de 1 a 50.', usuarios: 'Los usuarios van de 1 a 500.', agentes: 'Los agentes propios van de 0 a 12.' };
/** La empresa dueña del sistema no tiene límites de plan. */
const TODO = { id: null, nombre: 'Sin límites', equipos: 50, usuarios: 500, agentes: 12, permisos: Object.fromEntries(OPCIONES.map(([k]) => [k, true])) };
export async function planDe(empresa, x = q) {
  const [e] = await x('SELECT e.propia,p.id,p.nombre,p.equipos,p.usuarios,p.agentes,p.permisos FROM empresa e LEFT JOIN plan p ON p.id=e.plan_id WHERE e.id=$1', [empresa]);
  if (e?.propia) return TODO; if (!e?.id) throw new Aviso('Tu empresa no tiene un plan. Habla con quien administra Bi-vooManager.', 403); const { propia, ...p } = e; return p;
}
export const incluye = (plan, k) => plan.permisos[k] === true;
export const exigirPlan = (plan, k) => { if (!incluye(plan, k)) throw new Aviso(`Tu plan ${plan.nombre} no incluye: ${OPCIONES.find(([c]) => c === k)[1].toLowerCase()}.`, 403); };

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
