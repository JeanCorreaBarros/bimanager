import { deEmpresa } from '../../../lib/sesion.js';
import { pendientes } from '../../../lib/negocio.js';
import { chatsEsperan } from '../../../lib/chat.js';
import { planDe, usa } from '../../../lib/planes.js';
import { marca } from '../../../lib/diseno.js';
import { puede, ROLES } from '../../../lib/permisos.js';
import { Marco } from '../../ui';
export default async function L({ children, params }) {
  const yo = await deEmpresa(params), b = `/e/${yo.codigo}`;
  const [m, plan, esperan] = await Promise.all([marca(yo), planDe(yo.empresa_id), chatsEsperan(yo.empresa_id)]);
  return <Marco logo={m.logo} empresa={yo.empresa} persona={yo.nombre} detalle={`${ROLES[yo.rol]} en ${yo.empresa}, ID ${yo.codigo}`} avisos={[await pendientes(yo), `${b}/aprobar`]} enlaces={[['Inicio', b, 'inicio'], ['Agentes', `${b}/agentes`, 'agentes'], ['Aprobar', `${b}/aprobar`, 'aprobar'], ['Órdenes', `${b}/ordenes`, 'ordenes'], ['Clientes', `${b}/clientes`, 'clientes']]}
    extras={[...(usa(plan, 'chat') ? [[esperan ? `Chats, ${esperan} por responder` : 'Chats', `${b}/chats`, 'chats', esperan]] : []), ['Resultados', `${b}/resultados`, 'resultados'], ['Consumo de Claude', `${b}/consumo`, 'consumo'], ['Usuarios', `${b}/usuarios`, 'usuarios'], ['Equipos y Claude', `${b}/equipos`, 'equipos'], ...(puede(yo.rol, 'administrar') ? [['Opciones de las apps', `${b}/opciones`, 'opciones'], ['Logo de la empresa', `${b}/marca`, 'marca']] : []), ['Documentación', `${b}/documentacion`, 'ayuda'], ['Descargar la app', `${b}/descargar`, 'descargar']]} otros={[['Mi perfil', `${b}/perfil`], ...(yo.maestro ? [['Ver todas las empresas', '/maestro']] : [])]}>{children}</Marco>;
}
