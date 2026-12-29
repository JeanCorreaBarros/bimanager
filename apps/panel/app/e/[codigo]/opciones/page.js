import { notFound } from 'next/navigation';
import { OPCIONES } from '../../../../lib/opciones.js';
import { puede } from '../../../../lib/permisos.js';
import { incluye, planDe } from '../../../../lib/planes.js';
import { deEmpresa } from '../../../../lib/sesion.js';
import { Opciones } from '../../../opciones';
import { Cabecera } from '../../../ui';
export const metadata = { title: 'Opciones de las apps' };
export default async function P({ params }) {
  const yo = await deEmpresa(params); if (!puede(yo.rol, 'administrar')) notFound(); const plan = await planDe(yo.empresa_id), de = (k, c) => plan.opciones?.[k]?.[c] !== false;
  return <><Cabecera titulo="Opciones de las apps">Elige qué funciona en tu empresa y qué se ve en la app del computador y en la del celular.</Cabecera><Opciones l={OPCIONES.filter(([, , , m]) => m.apagar || m.ver).map(([k]) => ({ k, incluida: incluye(plan, k), activa: de(k, 'activa'), escritorio: de(k, 'escritorio'), movil: de(k, 'movil') }))} /></>;
}
