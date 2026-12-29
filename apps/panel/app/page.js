import { redirect } from 'next/navigation';
import { hayMaestro } from '../lib/negocio.js';
import { quien } from '../lib/sesion.js';
export default async function P() { const yo = await quien(); redirect(yo ? (yo.maestro ? '/maestro' : `/e/${yo.codigo}`) : (await hayMaestro()) ? '/entrar' : '/configurar'); }
