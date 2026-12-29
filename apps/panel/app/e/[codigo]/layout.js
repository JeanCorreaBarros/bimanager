import { deEmpresa } from '../../../lib/sesion.js';
import { pendientes } from '../../../lib/negocio.js';
import { ROLES } from '../../../lib/permisos.js';
import { Marco } from '../../ui';
export default async function L({ children, params }) {
  const yo = await deEmpresa(params), b = `/e/${yo.codigo}`;
  return <Marco persona={yo.nombre} detalle={`${ROLES[yo.rol]} en ${yo.empresa}, ID ${yo.codigo}`} avisos={[await pendientes(yo), `${b}/aprobar`]} enlaces={[['Inicio', b, 'inicio'], ['Agentes', `${b}/agentes`, 'agentes'], ['Aprobar', `${b}/aprobar`, 'aprobar'], ['Órdenes', `${b}/ordenes`, 'ordenes'], ['Clientes', `${b}/clientes`, 'clientes']]}
    extras={[['Resultados', `${b}/resultados`, 'resultados'], ['Usuarios', `${b}/usuarios`, 'usuarios'], ['Equipos y Claude', `${b}/equipos`, 'equipos'], ['Descargar la app', `${b}/descargar`, 'descargar']]} otros={yo.maestro ? [['Ver todas las empresas', '/maestro']] : []}>{children}</Marco>;
}
