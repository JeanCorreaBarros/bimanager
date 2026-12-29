import { deEmpresa } from '../../../lib/sesion.js';
import { pendientes } from '../../../lib/negocio.js';
import { marca } from '../../../lib/diseno.js';
import { puede, ROLES } from '../../../lib/permisos.js';
import { Marco } from '../../ui';
export default async function L({ children, params }) {
  const yo = await deEmpresa(params), b = `/e/${yo.codigo}`;
  const m = await marca(yo);
  return <Marco logo={m.logo} empresa={yo.empresa} persona={yo.nombre} detalle={`${ROLES[yo.rol]} en ${yo.empresa}, ID ${yo.codigo}`} avisos={[await pendientes(yo), `${b}/aprobar`]} enlaces={[['Inicio', b, 'inicio'], ['Agentes', `${b}/agentes`, 'agentes'], ['Aprobar', `${b}/aprobar`, 'aprobar'], ['Órdenes', `${b}/ordenes`, 'ordenes'], ['Clientes', `${b}/clientes`, 'clientes']]}
    extras={[['Resultados', `${b}/resultados`, 'resultados'], ['Usuarios', `${b}/usuarios`, 'usuarios'], ['Equipos y Claude', `${b}/equipos`, 'equipos'], ...(puede(yo.rol, 'administrar') ? [['Logo de la empresa', `${b}/marca`, 'marca']] : []), ['Descargar la app', `${b}/descargar`, 'descargar']]} otros={yo.maestro ? [['Ver todas las empresas', '/maestro']] : []}>{children}</Marco>;
}
