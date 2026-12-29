import { deEmpresa } from '../../../lib/sesion.js';
import { Marco } from '../../ui';
export default async function L({ children, params }) {
  const yo = await deEmpresa(params), b = `/e/${yo.codigo}`;
  return <Marco grupo="Empresa" nombre={yo.empresa} codigo={yo.codigo} persona={yo.nombre} enlaces={[['Inicio', b], ['Clientes', `${b}/clientes`], ['Usuarios', `${b}/usuarios`], ['Equipos y Claude', `${b}/equipos`], ['Descargar la app', `${b}/descargar`]]} volver={yo.maestro && ['Volver a empresas', '/maestro']}>{children}</Marco>;
}
