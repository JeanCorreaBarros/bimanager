import Link from 'next/link';
import { notFound } from 'next/navigation';
import { diseno } from '../../../../../lib/diseno.js';
import { puede } from '../../../../../lib/permisos.js';
import { planDe } from '../../../../../lib/planes.js';
import { deEmpresa } from '../../../../../lib/sesion.js';
import { quitarAgente } from '../../../../acciones';
import { Confirmar } from '../../../../cliente';
import { FormAgente } from '../../../../oficina3d';
import { Cabecera } from '../../../../ui';
export const metadata = { title: 'Configurar agente' };
export default async function P({ params }) {
  const yo = await deEmpresa(params), { clave } = await params; if (!puede(yo.rol, 'administrar')) notFound(); const [{ equipo, agentes }, plan] = await Promise.all([diseno(yo), planDe(yo.empresa_id)]), a = equipo.find((x) => x.clave === clave); if (!a) notFound();
  const id = <input type="hidden" name="clave" value={clave} />, tocado = agentes.some((x) => x.clave === clave);
  return <><Cabecera titulo={a.nombre} accion={a.propio ? <Confirmar boton="Quitar agente" titulo={`¿Quitar a ${a.nombre}?`} texto={a.tipo === 'chat' ? 'Su chat deja de funcionar donde lo instalaste y se borran sus conversaciones.' : 'Deja de trabajar y pierde su puesto. Lo que entregó se conserva.'} si="Quitar agente" accion={quitarAgente}>{id}</Confirmar> : tocado && <Confirmar boton="Dejar como venía" titulo={`¿Dejar a ${a.nombre} como venía?`} texto="Se borran su nombre, aspecto e indicaciones nuevas." si="Dejar como venía" accion={quitarAgente}>{id}</Confirmar>}>{a.propio ? 'Agente propio de tu empresa.' : 'Es parte del equipo de siempre.'}</Cabecera>{a.whatsapp && plan.permisos.whatsapp && <Link href={`/e/${yo.codigo}/agentes/${clave}/whatsapp`} className="caja mb-5 flex flex-wrap items-center justify-between gap-3 border-2 border-marca"><span><b className="block text-xl">Flujo de WhatsApp</b><span className="text-gris">{a.flujo?.length ? `${a.flujo.length} pasos: pedir datos, consultar y responder en orden.` : 'Arma los pasos: pedir datos, consultar tu sistema y responder en orden.'}</span></span><span className="boton">{a.flujo?.length ? 'Editar flujo' : 'Armar flujo'}</span></Link>}<FormAgente permisos={plan.permisos} key={JSON.stringify(a)} a={a} volver={`/e/${yo.codigo}/agentes`} /></>;
}
