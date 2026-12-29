import { notFound } from 'next/navigation';
import { chats } from '../../../../../lib/chat.js';
import { puede } from '../../../../../lib/permisos.js';
import { planDe, usa } from '../../../../../lib/planes.js';
import { deEmpresa, urlPanel } from '../../../../../lib/sesion.js';
import { documentos } from '../../../../../lib/documentos.js';
import { Documentos, FormChat, Manual } from '../../../../chat';
import { Marca } from '../../../../cliente';
import { Cabecera, FueraDelPlan } from '../../../../ui';
export const metadata = { title: 'Agente de chat' };
export default async function P({ params }) {
  const yo = await deEmpresa(params), { clave } = await params, [l, plan] = await Promise.all([chats(yo), planDe(yo.empresa_id)]), c = l.find((x) => x.clave === clave); if (!c) notFound(); const dueno = puede(yo.rol, 'administrar');
  if (!usa(plan, 'chat')) return <><Cabecera titulo={c.nombre} /><FueraDelPlan plan={plan}>Los agentes de chat no están activos.</FueraDelPlan></>;
  return <><Cabecera titulo={c.nombre} accion={<Marca tono={c.activo ? 'ok' : 'aviso'}>{c.activo ? 'Encendido' : 'Apagado'}</Marca>}>Lo que sabe, cómo se ve y cómo se conecta con tu web, tienda o app.</Cabecera><Manual id={c.id} url={urlPanel()} activo={c.activo} sitios={c.config.sitios} />{dueno && <Documentos clave={clave} l={await documentos(yo, clave)} />}{dueno && <FormChat clave={clave} c={c.config} activo={c.activo} volver={`/e/${yo.codigo}`} />}</>;
}
