import { planes } from '../../../lib/planes.js';
import { maestro } from '../../../lib/sesion.js';
import { Cabecera } from '../../ui';
import { Planes } from '../../planes';
export const metadata = { title: 'Planes' };
export default async function P() { return <><Cabecera titulo="Planes">Cada empresa puede usar lo que diga su plan. Un cambio aquí llega a todas las empresas que lo tienen.</Cabecera><Planes l={await planes(await maestro())} /></>; }
