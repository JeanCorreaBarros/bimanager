import { empresas } from '../../../lib/negocio.js';
import { planes } from '../../../lib/planes.js';
import { maestro } from '../../../lib/sesion.js';
import { Guia } from '../../guia';
import { Cabecera } from '../../ui';
export const metadata = { title: 'Documentación' };
export default async function P() { const yo = await maestro(), [l, e] = await Promise.all([planes(yo), empresas(yo)]); return <><Cabecera titulo="Documentación">Cómo se manejan las empresas y sus planes. Muestra tus datos de hoy.</Cabecera><Guia datos={{ en: 'maestro', planes: l, empresas: e.length }} /></>; }
