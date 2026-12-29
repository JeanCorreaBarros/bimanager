import { notFound } from 'next/navigation';
import { diseno } from '../../../../../lib/diseno.js';
import { puede } from '../../../../../lib/permisos.js';
import { deEmpresa } from '../../../../../lib/sesion.js';
import { COLORES } from '../../../../../public/oficina/modelo.js';
import { FormAgente } from '../../../../oficina3d';
import { Cabecera } from '../../../../ui';
export const metadata = { title: 'Agregar agente' };
export default async function P({ params }) {
  const yo = await deEmpresa(params); if (!puede(yo.rol, 'administrar')) notFound(); const { equipo } = await diseno(yo), color = COLORES.find((c) => !equipo.some((a) => a.color === c)) || COLORES[0];
  return <><Cabecera titulo="Agregar agente">Investiga, analiza o redacta, y te entrega el resultado aquí. La Directora también puede darle trabajo.</Cabecera><FormAgente nuevo volver={`/e/${yo.codigo}/agentes`} a={{ nombre: '', oficio: '', instrucciones: '', diario: '', web: false, enlaces: [], propio: true, color, figura: 'suave', accesorio: 'nada' }} /></>;
}
