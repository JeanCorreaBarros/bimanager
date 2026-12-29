import { notFound } from 'next/navigation';
import { diseno } from '../../../../../lib/diseno.js';
import { puede } from '../../../../../lib/permisos.js';
import { incluye, planDe } from '../../../../../lib/planes.js';
import { deEmpresa } from '../../../../../lib/sesion.js';
import { EditorOficina } from '../../../../oficina3d';
import { Cabecera, FueraDelPlan } from '../../../../ui';
export const metadata = { title: 'Editar oficina' };
export default async function P({ params }) {
  const yo = await deEmpresa(params); if (!puede(yo.rol, 'administrar')) notFound(); const [d, plan] = await Promise.all([diseno(yo), planDe(yo.empresa_id)]);
  return <><Cabecera titulo="Tu oficina">Elige un diseño parecido a tu empresa y ajústalo: pisos, medidas, salas y el puesto de cada agente.</Cabecera>{!incluye(plan, 'oficina') ? <FueraDelPlan plan={plan}>Tu oficina usa el diseño de siempre.</FueraDelPlan> : <EditorOficina oficina={d.oficina} equipo={d.equipo} version={d.version} volver={`/e/${yo.codigo}/agentes`} />}</>;
}
