import { notFound } from 'next/navigation';
import { diseno } from '../../../../../lib/diseno.js';
import { puede } from '../../../../../lib/permisos.js';
import { MODELOS } from '../../../../../lib/sectores.js';
import { incluye, planDe } from '../../../../../lib/planes.js';
import { deEmpresa } from '../../../../../lib/sesion.js';
import { COLORES } from '../../../../../public/oficina/modelo.js';
import { FormAgente } from '../../../../oficina3d';
import { Cabecera, FueraDelPlan } from '../../../../ui';
export const metadata = { title: 'Agregar agente' };
export default async function P({ params, searchParams }) {
  const yo = await deEmpresa(params), { modelo } = await searchParams, m = Object.hasOwn(MODELOS, String(modelo)) ? MODELOS[modelo] : {}; if (!puede(yo.rol, 'administrar')) notFound(); const [{ equipo }, plan] = await Promise.all([diseno(yo), planDe(yo.empresa_id)]), lleno = equipo.filter((a) => a.propio).length >= plan.agentes, color = COLORES.find((c) => !equipo.some((a) => a.color === c)) || COLORES[0];
  return <><Cabecera titulo="Agregar agente">Investiga, analiza o redacta, y te entrega el resultado aquí. La Directora también puede darle trabajo.</Cabecera>{lleno ? <FueraDelPlan plan={plan}>{plan.agentes ? `Ya tienes los ${plan.agentes} agentes propios que incluye.` : 'Trabajas con los nueve agentes de siempre.'}</FueraDelPlan> : <FormAgente permisos={plan.permisos} nuevo volver={`/e/${yo.codigo}/agentes`} a={{ nombre: '', oficio: '', instrucciones: '', diario: '', web: false, enlaces: [], propio: true, color, figura: 'suave', accesorio: 'nada', ...m }} />}</>;
}
