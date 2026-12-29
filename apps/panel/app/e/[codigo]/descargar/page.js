import { deEmpresa } from '../../../../lib/sesion.js';
import { Descarga } from '../../../ui';
export const metadata = { title: 'Descargar la app' };
export default async function P({ params }) { return <Descarga codigo={(await deEmpresa(params)).codigo} />; }
