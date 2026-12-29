import { maestro } from '../../lib/sesion.js';
import { Marco } from '../ui';
export default async function L({ children }) {
  const yo = await maestro();
  return <Marco logo="/logo.png" empresa="Bi-voo" persona={yo.nombre} detalle="Usuario maestro" enlaces={[['Empresas', '/maestro', 'clientes'], ['Planes', '/maestro/planes', 'planes'], ['Nueva empresa', '/maestro/nueva', 'nueva']]} extras={[['Documentación', '/maestro/documentacion', 'ayuda'], ['Descargar la app', '/maestro/descargar', 'descargar']]} otros={[['Mi perfil', `/e/${yo.codigo}/perfil`], [`Entrar a ${yo.empresa}`, `/e/${yo.codigo}`]]}>{children}</Marco>;
}
