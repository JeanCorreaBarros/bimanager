import Link from 'next/link';
import { notFound } from 'next/navigation';
import { flujo } from '../../../../../../lib/flujo.js';
import { puede } from '../../../../../../lib/permisos.js';
import { deEmpresa } from '../../../../../../lib/sesion.js';
import { incluye, planDe } from '../../../../../../lib/planes.js';
import { EditorFlujo } from '../../../../../flujo';
import { Cabecera } from '../../../../../ui';
export const metadata = { title: 'Flujo de WhatsApp' };
export default async function P({ params }) {
  const yo = await deEmpresa(params), { clave } = await params; if (!puede(yo.rol, 'administrar')) notFound(); const [f, plan] = await Promise.all([flujo(yo, clave), planDe(yo.empresa_id)]); if (!f) notFound(); const b = `/e/${yo.codigo}/agentes/${clave}`;
  return <><Cabecera titulo={`WhatsApp de ${f.agente.nombre}`} accion={<Link className="boton-linea" href={b}>Volver al agente</Link>}>Lo que hace, en orden, cada vez que le pides una respuesta. La respuesta la envías tú.</Cabecera>
    {!incluye(plan, 'whatsapp') ? <p className="caja">La ayuda con WhatsApp no está en tu plan.</p> : !f.agente.whatsapp ? <p className="caja">Primero dale el permiso «Ayudar con tu WhatsApp» en <Link className="enlace" href={b}>su ficha</Link>.</p> : <EditorFlujo clave={clave} pasos={f.pasos} conexiones={f.conexiones} cifra={f.cifra} />}</>;
}
