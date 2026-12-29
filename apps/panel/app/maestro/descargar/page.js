import { maestro } from '../../../lib/sesion.js';
import { Descarga } from '../../ui';
export const metadata = { title: 'Descargar la app' };
export default async function P() { await maestro(); return <Descarga />; }
