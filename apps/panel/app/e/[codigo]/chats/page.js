import Link from 'next/link';
import { chats, conversaciones } from '../../../../lib/chat.js';
import { puede } from '../../../../lib/permisos.js';
import { planDe, usa } from '../../../../lib/planes.js';
import { deEmpresa } from '../../../../lib/sesion.js';
import { DeChat } from '../../../chat';
import { Marca, Refrescar, Tablero } from '../../../cliente';
import { Cabecera, FueraDelPlan, hace } from '../../../ui';
export const metadata = { title: 'Chats' };
const E = (c) => { const u = c.mensajes.filter((m) => ['espera', 'pensando', 'por_aprobar'].includes(m.estado)); return u.some((m) => m.estado === 'por_aprobar') ? ['Borrador listo', 'ok'] : u.length ? ['Espera respuesta', 'aviso'] : ['Atendida', 'neutro']; };
export default async function P({ params }) {
  const yo = await deEmpresa(params), b = `/e/${yo.codigo}`, [l, c, plan] = await Promise.all([chats(yo), conversaciones(yo), planDe(yo.empresa_id)]), dueno = puede(yo.rol, 'administrar'), nombre = Object.fromEntries(l.map((x) => [x.clave, x.nombre]));
  if (!usa(plan, 'chat')) return <><Cabecera titulo="Chats" /><FueraDelPlan plan={plan}>Los agentes de chat no están activos.</FueraDelPlan></>;
  return <><Refrescar cada={8} /><Cabecera titulo="Chats" accion={dueno && <Link className="boton" href={`${b}/agentes/nuevo`}>Crear agente de chat</Link>}>Lo que escriben en tu web, tienda o app. El agente redacta y tú envías.</Cabecera>
    {l.length ? <section className="caja"><h2>Tus agentes de chat</h2><ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{l.map((x) => <li key={x.id} className="ficha flex flex-col items-start gap-2"><div className="flex w-full flex-wrap items-center justify-between gap-2"><b className="text-lg">{x.nombre}</b><Marca tono={x.activo ? 'ok' : 'aviso'}>{x.activo ? 'Encendido' : 'Apagado'}</Marca></div><p className="text-sm break-all text-gris">{x.id}</p><Link className="boton-claro mt-auto" href={`${b}/chats/${x.clave}`}>{dueno ? 'Configurar e instalar' : 'Ver cómo se instala'}</Link></li>)}</ul></section> : <section className="caja"><h2>Todavía no tienes un agente de chat</h2><p className="max-w-[65ch] text-gris">Al agregar un agente, elige «Atiende un chat». Recibes un ID, un enlace y el código para tu web.</p></section>}
    <Tablero titulo="Conversaciones" buscar="Buscar conversación" pestanas={[['abiertas', 'Por responder'], ['todas', 'Todas']]} vacio={{ abiertas: 'Nadie espera respuesta.', todas: 'Aquí aparecerá quien te escriba.' }} filas={c.map((x) => { const e = E(x), u = x.mensajes.findLast((m) => m.de === 'visita'); return { id: x.id, titulo: x.nombre || 'Visitante', sub: `${u?.texto.slice(0, 70) || ''}, ${hace(x.ultimo).toLowerCase()}`, busca: x.mensajes.map((m) => m.texto).join(' '), tab: ['todas', ...(e[1] === 'neutro' ? [] : ['abiertas'])], marca: e }; })}
      detalles={Object.fromEntries(c.map((x) => [x.id, <DeChat key={x.mensajes.at(-1)?.id} c={x} agente={nombre[x.clave]} manda={puede(yo.rol, 'aprobar')} dueno={dueno} />]))} /></>;
}
