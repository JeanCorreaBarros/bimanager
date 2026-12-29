import { maestro } from '../../lib/sesion.js';
import { Marco } from '../ui';
export default async function L({ children }) {
  const yo = await maestro();
  return <Marco grupo="Panel maestro" nombre="Solo para ti" persona={yo.nombre} enlaces={[['Empresas', '/maestro'], ['Nueva empresa', '/maestro/nueva'], ['Descargar la app', '/maestro/descargar']]} volver={[`Entrar a ${yo.empresa}`, `/e/${yo.codigo}`]}>{children}</Marco>;
}
