import { redirect } from 'next/navigation';
import { quien } from '../lib/sesion.js';
export default async function P() { const yo = await quien(); redirect(yo ? (yo.maestro ? '/maestro' : `/e/${yo.codigo}`) : '/entrar'); }
