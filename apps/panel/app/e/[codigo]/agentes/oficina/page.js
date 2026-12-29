import { notFound } from 'next/navigation';
import { diseno } from '../../../../../lib/diseno.js';
import { puede } from '../../../../../lib/permisos.js';
import { deEmpresa } from '../../../../../lib/sesion.js';
import { EditorOficina } from '../../../../oficina3d';
import { Cabecera } from '../../../../ui';
export const metadata = { title: 'Editar oficina' };
export default async function P({ params }) {
  const yo = await deEmpresa(params); if (!puede(yo.rol, 'administrar')) notFound(); const d = await diseno(yo);
  return <><Cabecera titulo="Tu oficina">Elige un diseño parecido a tu empresa y ajústalo: pisos, medidas, salas y el puesto de cada agente.</Cabecera><EditorOficina oficina={d.oficina} equipo={d.equipo} version={d.version} volver={`/e/${yo.codigo}/agentes`} /></>;
}
