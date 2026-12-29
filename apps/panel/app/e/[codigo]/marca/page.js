import { notFound } from 'next/navigation';
import { marca } from '../../../../lib/diseno.js';
import { puede } from '../../../../lib/permisos.js';
import { deEmpresa } from '../../../../lib/sesion.js';
import { FormLogo } from '../../../logo';
import { Cabecera } from '../../../ui';
export const metadata = { title: 'Logo de la empresa' };
export default async function P({ params }) {
  const yo = await deEmpresa(params); if (!puede(yo.rol, 'administrar')) notFound(); const m = await marca(yo);
  return <><Cabecera titulo="Logo de la empresa">Se ve en este panel, en la app y en la pared de tu oficina virtual.</Cabecera><FormLogo actual={m.logo} suyo={m.suyo} /></>;
}
