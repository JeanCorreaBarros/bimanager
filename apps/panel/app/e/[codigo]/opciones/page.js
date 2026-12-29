import { notFound } from 'next/navigation';
import { OPCIONES } from '../../../../lib/opciones.js';
import { puede } from '../../../../lib/permisos.js';
import { incluye, perfilDe, planDe } from '../../../../lib/planes.js';
import { deEmpresa } from '../../../../lib/sesion.js';
import { trabajo } from '../../../../lib/trabajo.js';
import { Opciones } from '../../../opciones';
import { diseno } from '../../../../lib/diseno.js';
import { PerfilEmpresa } from '../../../perfil';
import { PlanDelDia } from '../../../trabajo';
import { Cabecera } from '../../../ui';
export const metadata = { title: 'Opciones de las apps' };
export default async function P({ params }) {
  const yo = await deEmpresa(params); if (!puede(yo.rol, 'administrar')) notFound(); const [plan, t, perfil, d] = await Promise.all([planDe(yo.empresa_id), trabajo(yo), perfilDe(yo), diseno(yo)]), de = (k, c) => plan.opciones?.[k]?.[c] !== false;
  return <><Cabecera titulo="Opciones de las apps">Elige qué funciona en tu empresa y qué se ve en la app del computador y en la del celular.</Cabecera><PerfilEmpresa key={JSON.stringify(perfil)} perfil={perfil} codigo={yo.codigo} agentes={d.equipo.map((a) => a.nombre)} incluidas={d.equipo.filter((a) => a.propio).length < plan.agentes} />{incluye(plan, 'plan') && <PlanDelDia t={t} />}<Opciones key={JSON.stringify(plan.opciones)} l={OPCIONES.filter(([, , , m]) => m.apagar || m.ver).map(([k]) => ({ k, incluida: incluye(plan, k), activa: de(k, 'activa'), escritorio: de(k, 'escritorio'), movil: de(k, 'movil') }))} /></>;
}
